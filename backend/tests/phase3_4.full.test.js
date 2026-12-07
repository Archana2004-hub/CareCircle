const test = require('node:test');
const assert = require('node:assert/strict');
process.env.NODE_ENV = 'test';

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const { createApp } = require('../src/app');
const User = require('../src/models/User');
const Caregiver = require('../src/models/Caregiver');
const ElderlyProfile = require('../src/models/ElderlyProfile');
const CaregiverBooking = require('../src/models/CaregiverBooking');
const WellnessCheckin = require('../src/models/WellnessCheckin');
const EmergencyContact = require('../src/models/EmergencyContact');
const EmergencyAlert = require('../src/models/EmergencyAlert');
const Notification = require('../src/models/Notification');
const Complaint = require('../src/models/Complaint');

let server;
let baseUrl;
const tag = `p34_${Date.now()}`;
const famEmail = `fam_${tag}@test.dev`;
const cgEmail = `cg_${tag}@test.dev`;
const admEmail = `adm_${tag}@test.dev`;

let famToken;
let cgToken;
let admToken;
let elderlyId;
let caregiverProfileId;
let bookingId;

test.before(async () => {
  await connectDB();
  const app = createApp();
  server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const famRes = await (
    await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Anitha Family', email: famEmail, password: 'Password123' }),
    })
  ).json();
  famToken = famRes.token;

  const cgRes = await (
    await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Kala Caregiver',
        email: cgEmail,
        password: 'Password123',
        role: 'caregiver',
        qualifications: 'Certified Elder Nurse',
        serviceArea: 'Coimbatore',
      }),
    })
  ).json();
  cgToken = cgRes.token;

  const cgProfile = await Caregiver.findOne({ userId: cgRes.user.id });
  caregiverProfileId = String(cgProfile._id);

  // Seed test admin directly in DB
  await User.create({
    name: 'Test Admin',
    email: admEmail,
    passwordHash: await bcrypt.hash('Password123', 10),
    role: 'admin',
  });
  const admRes = await (
    await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: admEmail, password: 'Password123' }),
    })
  ).json();
  admToken = admRes.token;

  const elderRes = await (
    await fetch(`${baseUrl}/api/elderly`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${famToken}`,
      },
      body: JSON.stringify({
        name: 'Sundaram Appa',
        age: 78,
        phone: '+919999988888',
        phoneType: 'basic',
        consentGiven: true,
      }),
    })
  ).json();
  elderlyId = elderRes.profile._id;
});

test.after(async () => {
  const users = await User.find({ email: { $in: [famEmail, cgEmail, admEmail] } });
  const userIds = users.map((u) => u._id);
  await CaregiverBooking.deleteMany({ familyUserId: { $in: userIds } });
  await WellnessCheckin.deleteMany({ elderlyId });
  await EmergencyContact.deleteMany({ elderlyId });
  await EmergencyAlert.deleteMany({ elderlyId });
  await Notification.deleteMany({ recipientUserId: { $in: userIds } });
  await Complaint.deleteMany({ submittedBy: { $in: userIds } });
  await Caregiver.deleteMany({ userId: { $in: userIds } });
  await ElderlyProfile.deleteMany({ familyUserId: { $in: userIds } });
  await User.deleteMany({ _id: { $in: userIds } });

  if (server) await new Promise((r) => server.close(r));
  await mongoose.disconnect();
});

test('Only admin-verified caregivers appear in directory and can be booked', async () => {
  // Before verification: directory must exclude pending caregiver and booking must fail (400)
  const dirBefore = await (
    await fetch(`${baseUrl}/api/caregivers`, {
      headers: { Authorization: `Bearer ${famToken}` },
    })
  ).json();
  assert.ok(!dirBefore.caregivers.some((c) => String(c._id) === caregiverProfileId));

  const badBook = await fetch(`${baseUrl}/api/caregivers/bookings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${famToken}`,
    },
    body: JSON.stringify({
      elderlyId,
      caregiverId: caregiverProfileId,
      startDate: new Date().toISOString(),
      endDate: new Date(Date.now() + 86400000).toISOString(),
    }),
  });
  assert.equal(badBook.status, 400);

  // Caregiver uploads verification document (manual URL)
  const docRes = await fetch(`${baseUrl}/api/caregivers/me/documents`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cgToken}`,
    },
    body: JSON.stringify({
      title: 'Nursing Certificate',
      url: 'https://example.com/nursing-cert.pdf',
    }),
  });
  assert.equal(docRes.status, 201);

  // Admin verifies caregiver
  const verifyRes = await fetch(`${baseUrl}/api/admin/caregivers/${caregiverProfileId}/verify`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${admToken}`,
    },
    body: JSON.stringify({ status: 'verified' }),
  });
  assert.equal(verifyRes.status, 200);

  // Now family can book caregiver
  const okBook = await fetch(`${baseUrl}/api/caregivers/bookings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${famToken}`,
    },
    body: JSON.stringify({
      elderlyId,
      caregiverId: caregiverProfileId,
      startDate: new Date().toISOString(),
      endDate: new Date(Date.now() + 86400000).toISOString(),
      requestNotes: 'Morning walk & BP check',
    }),
  });
  assert.equal(okBook.status, 201);
  const bookBody = await okBook.json();
  bookingId = bookBody.booking._id;
});

test('Caregiver assignment unlocks wellness check-ins, visit reports, and family review', async () => {
  // Caregiver accepts booking -> assigned to elderly profile
  const accRes = await fetch(`${baseUrl}/api/caregivers/bookings/${bookingId}/respond`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cgToken}`,
    },
    body: JSON.stringify({ decision: 'accepted' }),
  });
  assert.equal(accRes.status, 200);

  // Caregiver submits daily wellness check-in for assigned elder
  const wellRes = await fetch(`${baseUrl}/api/wellness`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cgToken}`,
    },
    body: JSON.stringify({
      elderlyId,
      foodIntake: 'good',
      waterIntake: 'adequate',
      medicineTaken: true,
      dailyActivities: '20 min evening walk',
      generalWellness: 'great',
    }),
  });
  assert.equal(wellRes.status, 201);

  // Caregiver marks visit completed with care report
  const visitRes = await fetch(`${baseUrl}/api/caregivers/bookings/${bookingId}/visit`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cgToken}`,
    },
    body: JSON.stringify({
      status: 'completed',
      careReportSummary: 'Vitals stable, lunch and evening walk completed.',
    }),
  });
  assert.equal(visitRes.status, 200);

  // Family reviews booking
  const revRes = await fetch(`${baseUrl}/api/caregivers/bookings/${bookingId}/review`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${famToken}`,
    },
    body: JSON.stringify({ rating: 5, reviewComment: 'Very caring and punctual' }),
  });
  assert.equal(revRes.status, 200);
});

test('Emergency SOS notifies registered contacts (with optional location) & Admin stats/complaints work', async () => {
  const cRes = await fetch(`${baseUrl}/api/emergency/contacts`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${famToken}`,
    },
    body: JSON.stringify({
      elderlyId,
      name: 'Ravi Son',
      relationship: 'Son',
      phone: '+919876511111',
      priorityOrder: 1,
    }),
  });
  assert.equal(cRes.status, 201);

  const sosRes = await fetch(`${baseUrl}/api/emergency/sos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${famToken}`,
    },
    body: JSON.stringify({
      elderlyId,
      triggerMethod: 'sos_button',
      location: { permissionGranted: true, latitude: 11.0168, longitude: 76.9558 },
    }),
  });
  assert.equal(sosRes.status, 201);
  const sosBody = await sosRes.json();
  assert.equal(sosBody.alert.notifiedContacts.length, 1);
  assert.equal(sosBody.alert.notifiedContacts[0].mode, 'mock');
  assert.ok(sosBody.disclaimer);

  const compRes = await fetch(`${baseUrl}/api/complaints`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${famToken}`,
    },
    body: JSON.stringify({ subject: 'Late arrival', description: 'Test complaint workflow' }),
  });
  assert.equal(compRes.status, 201);

  const statsRes = await fetch(`${baseUrl}/api/admin/stats`, {
    headers: { Authorization: `Bearer ${admToken}` },
  });
  assert.equal(statsRes.status, 200);
  const statsBody = await statsRes.json();
  assert.ok(statsBody.stats.elderlyCount >= 1);
  assert.ok(statsBody.stats.activeAlerts >= 1);
});
