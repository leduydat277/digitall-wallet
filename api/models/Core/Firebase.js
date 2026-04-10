/**
 * Core/Firebase.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */
const moment = require('moment');
const _ = require('lodash');
const apm = require('../../../apmHelper');


module.exports = {
  FLAG: {
    SYSTEM_MESSAGE: 1,
    BALANCE_UPDATED: 2,

  },
  attributes: {

  },

  pushMessage: async function (opts) {
    let { user, title, body, icon, client, flag, id, action, cmd, priority, voiceContent } = opts;
    let devices = await Device.findDevices(user)
    if (devices.length > 0) {
      for (const item of devices) {
        let msg = {
          to: item.firebaseToken,
          notification: {
            title, body, icon, id, action, cmd, voiceContent
          },
          data: {
            title, body, icon,
            flag, id, action, cmd, voiceContent
          }
        }
        queuePush({ client, msg, priority: priority || 'high' })
      }
    }
  },

  pushMessageToDevice: async function (opts) {
    let { title, body, icon, client, flag, id, action, cmd, priority, device, voiceContent } = opts;
    let msg = {
      to: device.firebaseToken,
      notification: {
        title, body, icon, id, action, cmd, voiceContent
      },
      data: {
        title, body, icon,
        flag, id, action, cmd,
        voiceContent
      }
    }
    queuePush({ client, msg, priority: priority || 'high' })
  },

  deliverPushImpl: async (opts) => {
    let trans = apm.startTransaction('Deliver Push', { childOf: null });
    try {
      await Firebase.push(opts.client, opts.msg);
    } catch (error) {
      sails.log('error deliverPushImpl', error)
    }
    if (trans) trans.end();
  },
  push: async function (client, message) {
    try {
      if (!message.notification.sound) message.data.sound = 'default';
      if (!message.notification.vibrate) message.data.vibrate = 'default';
      message = {
        token: message.to,
        notification: {
          title: message.notification.title,
          body: message.notification.body,
          imageUrl: message.notification.icon || message.data.icon
        },
        data: message.data
      }
      if (!message.notification.imageUrl) delete message.notification.imageUrl;
      for (const key in message.data) {
        if (typeof (message.data[key]) === "object") {
          message.data[key] = JSON.stringify(message.data[key])
        } else {
          message.data[key] = message.data[key].toString()
        }
      }
      log.logFile('Firebase', 'push message', client , { message: JSON.stringify(message) });
      let response = await firebaseAdmin.messaging().send(message)
      log.logFile('Firebase', 'push success', client, { message: JSON.stringify(message), response: JSON.stringify(response) });
      return ({ status: 0 })
    } catch (err) {
      log.logFile('Firebase', 'push error', err.stack);
      return ({ err: err.stack })
    }

  },

};


let queuePush = (input) => {
  let eventData = {
    client: input.client, msg: input.msg, priority: input.priority
  }

  eventStream.publishEvent('notification-push-' + input.priority, eventData);
}
