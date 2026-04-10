/**
 * Core/Mail.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

const apm = require('../../../apmHelper');

module.exports = {

  attributes: {
    code: { type: 'string', required: true },
    name: { type: 'string', defaultsTo: '' },
    userId: { type: 'string', required: true },
    client: { type: 'string', required: true },
    mailFrom: { type: 'string', required: true },//dia chi mail nguoi gui
    userSender: { type: 'string', required: true },//ten hien thi nguoi gui
    mailTo: { type: 'string', required: true },//dia chi mail nguoi nhan
    userReceiver: { type: 'string', required: true },//ten hien thi nguoi nhan
    subject: { type: 'string', required: true },

    //template mail tren mailalchemy
    templateId: { type: 'string', required: true },
    // {key, value}* - tham so truyen len mailalchemy
    substitutions: { type: 'json', defaultsTo: [], columnType: 'array' },

    status: { type: 'string', isIn: ['success', 'pending', 'fail'], defaultsTo: 'pending' }
  },
  pushMessage_deprecated: (opts) => {
    return new Promise((resolve, reject) => {
      let { client, user, title, body, icon, template } = opts;
      sendMail({
        toAddresses: user.email, subject: title, body, template,
        userReceiver: user.name
      }).then(rs => {
        resolve(rs);
      }, err => {
        reject(err)
      })
    })
  },

  pushMessage: (opts) => {
    return new Promise((resolve, reject) => {
      let { client, user, title, body, priority, template } = opts;
      queueMail({
        toAddresses: user.email, subject: title, body, template,
        userReceiver: user.name, priority: priority || 'low'
      })

      resolve();
    })
  },

  deliverMailImpl: async input => {
    let trans = apm.startTransaction('Deliver Mail', { childOf: null });
    await sendMail(input);
    if (trans) trans.end();
  },


};

let sendMail = async (data) => {
  let result = await awspinpoint.sendAwsPinPointMail(data);
  return result;
}

let queueMail = input => {
  let eventData = {
    toAddresses: input.toAddresses, subject: input.subject, body: input.body, template: input.template,
    userReceiver: input.userReceiver, priority: input.priority
  }

  eventStream.publishEvent('notification-mail-' + input.priority, eventData);
}


