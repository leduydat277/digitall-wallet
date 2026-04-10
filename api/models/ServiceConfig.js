/**
 * ServiceConfig.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

const moment = require('moment');

module.exports = {

  PERIODS_ACCEPTED: ['daily', 'weekly', 'monthly'],

  TRANS_AUTH_METHODS: {
    PIN: 'PIN',
    OTP: 'OTP',
    '2FA': '2FA',
    EOTP: 'EOTP',
    ATMOTP: 'ATMOTP',
    NONE: 'NONE',
    SOTP: 'SOTP',
    SIG: 'SIG',
  },
  triggerAction: ['history'],//history',

  cache: {},

  attributes: {
    offer: { type: 'string', required: true },//offerfactory id
    service: { type: 'string', required: true },//service id

    fees: { type: 'json', defaultsTo: [], columnType: 'array' },// array fee ids
    distributions: { type: 'json', defaultsTo: {} }, // {feeId: distributionId} - store distribution corresponding with each fee

    taxes: { type: 'json', columnType: 'array' },
    feesHaveTax: { type: 'json' },

    discounts: { type: 'json', defaultsTo: [], columnType: 'array' }, //array of discount id
    //deprecated
    //limitation: {type: 'json', required: true}, // {trans_limit: {currency: {minAmt, maxAmt}}, cum_limit: { currency: {pocket: {maxAmt, maxTrans, period}}}, vel_limit: {pocket, timeInterval}}

    /**
     * limit amount on each transaction
     * format: {currency: {min, max}}
     */
    limitInTransaction: { type: 'json', required: true }, // {currency: {min, max}} - limit amount on each transaction
    /**
     * limit amount on a period
     * format: {period: {currency: {min, max}} - period allowed: daily/weekly/monthly
     * period allowed: daily/weekly/monthly
     */
    limitInPeriod: { type: 'json', required: true }, // {period: {currency: {min, max}} - period allowed: daily/weekly/monthly
    /**
     * limit time interval to next transaction
     * value: timeInterval in second
     */
    limitInterval: { type: 'number', required: true, columnType: 'integer' }, // timeInterval in second - limit time interval to next transaction

    /**
     * desc: rule for user in verifying transaction: by OTP or TPIN. if OTP, how long will OTP be expired, how to send OTP to user (notification template)
     * format: {method: 'OTP/PIN/2FA/EOTP', otpReceiver: 'depositor/sender/receiver/beneficiary', otpTemplate: notificationTemplateId, OTPExpiry: integer_timeInSecond, resultTemplate: notificationTemplateId }
     * e.g with option OTP: {
     *     method: OTP, otpReceiver: 'sender', otpTemplate: 'EII41284YR23R9T', OTPExpiry: 60, resultTemplate: '8y3rh2r98rq2jrq'
     * }
     *
     * with option TPIN: {
     *     method: TPIN, resultTemplate: '8y3rh2r98rq2jrq'
     * }
     *
     * with option MPIN: {
     *     method: MPIN, resultTemplate: '8y3rh2r98rq2jrq'
     * }
     *
     * with option 2FA (SMS + MPIN): {
     *     method: OTP, otpReceiver: 'sender', otpTemplate: 'EII41284YR23R9T', OTPExpiry: 60, resultTemplate: '8y3rh2r98rq2jrq'
     * }
     *
     * with option EOTP: {
     *     method: EOTP, resultTemplate: ''
     * }
     *
     * with option SIG: {
     *     method: SIG, acceptedClockSkew (seconds), resultTemplate: ''
     * }
     */
    authentication: { type: 'json', required: true },

    /**
     * @description: setting notification will be sent to user when transaction finish
     * @value id of notification template
     */
    //resultNotification: { type: 'string', required: true },

    /**
     * desc: status of a service in a offer, if service on system is inactive, user can not enable this service in offer
     * value active:1/inactive:0, refer to STATUS_INT in constant.js
     */
    serviceState: { type: 'number', defaultsTo: 0, columnType: 'integer' },

    /**
    * @description:
   /**
   {sender:{status:true,temp:'8y3rh2r98rq2jrq'},receiver:{status:true,temp:'8y3rh2r98rq2jrq'},beneficiary:{status:true,temp:'8y3rh2r98rq2jrq'}}

    {sender:{status:true, isBusiness:true,pushTo:[owner:{status:true,template:'8y3rh2r98rq2jrq'},subUser:{status:true,template:'8y3rh2r98rq2jrq'}]},receiver:{status:true,pushTo:[owner:{status:true,template:'8y3rh2r98rq2jrq'},subUser:{status:true,template:'8y3rh2r98rq2jrq'}],beneficiary:{status:true,temp:'8y3rh2r98rq2jrq',depositor:{status:true,temp:'8y3rh2r98rq2jrq'}

    if isBusiness:false sender:{status:true,template:'8y3rh2r98rq2jrq'}
    if isBusiness:true,sender:{status:true, pushTo:[owner:{status:true,template:'8y3rh2r98rq2jrq'},subUser:{status:true,template:'8y3rh2r98rq2jrq'}]},receiver:{status:true,pushTo:[owner:{status:true,template:'8y3rh2r98rq2jrq'},subUser:{status:true,template:'8y3rh2r98rq2jrq'}]
    */
    notifications: { type: 'json', defaultsTo: {} }

  },

  /**
   * @description deprecated
   * @param services
   * @returns {{isValid: boolean, message: string}|{isValid: boolean}}
   */
  validateInputFields: (services) => {

    for (let i = 0; i < services.length; i++) {
      let service = services[i];
      service.fees = []
      if (!service.id) {
        return { isValid: false, message: 'Missing service id format' };
      }
      for (let item of service.listFee) {
        service.fees.push(item.id)
      }
      if (service.fees && (!Array.isArray(service.fees) || service.fees.filter(fee => typeof fee !== 'string').length > 0)) {
        return { isValid: false, message: 'Invalid fee id format' };
      }

      if (service.distributions && (service.distributions.constructor !== Object || Object.keys(service.distributions).filter(feeId => typeof service.distributions[feeId] !== 'string').length > 0)) {
        return { isValid: false, message: 'Invalid distributor id format' };
      }

      if (service.limitInTransaction) {
        if (service.limitInTransaction.constructor !== Object)
          return { isValid: false, message: 'Invalid limit in transaction format' };

        let currencies = Object.keys(service.limitInTransaction);
        for (let i = 0; i < currencies.length; i++) {
          let limit = service.limitInTransaction[currencies[i]];
          if (Number(limit.min) === NaN || Number(limit.max) === NaN || limit.max < 0 || limit.max < limit.min)
            return ({ isValid: false, message: 'Invalid limit in transaction limitation' });
        }
      }

      if (service.limitInPeriod) {
        if (service.limitInPeriod.constructor !== Object)
          return { isValid: false, message: 'Invalid limit in period format' };

        let periods = Object.keys(service.limitInPeriod);
        for (let i = 0; i < periods.length; i++) {
          let period = periods[i];
          //neu period truyen vao gia tri khong hop le thi xoa bo period do di
          if (ServiceConfig.PERIODS_ACCEPTED.indexOf(period) === -1) {
            delete service.limitInPeriod[period];
            continue;
          }

          //neu hop le thi check format
          let periodLimit = service.limitInPeriod[period];
          let currencies = Object.keys(periodLimit);
          for (let i = 0; i < currencies.length; i++) {
            let limit = periodLimit[currencies[i]];
            if (Number(limit.min) === NaN || Number(limit.max) === NaN || limit.max < 0 || limit.max < limit.min)
              return ({ isValid: false, message: 'Invalid limit in period limitation' });
          }
        }

      }

      if (service.limitInterval && !Number.isInteger(service.limitInterval)) {
        return ({ isValid: false, message: 'Invalid time interval limitation' });
      }
      if (!service.resultNotification) {
        return ({ isValid: false, message: 'Invalid result Notification' })
      }

    }

    return { isValid: true };
  },


  FeeCalculate: async function (transTrail) {
    let serviceConfig = await ServiceConfig.findOne({ offer: transTrail.outputMessage.OFFERID, service: transTrail.outputMessage.SERVICEID });
    transTrail.transStepLog[`${transTrail.transStep}`].feeCalculating = [];
    if (!serviceConfig) {
      let log = { offer: transTrail.outputMessage.OFFERID, service: transTrail.outputMessage.SERVICEID, serviceConfig: 'null', status: 1, errorCode: 9053, errorMsg: 'Can not access to service' }
      transTrail.transStepLog[`${transTrail.transStep}`].feeCalculating = log;
      transTrail.status = 'failed';
      transTrail.errorCode = log.errorCode;
      transTrail.errorMsg = log.errorMsg;
      return transTrail;
    }
    transTrail.amountCalculating = transTrail.amountCalculating || {
      startAmount: transTrail.outputMessage.AMOUNT,
      currency: transTrail.outputMessage.CURRENCY,
      feeCalculating: [], discountCalculating: [],
      distributionCalculating: {},
      endAmount: transTrail.outputMessage.AMOUNT,
      totalDebitFee: 0, totalCreditFee: 0,
      totalDebitDiscount: 0, totalCreditDiscount: 0,
      totalDebitTax: 0, totalCreditTax: 0
    }

    transTrail = await Fee.calculate(serviceConfig.fees, serviceConfig.distributions, transTrail);
    return transTrail;
  },

  DiscountCalculate: async (transTrail) => {
    let serviceConfig = await ServiceConfig.findOne({ offer: transTrail.outputMessage.OFFERID, service: transTrail.outputMessage.SERVICEID });
    transTrail.transStepLog[`${transTrail.transStep}`].discountCalculating = [];
    if (!serviceConfig) {
      let log = { offer: transTrail.outputMessage.OFFERID, service: transTrail.outputMessage.SERVICEID, serviceConfig: 'null', status: 1, errorCode: 9053, errorMsg: 'Can not access to service' }
      transTrail.transStepLog[`${transTrail.transStep}`].discountCalculating = log;
      transTrail.status = 'failed';
      transTrail.errorCode = log.errorCode;
      transTrail.errorMsg = log.errorMsg;
      return transTrail;
    }

    transTrail.amountCalculating = transTrail.amountCalculating || {
      startAmount: transTrail.outputMessage.AMOUNT,
      currency: transTrail.outputMessage.CURRENCY,
      feeCalculating: [], discountCalculating: [],
      distributionCalculating: {},
      endAmount: transTrail.outputMessage.AMOUNT,
      totalDebitFee: 0, totalCreditFee: 0,
      totalDebitDiscount: 0, totalCreditDiscount: 0,
      totalDebitTax: 0, totalCreditTax: 0
    }

    transTrail = await Discount.calculate(serviceConfig.discounts ? serviceConfig.discounts : [], transTrail);
    return transTrail;
  },

  DistributionCalculate: (transTrail) => {
    return transTrail;
  },

  TaxCalculate: async (transTrail) => {
    let serviceConfig = await ServiceConfig.findOne({ offer: transTrail.outputMessage.OFFERID, service: transTrail.outputMessage.SERVICEID });
    transTrail.transStepLog[`${transTrail.transStep}`].taxCalculating = [];
    if (!serviceConfig) {
      let log = { offer: transTrail.outputMessage.OFFERID, service: transTrail.outputMessage.SERVICEID, serviceConfig: 'null', status: 1, errorCode: 9053, errorMsg: 'Can not access to service' }
      transTrail.transStepLog[`${transTrail.transStep}`].taxCalculating = log;
      transTrail.status = 'failed';
      transTrail.errorCode = log.errorCode;
      transTrail.errorMsg = log.errorMsg;
      return transTrail;
    }

    transTrail.amountCalculating = transTrail.amountCalculating || {
      startAmount: transTrail.outputMessage.AMOUNT,
      currency: transTrail.outputMessage.CURRENCY,
      feeCalculating: [], discountCalculating: [],
      distributionCalculating: {}, taxCalculating: [],
      endAmount: transTrail.outputMessage.AMOUNT,
      totalDebitFee: 0, totalCreditFee: 0,
      totalDebitDiscount: 0, totalCreditDiscount: 0,
      totalDebitTax: 0, totalCreditTax: 0
    }

    transTrail = await Tax.calculate(serviceConfig.taxes || [], serviceConfig.feesHaveTax || {}, transTrail);
    return transTrail;
  },

  pushNotification: async function (serviceConfig, transaction) {
    let arr = []
    let pushTo = []
    if (serviceConfig && serviceConfig.notifications) {
      Object.keys(serviceConfig.notifications).forEach(key => {
        arr.push({ name: key, value: serviceConfig.notifications[key] })
      })
      for (let item of arr) {
        let status = (item.value) ? item.value.status : ''
        if (status) {
          if (item.name === 'sender') {
            if (item.value.isBusiness) {
              if (item.value && item.value.template && item.value.template.owner) {
                pushTo.push({ user: transaction.sender, template: item.value.template.owner })
              }
              if (item.value.template && item.value.template.user && transaction.processedBy.id !== transaction.sender.id) {
                pushTo.push({ user: transaction.processedBy, template: item.value.template.user })
              }
            } else {
              pushTo.push({ user: transaction.sender, template: item.value.template.user })
            }
          }
          if (item.name === 'receiver') {
            if (item.value.isBusiness) {
              if (item.value.template && item.value.template.owner) {
                pushTo.push({ user: transaction.receiver, template: item.value.template.owner })
              }
              if (item.value.template && item.value.template.user && transaction.processedBy.id !== transaction.receiver.id) {
                pushTo.push({ user: transaction.processedBy, template: item.value.template.user })
              }
            } else {
              pushTo.push({ user: transaction.receiver, template: item.value.template.user })
            }
          }
          if (item.name === 'beneficiary') {
            pushTo.push({ user: transaction.beneficiary, template: item.value.template.user })
          }
          if (item.name === 'depositor') {
            pushTo.push({ user: transaction.depositor, template: item.value.template.user })
          }

        }
      }
      for (let item of pushTo) {
        // let temp = await Notification.findOne({ where: { id: item.template } })
        let temps = await Notification.find({ id: item.template }).limit(1);
        let temp = temps[0] ? temps[0] : '';
        if (temp && temp.action == 'transaction') {
          let push = await Notification.pushTemplateToSingleUser({ templateId: item.template, user: item.user, data: transaction })
        } else {
          console.log('template notification not right')
        }
      }
    }
  },


  validateTxtSig: async function (opts) {
    let { transaction, user, signature, deviceId, acceptedClockSkew = 0 } = opts;
    let device = await Device.findOne({ where: { deviceId }, select: ['user', 'status'] });
    if (!device.user.privateKey) {
      return { errorCode: 9077, errorMsg: 'Passkey has been unavailable', status: 1 };
    }

    try {
      let rawSigStr = crypto.privateDecrypt(Buffer.from(signature, 'base64'), device.user.privateKey, 'RSA_PKCS1_PADDING');
      let rawSig = JSON.parse(rawSigStr);
      if (rawSig.amount !== transaction.outputMessage.AMOUNT || rawSig.transRefId !== transaction.id || rawSig.deviceId !== deviceId || rawSig.phone !== user.phone) {
        return { errorCode: 9077, errorMsg: 'Signature is incorrect [E001]', status: 1 };
      }

      //validate timestamp
      if (moment().diff(moment(rawSig.timestamp), 'seconds') > acceptedClockSkew) {
        return { errorCode: 9077, errorMsg: 'Signature is incorrect [E002]', status: 1 };
      }
      return { errorCode: 0, errorMsg: 'Signature is correct', status: 0, signature };
    } catch (e) {
      return { errorCode: 9077, errorMsg: 'Signature is incorrect [E500]', status: 1 };
    }
  }


};
