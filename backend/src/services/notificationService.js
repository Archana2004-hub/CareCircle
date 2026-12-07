const Notification = require('../models/Notification');
const User = require('../models/User');
const { emitToUser } = require('../sockets');
const { sendSms, sendVoiceCall } = require('./smsVoiceService');
const { sendPushNotification } = require('./pushService');

/**
 * Create an in-app notification record + optional external channel dispatch (SMS, Voice, Push)
 * and push live Socket.IO event to the recipient.
 */
async function dispatchNotification({
  recipientUserId,
  elderlyId = null,
  type = 'system',
  channel = 'in_app',
  title,
  message,
  recipientPhone = '',
}) {
  let mode = 'live';
  let deliveryStatus = 'sent';
  let providerError = '';

  if (channel === 'sms') {
    const res = await sendSms({ to: recipientPhone, message });
    mode = res.mode;
    deliveryStatus = res.deliveryStatus;
    providerError = res.error || res.providerNote || '';
  } else if (channel === 'voice') {
    const res = await sendVoiceCall({ to: recipientPhone, spokenScript: message });
    mode = res.mode;
    deliveryStatus = res.deliveryStatus;
    providerError = res.error || res.providerNote || '';
  } else if (channel === 'push') {
    const user = await User.findById(recipientUserId).select('fcmTokens');
    const res = await sendPushNotification({
      tokens: user?.fcmTokens || [],
      title,
      body: message,
      data: { type, elderlyId: elderlyId ? String(elderlyId) : '' },
    });
    mode = res.mode;
    deliveryStatus = res.deliveryStatus;
    providerError = res.error || res.note || '';
  }

  const doc = await Notification.create({
    recipientUserId,
    elderlyId,
    type,
    channel,
    mode,
    title,
    message,
    recipientPhone,
    deliveryStatus,
    providerError,
  });

  emitToUser(recipientUserId, 'notification:new', doc);
  return doc;
}

module.exports = { dispatchNotification };
