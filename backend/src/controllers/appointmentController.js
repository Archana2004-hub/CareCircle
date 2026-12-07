const DoctorAppointment = require('../models/DoctorAppointment');
const { resolveAuthorizedElderly } = require('../middleware/auth');
const { ApiError } = require('../middleware/errorHandler');

async function listAppointments(req, res, next) {
  try {
    await resolveAuthorizedElderly(req.params.elderlyId, req.user);
    const appointments = await DoctorAppointment.find({ elderlyId: req.params.elderlyId }).sort({
      appointmentAt: 1,
    });
    return res.json({ appointments });
  } catch (err) {
    next(err);
  }
}

async function createAppointment(req, res, next) {
  try {
    const { elderlyId, doctorName, clinicOrHospital, specialty, appointmentAt, reason, notes } =
      req.body;
    const profile = await resolveAuthorizedElderly(elderlyId, req.user, { allowCaregiver: false });

    const appointment = await DoctorAppointment.create({
      elderlyId: profile._id,
      createdBy: req.user._id,
      doctorName: String(doctorName).trim(),
      clinicOrHospital: String(clinicOrHospital).trim(),
      specialty: specialty ? String(specialty).trim() : 'General Physician',
      appointmentAt: new Date(appointmentAt),
      reason: String(reason).trim(),
      notes: notes ? String(notes).trim() : '',
    });

    return res.status(201).json({ appointment });
  } catch (err) {
    next(err);
  }
}

async function updateAppointment(req, res, next) {
  try {
    const appointment = await DoctorAppointment.findById(req.params.id);
    if (!appointment) return next(new ApiError(404, 'Appointment not found'));

    await resolveAuthorizedElderly(appointment.elderlyId, req.user);

    const allowed = [
      'doctorName',
      'clinicOrHospital',
      'specialty',
      'appointmentAt',
      'reason',
      'status',
      'notes',
    ];
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        appointment[key] = req.body[key];
      }
    }

    await appointment.save();
    return res.json({ appointment });
  } catch (err) {
    next(err);
  }
}

async function deleteAppointment(req, res, next) {
  try {
    const appointment = await DoctorAppointment.findById(req.params.id);
    if (!appointment) return next(new ApiError(404, 'Appointment not found'));

    await resolveAuthorizedElderly(appointment.elderlyId, req.user, { allowCaregiver: false });
    await DoctorAppointment.deleteOne({ _id: appointment._id });
    return res.json({ deletedId: String(appointment._id) });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listAppointments,
  createAppointment,
  updateAppointment,
  deleteAppointment,
};
