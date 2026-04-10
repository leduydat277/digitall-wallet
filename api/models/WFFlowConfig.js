/**
 * WFFLOWCONFIG.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */
const moment = require('moment')

module.exports = {

  attributes: {
    code: {
      type: 'string', required: true, unique: true
    },
    name: { type: 'string', required: true },
    flowId: { type: 'string', required: true }, // sid from WFFlow
    checker: { type: 'json', defaultsTo: {} },// group checker 
    maker: { type: 'json', defaultsTo: {} },// group checker 
    limitInTransaction: { type: 'json', defaultsTo: {} }, // {currency: {min, max}} - limit amount on each transaction
    limitInPeriod: { type: 'json', defaultsTo: {} }, // {period: {currency: {min, max}} - period allowed: daily/weekly/monthly
    limitInterval: { type: 'number', defaultsTo: 0, columnType: 'integer' }, // timeInterval in second - limit time interval to next transaction
    authentication: { type: 'json', defaultsTo: {} }, // {checker:{"method": "2FA", "otpTemplate": "334dsff23454", "otpReceiver": "sender","OTPExpiry": "120"}} 
    notifications: { type: 'json', defaultsTo: {} },// {request:{checker :{ "status": false,"template": ""}},approve:{}, reject:{}// 
    createdBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    updatedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
  },

  VerifyOTPAsync: async function (opts) {
    let { user, otp, transRefId, url, deviceId, ip } = opts;
    let otpObj = await OTP.find({ 'meta': transRefId, status: 0 }).limit(1).sort('id desc');
    otpObj = otpObj[0];
    if (!otp || !otpObj || crypto.decrypt(otpObj.value) !== otp || !OTP.isValidOTP(otpObj)) {
      pubsub.publish('PIN_OTP_FAILED', {
        user: user.id, phone: user.phone, client: user.client, lockEvent: url, type: constant.AUTH_METHOD.OTP, deviceId, ip, createdBy: { user, client: user.client }, transRefId
      });
      return { otp: otpObj, otpValue: otp, errorCode: 9073, errorMsg: 'Transaction OTP not match', status: 1 };
    } else if (moment().diff(moment(otpObj.expired), 'seconds') > 0) {
      await OTP.update({ 'meta': transRefId, status: 0 }, { status: -1 });
      return { otp: otpObj, otpValue: otp, errorCode: 9076, errorMsg: 'Transaction OTP expired', status: 1 };
    } else {
      await OTP.update({ 'meta': transRefId, status: 0 }, { status: 1 });
      return { otp: otpObj, otpValue: otp, errorCode: 0, errorMsg: '', status: 0 };
    }
  },
  validatePermission: async function (flowConfig, user, client, type) {
    let resultLog = {
      errorCode: 0,
      errorMessage: ''
    };
    if (!flowConfig || type || !user || !user.roles.includes(flowConfig[type].code)) {
      resultLog = respCode.ERR_PERMISSION;
    }
    return resultLog;
  },
  validatePIN: async function (requestTrail) {
    let { flowConfig, user, client, requestInput, type } = requestTrail;
    let resultLog = {
      errorCode: 0,
      errorMessage: ''
    };
    if (flowConfig && type && user && requestInput && requestInput.pin && (flowConfig[type] == constant.METHOD["2FA"] || flowConfig[type] == constant.METHOD["PIN"])) {
      resultLog = await Auth.VerifyPINAsync({ user: requestInput.dataObject.user, PIN: requestInput.pin, url: requestInput.dataObject.url, deviceId: requestInput.dataObject.deviceId, ip: requestInput.dataObject.ip });
    }
    return resultLog;

  },

  validateOTP: async function (requestTrail) {
    let { flowConfig, user, client, requestInput, type } = requestTrail;
    let verifyTransLog = respCode.ERR_OTP_INVALID;
    if (flowConfig && type && user && requestInput && requestInput.otp && (flowConfig[type] == constant.METHOD["2FA"] || flowConfig[type] == constant.METHOD["OTP"])) {
      verifyTransLog = await OTP.VerifyOTPAsync({ user: user, otp: requestInput.otp, url: requestInput.dataObject.url, deviceId: requestInput.dataObject.deviceId, ip: requestInput.dataObject.ip });
    }

    return verifyTransLog

  },
  createOTP: async function (requestTrail) {
    let { flowConfig, user, client, type, requestInput, request, reqInfo } = requestTrail;
    let resultLog = {
      errorCode: 0,
      errorMessage: 'Success',
      method: flowConfig.authentication[type].method
    }
    if (flowConfig && type && user && client && flowConfig.authentication && flowConfig.authentication[type] && (flowConfig.authentication[type].method == constant.METHOD["2FA"] || flowConfig.authentication[type].method == constant.METHOD["OTP"])) {
      resultLog.otp = await OTP.createOtpAsync({
        otp: auth.generateOtp(),
        type: OTP.TYPE.WORKFLOW,
        phone: user.phone,
        client: client,
        expired: moment().add(flowConfig.authentication[type].OTPExpiry, 'seconds').toDate(),
        deviceId: reqInfo.deviceId,
        meta: request.id
      });
    }
    if (resultLog.otp) {
      let valueSet = Object.assign({ request: request }, resultLog.otp);
      valueSet.value = crypto.decrypt(valueSet.value);
      Notification.pushTemplateToSingleUser({
        templateId: flowConfig.authentication[type].otpTemplate,
        data: valueSet,
        clientTargets: [request[type].client],
        user: request[type]
      }).then(result => {
      });
    } else {
      resultLog = {
        errorCode: respCode.ERR_GENERATE_OTP.err, errorMsg: respCode.ERR_GENERATE_OTP.message
      }
    }

    return resultLog;

  },
  pushNotification: function (requestTrail) {
    let { flow, flowConfig, action, request } = requestTrail;
    if (flowConfig.notifications && flowConfig.notifications[action]) {
      let notiConfig = flowConfig.notifications[action];
      Object.keys(notiConfig).forEach(key => {
        if (notiConfig[key] && notiConfig[key].status && request[key]) {
          Notification.pushTemplateToSingleUser({
            templateId: notiConfig[key].templateId,
            data: request,
            clientTargets: [request[key].client],
            user: request[key]
          }).then(result => {
          });
        }
      });

    }



  }


}








