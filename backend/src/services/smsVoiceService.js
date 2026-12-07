const config = require('../config/env');

function hasTwilioConfig() {
  return Boolean(
    config.twilio.accountSid && config.twilio.authToken && config.twilio.fromNumber
  );
}

/**
 * Send SMS via Twilio REST API when configured, or log clearly as MOCK_SMS.
 */
async function sendSms({ to, message }) {
  if (!to) {
    return {
      channel: 'sms',
      mode: 'mock',
      deliveryStatus: 'failed',
      error: 'No recipient phone number provided',
    };
  }

  if (!hasTwilioConfig()) {
    if (config.nodeEnv !== 'test') {
      console.info(`[MOCK_SMS] To ${to}: ${message}`);
    }
    return {
      channel: 'sms',
      mode: 'mock',
      deliveryStatus: 'mock_logged',
      providerNote: 'MOCK_SMS: Twilio credentials not configured. Real SMS was NOT sent.',
    };
  }

  try {
    const auth = Buffer.from(
      `${config.twilio.accountSid}:${config.twilio.authToken}`
    ).toString('base64');
    const body = new URLSearchParams({
      To: to,
      From: config.twilio.fromNumber,
      Body: message,
    });

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${config.twilio.accountSid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      }
    );

    const data = await res.json();
    if (!res.ok) {
      return {
        channel: 'sms',
        mode: 'live',
        deliveryStatus: 'failed',
        error: data.message || `Twilio error (${res.status})`,
      };
    }

    return {
      channel: 'sms',
      mode: 'live',
      deliveryStatus: 'sent',
      providerId: data.sid,
    };
  } catch (err) {
    return {
      channel: 'sms',
      mode: 'live',
      deliveryStatus: 'failed',
      error: err.message,
    };
  }
}

/**
 * Trigger an automated voice call via Twilio TwiML when configured, or log clearly as MOCK_VOICE.
 */
async function sendVoiceCall({ to, spokenScript }) {
  if (!to) {
    return {
      channel: 'voice',
      mode: 'mock',
      deliveryStatus: 'failed',
      error: 'No recipient phone number provided',
    };
  }

  if (!hasTwilioConfig()) {
    if (config.nodeEnv !== 'test') {
      console.info(`[MOCK_VOICE] Call ${to}: "${spokenScript}"`);
    }
    return {
      channel: 'voice',
      mode: 'mock',
      deliveryStatus: 'mock_logged',
      providerNote: 'MOCK_VOICE: Twilio credentials not configured. Real voice call was NOT placed.',
    };
  }

  try {
    const auth = Buffer.from(
      `${config.twilio.accountSid}:${config.twilio.authToken}`
    ).toString('base64');
    const safeXml = String(spokenScript)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const twiml = `<Response><Say voice="alice">${safeXml}</Say></Response>`;

    const body = new URLSearchParams({
      To: to,
      From: config.twilio.fromNumber,
      Twiml: twiml,
    });

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${config.twilio.accountSid}/Calls.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      }
    );

    const data = await res.json();
    if (!res.ok) {
      return {
        channel: 'voice',
        mode: 'live',
        deliveryStatus: 'failed',
        error: data.message || `Twilio voice error (${res.status})`,
      };
    }

    return {
      channel: 'voice',
      mode: 'live',
      deliveryStatus: 'sent',
      providerId: data.sid,
    };
  } catch (err) {
    return {
      channel: 'voice',
      mode: 'live',
      deliveryStatus: 'failed',
      error: err.message,
    };
  }
}

module.exports = { sendSms, sendVoiceCall, hasTwilioConfig };
