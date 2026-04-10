/**
 * Core/SMS.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

let request = require('request');
const ObjectId = require('mongodb').ObjectId;
const apm = require('../../../apmHelper');

let self = module.exports = {
  STATUS: {
    SUCCESS: 'success',
    FAILED: 'failed',
    PENDING: 'pending',

  },

  attributes: {
    content: { type: 'string', required: true },
    phone: { type: 'string', required: true },
    type: { type: 'string' },
    typeSMS: { type: 'string', defaultsTo: 'send' },
    status: { type: 'string', defaultsTo: 'pending', isIn: ['success', 'failed', 'pending'] },
    result: { type: 'json' },
    user: { type: 'json' },
    errLog: { type: 'string', allowNull: true },
    extMessageId: { type: 'string', allowNull: true },
    messageLog: { type: 'string', allowNull: true },
    totalResend: { type: 'number', defaultsTo: 0 },
    expiredAt: { type: 'ref', columnType: 'datetime' },
    ResendLog: { type: 'json' },
    meta: { type: 'string', defaultsTo: '', allowNull: true },//transaction: trsId, reset_pin: resetRefKey, linkbank: accountNo,
    isGlobal: { type: 'boolean', defaultsTo: false },
    parentId: { type: 'string', defaultsTo: '' },
    createdBy: { type: 'json', defaultsTo: '' },
    original: { type: 'json', defaultsTo: '' }, //errLog,extMessageId,messageLog,result

    priority: { type: 'string', isIn: ['urgent', 'high', 'medium', 'low'], defaultsTo: 'low' }
  },
  PUBLIC_FIELDS: ['phone', 'type', 'status', 'result', 'user', 'errLog', 'extMessageId', 'totalResend', 'isGlobal', 'createdAt', 'updatedAt', 'expiredAt', 'typeSMS', 'parentId', 'createdBy', 'messageLog', 'errLog'],


  pushMessage: async (opts) => {
    let { user, title, body, icon, data, priority, client } = opts;
    // pushSMS(Config.cata.BRIDGE.subConfigs.)
    user = JSON.parse(JSON.stringify(user)); // to avoid updating value of element parent
    if(!user.client){
      user.client = client
    }
    try {
      let isGlobal = true;
      if (user.phone.startsWith('0')) {
        let phone = constant.COUNTRIES[Config.data.COUNTRY.value].phone;
        user.phone = user.phone.replace('0', phone);
        isGlobal = false;
      }


      let sms = await SMS.create({
        phone: user.phone,
        type: title,
        content: crypto.encrypt(body),
        status: SMS.STATUS.PENDING,
        user: user, isGlobal, expiredAt: data && data.expiredAt ? data.expiredAt : ""
      })

      queueSMS({ to: user.phone, body, smsId: sms.id, priority: priority || 'high' });
    } catch (err) {
      sails.log(err.stack);
      log.logFile('SMS', 'pushMessage', err.stack);
      return respCode.INTERNAL_SERVER_ERROR


    }
  },

  sendSmsToPhone: (opts) => {
    return new Promise((resolve, reject) => {
      let { tmpCode, cliTags, usrTags, data, user } = opts;

      Notification.findOne({ code: tmpCode, ctg: 'tmp' }).then(ntf => {
        if (!ntf) return reject();
        try {
          if (data) {
            data.client = data.client ? data.client : user?.client || usrTags?.user?.client || "";
            let dataCopied = Object.assign({}, data);
            let language = localeService.getLocale() || sails.config.i18n.defaultLocale;
            ntf.body = ntf.body?.[language];
            ntf.title = ntf.title?.[language];
            flatFields(dataCopied, '', '', dataCopied);
            Object.keys(dataCopied).forEach(key => {
              let replaced = '{{' + key + '}}';
              let regExp = new RegExp(replaced, 'g');

              ntf.body = ntf.body.replace(regExp, dataCopied[key]);
            })
          }
        } catch (err) {
          log.logFile('SMS', 'sendSmsToPhone', "error", err);
          // sails.log(err);
        }


        let query = {};

        cliTags = ntf.cliTags || cliTags;
        cliTags = !cliTags || !cliTags.length ? ['officer', 'customer', 'agent'] : cliTags;
        // console.log('query: ' + JSON.stringify(cliTags) + ', ' + JSON.stringify(query))
        ntf.user = usrTags.user || user;
        ntf.data = data;
        self.pushMessage(ntf).then(() => {
          resolve();
        });


      })

    })

  },



  resendSMS: async (opts) => {
    let { data, original } = opts
    try {
      let body = crypto.decrypt(data.content)
      if (sails.config.environment === constant.ENV.PRO || sails.config.environment === constant.ENV.UAT) {
        let sendSMS = await pushSMS({ to: data.phone, body, requestId: data.id })
        // log.logFile("SMSController", 'resendSMS-sendSMS', 'Response !!!', { sendSMS })
        let collection = SMS.getDatastore().manager.collection(SMS.tableName);
        if (sendSMS && (sendSMS.err == 0 || sendSMS.err == '0' || Number(sendSMS.err) == 0)) {
          let result = await collection.updateOne({ _id: ObjectId(data.parentId) }, {
            $inc: {
              totalResend: 1
            }
          })
          return ({ status: 0, data: sendSMS })

        } else {
          return ({ status: 1, data: sendSMS })
        }
      } else {
        return respCode.CAN_NOT_SEND_SMS
      }
    } catch (err) {
      log.logFile("SMSController", 'resendSMS-ERR', err.stack)
      return respCode.INTERNAL_SERVER_ERROR
    }

  },

  cronjobResendSMS: async () => {
    let data = await SMS.find({ where: { status: SMS.STATUS.FAILED } })
    if (data.length > 0) {
      if (Config.data.SMS_CONFIG && Config.data.FILE_UPLOAD_SETTING.subConfigs && Config.data.FILE_UPLOAD_SETTING.subConfigs.MAX_RESEND && item.totalResend < Config.data.FILE_UPLOAD_SETTING.subConfigs.MAX_RESEND.value) {
        for (let item of data) {
          let resend = await SMS.resendSMS({ data: item })
        }
      } else {
        log.logFile('Cronjob', 'cronjobResendSMS', 'config max resend is not valid');
      }

    }
  },

  deliverSMSImpl: async (input) => {
    let trans = apm.startTransaction('Deliver SMS', { childOf: null });

    if (!input.to || !input.body || !input.smsId)
      return null;

    input.body = crypto.decrypt(input.body);
    input.env = sails.config.environment;

    try {
      let sendSMS = await pushSMS(input);
      if (sendSMS) {
        if (sendSMS.err === 0 || Number(sendSMS.err) == 0) {
          await SMS.updateOne({ id: input.smsId }).set({ status: SMS.STATUS.SUCCESS, result: JSON.stringify(sendSMS.data), extMessageId: sendSMS.extMessageId, messageLog: sendSMS.message, errLog: sendSMS.err })
        } else {
          await SMS.updateOne({ id: input.smsId }).set({
            status: SMS.STATUS.FAILED, result: JSON.stringify(sendSMS.data), extMessageId: sendSMS.extMessageId, messageLog: sendSMS.message, errLog: sendSMS.err
          })
        }
      }
    } catch (err) {
      let valueSet = {
        status: SMS.STATUS.FAILED, result: "", errLog: err.message
      }
      await SMS.updateOne({ id: input.smsId }).set(valueSet);
    }
    if (trans) trans.end();
  },
  //-------
  pushSmsToPhone: async (otps) => {
    try {
      let { tmpCode, otp, client, phone } = otps
      if (!tmpCode || !otp || !client || !phone) return respCode.INVALID_PARAMS
      SMS.sendSmsToPhone({ tmpCode: constant.TEMPLATE_IDS[tmpCode], data: { value: otp }, cliTags: [client], usrTags: { user: { phone: phone } } });
      return { ...respCode.OK, data: { otp: true } }
    } catch (error) {
      log.logFile('SMS', 'pushSmsToPhone', 'ERROR', error.stack);
      return respCode.INTERNAL_SERVER_ERROR
    }
  }

};


let queueSMS = (input) => {
  let eventData = {
    to: input.to, body: crypto.encrypt(input.body), smsId: input.smsId, priority: input.priority
  }

  eventStream.publishEvent('notification-sms-' + input.priority, eventData);
}

let pushSMS = (input) => {
  input.env = sails.config.environment
  return new Promise((resolve, reject) => {
    let option = {
      method: 'POST',
      uri: `${Config.data.SMS_CONFIG.value}${Config.data.SMS_CONFIG.subConfigs.ENDPOINT.value}`,
      form: input,
      timeout: constant.REQUEST_TIMEOUT,
      rejectUnauthorized: false,
    }
    log.logFile('sms', 'pushSMS', 'Request...', Object.assign({}, option, { form: Object.assign({}, option.form, { body: crypto.encrypt(option.form.body) }) }));
    request(option, (err, response, body) => {
      log.logFile('sms', 'pushSMS', 'Response !!!', { body, err });
      if (!!err) return reject(err);
      try {
        let data = JSON.parse(body.trim());
        resolve(data);
      } catch (err) {
        log.logFile('sms', 'pushSMS', err.stack);
        reject(err);
      }
    })
  })
}

let flatFields = (data, fullKey, key, nested) => {
  fullKey = fullKey ? (fullKey + '.' + key) : key;
  if ((data !== nested && typeof nested !== "object") || !nested) {
    if (!data[fullKey]) data[fullKey] = nested;
    return;
  }

  Object.keys(nested).forEach(key => {
    flatFields(data, fullKey, key, nested[key]);
  })
}



