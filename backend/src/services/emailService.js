const config = require('../config/env');

/**
 * Password reset email dispatcher.
 * Operates in clearly labelled MOCK mode when no SMTP credentials are configured.
 */
async function sendPasswordResetEmail({ to, name, resetToken }) {
  if (config.nodeEnv !== 'test') {
    console.info(
      `[MOCK_EMAIL] Password reset requested for ${to} (${name}). Dev reset token: ${resetToken}`
    );
  }
  return {
    mode: 'mock',
    delivered: false,
    note: 'MOCK_EMAIL: Configure SMTP credentials in production to send real reset emails.',
    devResetToken: config.nodeEnv === 'production' ? undefined : resetToken,
  };
}

module.exports = { sendPasswordResetEmail };
