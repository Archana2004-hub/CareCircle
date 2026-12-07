const test = require('node:test');
const assert = require('node:assert/strict');
process.env.NODE_ENV = 'test';

const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const { createApp } = require('../src/app');
const User = require('../src/models/User');
const Caregiver = require('../src/models/Caregiver');
const { requireRole } = require('../src/middleware/auth');

let server;
let baseUrl;
const testTag = `p1_${Date.now()}`;
const familyEmail = `family_${testTag}@test.carecircle.dev`;
const caregiverEmail = `cg_${testTag}@test.carecircle.dev`;

test.before(async () => {
  await connectDB();
  const app = createApp();
  server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  const users = await User.find({ email: { $in: [familyEmail, caregiverEmail] } });
  const ids = users.map((u) => u._id);
  await Caregiver.deleteMany({ userId: { $in: ids } });
  await User.deleteMany({ _id: { $in: ids } });
  if (server) await new Promise((r) => server.close(r));
  await mongoose.disconnect();
});

test('GET /health reports CareCircle API connected to MongoDB', async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'ok');
  assert.equal(body.service, 'carecircle-api');
  assert.equal(body.dbState, 'connected');
});

test('POST /api/auth/register creates family & caregiver accounts and ignores admin self-elevation', async () => {
  const famRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Priya Family',
      email: familyEmail,
      phone: '+919876543210',
      password: 'Password123',
      role: 'family',
    }),
  });
  assert.equal(famRes.status, 201);
  const famData = await famRes.json();
  assert.ok(famData.token);
  assert.equal(famData.user.role, 'family');

  // Self-registering as admin must be rejected by validator
  const adminAttempt = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Hack Admin',
      email: `bad_${testTag}@test.dev`,
      password: 'Password123',
      role: 'admin',
    }),
  });
  assert.equal(adminAttempt.status, 400);

  const cgRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Ramesh Nurse',
      email: caregiverEmail,
      phone: '+919876500000',
      password: 'Password123',
      role: 'caregiver',
      qualifications: 'B.Sc Nursing, 5 yrs elder care',
      serviceArea: 'Chennai',
      experienceYears: 5,
    }),
  });
  assert.equal(cgRes.status, 201);
  const cgData = await cgRes.json();
  assert.equal(cgData.user.role, 'caregiver');

  const cgProfile = await Caregiver.findOne({ userId: cgData.user.id });
  assert.ok(cgProfile);
  assert.equal(cgProfile.verificationStatus, 'pending');
});

test('Login, /me, forgot-password (MOCK_EMAIL) and reset-password work end-to-end', async () => {
  const forgotRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: familyEmail }),
  });
  assert.equal(forgotRes.status, 200);
  const forgotBody = await forgotRes.json();
  assert.equal(forgotBody.delivery.mode, 'mock');
  assert.ok(forgotBody.delivery.devResetToken);

  const resetRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      token: forgotBody.delivery.devResetToken,
      newPassword: 'NewPassword999',
    }),
  });
  assert.equal(resetRes.status, 200);

  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: familyEmail, password: 'NewPassword999' }),
  });
  assert.equal(loginRes.status, 200);
  const loginBody = await loginRes.json();

  const meRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${loginBody.token}` },
  });
  assert.equal(meRes.status, 200);
  const meBody = await meRes.json();
  assert.equal(meBody.user.email, familyEmail);
});

test('requireRole enforces RBAC permissions', () => {
  const middleware = requireRole('admin');
  let errCaptured = null;
  middleware({ user: { role: 'family' } }, {}, (err) => {
    errCaptured = err;
  });
  assert.equal(errCaptured.statusCode, 403);
});
