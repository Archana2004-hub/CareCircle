const config = require('../config/env');

/**
 * Push notification dispatcher (Expo / FCM).
 * Supports Expo push tokens out-of-the-box and uses labelled MOCK_PUSH if no tokens or FCM creds exist.
 */
async function sendPushNotification({ tokens = [], title, body, data = {} }) {
  const validTokens = (tokens || []).filter(Boolean);
  if (validTokens.length === 0) {
    return {
      channel: 'push',
      mode: 'mock',
      deliveryStatus: 'mock_logged',
      note: 'MOCK_PUSH: No registered mobile push tokens for recipient.',
    };
  }

  const expoTokens = validTokens.filter((t) => t.startsWith('ExponentPushToken['));
  if (expoTokens.length > 0) {
    try {
      const messages = expoTokens.map((to) => ({
        to,
        sound: 'default',
        title,
        body,
        data,
      }));
      const res = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(messages),
      });
      if (res.ok) {
        return { channel: 'push', mode: 'live', deliveryStatus: 'sent' };
      }
    } catch (err) {
      return {
        channel: 'push',
        mode: 'live',
        deliveryStatus: 'failed',
        error: err.message,
      };
    }
  }

  if (!config.firebaseServiceAccountJson) {
    if (config.nodeEnv !== 'test') {
      console.info(`[MOCK_PUSH] To ${validTokens.length} device(s): ${title} - ${body}`);
    }
    return {
      channel: 'push',
      mode: 'mock',
      deliveryStatus: 'mock_logged',
      note: 'MOCK_PUSH: Firebase service account not configured.',
    };
  }

  return {
    channel: 'push',
    mode: 'mock',
    deliveryStatus: 'mock_logged',
    note: 'MOCK_PUSH: FCM token dispatch placeholder.',
  };
}

module.exports = { sendPushNotification };
