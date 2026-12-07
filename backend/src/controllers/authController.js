const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Caregiver = require('../models/Caregiver');
const config = require('../config/env');
const { ApiError } = require('../middleware/errorHandler');
const { sendPasswordResetEmail } = require('../services/emailService');

function signToken(user) {
  return jwt.sign({ userId: user._id, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

function sanitizeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

async function register(req, res, next) {
  try {
    const { name, email, phone, password, role, qualifications, serviceArea, experienceYears } =
      req.body;

    // Self-registration only permits family or caregiver roles
    const allowedRole = role === 'caregiver' ? 'caregiver' : 'family';

    const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existing) {
      return next(new ApiError(409, 'An account with this email already exists'));
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      phone: phone ? String(phone).trim() : '',
      passwordHash,
      role: allowedRole,
    });

    if (allowedRole === 'caregiver') {
      await Caregiver.create({
        userId: user._id,
        qualifications: qualifications ? String(qualifications).trim() : 'General Elderly Care',
        serviceArea: serviceArea ? String(serviceArea).trim() : 'Local Area',
        experienceYears: Number(experienceYears) || 1,
        verificationStatus: 'pending',
      });
    }

    const token = signToken(user);
    return res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select(
      '+passwordHash'
    );

    if (!user || !user.isActive) {
      return next(new ApiError(401, 'Invalid email or password'));
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return next(new ApiError(401, 'Invalid email or password'));
    }

    const token = signToken(user);
    return res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const email = String(req.body.email).toLowerCase().trim();
    const user = await User.findOne({ email });

    if (!user) {
      return res.json({
        message: 'If an account matches that email, a reset instruction has been issued.',
      });
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordTokenHash = tokenHash;
    user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    const emailResult = await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetToken: rawToken,
    });

    return res.json({
      message: 'Password reset token generated.',
      delivery: emailResult,
    });
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const { token, newPassword } = req.body;
    const tokenHash = crypto.createHash('sha256').update(String(token)).digest('hex');

    const user = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+resetPasswordTokenHash +resetPasswordExpires');

    if (!user) {
      return next(new ApiError(400, 'Reset token is invalid or expired'));
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.resetPasswordTokenHash = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    return res.json({ message: 'Password updated successfully. You may now sign in.' });
  } catch (err) {
    next(err);
  }
}

async function getMe(req, res) {
  return res.json({ user: sanitizeUser(req.user) });
}

async function updateMe(req, res, next) {
  try {
    const updates = {};
    if (req.body.name !== undefined) updates.name = String(req.body.name).trim();
    if (req.body.phone !== undefined) updates.phone = String(req.body.phone).trim();

    const updated = await User.findByIdAndUpdate(req.user._id, updates, { new: true });
    return res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    next(err);
  }
}

async function registerFcmToken(req, res, next) {
  try {
    const token = String(req.body.fcmToken || '').trim();
    if (!token) {
      return next(new ApiError(400, 'fcmToken is required'));
    }

    await User.findByIdAndUpdate(req.user._id, {
      $addToSet: { fcmTokens: token },
    });

    return res.json({ message: 'Device notification token registered' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  register,
  login,
  forgotPassword,
  resetPassword,
  getMe,
  updateMe,
  registerFcmToken,
  signToken,
  sanitizeUser,
};
