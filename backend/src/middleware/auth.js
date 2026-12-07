const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Caregiver = require('../models/Caregiver');
const ElderlyProfile = require('../models/ElderlyProfile');
const config = require('../config/env');
const { ApiError } = require('./errorHandler');

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return next(new ApiError(401, 'Authentication token is required'));
    }

    const token = authHeader.slice(7).trim();
    const decoded = jwt.verify(token, config.jwtSecret);
    const user = await User.findById(decoded.userId);

    if (!user || !user.isActive) {
      return next(new ApiError(401, 'Account is inactive or not found'));
    }

    req.user = user;
    next();
  } catch (err) {
    return next(new ApiError(401, 'Invalid or expired authentication token'));
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }
    if (!roles.includes(req.user.role)) {
      return next(
        new ApiError(403, `Access denied. Required role: ${roles.join(' or ')}`)
      );
    }
    next();
  };
}

/**
 * Enforce backend ownership & assignment authorization for an ElderlyProfile.
 * - family: must own profile (familyUserId === req.user._id)
 * - caregiver: must be assigned to profile via assignedCaregiverIds
 * - admin: allowed
 */
async function resolveAuthorizedElderly(elderlyId, user, { allowCaregiver = true } = {}) {
  const profile = await ElderlyProfile.findById(elderlyId);
  if (!profile) {
    throw new ApiError(404, 'Elderly profile not found');
  }

  if (user.role === 'admin') {
    return profile;
  }

  if (user.role === 'family') {
    if (String(profile.familyUserId) !== String(user._id)) {
      throw new ApiError(403, 'You are not authorized to access this elderly profile');
    }
    return profile;
  }

  if (user.role === 'caregiver' && allowCaregiver) {
    const caregiver = await Caregiver.findOne({ userId: user._id });
    const isAssigned =
      caregiver &&
      profile.assignedCaregiverIds.some((id) => String(id) === String(caregiver._id));
    if (!isAssigned) {
      throw new ApiError(403, 'Caregiver is not assigned to this elderly profile');
    }
    return profile;
  }

  throw new ApiError(403, 'Access denied for this elderly profile');
}

module.exports = {
  authenticate,
  requireRole,
  resolveAuthorizedElderly,
};
