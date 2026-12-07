const { validationResult } = require('express-validator');
const { ApiError } = require('./errorHandler');

function handleValidation(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    return next(
      new ApiError(
        400,
        result.array()[0].msg || 'Validation failed',
        result.array().map((e) => ({ field: e.path, message: e.msg }))
      )
    );
  }
  next();
}

module.exports = { handleValidation };
