const test = require('node:test');
const assert = require('node:assert/strict');
process.env.NODE_ENV = 'test';

const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const { createApp } = require('../src/app');
const User = require('../src/models/User');
const ElderlyProfile = require('../src/models/ElderlyProfile');
const MedicineSchedule = require('../src/models/MedicineSchedule');
const MedicineLog = require('../src/models/MedicineLog');
const DoctorAppointment = require('../src/models/DoctorAppointment');
const Notification = require('../src/models/Notification');
const { runReminderSweep } = require('../src/services/schedulerService');

let server;
let baseUrl;
const tag = `p2_${Date.now()}`;
const fam1Email = `f1_${tag}@test.dev`;
const fam2Email = `f2_${tag}@test.dev`;
let fam1Token;
let fam2Token;
let elderlyId;

test.before(async () => {
  await connectDB();
  const app = createApp();
  server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const r1 = await (
    await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Family One', email: fam1Email, password: 'Password123' }),
    })
  ).json();
  fam1Token = r1.token;

  const r2 = await (
    await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Family Two', email: fam2Email, password: 'Password123' }),
    })
  ).json();
  fam2Token = r2.token;
});

test.after(async () => {
  const users = await User.find({ email: { $in: [fam1Email, fam2Email] } });
  const userIds = users.map((u) => u._id);
  const elders = await ElderlyProfile.find({ familyUserId: { $in: userIds } });
  const elderIds = elders.map((e) => e._id);
  await MedicineLog.deleteMany({ elderlyId: { $in: elderIds } });
  await MedicineSchedule.deleteMany({ elderlyId: { $in: elderIds } });
  await DoctorAppointment.deleteMany({ elderlyId: { $in: elderIds } });
  await Notification.deleteMany({ recipientUserId: { $in: userIds } });
  await ElderlyProfile.deleteMany({ _id: { $in: elderIds } });
  await User.deleteMany({ _id: { $in: userIds } });

  if (server) await new Promise((r) => server.close(r));
  await mongoose.disconnect();
});

test('Elderly profile enforces consent for medicalNotes and blocks unauthorized family access', async () => {
  const badRes = await fetch(`${baseUrl}/api/elderly`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${fam1Token}`,
    },
    body: JSON.stringify({
      name: 'Lakshmi Amma',
      age: 74,
      phone: '+919876543211',
      phoneType: 'basic',
      consentGiven: false,
      medicalNotes: 'Hypertension',
    }),
  });
  assert.equal(badRes.status, 400);

  const okRes = await fetch(`${baseUrl}/api/elderly`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${fam1Token}`,
    },
    body: JSON.stringify({
      name: 'Lakshmi Amma',
      age: 74,
      phone: '+919876543211',
      phoneType: 'basic',
      consentGiven: true,
      medicalNotes: 'Hypertension - morning BP check',
      reminderPreferences: { smsEnabled: true, voiceEnabled: false, appPushEnabled: true },
    }),
  });
  assert.equal(okRes.status, 201);
  const created = await okRes.json();
  elderlyId = created.profile._id;
  assert.equal(created.profile.phoneType, 'basic');

  // Family 2 must get 403 trying to view Family 1's elderly profile
  const forbidden = await fetch(`${baseUrl}/api/elderly/${elderlyId}`, {
    headers: { Authorization: `Bearer ${fam2Token}` },
  });
  assert.equal(forbidden.status, 403);
});

test('Medicine reminder logs clearly labelled MOCK SMS delivery separately from consumption confirmation', async () => {
  const medRes = await fetch(`${baseUrl}/api/medicines`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${fam1Token}`,
    },
    body: JSON.stringify({
      elderlyId,
      medicineName: 'Amlodipine',
      dosage: '5mg',
      scheduleTimes: ['08:00'],
      frequency: 'daily',
    }),
  });
  assert.equal(medRes.status, 201);
  const { schedule } = await medRes.json();

  const remRes = await fetch(`${baseUrl}/api/medicines/${schedule._id}/trigger-reminder`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${fam1Token}`,
    },
    body: JSON.stringify({ channel: 'sms' }),
  });
  assert.equal(remRes.status, 200);
  const remBody = await remRes.json();
  assert.equal(remBody.notification.mode, 'mock');
  assert.equal(remBody.notification.deliveryStatus, 'mock_logged');
  // Delivery MUST NOT auto-mark medicine as taken
  assert.equal(remBody.log.consumptionStatus, 'pending');

  const confirmRes = await fetch(`${baseUrl}/api/medicines/logs/${remBody.log._id}/confirm`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${fam1Token}`,
    },
    body: JSON.stringify({ status: 'taken', notes: 'Taken after breakfast' }),
  });
  assert.equal(confirmRes.status, 200);
  const confirmed = await confirmRes.json();
  assert.equal(confirmed.log.consumptionStatus, 'taken');
  assert.ok(confirmed.log.confirmedAt);
});

test('Doctor appointment creation & reminder sweep trigger upcoming reminder', async () => {
  const soon = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
  const apptRes = await fetch(`${baseUrl}/api/appointments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${fam1Token}`,
    },
    body: JSON.stringify({
      elderlyId,
      doctorName: 'Meenakshi Sundaram',
      clinicOrHospital: 'Apollo Elder Care',
      appointmentAt: soon,
      reason: 'Monthly BP follow-up',
    }),
  });
  assert.equal(apptRes.status, 201);

  const sweep = await runReminderSweep(new Date());
  assert.ok(sweep.appointmentRemindersSent >= 1);

  const dashRes = await fetch(`${baseUrl}/api/elderly/${elderlyId}/dashboard`, {
    headers: { Authorization: `Bearer ${fam1Token}` },
  });
  assert.equal(dashRes.status, 200);
  const dash = await dashRes.json();
  assert.equal(dash.upcomingAppointments.length, 1);
  assert.equal(dash.upcomingAppointments[0].reminderSent, true);
});
