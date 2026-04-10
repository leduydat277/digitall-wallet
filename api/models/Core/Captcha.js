/**
 * Core/Captcha.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */
const SVGCaptcha = require('svg-captcha');
const moment = require('moment');

module.exports = {

  attributes: {
    deviceId: { type: 'string', required: true },
    value: { type: 'string', required: true },
    type: { type: 'string', required: true },//login/...
    expiredAt: { type: 'ref', columnType: 'datetime', required: true }
  },
  //dev01 edit in 07/11
  createCaptcha: async (opts) => {
    // return new Promise((resolve, reject) => {
    try {
      let { deviceId, type } = opts;

      let valueToCreate = {
        expiredAt: moment().add(Config.data.TOKEN_EXPIRY.subConfigs.TOKEN_EXPIRY_TEMP.value, Config.data.TOKEN_EXPIRY.subConfigs.UNIT.value).toDate(),
        deviceId, type
      }
      let result = {}
      if (sails.config.environment !== constant.ENV.PRO &&
        Config.data?.OTP_SETTING?.subConfigs?.OTP_default?.value) {
        valueToCreate.value = Config.data.OTP_SETTING.subConfigs.OTP_default.value
        result.captcha = SVGCaptcha(Config.data.OTP_SETTING.subConfigs.OTP_default.value, { color: true, background: '#cc9966' });
      } else {
        let captcha = SVGCaptcha.create({ size: 6, noise: 2, color: true, background: '#cc9966', ignoreChars: '0o1i' });
        valueToCreate.value = captcha.text.toLowerCase() ? captcha.text.toLowerCase() : captcha.text
        result.captcha = captcha.data
      }


      let data = await Captcha.create(valueToCreate);
      result.captchaId = data.id

      return result;
    } catch (err) {
      log.logFile('Captcha', 'createCaptcha', 'error', err.stack);
      return {}
    }
    //})
  }
};

