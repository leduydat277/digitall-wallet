const { isNull } = require("lodash");
const { urlencoded } = require("express");
const { options } = require("svg-captcha");

/**
 * LoyaltyController.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */
let self = module.exports = {

  attributes: {
    code: { type: 'string', required: true },
    name: { type: 'string', required: true },
    phone: { type: 'string', required: true },
    offer: { type: 'string', required: true },
    status: { type: 'string', required: true },
    state: { type: 'string', required: true },
    globalStatus: { type: 'string', required: true },
  },

  findVoucher: async (options) => {
    try {
      let { voucherCode } = options
      if (!voucherCode) {
        return respCode.INVALID_PARAMS
      }
      let result = await self.doRequest('GET', { voucherCode: voucherCode }, Config.data.LOYALTY_CONFIG.subConfigs.URL_FIND_VOUCHER.value)
      return result;
    } catch (err) {
      log.logFile('LoyaltyController', 'findVoucher', err.stack);
      return (respCode.INTERNAL_SERVER_ERROR);
    }
  },

  voucherDetail: async (options) => {
    try {
      let { voucherId, user } = options
      if (!voucherId || !user) {
        return respCode.INVALID_PARAMS
      }
      let result = await Loyalty.doRequest('GET', { voucherId, customerRefId: user.id }, Config.data.LOYALTY_CONFIG.subConfigs.URL_VOUCHER_DETAIL.value)
      return result;
    } catch (err) {
      log.logFile('LoyaltyController', 'voucherDetail', err.stack);
      return (respCode.INTERNAL_SERVER_ERROR);
    }
  },
  checkVoucher: async (options) => {
    try {
      let { voucherId, user } = options
      if (!voucherId || !user) {
        return respCode.INVALID_PARAMS
      }
      let result = await Loyalty.doRequest('GET', { voucherId, customerRefId: user.id }, Config.data.LOYALTY_CONFIG.subConfigs.URL_CHECK_VOUCHER.value)
      return result;
    } catch (err) {
      log.logFile('LoyaltyController', 'checkVoucher', err.stack);
      return (respCode.INTERNAL_SERVER_ERROR);

    }
  },


  verifyVoucher: async (options) => {
    try {
      let { voucherCode, amount, merchantId, shopId, serviceId, customerId } = options
      if (!voucherCode || !merchantId || !shopId) {
        return respCode.INVALID_PARAMS
      }
      let result = await Loyalty.doRequest('POST', { voucherId: voucherCode, partnerCustomerId: customerId, partnerTransactionAmount: amount, partnerMerchantId: merchantId, partnerShopId: shopId, partnerServiceId: serviceId }, Config.data.LOYALTY_CONFIG.subConfigs.URL_VERIFY_VOUCHER.value)
      return result;
    } catch (err) {
      log.logFile('LoyaltyController', 'verifyVoucher', err.stack);
      return (respCode.INTERNAL_SERVER_ERROR);

    }
  },

  listProvince: async (options) => {
    try {
      let result = await Loyalty.doRequest('GET', {}, Config.data.LOYALTY_CONFIG.subConfigs.URL_GET_PROVINCE.value)
      return result;
    } catch (err) {
      log.logFile('LoyaltyController', 'listProvince', err.stack);
      return (respCode.INTERNAL_SERVER_ERROR);
    }
  },



  doRequest: async (method, param, url, language) => {
    try {
      let option = {
        method: method,
        url: Config.data.LOYALTY_CONFIG.subConfigs.URL.value + url,
        form: param,
        qs: param,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'apiKey': Config.data.LOYALTY_CONFIG.subConfigs.APIKEY.value,
          'appId': Config.data.LOYALTY_CONFIG.subConfigs.APPID.value,
          'Accept-Language': language ? language : constant.DEFAULT_LANGUAGE,
        },
      }
      let result = await restApi.doRequest(option);
      result = Config.data.LOYALTY_CONFIG && Config.data.LOYALTY_CONFIG.subConfigs.FORMAT_RESPONSE ? common.mapExternalFields(result, Config.data.LOYALTY_CONFIG.subConfigs.FORMAT_RESPONSE.value) : result;
      if ((result.err != null && result.err != undefined) && Config.data.LOYALTY_CONFIG && Config.data.LOYALTY_CONFIG.subConfigs.MAPPING_CODE && Config.data.LOYALTY_CONFIG.subConfigs.MAPPING_CODE.value[result.err]) {
        result = common.mappingError(result, Config.data.LOYALTY_CONFIG.subConfigs.MAPPING_CODE.value[result.err]);
      }
      return (result);

    } catch (err) {
      log.logFile('loyalty', 'call loyalty', 'Response !!!', { method, param, err: err.stack })
      return (respCode.ERR_CONNECT_LOYALTY);
    }


  },

  request: (params) => {
    let method = params.method;
    let url = params.url;
    if (!method || !url) return respCode.INVALID_PARAMS;

    return Loyalty.doRequest(method, params, url)
  }


};

