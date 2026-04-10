/**
 * TransValidation.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

const moment = require('moment');
const apm = require('../../apmHelper');
const ObjectId = require('mongodb').ObjectId;

module.exports = {
  PUBLIC_FIELDS: ['service', 'validateFunc', 'validateFields', 'order', 'status', 'errorCode', 'errorMsg'],
  attributes: {
    /**
     * serviceId, refer to Service associated with
     */
    service: { type: 'string', required: true },
    validateFunc: { type: 'string', required: true },
    validateFields: { type: 'string', required: true },

    order: { type: 'number', defaultsTo: 0, columnType: 'integer' },

    status: { type: 'number', defaultsTo: 1, columnType: 'integer' },

    errorCode: { type: 'number', defaultsTo: 403, columnType: 'integer' },
    errorMsg: { type: 'string', defaultsTo: 'Value is incorrect' }
  },

  validateTransaction: async function (transTrail) {
    let serviceId = transTrail.outputMessage.SERVICEID;

    //db
    let span = apm.startSpan('Find Validations', 'Validate Transaction');
    let transConfigs = await TransValidation.find({ where: { service: serviceId, status: 1 }, select: TransValidation.PUBLIC_FIELDS });
    if (span) span.end();

    if (transTrail.outputMessage.SENDERID) {
      transConfigs.push({
        "service": serviceId, "order": 30, "validateFunc": "validateSenderPocketBalance", "validateFields": "SENDERID", "errorCode": 9054, "errorMsg": "Sender  pocket balance is invalid or pocket was locked", "status": 1
      })
    }

    if (transTrail.outputMessage.RECEIVERID) {
      transConfigs.push({
        "service": serviceId, "order": 31, "validateFunc": "validateReceiverPocketBalance", "validateFields": "RECEIVERID", "errorCode": 9055, "errorMsg": "Receiver pocket balance is invalid or pocket was locked", "status": 1,
      })
    }
    //cache
    transConfigs.sort(function (a, b) { return a.order - b.order });

    transTrail.transStepLog[`${transTrail.transStep}`].validateTransaction = [];
    for (let i = 0; i < transConfigs.length; i++) {
      let funcName = transConfigs[i].validateFunc;
      let funcFields = transConfigs[i].validateFields.split(':');

      let validatingFields = {};
      funcFields.forEach(fieldName => {
        // validatingFields[fieldName] = transTrail.outputMessage.TRANSBODY[fieldName] || transTrail.outputMessage[fieldName];//error in transvalidation of steam transaction => use this in biller validation
        validatingFields[fieldName] = transTrail.outputMessage[fieldName] !== null && transTrail.outputMessage[fieldName] !== undefined ? transTrail.outputMessage[fieldName] : transTrail.outputMessage.TRANSBODY[fieldName];//error amount in validation amount in range of steam transaction
      });

      let span = apm.startSpan(funcName, 'Validate Transaction');
      let resultLog = VALIDATIONS[funcName] ? await VALIDATIONS[funcName](validatingFields) : { status: 1 };
      if (span) span.end();
      // console.log('fund', funcName);

      let validatingResultLog = Object.assign({}, transConfigs[i], resultLog, { status: resultLog.status, errorMsg: resultLog.status === 0 ? 'Success' : transConfigs[i].errorMsg });
      transTrail.transStepLog[`${transTrail.transStep}`].validateTransaction.push(validatingResultLog);

      if (validatingResultLog.status !== 0) {
        transTrail = await TransactionTrail.updateOne({ id: transTrail.id }, {
          status: Transaction.STATUS.FAILED,
          transStepLog: transTrail.transStepLog,
          errorCode: validatingResultLog.errorCode, errorMsg: validatingResultLog.errorMsg
        });
        return transTrail;
      }
    }



    return transTrail;
  },

  /****
        * @author  Dev02
        * @function: validateTransactionBasic
        * @creator  :Dev02: init function(03/07/2020)
     */

  validateTransactionBasic: async function (transTrail) {
    let serviceId = transTrail.outputMessage.SERVICEID;

    //db
    let span = apm.startSpan('Find Validations', 'Validate Transaction');
    let transConfigs = await TransValidation.find({ where: { service: serviceId, status: 1 }, select: TransValidation.PUBLIC_FIELDS });
    if (span) span.end();

    transConfigs.sort(function (a, b) { return a.order - b.order });

    transTrail.transStepLog[`${transTrail.transStep}`].validateTransaction = [];
    for (let i = 0; i < transConfigs.length; i++) {
      let funcName = transConfigs[i].validateFunc;
      let funcFields = transConfigs[i].validateFields.split(':');

      let validatingFields = {};
      funcFields.forEach(fieldName => {
        validatingFields[fieldName] = transTrail.outputMessage[fieldName] !== null && transTrail.outputMessage[fieldName] !== undefined ? transTrail.outputMessage[fieldName] : transTrail.outputMessage.TRANSBODY[fieldName];//error amount in validation amount in range of steam transaction
      });

      let span = apm.startSpan(funcName, 'Validate Transaction');
      let resultLog = VALIDATIONS[funcName] ? await VALIDATIONS[funcName](validatingFields) : { status: 1 };
      if (span) span.end();
      // console.log('fund', funcName);

      let validatingResultLog = Object.assign({}, transConfigs[i], resultLog, { status: resultLog.status, errorMsg: resultLog.status === 0 ? 'Success' : transConfigs[i].errorMsg });
      transTrail.transStepLog[`${transTrail.transStep}`].validateTransaction.push(validatingResultLog);

      if (validatingResultLog.status !== 0) {
        transTrail.status = Transaction.STATUS.FAILED;
        transTrail.transStepLog = transTrail.transStepLog;
        transTrail.errorCode = validatingResultLog.errorCode;
        transTrail.errorMsg = validatingResultLog.errorMsg;
        return transTrail;
      }
    }

    return transTrail;
  },

  getValidations: function () {
    return VALIDATIONS;
  },


};



let VALIDATIONS = {

  /**
   * @description validate sender is user makes request or not
   * @returns {Promise<void>}
   */
  validateSenderIsUser: async function (validatingFields) {
    let { USERID, CLIENT, SENDERPHONE, SENDERCLIENT } = validatingFields;

    let userObject = await sails.models[SENDERCLIENT].findOne({ id: USERID, status: constant.STATUS.ACTIVE });
    if (!userObject) {
      return { sender: 'null', fieldValue: validatingFields, status: 1 }
    }
    let resultLog = { sender: { id: userObject.id, phone: userObject.phone, owner: userObject.owner }, fieldValue: validatingFields, status: 0 };
    if (SENDERCLIENT === 'agent' || SENDERCLIENT === 'merchant') {
      let senderPhoneToCheck = userObject.owner && userObject.owner.phone ? userObject.owner.phone : userObject.phone;
      resultLog.status = senderPhoneToCheck !== SENDERPHONE ? 1 : resultLog.status;
    } else {
      resultLog.status = userObject.phone !== SENDERPHONE ? 1 : resultLog.status;
    }

    return resultLog;

  },

  /**
   * @description validate sender is user makes request or not
   * @returns {Promise<void>}
   */
  validateSenderAndUserAreTheSame: async function (validatingFields) {
    let { USERID, CLIENT, SENDERPHONE, SENDERCLIENT } = validatingFields;

    let userObject = await sails.models[SENDERCLIENT].findOne({ phone: SENDERPHONE, status: constant.STATUS.ACTIVE });
    if (!userObject) {
      return { sender: 'null', fieldValue: validatingFields, status: 1 }
    }
    let resultLog = { sender: { id: userObject.id, phone: userObject.phone, owner: userObject.owner }, fieldValue: validatingFields, status: 0 };
    if (SENDERCLIENT === 'agent' || SENDERCLIENT === 'merchant') {
      let senderUserId = userObject.owner ? userObject.owner.id : userObject.id;
      resultLog.status = senderUserId !== USERID ? 1 : resultLog.status;
    } else {
      resultLog.status = userObject.id !== USERID ? 1 : resultLog.status;
    }

    return resultLog;

  },

  /**
   * @description validate receiver is user makes request or not
   * @returns {Promise<void>}
   */
  validateReceiverIsUser: async function (validatingFields) {
    let { USERID, CLIENT, RECEIVERPHONE, RECEIVERCLIENT } = validatingFields;

    let userObject = await sails.models[RECEIVERCLIENT].findOne({ id: USERID, status: constant.STATUS.ACTIVE });
    if (!userObject) {
      return { sender: 'null', fieldValue: validatingFields, status: 1 }
    }
    let resultLog = { sender: { id: userObject.id, phone: userObject.phone, owner: userObject.owner }, fieldValue: validatingFields, status: 0 };
    if (RECEIVERCLIENT === 'agent' || RECEIVERCLIENT === 'merchant') {
      let receiverPhoneToCheck = userObject.owner && userObject.owner.phone ? userObject.owner.phone : userObject.phone;
      resultLog.status = receiverPhoneToCheck !== RECEIVERPHONE ? 1 : resultLog.status;
    } else {
      resultLog.status = userObject.phone !== RECEIVERPHONE ? 1 : resultLog.status;
    }

    return resultLog;
  },

  /**
   * @description validate sender is user makes request or not
   * @returns {Promise<void>}
   */
  validateReceiverAndUserAreTheSame: async function (validatingFields) {
    let { USERID, CLIENT, RECEIVERPHONE, RECEIVERCLIENT } = validatingFields;

    let userObject = await sails.models[RECEIVERCLIENT].findOne({ phone: RECEIVERPHONE, status: constant.STATUS.ACTIVE });
    if (!userObject) {
      return { receiver: 'null', fieldValue: validatingFields, status: 1 }
    }
    let resultLog = { sender: { id: userObject.id, phone: userObject.phone, owner: userObject.owner }, fieldValue: validatingFields, status: 0 };
    if (RECEIVERCLIENT === 'agent' || RECEIVERCLIENT === 'merchant') {
      let receiverUserId = userObject.owner ? userObject.owner.id : userObject.id;
      resultLog.status = receiverUserId !== USERID ? 1 : resultLog.status;
    } else {
      resultLog.status = userObject.id !== USERID ? 1 : resultLog.status;
    }

    return resultLog;

  },

  validateReceiverIsNotSender: async function (validatingFields) {
    let { SENDERPHONE, SENDERCLIENT, RECEIVERPHONE, RECEIVERCLIENT } = validatingFields;

    if (SENDERPHONE == RECEIVERPHONE && SENDERCLIENT == RECEIVERCLIENT) {
      return { fieldValue: validatingFields, status: 1 }
    }

    return { fieldValue: validatingFields, status: 0 }
  },

  /****
   * @author  Dev01
   * @function: validateReceiverIsMerchant
   * @creator  :Dev01: init function
   * @editor1  :Dev02: fixed find receiver phone by phone(16/08/2020)


   */
  validateReceiverIsMerchant: async function (validatingFields) {
    let { RECEIVERPHONE, RECEIVERCLIENT } = validatingFields;

    let userObject = await sails.models[RECEIVERCLIENT].findOne({ phone: RECEIVERPHONE, status: constant.STATUS.ACTIVE });
    if (!userObject) {
      return { merchant: 'null', fieldValue: validatingFields, status: 1 }
    }
    let resultLog = { merchant: { id: userObject.id, phone: userObject.phone, owner: userObject.owner }, fieldValue: validatingFields, status: 0 };
    if (RECEIVERCLIENT !== 'merchant' || userObject.isSubMerchant) {
      resultLog.status = 1;
    }

    return resultLog;
  },

  validateSenderIsAgent: async function (validatingFields) {
    let { SENDERPHONE, SENDERCLIENT } = validatingFields;

    let userObject = await sails.models[SENDERCLIENT].findOne({ id: SENDERPHONE, status: constant.STATUS.ACTIVE });
    if (!userObject) {
      return { agent: 'null', fieldValue: validatingFields, status: 1 }
    }
    let resultLog = { agent: { id: userObject.id, phone: userObject.phone, owner: userObject.owner }, fieldValue: validatingFields, status: 0 };
    if (SENDERCLIENT !== 'agent' || userObject.owner) {
      resultLog.status = 1;
    }

    return resultLog;
  },

  validateReceiverIsAgent: async function (validatingFields) {
    let { RECEIVERPHONE, RECEIVERCLIENT } = validatingFields;

    let userObject = await sails.models[RECEIVERCLIENT].findOne({ id: RECEIVERPHONE, status: constant.STATUS.ACTIVE });
    if (!userObject) {
      return { agent: 'null', fieldValue: validatingFields, status: 1 }
    }

    let resultLog = { agent: { id: userObject.id, phone: userObject.phone, owner: userObject.owner }, fieldValue: validatingFields, status: 0 };
    if (RECEIVERCLIENT !== 'agent' || userObject.owner) {
      resultLog.status = 1;
    }

    return resultLog;
  },

  validateCurrency: async function (validatingFields) {
    let { CURRENCY } = validatingFields;
    //db
    let acceptedCurrency = await Currency.findOne({ code: CURRENCY, status: constant.STATUS_INT.ACTIVE });
    //cache

    if (!acceptedCurrency) {
      return { currency: 'null', fieldValue: validatingFields, status: 1 }
    }

    return { currency: { id: acceptedCurrency.id, name: acceptedCurrency.name }, fieldValue: validatingFields, status: 0 };
  },
  

  validateServiceInOffer: async function (validatingFields) {
    let { OFFERID, SERVICEID } = validatingFields;

    //db
    let offer = await OfferFactory.findOne({ id: OFFERID, status: 1 });
    let service = await Service.findOne({ id: SERVICEID, status: 1 });
    let serviceConfig = await ServiceConfig.findOne({ offer: OFFERID, service: SERVICEID });
    //cache

    if (!offer || offer.services.indexOf(SERVICEID) === -1 || !service || service.status !== constant.STATUS_INT.ACTIVE || !serviceConfig || serviceConfig.serviceState != constant.STATUS_INT.ACTIVE) {
      //error
      return {
        offer: !offer ? null : { id: offer.id, name: offer.name },
        service: !service ? null : { id: service.id, name: service.name },
        serviceConfig: !serviceConfig ? null : { id: serviceConfig.id, serviceState: serviceConfig.serviceState },
        fieldValue: validatingFields, status: 1
      }
    }

    return { offer: { id: offer.id, name: offer.name }, service: { id: service.id, name: service.name }, serviceConfig: { id: serviceConfig.id, serviceState: serviceConfig.serviceState }, fieldValue: validatingFields, status: 0 }
  },

  validateSenderPocketStatus: async function (validatingFields) {
    let { SENDERID } = validatingFields;

    let pocket = await Pocket.findOne({ id: SENDERID, status: Pocket.STATUS.ACTIVE });

    let errorLog = { pocket: !!pocket ? { id: pocket.id, user: pocket.user, client: pocket.client, status: pocket.status } : null, fieldValue: validatingFields, status: pocket ? 0 : 1 };
    return errorLog;
  },

  validateSenderPocketChecksum: async function (validatingFields) {
    let { SENDERID } = validatingFields;

    let pocket = await Pocket.findOne({ id: SENDERID, status: Pocket.STATUS.ACTIVE });

    let errorLog = { pocket: !!pocket ? { id: pocket.id, user: pocket.user, client: pocket.client, checksum: pocket.checksum, status: pocket.status } : null, fieldValue: validatingFields, status: pocket ? 0 : 1 };
    try {
      if (!Pocket.isValidPocket(pocket)) {
        errorLog.status = 1;
        errorLog.pocket.status = Pocket.STATUS.LOCKED
        await Pocket.getDatastore().manager.collection(Pocket.tableName).updateOne({ _id: ObjectId(pocket.id) }, { $set: { status: Pocket.STATUS.LOCKED, updatedAt: new Date() } })

      }
    } catch (e) {
      errorLog.status = 1
    }

    return errorLog;
  },

  validateSenderPocketBalance: async function (validatingFields) {
    let { SENDERID } = validatingFields;

    let pocket = await Pocket.findOne({ id: SENDERID });

    let errorLog = { pocket: !!pocket ? { id: pocket.id, user: pocket.user, client: pocket.client, checksum: pocket.checksum, status: pocket.status } : null, fieldValue: validatingFields, status: pocket ? 0 : 1 };
    try {
      if (pocket.status !== Pocket.STATUS.ACTIVE)
        errorLog.status = 1;
      else if (!Pocket.isValidPocket(pocket)) {
        errorLog.status = 1;
        errorLog.pocket.status = Pocket.STATUS.LOCKED;
        await Pocket.getDatastore().manager.collection(Pocket.tableName).updateOne({ _id: ObjectId(pocket.id) }, { $set: { status: Pocket.STATUS.LOCKED, updatedAt: new Date() } })
      }
    } catch (e) {
      errorLog.status = 1
    }

    return errorLog;
  },

  validateReceiverPocketStatus: async function (validatingFields) {
    let { RECEIVERID } = validatingFields;

    let pocket = await Pocket.findOne({ id: RECEIVERID, status: Pocket.STATUS.ACTIVE });

    let errorLog = { pocket: !!pocket ? { id: pocket.id, user: pocket.user, client: pocket.client, status: pocket.status } : null, fieldValue: validatingFields, status: pocket ? 0 : 1 };
    return errorLog;
  },

  validateReceiverPocketChecksum: async function (validatingFields) {
    let { RECEIVERID } = validatingFields;

    let pocket = await Pocket.findOne({ id: RECEIVERID, status: Pocket.STATUS.ACTIVE });

    let errorLog = { pocket: !!pocket ? { id: pocket.id, user: pocket.user, client: pocket.client, checksum: pocket.checksum, status: pocket.status } : null, fieldValue: validatingFields, status: 0 };
    try {
      if (!Pocket.isValidPocket(pocket)) {
        errorLog.status = 1;
        errorLog.pocket.status = Pocket.STATUS.LOCKED;
        await Pocket.getDatastore().manager.collection(Pocket.tableName).updateOne({ _id: ObjectId(pocket.id) }, { $set: { status: Pocket.STATUS.LOCKED, updatedAt: new Date() } })
      }
    } catch (e) {
      errorLog.status = 1
    }

    return errorLog;
  },

  validateReceiverPocketBalance: async function (validatingFields) {
    let { RECEIVERID } = validatingFields;

    let pocket = await Pocket.findOne({ id: RECEIVERID, status: Pocket.STATUS.ACTIVE });

    let errorLog = { pocket: !!pocket ? { user: pocket.user, client: pocket.client, checksum: pocket.checksum, status: pocket.status } : null, fieldValue: validatingFields, status: 0 };
    try {
      if (!Pocket.isValidPocket(pocket)) {
        errorLog.status = 1;
        errorLog.pocket.status = Pocket.STATUS.LOCKED;
        await Pocket.getDatastore().manager.collection(Pocket.tableName).updateOne({ _id: ObjectId(pocket.id) }, { $set: { status: Pocket.STATUS.LOCKED, updatedAt: new Date() } })
      }
    } catch (e) {
      errorLog.status = 1
    }

    return errorLog;
  },

  validateBiller: async function (validatingFields) {
    let { SERVICEID } = validatingFields;

    let service = await Service.findOne({ id: SERVICEID });
    if (!!service.actionParams && !!service.actionParams.billerId) {
      let biller = await Biller.findOne({ id: service.actionParams.billerId, status: constant.STATUS.ACTIVE });
      if (biller) {
        return { biller: common.filterPublicFields('biller', biller, false, 'TRANSACTION_FIELDS'), fieldValue: validatingFields, status: 0 }
      }
    }

    return { biller: null, fieldValue: validatingFields, status: 1 }
  },

  validateServiceAction: async function (validatingFields) {
    let { SERVICEID } = validatingFields;

    let service = await Service.findOne({ id: SERVICEID });
    if (!!service && [Service.ACTIONS.REQBANK, Service.ACTIONS.LINKBANKACC, Service.ACTIONS.REQBILLER, Service.ACTIONS.REQTELCO].indexOf(service.action) != -1) {
      let biller = await Biller.findOne({ id: (service.actionParams || {}).billerId, status: constant.STATUS.ACTIVE });
      if (biller) {
        return { service: { action: service.action, actionParams: service.actionParams }, biller: { id: biller.id, name: biller.name, type: biller.type, status: biller.status }, fieldValue: validatingFields, status: 0 }
      } else return { service: { action: service.action, actionParams: service.actionParams }, biller: null, fieldValue: validatingFields, status: 1 }
    }

    return { service: !service ? null : { action: service.action, actionParams: service.actionParams }, fieldValue: validatingFields, status: !service ? 1 : 0 }
  },

  /**
   * @description validate biller settlement
   * @param validatingFields
   * @returns {Promise<{biller: string, fieldValue: *, status: number}|{biller: ({}|Array), fieldValue: *, status: number}>}
   */
  validateSenderBillerAccount: async function (validatingFields) {
    let { SENDERPHONE, SENDERCLIENT, BILLERID } = validatingFields;

    let biller = await Biller.findOne({ id: BILLERID, status: constant.STATUS.ACTIVE });
    if (!!biller && biller.phone == SENDERPHONE && SENDERCLIENT == 'biller') {
      return { biller: { id: biller.id, name: biller.name, phone: biller.phone, status: biller.status }, fieldValue: validatingFields, status: 0 }
    }

    return { biller: !!biller ? { id: biller.id, name: biller.name, phone: biller.phone, status: biller.status } : null, fieldValue: validatingFields, status: 1 }
  },

  /**
   * replace validateSenderBillerAccount
   * @param validatingFields
   * @returns {Promise<{biller: *, fieldValue: *, status: number}|{biller: ({}|Array), fieldValue: *, status: number}>}
   */
  validateSettledBiller: async function (validatingFields) {
    let { SENDERPHONE, SENDERCLIENT, BILLERID } = validatingFields;

    let biller = await Biller.findOne({ id: BILLERID, status: constant.STATUS.ACTIVE });
    if (!!biller && biller.phone == SENDERPHONE && SENDERCLIENT == 'biller') {
      return { biller: { id: biller.id, name: biller.name, phone: biller.phone, status: biller.status }, fieldValue: validatingFields, status: 0 }
    }

    return { biller: !!biller ? { id: biller.id, name: biller.name, phone: biller.phone, status: biller.status } : null, fieldValue: validatingFields, status: 1 }
  },

  validateSettledAggregator: async function (validatingFields) {
    let { SENDERPHONE, SENDERCLIENT, AGGREGATORID } = validatingFields;

    let aggregator = await Aggregator.findOne({ where: { id: AGGREGATORID, status: constant.STATUS.ACTIVE }, select: ['status', 'phone'] });
    if (!!aggregator && aggregator.phone == SENDERPHONE && SENDERCLIENT == 'aggregator') {
      return { aggregator: aggregator || 'null', fieldValue: validatingFields, status: 0 }
    }

    return { aggregator: aggregator || 'null', fieldValue: validatingFields, status: 1 }
  },

  validateTransactionMinAmount: async function (validatingFields) {
    let { OFFERID, SERVICEID, AMOUNT, CURRENCY } = validatingFields;
    let serviceConfig = await ServiceConfig.findOne({ offer: OFFERID, service: SERVICEID });

    let resultLog = {};
    if (!serviceConfig)
      resultLog = { serviceConfig: null, fieldValue: validatingFields, status: 1 };
    else {
      resultLog = {
        serviceConfig: {
          offer: OFFERID,
          service: SERVICEID,
          limitInTransaction: serviceConfig.limitInTransaction,
          updatedAt: serviceConfig.updatedAt
        }, fieldValue: validatingFields, status: 0
      };
      if (serviceConfig.limitInTransaction[CURRENCY] && Number(serviceConfig.limitInTransaction[CURRENCY].min) !== NaN && AMOUNT < serviceConfig.limitInTransaction[CURRENCY].min) {
        resultLog.status = 1;
      }
    }
    return resultLog;
  },

  validateTransactionMaxAmount: async function (validatingFields) {
    let { OFFERID, SERVICEID, AMOUNT, CURRENCY } = validatingFields;

    //db
    let serviceConfig = await ServiceConfig.findOne({ offer: OFFERID, service: SERVICEID });
    //cache
    // let serviceConfig = ServiceConfig.cache[OFFERID][SERVICEID];

    let resultLog = {};
    if (!serviceConfig) {
      resultLog = { serviceConfig: null, fieldValue: validatingFields, status: 1 }
    } else {
      resultLog = {
        serviceConfig: {
          offer: OFFERID,
          service: SERVICEID,
          limitInTransaction: serviceConfig.limitInTransaction,
          updatedAt: serviceConfig.updatedAt
        }, fieldValue: validatingFields, status: 0
      };

      if (serviceConfig.limitInTransaction[CURRENCY] && Number(serviceConfig.limitInTransaction[CURRENCY].max) !== NaN && AMOUNT > serviceConfig.limitInTransaction[CURRENCY].max) {
        resultLog.status = 1;
      }
    }
    return resultLog;
  },

  validateSenderAccountSufficiency: async function (validatingFields) {
    let { SENDERPHONE, SENDERCLIENT, SENDERID, AMOUNT, DEBITFEE, CURRENCY } = validatingFields;
    if (!SENDERID || AMOUNT == undefined || AMOUNT == null || !CURRENCY) {
      let resultLog = { fieldValue: validatingFields, status: 1 };
      return resultLog;
    }
    let pocketSender = await Pocket.findOne({ id: SENDERID, currency: CURRENCY, status: Pocket.STATUS.ACTIVE });
    pocketSender.balance = Number(pocketSender.balance.toString());
    let senderOffer = null, pocketMinAmount = 0;
    if (SENDERPHONE && SENDERCLIENT) {
      let senderObject = await sails.models[SENDERCLIENT].findOne({ phone: SENDERPHONE, status: constant.STATUS.ACTIVE });
      if (senderObject.offer) {
        senderOffer = await OfferFactory.findOne({ id: senderObject.offer });
        pocketMinAmount = (pocketSender.type === 'prim' ? senderOffer.primPocketConfig : senderOffer.secondaryPocketConfig)[CURRENCY].min || 0;
      }
    }

    let resultLog = {
      pocket: !!pocketSender ? { id: pocketSender.id, balance: pocketSender.balance } : null,
      offer: senderOffer ? { id: senderOffer.id, primPocketConfig: senderOffer.primPocketConfig, secondaryPocketConfig: senderOffer.secondaryPocketConfig } : null,
      fieldValue: validatingFields, status: 0
    };
    if (!pocketSender || AMOUNT + DEBITFEE > pocketSender.balance - pocketMinAmount) {
      resultLog.status = 1;
    }

    return resultLog;
  },


  /**
   * @description validate whether sender's pocket balance exceeded limit or not (cashin)
   * @param validatingFields
   * @returns {Promise<{offer: {secondaryPocketConfig: (secondaryPocketConfig|{USD}|temp.configSecondaryPocket|{}|module.exports.attributes.secondaryPocketConfig|{type, defaultsTo}), primPocketConfig: (temp.configPrimaryPocket|{}|module.exports.attributes.primPocketConfig|{type, defaultsTo}|primPocketConfig|{USD}), id: *}, fieldValue: *, pocket, status: number}>}
   */

  /****
     * @author  Dev01
     * @function: validateSenderAccountLimit
  */
  validateSenderAccountLimit: async function (validatingFields) {
    let { SENDERPHONE, SENDERCLIENT, SENDERID, AMOUNT, DEBITFEE, CURRENCY } = validatingFields;
    if (!SENDERPHONE || !SENDERCLIENT)
      return { fieldValue: validatingFields, status: 1 }

    let senderObject = await sails.models[SENDERCLIENT].findOne({ phone: SENDERPHONE, status: constant.STATUS.ACTIVE });

    let senderPocket = await Pocket.findOne({ id: SENDERID, status: Pocket.STATUS.ACTIVE });
    senderPocket.balance = Number(senderPocket.balance.toString());
    if (!senderPocket)
      return { pocket: null, fieldValue: validatingFields, status: 1 };

    let senderOffer = await OfferFactory.findOne({ id: senderObject.offer });
    if (!senderOffer)
      return { offer: null, fieldValue: validatingFields, status: 1 };

    let resultLog = { pocket: { id: senderPocket.id, balance: senderPocket.balance }, offer: { id: senderOffer.id, primPocketConfig: senderOffer.primPocketConfig, secondaryPocketConfig: senderOffer.secondaryPocketConfig }, fieldValue: validatingFields, status: 0 };
    try {
      if (senderPocket.balance + AMOUNT - DEBITFEE > (senderPocket.type === 'prim' ? senderOffer.primPocketConfig : senderOffer.secondaryPocketConfig)[CURRENCY].max) {
        resultLog.status = 1;
      }
    } catch (e) {

    }

    return resultLog;
  },

  /**
   * @description validate whether receiver's pocket balance exceeded limit or not
   * @param validatingFields
   * @returns {Promise<{status: number}>}
   */
  validateReceiverAccountLimit: async function (validatingFields) {
    let { RECEIVERPHONE, RECEIVERCLIENT, RECEIVERID, AMOUNT, CREDITFEE, CURRENCY } = validatingFields;
    if (!RECEIVERPHONE || !RECEIVERCLIENT)
      return { fieldValue: validatingFields, status: 1 }

    let receiverObject = await sails.models[RECEIVERCLIENT].findOne({ phone: RECEIVERPHONE, status: Pocket.STATUS.ACTIVE });

    let receiverPocket = await Pocket.findOne({ id: RECEIVERID, status: Pocket.STATUS.ACTIVE });
    receiverPocket.balance = Number(receiverPocket.balance.toString());
    if (!receiverPocket)
      return { pocket: null, fieldValue: validatingFields, status: 1 };

    let receiverOffer = await OfferFactory.findOne({ id: receiverObject.offer });
    if (!receiverOffer)
      return { offer: null, fieldValue: validatingFields, status: 1 };

    let resultLog = { pocket: { id: receiverPocket.id, balance: receiverPocket.balance }, offer: { id: receiverOffer.id, primPocketConfig: receiverOffer.primPocketConfig, secondaryPocketConfig: receiverOffer.secondaryPocketConfig }, fieldValue: validatingFields, status: 0 };
    try {
      if (receiverPocket.balance + AMOUNT - CREDITFEE > (receiverPocket.type === 'prim' ? receiverOffer.primPocketConfig : receiverOffer.secondaryPocketConfig)[CURRENCY].max) {
        resultLog.status = 1;
      }
    } catch (e) { }

    return resultLog;
  },

  validateReceiverAccountSufficiency: async function (validatingFields) {
    let { RECEIVERPHONE, RECEIVERCLIENT, RECEIVERID, AMOUNT, CREDITFEE, CURRENCY } = validatingFields;
    if (!RECEIVERPHONE || !RECEIVERCLIENT || !RECEIVERID) {
      let resultLog = { fieldValue: validatingFields, status: 1 };
      return resultLog;
    }
    let pocketReceiver = await Pocket.findOne({ id: RECEIVERID, currency: CURRENCY, status: Pocket.STATUS.ACTIVE });
    pocketReceiver.balance = Number(pocketReceiver.balance.toString());
    let receiverOffer = null, pocketMinAmount = 0;
    if (RECEIVERPHONE && RECEIVERCLIENT) {
      let receiverObject = await sails.models[RECEIVERCLIENT].findOne({ phone: RECEIVERPHONE, status: constant.STATUS.ACTIVE });
      if (receiverObject.offer) {
        receiverOffer = await OfferFactory.findOne({ id: receiverObject.offer });
        pocketMinAmount = (pocketReceiver.type === 'prim' ? receiverOffer.primPocketConfig : receiverOffer.secondaryPocketConfig)[CURRENCY].min || 0;
      }
    }

    let resultLog = {
      pocket: !!pocketReceiver ? { id: pocketReceiver.id, balance: pocketReceiver.balance } : null,
      offer: receiverOffer ? { id: receiverOffer.id, primPocketConfig: receiverOffer.primPocketConfig, secondaryPocketConfig: receiverOffer.secondaryPocketConfig } : null,
      fieldValue: validatingFields, status: 0
    };
    if (!pocketReceiver || CREDITFEE > pocketReceiver.balance + (AMOUNT || 0) - pocketMinAmount) {
      resultLog.status = 1;
    }

    return resultLog;
  },

  /**
   * @description validate bank account is of user or not, linked or not
   * @param valdatingFields
   * @returns {Promise<{bankAccount: *, fieldValue: *, status: number}>}
   */
  validateBankAccount: async function (validatingFields) {
    let { BANKACCOUNTID, USERID } = validatingFields;

    let bankaccount = await BankAccount.findOne({ id: BANKACCOUNTID });

    let resultLog = {
      bankAccount: !!bankaccount ? {
        id: bankaccount.id,
        user: bankaccount.user, //id user
        client: bankaccount.client,
        status: bankaccount.status
      } : null, fieldValue: validatingFields, status: 0
    };
    if (!bankaccount || bankaccount.status !== BankAccount.STATUS.LINKED || bankaccount.user !== USERID || (bankaccount.checksum && !BankAccount.isValidBankAccount(bankaccount))) {
      resultLog.status = 1;
    }

    return resultLog;
  },

  validateSenderBankAccount: async function (validatingFields) {
    let { BANKACCOUNTID, SENDERPHONE, SENDERCLIENT } = validatingFields;

    let bankAccount = await BankAccount.findOne({ id: BANKACCOUNTID });
    let sender = await sails.models[SENDERCLIENT].findOne({ phone: SENDERPHONE, status: constant.STATUS.ACTIVE });

    let resultLog = {
      bankAccount: !!bankAccount ? {
        id: bankAccount.id,
        user: bankAccount.user, //id user
        client: bankAccount.client,
        status: bankAccount.status
      } : null,
      fieldValue: validatingFields,
      sender: !!sender ? { id: sender.id, phone: sender.phone, name: sender.name, client: SENDERCLIENT } : null,
      status: 0
    };
    if (!bankAccount || bankAccount.status !== BankAccount.STATUS.LINKED || bankAccount.user !== sender.id || (bankAccount.checksum && !BankAccount.isValidBankAccount(bankaccount))) {
      resultLog.status = 1;
    }

    return resultLog;
  },

  validateReceiverBankAccount: async function (validatingFields) {
    let { BANKACCOUNTID, RECEIVERPHONE, RECEIVERCLIENT } = validatingFields;

    let bankAccount = await BankAccount.findOne({ id: BANKACCOUNTID });
    let receiver = await sails.models[RECEIVERCLIENT].findOne({ phone: RECEIVERPHONE, status: constant.STATUS.ACTIVE });

    let resultLog = {
      bankAccount: !!bankAccount ? {
        id: bankAccount.id,
        user: bankAccount.user, //id user
        client: bankAccount.client,
        status: bankAccount.status
      } : null,
      fieldValue: validatingFields,
      receiver: !!receiver ? { id: receiver.id, phone: receiver.phone, name: receiver.name, client: RECEIVERCLIENT } : null,
      status: 0
    };
    if (!bankAccount || bankAccount.status !== BankAccount.STATUS.LINKED || bankAccount.user !== receiver.id || (bankAccount.checksum && !BankAccount.isValidBankAccount(bankAccount))) {
      resultLog.status = 1;
    }

    return resultLog;
  },


  /* Vaidate Code for CashOUT at Agent */

  validateCashCodePhone: async function (validatingFields) {
    let { BENEFICIARYPHONE, AMOUNT, CASHCODE, CURRENCY, DEPOSITORPHONE } = validatingFields;

    let cashcode = await CashCode.checkCashCode({ code: CASHCODE, type: CashCode.TYPE.TRANSFER_MOBILE, status: CashCode.STATUS.PENDING, phone: BENEFICIARYPHONE, amount: AMOUNT, currency: CURRENCY, senderPhone: DEPOSITORPHONE });
    let resultLog = {};
    if (cashcode && cashcode.err == 200) {
      resultLog = { cashcode: { sender: cashcode.data.sender, beneficiary: cashcode.data.beneficiary, amount: cashcode.data.amount, status: cashcode.data.status }, fieldValue: validatingFields, status: 0 };
    }
    else {
      resultLog.status = 1;
    }
    return resultLog;
  },

  validateCashCodeNRIC: async function (validatingFields) {
    let { BENEFICIARYNRIC, AMOUNT, CASHCODE, CURRENCY, DEPOSITORPHONE, BENEFICIARYKYCTYPE } = validatingFields;

    let cashcode = await CashCode.checkCashCode({ code: CASHCODE, type: CashCode.TYPE.TRANSFER_NRIC, status: CashCode.STATUS.PENDING, nric: BENEFICIARYNRIC, amount: AMOUNT, currency: CURRENCY, senderPhone: DEPOSITORPHONE, kycType: BENEFICIARYKYCTYPE });
    let resultLog = {};
    if (cashcode && cashcode.err == 200) {
      resultLog = { cashcode: { sender: cashcode.data.sender, beneficiary: cashcode.data.beneficiary, amount: cashcode.data.amount, status: cashcode.data.status }, fieldValue: validatingFields, status: 0 };
    }
    else {
      resultLog.status = 1;

    }
    return resultLog;
  },


  validateCodeNRICtoNRIC: async function (validatingFields) {
    let { AMOUNT, CASHCODE, CURRENCY, TRANSID, DEPOSITORPHONE, BENEFICIARYPHONE, BENEFICIARYNRIC, BENEFICIARYKYCTYPE } = validatingFields;

    let cashcode = await CashCode.checkCashCode({ transId: TRANSID, code: CASHCODE, type: CashCode.TYPE.NRIC_TO_NRIC, status: CashCode.STATUS.PENDING, amount: AMOUNT, currency: CURRENCY, senderPhone: DEPOSITORPHONE, phone: BENEFICIARYPHONE, nric: BENEFICIARYNRIC, kycType: BENEFICIARYKYCTYPE });
    let resultLog = {};
    if (cashcode && cashcode.err == 200) {
      resultLog = { cashcode: { sender: cashcode.data.sender, depositor: cashcode.data.depositor, beneficiary: cashcode.data.beneficiary, amount: cashcode.data.amount, status: cashcode.data.status }, fieldValue: validatingFields, status: 0 };
    }
    else {
      resultLog.status = 1;

    }
    return resultLog;
  },

  validateCashCodePhoneNric: async function (validatingFields) {
    let { BENEFICIARYPHONE, AMOUNT, CASHCODE, CURRENCY, DEPOSITORPHONE, BENEFICIARYNRIC, BENEFICIARYKYCTYPE } = validatingFields;

    let cashcode = await CashCode.checkCashCode({ code: CASHCODE, type: CashCode.TYPE.PHONE_NRIC, status: CashCode.STATUS.PENDING, phone: BENEFICIARYPHONE, amount: AMOUNT, currency: CURRENCY, senderPhone: DEPOSITORPHONE, nric: BENEFICIARYNRIC, kycType: BENEFICIARYKYCTYPE });
    let resultLog = {};
    if (cashcode && cashcode.err == 200) {
      resultLog = { cashcode: { sender: cashcode.data.sender, beneficiary: cashcode.data.beneficiary, amount: cashcode.data.amount, status: cashcode.data.status }, fieldValue: validatingFields, status: 0 };
    }
    else {
      resultLog.status = 1;
    }
    return resultLog;
  },

  /**
   * @description biller validation (not transaction validation)
   * @param validatingFields
   * @returns {Promise<{billerAmount: string, fieldValue: *, status: number}>}
   */
  validateTopupAmount: async function (validatingFields) {
    let { AMOUNT } = validatingFields;

    let errorLog = { billerAmount: null, fieldValue: validatingFields, status: 0 };
    try {
      errorLog.billerAmount = Config.data.BILLERCONFIG.subConfigs.TOPUP_AMOUNT.value;
      if (errorLog.billerAmount.indexOf(AMOUNT) == -1)
        errorLog.status = 1
    } catch (e) {
    }

    return errorLog;
  },

  /**
   * @description biller validation (not transaction validation)
   * @param validatingFields
   * @returns {Promise<{status: number}>}
   */
  validateCanalPlusBillerAmount: async function (validatingFields) {
    return { fieldValue: validatingFields, status: 0 };//canalplus don't need amount in request
  },

  /**
   * @description biller validation (not transaction validation)
   * @param validatingFields
   * @returns {Promise<{billerAmount: {SW: string, SWSGD: string}, fieldValue: *, billerCode: string[], status: number}>}
   */
  validateSteamBillerAmount: async function (validatingFields) {
    let { BILLERCODE, AMOUNT } = validatingFields;

    let errorLog = { billerCode: ['SW', 'SWSGD'], billerAmount: { SW: 'null', SWSGD: 'null' }, fieldValue: validatingFields, status: 0 };

    try {
      if (['SW', 'SWSGD'].indexOf(BILLERCODE) === -1) {
        errorLog.status = 1;
        return errorLog;
      }

      let steamAmount = BILLERCODE == 'SW' ? Config.data.BILLERCONFIG.subConfigs.STEAM_USD_AMOUNT.value : Config.data.BILLERCONFIG.subConfigs.STEAM_SGD_AMOUNT.value;
      errorLog.billerAmount[BILLERCODE] = steamAmount;

      if (errorLog.billerAmount[BILLERCODE].indexOf(AMOUNT) == -1) {
        errorLog.status = 1;
      }
    } catch (e) { }

    return errorLog;
  },

  /**
   * @description biller validation (not transaction validation)
   * @param validatingFields
   * @returns {Promise<{billerAmount: string, fieldValue: *, status: number}>}
   */
  validateAnandaBillerAmount: async function (validatingFields) {
    let { AMOUNT } = validatingFields;

    let errorLog = { billerAmount: null, fieldValue: validatingFields, status: 0 };
    try {
      let anandaAmount = Config.data.BILLERCONFIG.subConfigs.ANANDA_AMOUNT.value;
      errorLog.billerAmount = anandaAmount;
      if (anandaAmount.indexOf(AMOUNT) === -1) {
        errorLog.status = 1;
      }
    } catch (e) {

    }

    return errorLog;
  },

  /****
    * @author  Dev02
    * @function: validateMethodRequest (use to replace function validateRequest )
    * @creator  :Dev02: init function (17/6/2020)
 
   */

  validateMethodRequest: async function (validatingFields) {
    try {
      let resultLog = { fieldValue: validatingFields, status: 0 };
      let { REQUESTID, SENDERPHONE, SENDERCLIENT, SERVICEID, AMOUNT, CURRENCY, RECEIVERPHONE, RECEIVERCLIENT } = validatingFields;
      if (!REQUESTID) {
        resultLog.status = 0;
      }
      else {
        if (SENDERPHONE && SENDERCLIENT && SERVICEID && AMOUNT && CURRENCY && RECEIVERPHONE && RECEIVERCLIENT) {
          let request = await Request.findOne({ id: REQUESTID });
          resultLog = {
            request: !!request ? { id: request.id, amount: request.amount, target: request.target, user: request.user, service: request.service, expiredAt: request.expiredAt, status: request.status } : null, fieldValue: validatingFields, status: 0
          };
          if (!request || !request.target || request.target.phone !== SENDERPHONE || request.target.client !== SENDERCLIENT || request.user.phone !== RECEIVERPHONE || request.user.client !== RECEIVERCLIENT || !request.service || request.service.id != SERVICEID || (request.modifiableAmount !== 1 && request.amount != AMOUNT) || moment().diff(moment(request.expiredAt)) >= 0 || request.currency != CURRENCY) {
            resultLog.status = 1;
          }
        }
        else {
          resultLog = {
            fieldValue: validatingFields, status: 1, message: 'Invalid params'
          };
        }
      }
      return resultLog;
    } catch (err) {
      let resultLog = {
        status: 1, message: err.stack, fieldValue: validatingFields
      };
      return resultLog;

    }
  },

  //add validation request
  validateRequestExpired: async function (validateFields) {
    let { REQUESTID, SENDERPHONE, SERVICEID } = validateFields;
    let resultLog = { fieldValue: validateFields, status: 0 };
    if (REQUESTID) {
      let request = await Request.checkRequestExpired({ requestId: REQUESTID, targetPhone: SENDERPHONE, service: SERVICEID });

      if (request && request.err == 200) {
        resultLog.request = { id: request.data.id, expiredAt: request.data.expiredAt, target: request.data.target, service: request.data.service };
      }
      else {
        resultLog.status = 1;
        resultLog.request = request;
      }
    }
    else {
      resultLog.status = 0;
    }
    return resultLog;
  },

  // validate request used

  validateRequestUsed: async function (validateFields) {
    let { REQUESTID, SENDERPHONE, SERVICEID } = validateFields;
    let resultLog = { fieldValue: validateFields, status: 0 };
    if (REQUESTID) {
      let request = await Request.checkRequestUsed({ requestId: REQUESTID, targetPhone: SENDERPHONE, service: SERVICEID });

      if (request && request.err == 200) {
        resultLog.request = { id: request.data.id, status: request.data.status };
      }
      else {
        resultLog.status = 1;
        resultLog.request = request;
      }
    }
    else {
      resultLog.status = 0;
    }

    return resultLog;
  },

  validateQRDynamic: async function (validateFields) {
    let { REFERENCENUMBER, TRANSACTIONID, MACHID, DEVICEID } = validateFields;
    let resultLog = { fieldValue: validateFields, status: 0 };
    if (REFERENCENUMBER && TRANSACTIONID) {// if all field of vending merchant existed => check
      let checkQRcode = await QRCode.checkQRcode(REFERENCENUMBER, TRANSACTIONID, DEVICEID);
      if (checkQRcode && checkQRcode.err == 200) {
        resultLog.qr = { id: checkQRcode.qrCode.id, status: checkQRcode.qrCode.status };
      }
      else {
        resultLog.status = 1;
      }
    } else if (!REFERENCENUMBER && !TRANSACTIONID) { // if no field existed => normal pay merchant, dont need to check qrcode
      resultLog.status = 0;
    } else // if have one existed but other not existed => fail
      resultLog.status = 1;

    return resultLog;
  },
  /****
     * @author  Dev02
     * @function: validateQRCodePayment
     * @creator  :Dev02: init function(02/06/2020)
    */
  validateQRCodePayment: async function (validateFields) {
    let { QR, SENDERID, SERVICEID, DEVICEID } = validateFields;

    let resultLog = { fieldValue: validateFields, status: 0 };
    try {
      if (!QR || !SENDERID || !SERVICEID || !DEVICEID) {
        resultLog.status = 1;
        return resultLog;
      }
      let existedCode = await QRCode.findOne({
        qrdata: QR,
        'service.id': SERVICEID
      }).meta({ enableExperimentalDeepTargets: true });
      resultLog.paymentCode = existedCode ? {
        code: existedCode.code,
        status: existedCode.status,
        type: existedCode.type, deviceId: existedCode.deviceId,
        expiredAt: existedCode.expiredAt,
      } : null;
      if (!existedCode || [QRCode.STATUS.INIT, QRCode.STATUS.ACTIVE].indexOf(existedCode.status) == -1 || (existedCode.deviceId && existedCode.deviceId != DEVICEID) || moment().diff(moment(existedCode.expiredAt) >= 0)) {
        resultLog.status = 1
      }
      return resultLog;
    } catch (err) {
      resultLog.status = 1;
      log.logFile('TransValidation', 'validateQRCodePayment', err.stack);
      return resultLog;
    }
  },



  /**
   * validate online merchant qrcode in used => DEPRECATED
   * @param validateFields
   * @returns {Promise<{}|*>}
   */
  validateOnlineQRPaymentCode: async function (validatingFields) {
    let { REQUESTID, REFERENCENUMBER, TRANSACTIONID, MACHID, DEVICEID } = validatingFields;
    let resultLog = { fieldValue: validatingFields, status: 0 };
    if (!REQUESTID) {
      if (!REFERENCENUMBER || !TRANSACTIONID) {
        resultLog.status = 1;
      }

      let existedCode = await QRCode.findOne({
        where: {
          or: [
            { code: REFERENCENUMBER, extTransId: TRANSACTIONID, status: QRCode.STATUS.INIT },
            { code: REFERENCENUMBER, extTransId: TRANSACTIONID, status: QRCode.STATUS.ACTIVE }
          ]
        }
      });

      resultLog.paymentCode = existedCode ? {
        code: existedCode.code, extTransId: existedCode.extTransId,
        status: existedCode.status,
        type: existedCode.type, deviceId: existedCode.deviceId,
        expiredAt: existedCode.expiredAt
      } : null;
      if (!existedCode || existedCode.type !== QRCode.TYPE.ONLINE_MERCHANT || [QRCode.STATUS.INIT, QRCode.STATUS.ACTIVE].indexOf(existedCode.status) == -1 || (existedCode.deviceId && existedCode.deviceId != DEVICEID) || moment().diff(moment(existedCode.expiredAt) >= 0))
        resultLog.status = 1
    }
    return resultLog;

  },

  /**
   * DEPRECATED
   * @param validatingFields
   * @returns {Promise<{fieldValue: *, status: number}>}
   */
  validateOnlinePaymentPush: async function (validatingFields) {
    let { REQUESTID, REFERENCENUMBER, TRANSACTIONID } = validatingFields;
    let resultLog = { fieldValue: validatingFields, status: 0 };
    if (!REFERENCENUMBER || !TRANSACTIONID) {
      if (!REQUESTID) {
        resultLog.status = 1;
      }

      let existedCode = await Request.findOne({
        where:
          { id: REQUESTID, status: Request.STATUS.PENDING }
      });

      resultLog.paymentCode = existedCode ? {
        code: existedCode.code, extTransId: existedCode.extTransId,
        status: existedCode.status,
        type: existedCode.type,
        expiredAt: existedCode.expiredAt
      } : null;
      if (!existedCode || existedCode.type !== Request.TYPE.PAY_ONLINE_MERCHANT ||
        [Request.STATUS.PENDING, Request.STATUS.AUTHRIZED].indexOf(existedCode.status) == -1 || moment().diff(moment(existedCode.expiredAt) >= 0))
        resultLog.status = 1
    }
    return resultLog;

  },

  validateMethodPayOnlineMerchant: async function (validatingFields) {
    let { REQUESTID, REFERENCENUMBER, TRANSACTIONID, DEVICEID, CURRENCY } = validatingFields;
    let resultLog = { fieldValue: validatingFields, status: 0 };

    if (!!REQUESTID ^ !!REFERENCENUMBER) {//check only one of 2 field is existed
      let paymentMethod = null;
      if (REFERENCENUMBER) {
        paymentMethod = await QRCode.findOne({
          where: {
            or: [
              { code: REFERENCENUMBER, extTransId: TRANSACTIONID, status: QRCode.STATUS.INIT },
              { code: REFERENCENUMBER, extTransId: TRANSACTIONID, status: QRCode.STATUS.ACTIVE }
            ]
          }
        })
      }
      else {
        paymentMethod = await Request.findOne({ id: REQUESTID, status: Request.STATUS.PENDING })
      }

      resultLog.paymentMethod = paymentMethod ? {
        code: paymentMethod.code, extTransId: paymentMethod.extTransId,
        extMachId: paymentMethod.extMachId, status: paymentMethod.status,
        type: paymentMethod.type, deviceId: paymentMethod.deviceId,
        expiredAt: paymentMethod.expiredAt
      } : null;
      if (!paymentMethod || (paymentMethod.deviceId && paymentMethod.deviceId != DEVICEID) || moment().diff(moment(paymentMethod.expiredAt)) >= 0 || paymentMethod.currency != CURRENCY)
        resultLog.status = 1
    }
    else //if TRANSACTIONID AND REFERENCENUMBER are both none or not none
      resultLog.status = 1;

    return resultLog;
  },

  validateAmountPayOnlineMerchant: async function (validatingFields) {
    let { REQUESTID, REFERENCENUMBER, TRANSACTIONID, AMOUNT, DEVICEID } = validatingFields;
    let resultLog = { fieldValue: validatingFields, status: 0 };

    if (!!REQUESTID ^ !!REFERENCENUMBER) {//check only one of 2 field is existed
      let paymentMethod = null;
      if (REFERENCENUMBER) {
        paymentMethod = await QRCode.findOne({
          where: {
            or: [
              { code: REFERENCENUMBER, extTransId: TRANSACTIONID, status: QRCode.STATUS.INIT },
              { code: REFERENCENUMBER, extTransId: TRANSACTIONID, status: QRCode.STATUS.ACTIVE }
            ]
          }
        })
      }
      else {
        paymentMethod = await Request.findOne({ id: REQUESTID, status: Request.STATUS.PENDING })
      }

      resultLog.paymentMethod = paymentMethod ? {
        code: paymentMethod.code, amount: paymentMethod.amount,
        extTransId: paymentMethod.extTransId,
        extMachId: paymentMethod.extMachId, status: paymentMethod.status,
        type: paymentMethod.type, deviceId: paymentMethod.deviceId,
        expiredAt: paymentMethod.expiredAt
      } : 'null';
      if (!paymentMethod || (!paymentMethod.modifiableAmount && AMOUNT != paymentMethod.amount) || TRANSACTIONID !== paymentMethod.extTransId)
        resultLog.status = 1
    } else //if TRANSACTIONID AND REFERENCENUMBER are both none or not none
      resultLog.status = 1;
    return resultLog;

  },

  /**
   * @description just validate for subscriber
   * @param validatingFields
   * @returns {Promise<{offer: {maxNumBankAccount: (module.exports.attributes.maxNumBankAccount|{type, defaultsTo}|number), id: *}, subscriber: {offer: *, numBankAccount: (module.exports.attributes.numBankAccount|{type, defaultsTo}|number), id: *}, fieldValue: *, status: number}>}
 
    * Not Use remove 23/3/2020
   */
  validateLimitBankAccount: async function (validatingFields) {
    let { USERID } = validatingFields;

    let subscriber = await Customer.findOne({ id: USERID });
    let offer = await OfferFactory.findOne({ id: subscriber.offer });

    let resultLog = { subscriber: { id: USERID, offer: subscriber.offer, numBankAccount: subscriber.numBankAccount }, offer: { id: offer.id, maxNumBankAccount: offer.maxNumBankAccount }, fieldValue: validatingFields, status: 0 };
    if (!subscriber || subscriber.numBankAccount >= offer.maxNumBankAccount) {
      resultLog.status = 1;
    }

    return resultLog;
  },
  /****
    * @author  Dev01
    * @function: validateLimitBankAccountV1
    * @creator  : Dev01: init function
    * @editor1 : Dev02: Fix check !offerid (22/3/2020)
   */
  validateLimitBankAccountV1: async function (validatingFields) {
    let { USERID, OFFERID } = validatingFields;

    let subscriber = await CustomerStatistic.findOne({ user: USERID });
    let offer = await OfferFactory.findOne({ id: OFFERID });
    let resultLog = { subscriber: { id: USERID, offer: OFFERID, numBankAccount: subscriber.numBankAccount }, offer: { id: offer.id, maxNumBankAccount: offer.maxNumBankAccount }, fieldValue: validatingFields, status: 0 };
    if (!subscriber || subscriber.numBankAccount >= offer.maxNumBankAccount) {
      resultLog.status = 1;
    }

    return resultLog;
  },



  /****
   * @author  Dev01
   * @function: validateUserLimitBankAccountV1
   * @creator  : Dev01: init function
   * @editor1 : Dev02: Fix check !userData (22/3/2020)
   * @editor : Dev03: fix for link bank agent, merchant
  */
  validateUserLimitBankAccountV1: async function (validatingFields) {
    let { SENDERPHONE, SENDERCLIENT } = validatingFields;
    let resultLog = { fieldValue: validatingFields, status: 0 };
    if (!SENDERPHONE || !SENDERCLIENT) {
      resultLog.status = 1;
    } else {
      let user = await sails.models[SENDERCLIENT].findOne({ phone: SENDERPHONE, status: { '!=': [constant.STATUS.CLOSED, constant.STATUS.LOCKED, constant.STATUS.INIT] } });
      if (!user) {
        resultLog.status = 1;
      } else {
        let userData = await sails.models[`${SENDERCLIENT}statistic`].findOne({ user: user.id });
        let offer = await OfferFactory.findOne({ id: user.offer });
        resultLog = { user: { id: user.id, offer: user.offer, numBankAccount: userData.numBankAccount }, offer: { id: offer.id, maxNumBankAccount: offer.maxNumBankAccount }, fieldValue: validatingFields, status: 0 };
        if (!userData || userData.numBankAccount >= offer.maxNumBankAccount) {
          resultLog.status = 1;
        }
      }
    }
    return resultLog;
  },



  /**
   * validate for all user client
   *
   * Not Use remove 23/3/2020
   */
  validateUserLimitBankAccount: async function (validatingFields) {
    let { SENDERPHONE, SENDERCLIENT } = validatingFields;
    let resultLog = {
      fieldValue: validatingFields,
      status: 0
    };
    let userData = await sails.models[SENDERCLIENT].findOne({ phone: SENDERPHONE, status: constant.STATUS.ACTIVE });
    if (!userData) {
      resultLog.status = 1;
    }
    else {
      let offer = await OfferFactory.findOne({ id: userData.offer });
      let resultLog = { user: { id: userData.id, offer: userData.offer, numBankAccount: userData.numBankAccount }, offer: { id: offer.id, maxNumBankAccount: offer.maxNumBankAccount }, fieldValue: validatingFields, status: 0 };
      if (userData.numBankAccount >= offer.maxNumBankAccount) {
        resultLog.status = 1;
      }
    }

    return resultLog;
  },

  /**
   * @description biller validation
   * @param validatingFields
   * @returns {Promise<{bankAccount: *, fieldValue: *, status: number}>}
   * @Edit : Dev03 update to query find user  25.03.2020
   */

  /****
  * @author  Dev01
  * @function: validateBankAccountUnlinkedYet
  * @creator  : Dev01: init function
  * @editor1 : Dev02: Fix check !userData (22/3/2020)
  * @editor2 :  Dev03 update to query find user  25.03.2020
  *
  */
  validateBankAccountUnlinkedYet: async function (validatingFields) {
    let { SENDERPHONE, SENDERCLIENT, ACCOUNTNO } = validatingFields;

    let resultLog = { fieldValue: validatingFields, status: 0 };
    if (!SENDERPHONE || !SENDERCLIENT || !ACCOUNTNO) {
      resultLog.status = 1;
      return resultLog;
    }
    try {
      let userData = await sails.models[SENDERCLIENT].findOne({ phone: SENDERPHONE, status: { '!=': [constant.STATUS.CLOSED, constant.STATUS.LOCKED, constant.STATUS.INIT] } });
      if (!userData) {
        resultLog.status = 1;
      } else {
        let USERID = userData.id;
        let bankAccount = await BankAccount.find({ user: USERID, accountNo: [ACCOUNTNO, crypto.encrypt(ACCOUNTNO)], status: { "!=": [BankAccount.STATUS.DELETED, BankAccount.STATUS.TIMEOUT, BankAccount.STATUS.EXPIRED] } }).limit(1);
        bankAccount = bankAccount[0];
        resultLog = { bankAccount: !!bankAccount ? { accountNo: bankAccount.accountNo, status: bankAccount.status } : null, fieldValue: validatingFields, status: 0 };
        if (bankAccount && (bankAccount.status === BankAccount.STATUS.LINKED || (bankAccount.status === BankAccount.STATUS.PENDING && moment().diff(moment(bankAccount.expiredOTP), 'seconds') < 0))) {
          resultLog.status = 1;
        }
      }
      return resultLog;
    } catch (err) {
      resultLog.status = 1;
      return resultLog;

    }
  },

  //Dev01 removed in 23.11.2019
  validateRefundTransaction: async function (valdatingFields) {
    let { SENDERPHONE, SENDERCLIENT, RECEIVERPHONE, RECEIVERCLIENT, OLDTRANSREFID, AMOUNT, CURRENCY } = valdatingFields;
    let resultLog = { transaction: '', fieldValue: valdatingFields, status: 0 };
    valdatingFields.ORIGINTRANSREFID = OLDTRANSREFID;
    try {
      let trans = await Transaction.findOne({ where: { transRefId: OLDTRANSREFID, 'receiver.phone': SENDERPHONE, 'receiver.client': SENDERCLIENT, 'sender.phone': RECEIVERPHONE, 'sender.client': RECEIVERCLIENT, status: constant.STATUS.DONE, origAmount: AMOUNT, currency: CURRENCY }, select: ['transRefId', 'status', 'amount'] });
      if (!trans) {
        resultLog.status = 1;
      }
      else {
        resultLog.transaction = trans;
      }

    } catch (err) {
      log.logFile('TransValidation', 'validateRefundTransaction', err.stack);
      resultLog.status = 1;
    }
    return resultLog;


  },

  validateIsSubUser: async function (validatingFields) {
    let { SENDERPHONE, SENDERCLIENT, SUBUSERPHONE, SUBUSERCLIENT } = validatingFields;
    let resultLog = {};
    try {
      let userObject = await sails.models[SUBUSERCLIENT].findOne({ phone: SUBUSERPHONE, status: constant.STATUS.ACTIVE }).select(['id', 'phone', 'name', 'code', 'owner']);
      if (!userObject) {
        return { subUser: 'null', fieldValue: valdatingFields, status: 1 }
      }

      resultLog = { subUser: { id: userObject.id, phone: userObject.phone, owner: userObject.owner }, fieldValue: validatingFields, status: 0 }
      let owner = userObject.owner && userObject.owner.phone ? (await sails.models[SENDERCLIENT].findOne({ phone: userObject.owner.phone, status: constant.STATUS.ACTIVE })) : userObject;
      if (!owner || owner.phone != SENDERPHONE) {
        resultLog.status = 1;
      }

    } catch (err) {
      log.logFile('TransValidation', 'validateIsSubUser', err.stack);
      resultLog.status = 1;
    }

    return resultLog;
  },

  validateSubUserOfReceiver: async function (validatingFields) {
    let { RECEIVERPHONE, RECEIVERCLIENT, SUBUSERPHONE, SUBUSERCLIENT } = validatingFields;
    let resultLog = { status: 0, fieldValue: validatingFields };
    try {
      if (SUBUSERPHONE && SUBUSERCLIENT && RECEIVERPHONE && RECEIVERCLIENT) {
        let userObject = await sails.models[SUBUSERCLIENT].findOne({ phone: SUBUSERPHONE, status: constant.STATUS.ACTIVE }).select(['id', 'phone', 'name', 'code', 'owner']);
        if (!userObject) {
          return { subUser: 'null', fieldValue: valdatingFields, status: 1 }
        }
        resultLog = { subUser: { id: userObject.id, phone: userObject.phone, owner: userObject.owner }, fieldValue: validatingFields, status: 0 }
        let owner = userObject.owner && userObject.owner.phone ? (await sails.models[RECEIVERCLIENT].findOne({ phone: userObject.owner.phone, status: constant.STATUS.ACTIVE })) : userObject;
        if (!owner || owner.phone != RECEIVERPHONE) {
          resultLog.status = 1;

        }
      }
    } catch (err) {
      log.logFile('TransValidation', 'validateSubUserOfReceiver', err.stack);
      resultLog.status = 1;

    }

    return resultLog;
  },


  /****
  * @author  Dev02
  * @function: validateAccessShop
  * @creator  : Dev02: init function
  * @editor1 : Dev02: Fix check Shop (17/08/2020)
  *
  */
  validateAccessShop: async function (validatingFields) {
    let { SHOPID, SUBUSERPHONE, SUBUSERCLIENT, RECEIVERPHONE } = validatingFields;
    let resultLog = { status: 0, fieldValue: validatingFields };
    try {
      if (SHOPID && SUBUSERPHONE && SUBUSERCLIENT) {
        let shopObject = await Shop.findOne({
          id: SHOPID,
        }).select(['id', 'code', 'name', 'owner']).meta({ enableExperimentalDeepTargets: true });
        if (!shopObject || shopObject.owner.phone != RECEIVERPHONE) {
          resultLog = { shopObject: shopObject, fieldValue: validatingFields, status: 1 }
        }
        else {
          let userObject = await sails.models[SUBUSERCLIENT].findOne({ phone: SUBUSERPHONE, status: constant.STATUS.ACTIVE }).select(['id', 'phone', 'name', 'limitShop', 'listShop']);
          if (!userObject) {
            resultLog = { shopObject: shopObject, userObject: 'null', fieldValue: validatingFields, status: 1 }
          }
          else if (userObject.limitShop && userObject.listShop.indexOf(SHOPID) == -1) {
            resultLog = { shopObject: shopObject, userObject: userObject, fieldValue: validatingFields, status: 1 }
          }
          else {
            resultLog = { shopObject: shopObject, userObject: userObject, fieldValue: validatingFields, status: 0 }

          }
        }

      }

    } catch (err) {
      log.logFile('TransValidation', 'validateAccessShop', err.stack);
      resultLog.status = 1;

    }

    return resultLog;
  },

  /****
  * @author  Dev02
  * @function: validateOwnerShop
  * @creator  : Dev02: init function
  *
  */
  validateOwnerShop: async function (validatingFields) {
    let { SHOPID, SUBUSERPHONE, SUBUSERCLIENT, RECEIVERPHONE, RECEIVERCLIENT } = validatingFields;
    let resultLog = {};
    try {
      if (SHOPID && RECEIVERPHONE) {
        let shops = await Shop.findOne({
          id: SHOPID,
          'owner.phone': RECEIVERPHONE
        }).meta({ enableExperimentalDeepTargets: true });
        if (!shops) {
          resultLog = { shop: 'null', fieldValue: validatingFields, status: 1 }
        }
        else {
          resultLog = { shop: { id: shops.id, phone: shops.phone, owner: shops.owner }, fieldValue: validatingFields, status: 0 }
        }

      }
      else {
        resultLog = { shop: "null", fieldValue: validatingFields, status: 0 }
      }
    } catch (err) {
      resultLog.status = 1;
    }

    return resultLog;
  },

  /****
  * @author  Dev02
  * @function: validateOwnerShopIsSender
  * @creator  : Dev02: init function (2/11/2020)
  *
  */

  validateOwnerShopIsSender: async function (validatingFields) {
    let { SHOPID, SUBUSERPHONE, SUBUSERCLIENT, SENDERPHONE, SENDERCLIENT } = validatingFields;
    let resultLog = {};
    try {
      if (SHOPID && SENDERPHONE) {
        let shops = await Shop.findOne({
          id: SHOPID,
          'owner.phone': SENDERPHONE
        }).meta({ enableExperimentalDeepTargets: true });
        if (!shops) {
          resultLog = { shop: 'null', fieldValue: validatingFields, status: 1 }
        }
        else {
          resultLog = { shop: { id: shops.id, phone: shops.phone, owner: shops.owner }, fieldValue: validatingFields, status: 0 }
        }

      }
      else {
        resultLog = { shop: "null", fieldValue: validatingFields, status: 0 }
      }
    } catch (err) {
      resultLog.status = 1;

    }

    return resultLog;
  },


  /**
   * Dev01 edit 04-03-2021
   * @param validatingFields
   * @returns {Promise<{fieldValue: *, status: number}>}
   */
  validateCashcodeEffective: async function (validatingFields) {
    let { BENEFICIARYPHONE, CASHCODE, AMOUNT, CURRENCY, CASHCODETYPE, PIN } = validatingFields;

    let resultLog = { fieldValue: validatingFields, status: 0 };
    if (!BENEFICIARYPHONE || isNaN(AMOUNT) || !CURRENCY || !CASHCODETYPE || !PIN) {
      resultLog.status = 1;
      return resultLog;
    }
    let cashcodeData = await CashCode.find({
      where: {
        code: crypto.encrypt(CASHCODE),
        type: CASHCODETYPE,
        status: constant.STATUS.PENDING,
        // pin: PIN,
        // 'beneficiary.phone': BENEFICIARYPHONE
      },
    }).meta({ enableExperimentalDeepTargets: true });

    if (cashcodeData.length == 0) {
      resultLog.status = 1;
      return resultLog;
    }

    cashcodeData = cashcodeData.filter(c => moment().diff(moment(c.expiredAt), 'seconds') < 0);
    if (!cashcodeData || cashcodeData.length == 0) {
      // pubsub.publish('CASHCODE_FAILED', { pin: PIN, phone: BENEFICIARYPHONE, amount: AMOUNT, type: CASHCODETYPE, cashcode: CASHCODE });
      resultLog.status = 1;
      return resultLog;
    }

    cashcodeData = cashcodeData.filter(c => c.beneficiary.phone == BENEFICIARYPHONE);
    if (!cashcodeData || cashcodeData.length == 0) {
      //pubsub.publish('CASHCODE_FAILED', {cashcodeId: cashcodeData.id});
      resultLog.status = 1;
      return resultLog;
    }

    let cashcodesByAmount = cashcodeData.filter(c => c.amount == AMOUNT);
    let cashcodesByPIN = cashcodeData.filter(c => c.pin == PIN);
    let isCorrectCashCode = false;
    if (cashcodesByAmount.length == 0 && cashcodesByPIN.length == 0) {
      cashcodeData = cashcodeData[0];
    } else if (cashcodesByAmount.length == 0) {
      cashcodeData = cashcodesByPIN[0];
    } else if (cashcodesByPIN.length == 0) { // if cashcodesByPIN.length = 0
      cashcodeData = cashcodesByAmount[0];
    } else { // cashcodesByAmount && cashcodesByPin not empty
      cashcodeData = cashcodesByAmount.filter(c => c.pin == PIN);
      isCorrectCashCode = cashcodeData.length > 0;
      cashcodeData = cashcodeData.length == 0 ? cashcodesByAmount[0] : cashcodeData[0];
    }

    if (Config.data.CONFIG_CASHCODE && cashcodeData.tryCount && Config.data.CONFIG_CASHCODE.subConfigs.TRY_COUNT_MAX && Config.data.CONFIG_CASHCODE.subConfigs.TRY_COUNT_MAX.value <= cashcodeData.tryCount) {
      resultLog.status = 1;
      resultLog.cashcode = { id: cashcodeData.id, code: cashcodeData.code, transRefId: cashcodeData.transRefId, expiredAt: cashcodeData.expiredAt, status: cashcodeData.status, amount: cashcodeData.amount }
      let returnMoneyOption = true;
      try {
        returnMoneyOption = Config.CASHCODE.subConfigs.RETURN_MONEY_WHEN_ATM_REVERSAL.value;
      } catch (e) { }
      if (returnMoneyOption) {
        const dbSession = mongoConnector.getSession();
        try {
          await dbSession.withTransaction(async function () {
            const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('cashcode');

            let rs = await collection.updateOne({
              _id: ObjectId(cashcodeData.id),//added by Dev01 14-04-2020
              status: CashCode.STATUS.PENDING,
              state: { '$ne': CashCode.STATE.INPROGRESS }
            }, {
              $set: {
                state: CashCode.STATE.INPROGRESS
              },
            }, { session: dbSession });

            console.log('cancelExpiredCashcode 22222: ', rs.result.nModified);
          });
        } catch (e) {
          log.logFile('cronjob', 'cancelExpiredCashcode', e.stack, new Date());
        }

        let cronjobEvent = {
          className: 'cashcode',
          funcName: 'cancelExpiredCashcodeImpl',
          metadata: { ccid: cashcodeData.id, status: CashCode.STATUS.CANCEL }
        }

        eventStream.publishEvent(eventStream.EVENT_TYPE.PARALLEL, cronjobEvent);
      }

      return resultLog;
    }

    if (!isCorrectCashCode) {
      pubsub.publish('CASHCODE_FAILED', { cashcodeId: cashcodeData.id });
      resultLog.status = 1;
      return resultLog;
    }

    resultLog.cashcode = { id: cashcodeData.id, code: cashcodeData.code, transRefId: cashcodeData.transRefId, expiredAt: cashcodeData.expiredAt, status: cashcodeData.status, amount: cashcodeData.amount }
    return resultLog;
  },

  validateCashcodeExpiry: async function (validatingFields) {
    let { CASHCODE, BENEFICIARYPHONE } = validatingFields;

    let cashCode = await CashCode.find({ code: crypto.encrypt(CASHCODE), 'beneficiary.phone': BENEFICIARYPHONE, status: CashCode.STATUS.PENDING }).limit(1).meta({ enableExperimentalDeepTargets: true }).sort('id DESC');
    cashCode = cashCode[0];
    let errorLog = { cashCode: !!cashCode ? { id: cashCode.id, expiredAt: cashCode.expiredAt, beneficiary: cashCode.beneficiary } : 'null', fieldValue: validatingFields, status: 0 };
    if (!cashCode || cashCode.status == CashCode.STATUS.EXPIRED || moment(cashCode.expiredAt).diff(moment(), 'seconds') <= 0 || !CashCode.isValidCashCode(cashCode))
      errorLog.status = 1;

    return errorLog;
  },

  validateCashcodeStatus: async function (validatingFields) {
    let { CASHCODE, BENEFICIARYPHONE } = validatingFields;

    let cashCode = await CashCode.find({ code: crypto.encrypt(CASHCODE), 'beneficiary.phone': BENEFICIARYPHONE, status: CashCode.STATUS.PENDING }).limit(1).meta({ enableExperimentalDeepTargets: true }).sort('id DESC');
    cashCode = cashCode[0];
    let errorLog = { cashCode: !!cashCode ? { id: cashCode.id, status: cashCode.status, beneficiary: cashCode.beneficiary } : 'null', fieldValue: validatingFields, status: 0 };
    if (!cashCode || cashCode.status !== CashCode.STATUS.PENDING || (cashCode.checksum && !CashCode.isValidCashCode(cashCode)))
      errorLog.status = 1;

    return errorLog;
  },

  validateATMAmount: async function (validatingFields) {
    let { AMOUNT } = validatingFields;

    let atmAmount = 10000;
    try {
      atmAmount = Config.data.ATM_SETTING.subConfigs.AMOUNT_UNIT.value;
    } catch (e) {

    }
    let errorLog = { atmAmountUnit: atmAmount, fieldValue: validatingFields, status: 0 };
    if (Math.floor(AMOUNT / atmAmount) !== AMOUNT / atmAmount)
      errorLog.status = 1;

    return errorLog;
  },


  //Dev01 add 23.11.2019 for validate originTransaction // delete not use
  validateTransactionIsSuccess: async function (valdatingFields) {
    let { SENDERPHONE, SENDERCLIENT, RECEIVERPHONE, RECEIVERCLIENT, ORIGINTRANSREFID, AMOUNT, CURRENCY } = valdatingFields;
    let resultLog = { transaction: '', fieldValue: valdatingFields, status: 0 };

    try {
      let trans = await Transaction.findOne({ transRefId: ORIGINTRANSREFID, 'receiver.phone': SENDERPHONE, 'receiver.client': SENDERCLIENT, 'sender.phone': RECEIVERPHONE, 'sender.client': RECEIVERCLIENT, status: constant.STATUS.DONE, origAmount: AMOUNT, currency: CURRENCY }).meta({ enableExperimentalDeepTargets: true });
      if (!trans || trans.isRefund) {
        resultLog.status = 1;
      }

      else {
        resultLog.transaction = {
          id: trans.id, code: trans.code, name: trans.name,
          transRefId: trans.transRefId, isRefund: trans.isRefund,
          sender: trans.sender, receiver: trans.receiver,
          amount: trans.amount, currency: trans.currency, status: trans.status
        };
      }

    } catch (e) {
      resultLog.status = 1;
      log.logFile('TransValidation', 'validateTransactionIsSuccess', e.stack)

    }
    return resultLog;


  },


  // Dev01 add 25/11/2019 validated transaction can refund --- deleted (26/12/2019)
  validateTransactionCanRefund: async function (valdatingFields) {
    let { USERID, SENDERPHONE, SENDERCLIENT, RECEIVERPHONE, RECEIVERCLIENT, ORIGINTRANSREFID, AMOUNT, CURRENCY, SERVICEID } = valdatingFields;
    let resultLog = { transaction: '', fieldValue: valdatingFields, status: 0 };

    try {
      let trans = await Transaction.findOne({
        where: {
          transRefId: ORIGINTRANSREFID,
          'receiver.phone': SENDERPHONE,
          'receiver.client': SENDERCLIENT,
          'sender.phone': RECEIVERPHONE,
          'sender.client': RECEIVERCLIENT,
          status: constant.STATUS.DONE,
          origAmount: AMOUNT,
          currency: CURRENCY,
          or: [
            {
              "processedBy.id": USERID,
            },
            {
              "processedBy.owner.id": USERID,
            },
          ]
        }
      }).meta({ enableExperimentalDeepTargets: true });

      if (!trans || trans.isRefund) {
        resultLog.status = 1;
      }
      else {
        let service = await Service.findOne({ id: SERVICEID, status: 1 });
        if (!service || service.serviceToRefund != trans.service) {
          resultLog.status = 1;
        }
        else {
          resultLog.transaction = trans;
        }
      }

    } catch (e) {
      resultLog.status = 1;
      log.logFile('TransValidation', 'validateTransactionCanRefund', e.stack)

    }
    return resultLog;


  },

  /**
   * validate with MDR (CREDITFEE from original transaction)
   * version 1.0.0 2021-11-09
   */
  validateMerchantBalanceToRefund: async function (validatingFields) {
    let { SENDERPHONE, SENDERCLIENT, SENDERID, AMOUNT, CREDITFEE, CURRENCY, DEBITDISCOUNT } = validatingFields;
    if (!SENDERID || AMOUNT == undefined || AMOUNT == null || !CURRENCY) {
      let resultLog = { status: 1 };
      return resultLog;
    }
    let pocketSender = await Pocket.findOne({ id: SENDERID, currency: CURRENCY, status: Pocket.STATUS.ACTIVE });
    let senderOffer = null, pocketMinAmount = 0;
    if (SENDERPHONE && SENDERCLIENT) {
      let senderObject = await sails.models[SENDERCLIENT].findOne({ phone: SENDERPHONE, status: constant.STATUS.ACTIVE });
      if (senderObject.offer) {
        senderOffer = await OfferFactory.findOne({ id: senderObject.offer });
        pocketMinAmount = (pocketSender.type === 'prim' ? senderOffer.primPocketConfig : senderOffer.secondaryPocketConfig)[CURRENCY].min || 0;
      }
    }

    //pocketSender = common.filterPublicFields('pocket', pocketSender);

    let resultLog = {
      pocket: !!pocketSender ? { id: pocketSender.id, balance: pocketSender.balance } : 'null',
      offer: senderOffer ? { id: senderOffer.id, primPocketConfig: senderOffer.primPocketConfig, secondaryPocketConfig: senderOffer.secondaryPocketConfig } : 'null',
      fieldValue: validatingFields, status: 0
    };
    if (!pocketSender || (AMOUNT - CREDITFEE - DEBITDISCOUNT > pocketSender.balance - pocketMinAmount)) {
      resultLog.status = 1;
    }

    return resultLog;
  },

  /**
           * @author  Dev03
           * @function: validate for transaction link bank account.  Account name must the same name of account wallet(12/12/2019)
           *
  */
  validateAccountName: async function (validatingFields) {
    let { SENDERPHONE, SENDERCLIENT, ACCOUNTNAME } = validatingFields;
    let resultLog = {
      fieldValue: validatingFields, status: 0
    };
    if (!SENDERPHONE || !SENDERCLIENT || !ACCOUNTNAME) {
      resultLog.status = 1
    } else {
      let userData = await sails.models[SENDERCLIENT].findOne({ phone: SENDERPHONE, status: Pocket.STATUS.ACTIVE });
      resultLog.user = { id: (userData || {}).id, name: (userData || {}).name };

      if (!userData || userData.name.trim().toLowerCase() !== ACCOUNTNAME.trim().toLowerCase()) {
        resultLog.status = 1
      }
    }

    return resultLog
  },

  /**
           * @author  Dev03
           * @function: validate for transaction link bank account.  Account name must the same name of account wallet(21/12/2019)
           *
  */

  validateAmountPayMerchant: async function (validatingFields) {
    let { TRANSACTIONID, REQUESTID, AMOUNT, REFERENCENUMBER } = validatingFields;
    let resultLog = {
      fieldValue: validatingFields, status: 0
    };

    if (REQUESTID) {
      let requestInfo = await Request.findOne({ where: { id: REQUESTID } });
      resultLog.request = requestInfo ? { id: requestInfo.id, amount: requestInfo.amount } : null;
      if (!requestInfo || requestInfo && requestInfo.amount !== AMOUNT) {
        resultLog.status = 1
      }
    }
    if (REFERENCENUMBER) {
      let qrcode = await QRCode.findOne({ where: { code: REFERENCENUMBER } });
      resultLog.qrcode = qrcode ? { id: qrcode.id, amount: qrcode.amount } : null;
      if (!qrcode || qrcode && qrcode.amount !== AMOUNT) {
        resultLog.status = 1
      }
    }


    return resultLog
  },


  validateViuAmount: async function (validatingFields) {
    let { AMOUNT } = validatingFields;

    let errorLog = { billerAmount: 'null', fieldValue: validatingFields, status: 0 };
    try {
      let billerAmount = Config.data.BILLERCONFIG.subConfigs.VIU_AMOUNT.value;
      errorLog.billerAmount = billerAmount;
      if (billerAmount.indexOf(AMOUNT) == -1)
        errorLog.status = 1
    } catch (e) {
    }

    return errorLog;
  },

  validateVakokAmount: async function (validatingFields) {
    let { AMOUNT } = validatingFields;

    let errorLog = { billerAmount: 'null', fieldValue: validatingFields, status: 0 };
    try {
      let billerAmount = Config.data.BILLERCONFIG.subConfigs.VAKOK_AMOUNT.value;
      errorLog.billerAmount = billerAmount;
      if (billerAmount.indexOf(AMOUNT) == -1)
        errorLog.status = 1
    } catch (e) {
    }

    return errorLog;
  },

  /**
    * @author Dev02
    * @description biller validation (not transaction validation)
    * @param validatingFields
    * @returns {Promise<{billerAmount: string, fieldValue: *, status: number}>}
  */
  validateViberOutBillerAmount: async function (validatingFields) {
    let { AMOUNT } = validatingFields;

    let errorLog = { billerAmount: 'null', fieldValue: validatingFields, status: 0 };
    try {
      let billerAmount = Config.data.BILLERCONFIG.subConfigs.VIBEROUT_AMOUNT.value;
      errorLog.billerAmount = billerAmount;
      if (AMOUNT < billerAmount[0] || AMOUNT > billerAmount[1]) {
        errorLog.status = 1;
      }
    } catch (e) { }

    return errorLog;
  },

  validateEasyPointBillerAmount: async function (validatingFields) {
    let { AMOUNT } = validatingFields;

    let errorLog = { billerAmount: 'null', fieldValue: validatingFields, status: 0 };
    try {
      let billerAmount = Config.data.BILLERCONFIG.subConfigs.EASYPOINT_AMOUNT.value;
      errorLog.billerAmount = billerAmount;
      if (AMOUNT < billerAmount[0] || AMOUNT > billerAmount[1]) {
        errorLog.status = 1;
      }
    } catch (e) { }

    return errorLog;
  },

  validateYtalkAmount: async function (validatingFields) {
    let { AMOUNT } = validatingFields;

    let errorLog = { billerAmount: 'null', fieldValue: validatingFields, status: 0 };
    try {
      let billerAmount = Config.data.BILLERCONFIG.subConfigs.YTALK_AMOUNT.value;
      errorLog.billerAmount = billerAmount;
      if (billerAmount.indexOf(AMOUNT) == -1)
        errorLog.status = 1
    } catch (e) { }

    return errorLog;
  },

  validateItunesAmount: async function (validatingFields) {
    let { AMOUNT } = validatingFields;

    let errorLog = { billerAmount: 'null', fieldValue: validatingFields, status: 0 };
    try {
      let billerAmount = Config.data.BILLERCONFIG.subConfigs.ITUNES_AMOUNT.value;
      errorLog.billerAmount = billerAmount;
      if (billerAmount.indexOf(AMOUNT) == -1)
        errorLog.status = 1
    } catch (e) { }

    return errorLog;
  },

  validateGooglePlayAmount: async function (validatingFields) {
    let { AMOUNT } = validatingFields;

    let errorLog = { billerAmount: 'null', fieldValue: validatingFields, status: 0 };
    try {
      let billerAmount = Config.data.BILLERCONFIG.subConfigs.GOOGLEPLAY_AMOUNT.value;
      errorLog.billerAmount = billerAmount;
      if (billerAmount.indexOf(AMOUNT) == -1)
        errorLog.status = 1
    } catch (e) { }

    return errorLog;
  },

  validateMyPlayAmount: async function (validatingFields) {
    let { AMOUNT } = validatingFields;

    let errorLog = { billerAmount: 'null', fieldValue: validatingFields, status: 0 };
    try {
      let billerAmount = Config.data.BILLERCONFIG.subConfigs.MYPLAY_AMOUNT.value;
      errorLog.billerAmount = billerAmount;
      if (billerAmount.indexOf(AMOUNT) == -1)
        errorLog.status = 1
    } catch (e) { }

    return errorLog;
  },

  validateIflixAmount: async function (validatingFields) {
    let { AMOUNT } = validatingFields;

    let errorLog = { billerAmount: 'null', fieldValue: validatingFields, status: 0 };
    try {
      let billerAmount = Config.data.BILLERCONFIG.subConfigs.IFLIX_AMOUNT.value;
      errorLog.billerAmount = billerAmount;
      if (billerAmount.indexOf(AMOUNT) == -1)
        errorLog.status = 1
    } catch (e) { }

    return errorLog;
  },
  /****
           * @author  Dev01
           * @function:validateDailyLimitUser (new version)
           * @creator  : Dev01: init function
           * @editor1 : Dev02: change name (6/3/2020)
        */


  validateDailyLimitUser: async function (validatingFields) {
    let { USERID, SENDERPHONE, SENDERCLIENT, SENDERID, AMOUNT, DEBITFEE, OFFERID, SERVICEID, CURRENCY } = validatingFields;
    let resultLog = {
      fieldValue: validatingFields, status: 0
    };

    if (!USERID || !SENDERID || !SENDERPHONE || !SENDERCLIENT || isNaN(AMOUNT) || AMOUNT == null || !OFFERID || !SERVICEID || !CURRENCY) {
      resultLog.status = 1;
      return resultLog;

    }
    let currentDate = moment().format('YYYY-MM-DD');
    let serviceConfig = await ServiceConfig.findOne({ offer: OFFERID, service: SERVICEID });
    let senderStatistic = await sails.models[`${SENDERCLIENT}statistic`].findOne({ user: USERID });
    try {
      resultLog = {
        serviceConfig: {
          offer: OFFERID,
          service: SERVICEID,
          limitInPeriod: { daily: serviceConfig.limitInPeriod.daily },
          updatedAt: serviceConfig.updatedAt
        },
        statistic: {
          user: senderStatistic.user,
          transRecords: { daily: senderStatistic.transRecords.daily[currentDate][SERVICEID][SENDERID] }
        },
        fieldValue: validatingFields, status: 0
      };

      let limitConfig = serviceConfig.limitInPeriod.daily[CURRENCY];
      let tradingRecord = senderStatistic.transRecords.daily[currentDate][SERVICEID][SENDERID];

      if (tradingRecord && limitConfig.max && tradingRecord.amount + AMOUNT > limitConfig.max) {
        resultLog.status = 1;
      }
    } catch (e) {
      if (!senderStatistic) resultLog.status = 1
    }

    return resultLog;
  },

  /****
          * @author  Dev01
          * @function:validateWeeklyLimitUser (new version)
          * @creator  : Dev01: init function
          * @editor1 : Dev02: change name (6/3/2020)
       */


  validateWeeklyLimitUser: async function (validatingFields) {
    let { USERID, SENDERID, SENDERPHONE, SENDERCLIENT, AMOUNT, DEBITFEE, OFFERID, SERVICEID, CURRENCY } = validatingFields;
    let resultLog = {
      fieldValue: validatingFields, status: 0
    };

    if (!USERID || !SENDERID || !SENDERPHONE || !SENDERCLIENT || !SENDERID || isNaN(AMOUNT) || AMOUNT == null || !OFFERID || !SERVICEID || !CURRENCY) {
      resultLog.status = 1;
      return resultLog;

    }
    let currentWeek = moment().week();
    let serviceConfig = await ServiceConfig.findOne({ offer: OFFERID, service: SERVICEID });
    // let senderStatistic = await sails.models[`${SENDERCLIENT}statistic`].findOne({ phone: SENDERPHONE });
    let senderStatistic = await sails.models[`${SENDERCLIENT}statistic`].findOne({ user: USERID });

    try {
      resultLog = {
        serviceConfig: {
          offer: OFFERID,
          service: SERVICEID,
          limitInPeriod: { weekly: serviceConfig.limitInPeriod.weekly },
          updatedAt: serviceConfig.updatedAt
        },
        statistic: {
          user: senderStatistic.user,
          transRecords: { monthly: senderStatistic.transRecords.weekly[currentWeek][SERVICEID][SENDERID] }
        },
        fieldValue: validatingFields, status: 0
      };

      let limitConfig = serviceConfig.limitInPeriod.weekly[CURRENCY];
      let tradingRecord = senderStatistic.transRecords.weekly[currentWeek][SERVICEID][SENDERID];

      if (tradingRecord && limitConfig.max && tradingRecord.amount + AMOUNT > limitConfig.max) {
        resultLog.status = 1;
      }
    } catch (e) {
      if (!senderStatistic) resultLog.status = 1
    }

    return resultLog;
  },

  /****
        * @author  Dev01
        * @function:validateMonthlyLimitUser (new version)
        * @creator  : Dev01: init function
        * @editor1 : Dev02: change name (6/3/2020)
     */

  validateMonthlyLimitUser: async function (validatingFields) {
    let { USERID, SENDERPHONE, SENDERCLIENT, SENDERID, AMOUNT, DEBITFEE, OFFERID, SERVICEID, CURRENCY } = validatingFields;
    let resultLog = {
      fieldValue: validatingFields, status: 0
    };

    if (!USERID || !SENDERID || !SENDERPHONE || !SENDERCLIENT || !SENDERID || isNaN(AMOUNT) || AMOUNT == null || !OFFERID || !SERVICEID || !CURRENCY) {
      resultLog.status = 1;
      return resultLog;

    }
    let currentMonth = moment().format('M');
    let serviceConfig = await ServiceConfig.findOne({ offer: OFFERID, service: SERVICEID });
    // let senderStatistic = await sails.models[`${SENDERCLIENT}statistic`].findOne({ phone: SENDERPHONE });
    let senderStatistic = await sails.models[`${SENDERCLIENT}statistic`].findOne({ user: USERID });

    try {
      resultLog = {
        serviceConfig: {
          offer: OFFERID,
          service: SERVICEID,
          limitInPeriod: { monthly: serviceConfig.limitInPeriod.monthly },
          updatedAt: serviceConfig.updatedAt
        },
        statistic: {
          user: senderStatistic.user,
          transRecords: { monthly: senderStatistic.transRecords.monthly[currentMonth][SERVICEID][SENDERID] }
        },
        fieldValue: validatingFields, status: 0
      };

      let limitConfig = serviceConfig.limitInPeriod.monthly[CURRENCY];
      let tradingRecord = senderStatistic.transRecords.monthly[currentMonth][SERVICEID][SENDERID];

      if (tradingRecord && limitConfig.max && tradingRecord.amount + AMOUNT > limitConfig.max) {
        resultLog.status = 1;
      }
    } catch (e) {
      if (!senderStatistic) resultLog.status = 1
    }

    return resultLog;
  },

  /****
       * @author  Dev01
       * @function:validateIntervalLimit (new version)
       * @creator  : Dev01: init function
       * @editor1 : Dev02: change name (6/3/2020)
    */
  validateIntervalLimit: async function (validatingFields) {
    let { USERID, SENDERID, SENDERPHONE, SENDERCLIENT, OFFERID, SERVICEID, CURRENCY } = validatingFields;
    let resultLog = {
      fieldValue: validatingFields, status: 0
    };

    if (!USERID || !SENDERID || !SENDERPHONE || !SENDERCLIENT || !OFFERID || !SERVICEID || !CURRENCY) {
      resultLog.status = 1;
      return resultLog;

    }

    let serviceConfig = await ServiceConfig.findOne({ offer: OFFERID, service: SERVICEID });
    // let senderStatistic = await sails.models[`${SENDERCLIENT}statistic`].findOne({ phone: SENDERPHONE });
    let senderStatistic = await sails.models[`${SENDERCLIENT}statistic`].findOne({ user: USERID });
    try {
      resultLog = {
        serviceConfig: {
          offer: OFFERID,
          service: SERVICEID,
          limitInterval: serviceConfig.limitInterval,
          updatedAt: serviceConfig.updatedAt
        },
        statistic: {
          user: senderStatistic.user,
          transTimeRecords: {}
        },
        fieldValue: validatingFields, status: 0,
        transTimeRecords: {}
      };
      resultLog.transTimeRecords[SERVICEID] = { lastTransAt: senderStatistic.transTimeRecords[SERVICEID].lastTransAt };

      let limitConfig = serviceConfig.limitInterval;
      let tradingRecord = senderStatistic.transTimeRecords[SERVICEID]?.lastTransAt;

      if (moment().diff(moment(tradingRecord), 'seconds') < limitConfig) {
        resultLog.status = 1;
      }
    } catch (e) {
      if (!senderStatistic) resultLog.status = 1
    }

    return resultLog;

  },

  validateAmiUnit: async function (validatingFields) {
    let { UNIT } = validatingFields;
    let errorLog = { billerUnit: 'null', fieldValue: validatingFields, status: 0 };
    try {
      let billerUnit = Config.data.BILLERCONFIG.subConfigs.AMI_UNIT.value;
      errorLog.billerUnit = billerUnit;
      if (billerUnit.indexOf(Number(UNIT)) == -1)
        errorLog.status = 1
    } catch (e) { }

    return errorLog;
  },

  /****
       * @author  Dev02
       * @function: validateExternalTransaction (use to validate all transaction from third party)
       * @creator  : Dev02: init function
 
    */

  validateExternalTransaction: async function (validatingFields) {
    let { SERVICEID, CHANNEL, TRANSACTIONID } = validatingFields;
    let resultLog = { fieldValue: validatingFields, status: 0 };
    try {
      if (!SERVICEID || !CHANNEL || !TRANSACTIONID) {
        resultLog.status = 1;
        return resultLog;
      }
      let trans = await Transaction.find({ service: SERVICEID, channel: CHANNEL, extTransId: TRANSACTIONID, status: constant.STATUS.DONE }).select(['id', 'transRefId']).limit(1).sort('id desc');
      if (trans && trans.length > 0) {
        resultLog.transaction = trans[0];
        resultLog.status = 1;
      } else
        resultLog.transaction = null;
    } catch (e) {
      log.logFile('TransValidation', 'validateExternalTransaction', e.stack);
      resultLog.status = 1
    }

    return resultLog;
  },
  /****
         * @author  Dev02
         * @function: validate beneficiary is sender
         * @creator  : Dev02: init function
 
      */

  validateBeneficiaryIsSender: async function (validatingFields) {
    let { BENEFICIARYPHONE, SENDERPHONE } = validatingFields;
    let resultLog = { fieldValue: validatingFields, status: 0 };
    if (!BENEFICIARYPHONE || !SENDERPHONE || SENDERPHONE != BENEFICIARYPHONE) {
      resultLog.status = 1;
    }
    return resultLog;

  },
  validateBeneficiaryIsDepositor: async function (validatingFields) {
    let { BENEFICIARYPHONE, DEPOSITORPHONE } = validatingFields;
    let resultLog = { fieldValue: validatingFields, status: 0 };
    if (BENEFICIARYPHONE && DEPOSITORPHONE && DEPOSITORPHONE == BENEFICIARYPHONE) {
      resultLog.status = 1;
    }
    return resultLog;

  },

  // validate Receiver is Customer

  validateReceiverIsCustomer: async function (validatingFields) {
    try {
      let { RECEIVERPHONE, RECEIVERCLIENT } = validatingFields;

      if (RECEIVERCLIENT !== 'customer') {
        return { fieldValue: validatingFields, status: 1 }
      }

      let userObject = await sails.models[RECEIVERCLIENT].findOne({ phone: RECEIVERPHONE, status: constant.STATUS.ACTIVE });
      if (!userObject) {
        return { customer: 'null', fieldValue: validatingFields, status: 1 }
      }
      // let receiverObject = await sails.models[RECEIVERCLIENT].findOne({phone: RECEIVERPHONE});
      let resultLog = { customer: { id: userObject.id, phone: userObject.phone }, fieldValue: validatingFields, status: 0 };

      return resultLog;
    } catch (err) {
      let resultLog = { fieldValue: validatingFields, status: 1 };
      return resultLog;
    }
  },

  /**
   * validate Biller is on Aggregator own
   * @param validatingFields
   * @returns {Promise<void>}
   */
  validateOwnerAggregator: async function (validatingFields) {
    let { SENDERPHONE, SENDERCLIENT, RECEIVERPHONE, RECEIVERCLIENT } = validatingFields;
    let result = { fieldValue: validatingFields, status: 0 };
    if (SENDERCLIENT !== 'biller' || RECEIVERCLIENT !== 'aggregator' || !SENDERPHONE || !RECEIVERPHONE) {
      result.status = 1;
    } else {
      let biller = await Biller.findOne({ where: { phone: SENDERPHONE, status: 'active' }, select: ['ownerAggregator'] });
      result.biller = biller || {};
      if (!biller) {
        result.status = 1;
      }
      else {
        let aggregator = await Aggregator.findOne({ where: { phone: RECEIVERPHONE, status: 'active' }, select: ['name'] });
        result.aggregator = aggregator || {};
        if (!aggregator || biller.ownerAggregator !== aggregator.id)
          result.status = 1;

      }
    }

    return result;

  },


  /****
         * @author  Dev02
         * @function: validateBankAccount
         * @creator  :Dev02: init function(06/07/2020)
      */
  validateBankAccountName: async function (validatingFields) {
    let { ACCOUNTNO, ACCOUNTNAME } = validatingFields;
    let result = { fieldValue: validatingFields, status: 0 };
    if (!ACCOUNTNO || !ACCOUNTNAME) {
      result.status = 1;
    } else {
      let requestParams = {
        accountNumber: ACCOUNTNO
      };
      let checkAccount = await restApi.request(Config.data.BANK_CONFIGURATION.subConfigs.URL.value + Config.data.BANK_CONFIGURATION.subConfigs.VALIDATE_BANK_ACCOUNT.value, null, requestParams);
      result.account = checkAccount && checkAccount.err == 0 ? checkAccount.data : checkAccount;
      if (!checkAccount || checkAccount.err !== 0 || checkAccount.data.custname !== ACCOUNTNAME) {
        result.status = 1;
      }
    }
    return result;

  },

  /****
        * @author  Dev02
        * @function: validateExternalTransactionThirdParty (Use for thirdparty)
        * @creator  :Dev02: init function(09/07/2020)
     */
  validateExternalTransactionThirdParty: async function (validatingFields) {
    let { EXTERNALTRANSACTIONID, USERID } = validatingFields;
    let result = { fieldValue: validatingFields, status: 0 };
    if (!EXTERNALTRANSACTIONID) {
      result.status = 1;
    } else {
      let trans = await Transaction.find({ 'refFields.EXTERNALTRANSACTIONID': EXTERNALTRANSACTIONID, 'processedBy.id': USERID }).select(['id', 'code', 'processedBy']).select(['id', 'transRefId']).limit(1).meta({ enableExperimentalDeepTargets: true });
      if (trans.length > 0) {
        result.transaction = trans[0];
        result.status = 1;
      }
    }
    return result;

  },

  /****
       * @author  Dev02
       * @function: validateSubUserIsUser
       * @creator  :Dev02: init function(16/08/2020)
    */
  validateSubUserIsUser: async function (validatingFields) {
    let { SUBUSERPHONE, SUBUSERCLIENT, USERID } = validatingFields;
    let result = { fieldValue: validatingFields, status: 0 };
    try {
      let userObject = await sails.models[SUBUSERCLIENT].findOne({ id: USERID, status: constant.STATUS.ACTIVE }).select(['id', 'name', 'phone']);
      if (!userObject) {
        return { userObject: 'null', fieldValue: validatingFields, status: 1 }
      }
      result.userObject = userObject;
      if (userObject && userObject.phone != SUBUSERPHONE) {
        result.status = 1
      }
      return result;
    } catch (err) {
      result.status = 1;
      return result;
    }

  },




  /****
           * @author  Dev02
           * @function:validateDailyLimitSender (new version)
           * @creator  : Dev02: init function (26/11/2020)
        */


  validateDailyLimitSender: async function (validatingFields) {
    let { SENDERUSERID, SENDERPHONE, SENDERCLIENT, SENDERID, AMOUNT, DEBITFEE, OFFERID, SERVICEID, CURRENCY } = validatingFields;
    let resultLog = {
      fieldValue: validatingFields, status: 0
    };

    if (!SENDERUSERID || !SENDERID || !SENDERPHONE || !SENDERCLIENT || isNaN(AMOUNT) || AMOUNT == null || !OFFERID || !SERVICEID || !CURRENCY) {
      resultLog.status = 1;
      return resultLog;

    }
    let currentDate = moment().format('YYYY-MM-DD');
    let serviceConfig = await ServiceConfig.findOne({ offer: OFFERID, service: SERVICEID });
    let senderStatistic = await sails.models[`${SENDERCLIENT}statistic`].findOne({ user: SENDERUSERID });
    try {
      resultLog = {
        serviceConfig: {
          offer: OFFERID,
          service: SERVICEID,
          limitInPeriod: { daily: serviceConfig.limitInPeriod.daily },
          updatedAt: serviceConfig.updatedAt
        },
        statistic: {
          user: senderStatistic.user,
          transRecords: { daily: senderStatistic.transRecords.daily[currentDate][SERVICEID][SENDERID] }
        },
        fieldValue: validatingFields, status: 0
      };

      let limitConfig = serviceConfig.limitInPeriod.daily[CURRENCY];
      let tradingRecord = senderStatistic.transRecords.daily[currentDate][SERVICEID][SENDERID];

      if (tradingRecord && limitConfig.max && tradingRecord.amount + AMOUNT > limitConfig.max) {
        resultLog.status = 1;
      }
    } catch (e) {
      if (!senderStatistic) resultLog.status = 1
    }

    return resultLog;
  },


  /****
           * @author  Dev02
           * @function:validateWeeklyLimitSender (new version)
           * @creator  : Dev02: init function (26/11/2020)
        */

  validateWeeklyLimitSender: async function (validatingFields) {
    let { SENDERUSERID, SENDERID, SENDERPHONE, SENDERCLIENT, AMOUNT, DEBITFEE, OFFERID, SERVICEID, CURRENCY } = validatingFields;
    let resultLog = {
      fieldValue: validatingFields, status: 0
    };

    if (!SENDERUSERID || !SENDERID || !SENDERPHONE || !SENDERCLIENT || !SENDERID || isNaN(AMOUNT) || AMOUNT == null || !OFFERID || !SERVICEID || !CURRENCY) {
      resultLog.status = 1;
      return resultLog;

    }
    let currentWeek = moment().week();
    let serviceConfig = await ServiceConfig.findOne({ offer: OFFERID, service: SERVICEID });
    // let senderStatistic = await sails.models[`${SENDERCLIENT}statistic`].findOne({ phone: SENDERPHONE });
    let senderStatistic = await sails.models[`${SENDERCLIENT}statistic`].findOne({ user: SENDERUSERID });

    try {
      resultLog = {
        serviceConfig: {
          offer: OFFERID,
          service: SERVICEID,
          limitInPeriod: { weekly: serviceConfig.limitInPeriod.weekly },
          updatedAt: serviceConfig.updatedAt
        },
        statistic: {
          user: senderStatistic.user,
          transRecords: { monthly: senderStatistic.transRecords.weekly[currentWeek][SERVICEID][SENDERID] }
        },
        fieldValue: validatingFields, status: 0
      };

      let limitConfig = serviceConfig.limitInPeriod.weekly[CURRENCY];
      let tradingRecord = senderStatistic.transRecords.weekly[currentWeek][SERVICEID][SENDERID];

      if (tradingRecord && limitConfig.max && tradingRecord.amount + AMOUNT > limitConfig.max) {
        resultLog.status = 1;
      }
    } catch (e) {
      if (!senderStatistic) resultLog.status = 1
    }

    return resultLog;
  },

  /****
            * @author  Dev02
            * @function:validateMonthlyLimitSender (new version)
            * @creator  : Dev02: init function (26/11/2020)
         */

  validateMonthlyLimitSender: async function (validatingFields) {
    let { SENDERUSERID, SENDERPHONE, SENDERCLIENT, SENDERID, AMOUNT, DEBITFEE, OFFERID, SERVICEID, CURRENCY } = validatingFields;
    let resultLog = {
      fieldValue: validatingFields, status: 0
    };

    if (!SENDERUSERID || !SENDERID || !SENDERPHONE || !SENDERCLIENT | isNaN(AMOUNT) || AMOUNT == null || !OFFERID || !SERVICEID || !CURRENCY) {
      resultLog.status = 1;
      return resultLog;

    }
    let currentMonth = moment().format('M');
    let serviceConfig = await ServiceConfig.findOne({ offer: OFFERID, service: SERVICEID });
    // let senderStatistic = await sails.models[`${SENDERCLIENT}statistic`].findOne({ phone: SENDERPHONE });
    let senderStatistic = await sails.models[`${SENDERCLIENT}statistic`].findOne({ user: SENDERUSERID });

    try {
      resultLog = {
        serviceConfig: {
          offer: OFFERID,
          service: SERVICEID,
          limitInPeriod: { monthly: serviceConfig.limitInPeriod.monthly },
          updatedAt: serviceConfig.updatedAt
        },
        statistic: {
          user: senderStatistic.user,
          transRecords: { monthly: senderStatistic.transRecords.monthly[currentMonth][SERVICEID][SENDERID] }
        },
        fieldValue: validatingFields, status: 0
      };

      let limitConfig = serviceConfig.limitInPeriod.monthly[CURRENCY];
      let tradingRecord = senderStatistic.transRecords.monthly[currentMonth][SERVICEID][SENDERID];

      if (tradingRecord && limitConfig.max && tradingRecord.amount + AMOUNT > limitConfig.max) {
        resultLog.status = 1;
      }
    } catch (e) {
      if (!senderStatistic) resultLog.status = 1
    }

    return resultLog;
  },

  /****
            * @author  Dev02
            * @function:validateIntervalLimitSender (new version)
            * @creator  : Dev02: init function (26/11/2020)
         */
  validateIntervalLimitSender: async function (validatingFields) {
    let { SENDERUSERID, SENDERID, SENDERPHONE, SENDERCLIENT, OFFERID, SERVICEID, CURRENCY } = validatingFields;
    let resultLog = {
      fieldValue: validatingFields, status: 0
    };

    if (!SENDERUSERID || !SENDERID || !SENDERPHONE || !SENDERCLIENT || !OFFERID || !SERVICEID || !CURRENCY) {
      resultLog.status = 1;
      return resultLog;

    }

    let serviceConfig = await ServiceConfig.findOne({ offer: OFFERID, service: SERVICEID });
    // let senderStatistic = await sails.models[`${SENDERCLIENT}statistic`].findOne({ phone: SENDERPHONE });
    let senderStatistic = await sails.models[`${SENDERCLIENT}statistic`].findOne({ user: SENDERUSERID });
    try {
      resultLog = {
        serviceConfig: {
          offer: OFFERID,
          service: SERVICEID,
          limitInterval: serviceConfig.limitInterval,
          updatedAt: serviceConfig.updatedAt
        },
        statistic: {
          user: senderStatistic.user,
          transTimeRecords: {}
        },
        fieldValue: validatingFields, status: 0,
        transTimeRecords: {}
      };
      resultLog.transTimeRecords[SERVICEID] = { lastTransAt: senderStatistic.transTimeRecords[SERVICEID].lastTransAt };

      let limitConfig = serviceConfig.limitInterval;
      let tradingRecord = senderStatistic.transTimeRecords[SERVICEID].lastTransAt;

      if (moment().diff(moment(tradingRecord), 'seconds') < limitConfig) {
        resultLog.status = 1;
      }
    } catch (e) {
      if (!senderStatistic) resultLog.status = 1
    }

    return resultLog;

  },






  /****
        * @author  Dev02
        * @function:validateDailyLimitReceiver (new version)
        * @creator  : Dev02: init function (26/11/2020)
     */


  validateDailyLimitReceiver: async function (validatingFields) {
    let { RECEIVERUSERID, RECEIVERPHONE, RECEIVERCLIENT, RECEIVERID, AMOUNT, DEBITFEE, OFFERID, SERVICEID, CURRENCY } = validatingFields;
    let resultLog = {
      fieldValue: validatingFields, status: 0
    };

    if (!RECEIVERUSERID || !RECEIVERID || !RECEIVERPHONE || !RECEIVERCLIENT || isNaN(AMOUNT) || AMOUNT == null || !OFFERID || !SERVICEID || !CURRENCY) {
      resultLog.status = 1;
      return resultLog;

    }
    let currentDate = moment().format('YYYY-MM-DD');
    let serviceConfig = await ServiceConfig.findOne({ offer: OFFERID, service: SERVICEID });
    let senderStatistic = await sails.models[`${RECEIVERCLIENT}statistic`].findOne({ user: RECEIVERUSERID });
    try {
      resultLog = {
        serviceConfig: {
          offer: OFFERID,
          service: SERVICEID,
          limitInPeriod: { daily: serviceConfig.limitInPeriod.daily },
          updatedAt: serviceConfig.updatedAt
        },
        statistic: {
          user: senderStatistic.user,
          transRecords: { daily: senderStatistic.transRecords.daily[currentDate][SERVICEID][RECEIVERID] }
        },
        fieldValue: validatingFields, status: 0
      };

      let limitConfig = serviceConfig.limitInPeriod.daily[CURRENCY];
      let tradingRecord = senderStatistic.transRecords.daily[currentDate][SERVICEID][RECEIVERID];

      if (tradingRecord && limitConfig.max && tradingRecord.amount + AMOUNT > limitConfig.max) {
        resultLog.status = 1;
      }
    } catch (e) {
      if (!senderStatistic) resultLog.status = 1
    }

    return resultLog;
  },


  /****
           * @author  Dev02
           * @function:validateWeeklyLimitReceiver (new version)
           * @creator  : Dev02: init function (26/11/2020)
        */

  validateWeeklyLimitReceiver: async function (validatingFields) {
    let { RECEIVERUSERID, RECEIVERID, RECEIVERPHONE, RECEIVERCLIENT, AMOUNT, DEBITFEE, OFFERID, SERVICEID, CURRENCY } = validatingFields;
    let resultLog = {
      fieldValue: validatingFields, status: 0
    };

    if (!RECEIVERUSERID || !RECEIVERID || !RECEIVERPHONE || !RECEIVERCLIENT || !RECEIVERID || isNaN(AMOUNT) || AMOUNT == null || !OFFERID || !SERVICEID || !CURRENCY) {
      resultLog.status = 1;
      return resultLog;

    }
    let currentWeek = moment().week();
    let serviceConfig = await ServiceConfig.findOne({ offer: OFFERID, service: SERVICEID });
    // let senderStatistic = await sails.models[`${RECEIVERCLIENT}statistic`].findOne({ phone: RECEIVERPHONE });
    let senderStatistic = await sails.models[`${RECEIVERCLIENT}statistic`].findOne({ user: RECEIVERUSERID });

    try {
      resultLog = {
        serviceConfig: {
          offer: OFFERID,
          service: SERVICEID,
          limitInPeriod: { weekly: serviceConfig.limitInPeriod.weekly },
          updatedAt: serviceConfig.updatedAt
        },
        statistic: {
          user: senderStatistic.user,
          transRecords: { monthly: senderStatistic.transRecords.weekly[currentWeek][SERVICEID][RECEIVERID] }
        },
        fieldValue: validatingFields, status: 0
      };

      let limitConfig = serviceConfig.limitInPeriod.weekly[CURRENCY];
      let tradingRecord = senderStatistic.transRecords.weekly[currentWeek][SERVICEID][RECEIVERID];

      if (tradingRecord && limitConfig.max && tradingRecord.amount + AMOUNT > limitConfig.max) {
        resultLog.status = 1;
      }
    } catch (e) {
      if (!senderStatistic) resultLog.status = 1
    }

    return resultLog;
  },

  /****
            * @author  Dev02
            * @function:validateMonthlyLimitReceiver (new version)
            * @creator  : Dev02: init function (26/11/2020)
         */

  validateMonthlyLimitReceiver: async function (validatingFields) {
    let { RECEIVERUSERID, RECEIVERPHONE, RECEIVERCLIENT, RECEIVERID, AMOUNT, DEBITFEE, OFFERID, SERVICEID, CURRENCY } = validatingFields;
    let resultLog = {
      fieldValue: validatingFields, status: 0
    };

    if (!RECEIVERUSERID || !RECEIVERID || !RECEIVERPHONE || !RECEIVERCLIENT || !RECEIVERID || isNaN(AMOUNT) || AMOUNT == null || !OFFERID || !SERVICEID || !CURRENCY) {
      resultLog.status = 1;
      return resultLog;

    }
    let currentMonth = moment().format('M');
    let serviceConfig = await ServiceConfig.findOne({ offer: OFFERID, service: SERVICEID });
    // let senderStatistic = await sails.models[`${RECEIVERCLIENT}statistic`].findOne({ phone: RECEIVERPHONE });
    let senderStatistic = await sails.models[`${RECEIVERCLIENT}statistic`].findOne({ user: RECEIVERUSERID });

    try {
      resultLog = {
        serviceConfig: {
          offer: OFFERID,
          service: SERVICEID,
          limitInPeriod: { monthly: serviceConfig.limitInPeriod.monthly },
          updatedAt: serviceConfig.updatedAt
        },
        statistic: {
          user: senderStatistic.user,
          transRecords: { monthly: senderStatistic.transRecords.monthly[currentMonth][SERVICEID][RECEIVERID] }
        },
        fieldValue: validatingFields, status: 0
      };

      let limitConfig = serviceConfig.limitInPeriod.monthly[CURRENCY];
      let tradingRecord = senderStatistic.transRecords.monthly[currentMonth][SERVICEID][RECEIVERID];

      if (tradingRecord && limitConfig.max && tradingRecord.amount + AMOUNT > limitConfig.max) {
        resultLog.status = 1;
      }
    } catch (e) {
      if (!senderStatistic) resultLog.status = 1
    }

    return resultLog;
  },

  /****
            * @author  Dev02
            * @function:validateIntervalLimitReceiver (new version)
            * @creator  : Dev02: init function (26/11/2020)
         */
  validateIntervalLimitReceiver: async function (validatingFields) {
    let { RECEIVERUSERID, RECEIVERID, RECEIVERPHONE, RECEIVERCLIENT, OFFERID, SERVICEID, CURRENCY } = validatingFields;
    let resultLog = {
      fieldValue: validatingFields, status: 0
    };

    if (!RECEIVERUSERID || !RECEIVERID || !RECEIVERPHONE || !RECEIVERCLIENT || !OFFERID || !SERVICEID || !CURRENCY) {
      resultLog.status = 1;
      return resultLog;

    }

    let serviceConfig = await ServiceConfig.findOne({ offer: OFFERID, service: SERVICEID });
    // let senderStatistic = await sails.models[`${RECEIVERCLIENT}statistic`].findOne({ phone: RECEIVERPHONE });
    let senderStatistic = await sails.models[`${RECEIVERCLIENT}statistic`].findOne({ user: RECEIVERUSERID });
    try {
      resultLog = {
        serviceConfig: {
          offer: OFFERID,
          service: SERVICEID,
          limitInterval: serviceConfig.limitInterval,
          updatedAt: serviceConfig.updatedAt
        },
        statistic: {
          user: senderStatistic.user,
          transTimeRecords: {}
        },
        fieldValue: validatingFields, status: 0,
        transTimeRecords: {}
      };
      resultLog.transTimeRecords[SERVICEID] = { lastTransAt: senderStatistic.transTimeRecords[SERVICEID].lastTransAt };

      let limitConfig = serviceConfig.limitInterval;
      let tradingRecord = senderStatistic.transTimeRecords[SERVICEID].lastTransAt;

      if (moment().diff(moment(tradingRecord), 'seconds') < limitConfig) {
        resultLog.status = 1;
      }
    } catch (e) {
      if (!senderStatistic) resultLog.status = 1
    }

    return resultLog;

  },
  /****
              * @author  Dev02
              * @function:validateSubUserIsUser (use for validate user is submerchant)
              * @creator  : Dev02: init function (15/12/2020)
           */
  validateSubUserIsUser: async function (validatingFields) {
    let { USERID, CLIENT, SUBUSERPHONE, SUBUSERCLIENT } = validatingFields;
    let resultLog = { status: 0, subUser: {}, fieldValue: validatingFields };
    if (SUBUSERPHONE && SUBUSERCLIENT) {
      let userObject = await sails.models[SUBUSERCLIENT].findOne({ id: USERID, status: constant.STATUS.ACTIVE });
      if (!userObject) {
        return { subUser: 'null', fieldValue: validatingFields, status: 1 }
      }
      // let senderObject = await sails.models[SENDERCLIENT].findOne({phone: SENDERPHONE});
      let resultLog = { subUser: { id: userObject.id, phone: userObject.phone, owner: userObject.owner }, fieldValue: validatingFields, status: 0 };
      resultLog.status = userObject.phone !== SUBUSERPHONE ? 1 : resultLog.status;
    }
    return resultLog;

  },

  /**
    * @author  Dev02
    * @function: validateDuplicateTransForPGW (use for validate duplicate trans)
    * @creator  : Dev02: init function (12/01/2021)
  */
  validateDuplicateTransForPGW: async function (validatingFields) {
    let { REQUEST_TRANSRREFID, GATEWAY } = validatingFields;
    let resultLog = { status: 0, fieldValue: validatingFields };

    let paymentGateway = await PaymentGateWay.findOne({ requestTransRefId: REQUEST_TRANSRREFID, gateway: GATEWAY });
    resultLog.paymentGateway = paymentGateway ? { id: paymentGateway.id, status: paymentGateway.status } : 'null';
    if (!paymentGateway || paymentGateway.status != 'pending')
      resultLog.status = 1;

    return resultLog;
  },

  /**
    * @author  Dev02
    * @function: validateAmountTransForPGW ( )
    * @creator  : Dev02: init function (22/01/2021)
  */
  validateAmountTransForPGW: async function (validatingFields) {
    let { INVOICENO, AMOUNT, GATEWAY } = validatingFields;
    let resultLog = { status: 0, fieldValue: validatingFields };

    let paymentGateway = await PaymentGateWay.findOne({ invoiceNo: INVOICENO, gateway: GATEWAY });
    resultLog.paymentGateway = paymentGateway ? { id: paymentGateway.id, gateway: paymentGateway.gateway, transRefId: paymentGateway.transRefId, amount: paymentGateway.amount } : 'null';
    if (!paymentGateway || paymentGateway.amount != AMOUNT) {
      resultLog.status = 1;
    }

    return resultLog;
  },

  /**
   * @author  Dev02
   * @function: validateExistedTransForPGW ( check trans success, failed, cancelled via payment gateway )
   * @creator  : Dev02: init function (22/01/2021)
 */
  validateExistenceTransForPGW: async function (validatingFields) {
    let { REQUEST_TRANSRREFID, GATEWAY } = validatingFields;
    let resultLog = { status: 0, fieldValue: validatingFields };

    let paymentGateway = await PaymentGateWay.findOne({ requestTransRefId: REQUEST_TRANSRREFID, gateway: GATEWAY });
    resultLog.paymentGateway = paymentGateway ? { id: paymentGateway.id, status: paymentGateway.status } : 'null';
    if (!paymentGateway) {
      resultLog.status = 1;
    }

    return resultLog;
  },

  validateDiffOfferBetweenSenderAndReceiver: async function (validatingFields) {
    let { OFFERID, RECEIVERPHONE, RECEIVERCLIENT } = validatingFields;
    let resultLog = { status: 0, fieldValue: validatingFields };
    try {
      if (!RECEIVERPHONE || !RECEIVERCLIENT || !OFFERID) {
        resultLog.status = 1;
      }
      let receiver = await sails.models[RECEIVERCLIENT].findOne({ phone: RECEIVERPHONE, status: constant.STATUS.ACTIVE }).select(['id', 'phone', 'name', 'offer']);
      resultLog.receiver = receiver;
      if (!receiver || !receiver.offer || receiver.offer == OFFERID) {
        resultLog.status = 1;
      } else {
        let offer = await OfferFactory.findOne({ id: receiver.offer, status: 1 }).select(['id', 'name', 'status']);
        if (!offer) {
          resultLog.status = 1;
        }
      }
    } catch (e) {
      resultLog.status = 1
    }
    return resultLog;
  },

  /**
   * @author Dev01 22042021
   * @description bypass for internal account, just validate external account
   * @param validatingFields
   * @returns {Promise<{offer: *, sender: {accountType: *}, fieldValue: *, pocket: *, status: number}|{fieldValue: *, status: number}|{sender: {accountType: *}, fieldValue: *, status: number}|{sender: {accountType: *}, fieldValue: *, pocket: *, status: number}>}
   */
  validateExternalSenderAccountSufficiency: async function (validatingFields) {
    let { SENDERPHONE, SENDERCLIENT, SENDERID, AMOUNT, DEBITFEE, CURRENCY } = validatingFields;
    let resultLog = { fieldValue: validatingFields, status: 0 };
    if (!SENDERID || isNaN(AMOUNT) || !CURRENCY) {
      resultLog.status = 1;
      return resultLog;
    }

    let user = await sails.models[SENDERCLIENT].findOne({ phone: SENDERPHONE, status: constant.STATUS.ACTIVE });
    resultLog.user = { accountType: user.accountType };
    if (user.accountType && user.accountType.type == 'internal') {
      return resultLog; //bypass
    }
    let pocket = await Pocket.findOne({ id: SENDERID });
    resultLog.pocket = !!pocket ? { id: pocket.id, balance: pocket.balance, status: pocket.status, currency: pocket.currency } : 'null';
    if (!pocket || pocket.currency !== CURRENCY || pocket.status != Pocket.STATUS.ACTIVE) {
      resultLog.status = 1;
      return resultLog;
    }

    let offer = null, pocketMinAmount = 0;
    if (user.offer) {
      offer = await OfferFactory.findOne({ id: user.offer });
      resultLog.offer = offer ? { id: offer.id, primPocketConfig: offer.primPocketConfig, secondaryPocketConfig: offer.secondaryPocketConfig } : 'null';
      pocketMinAmount = (pocket.type === 'prim' ? offer.primPocketConfig : offer.secondaryPocketConfig)[CURRENCY].min || 0;
    }

    if (!pocket || AMOUNT + DEBITFEE > pocket.balance - pocketMinAmount) {
      resultLog.status = 1;
    }

    return resultLog;
  },

  /**
   * @author Dev01 22042021
   * @description bypass for internal account, just validate external account
   * @param validatingFields
   * @returns {Promise<{offer: *, sender: {accountType: *}, fieldValue: *, pocket: *, status: number}|{fieldValue: *, status: number}|{sender: {accountType: *}, fieldValue: *, status: number}|{sender: {accountType: *}, fieldValue: *, pocket: *, status: number}>}
   */
  validateInternalSenderAccountSufficiency: async function (validatingFields) {
    let { SENDERPHONE, SENDERCLIENT, SENDERID, AMOUNT, DEBITFEE, CURRENCY } = validatingFields;
    let resultLog = { fieldValue: validatingFields, status: 0 };
    if (!SENDERID || isNaN(AMOUNT) || !CURRENCY) {
      resultLog.status = 1;
      return resultLog;
    }

    let user = await sails.models[SENDERCLIENT].findOne({ phone: SENDERPHONE, status: constant.STATUS.ACTIVE });
    resultLog.user = { accountType: user.accountType };

    let pocket = await Pocket.findOne({ id: SENDERID });
    resultLog.pocket = !!pocket ? { id: pocket.id, balance: pocket.balance, status: pocket.status, currency: pocket.currency } : 'null';
    if (!pocket || pocket.currency !== CURRENCY || pocket.status != Pocket.STATUS.ACTIVE) {
      resultLog.status = 1;
      return resultLog;
    }

    let offer = null, pocketMinAmount = 0;
    if (user.offer) {
      offer = await OfferFactory.findOne({ id: user.offer });
      resultLog.offer = offer ? { id: offer.id, primPocketConfig: offer.primPocketConfig, secondaryPocketConfig: offer.secondaryPocketConfig } : 'null';
      pocketMinAmount = (pocket.type === 'prim' ? offer.primPocketConfig : offer.secondaryPocketConfig)[CURRENCY].min || 0;
    }

    if (user.accountType && user.accountType.type == 'internal') {
      pocket.balance += await sumPocketBalance(pocket.id);
    }
    if (!pocket || AMOUNT + DEBITFEE > pocket.balance - pocketMinAmount) {
      resultLog.status = 1;
    }

    return resultLog;
  },

  /**
   * @author Dev01 22042021
   * @description bypass for internal account, just validate external account
   * @param validatingFields
   * @returns {Promise<{offer: *, sender: {accountType: *}, fieldValue: *, pocket: *, status: number}|{fieldValue: *, status: number}|{sender: {accountType: *}, fieldValue: *, status: number}|{sender: {accountType: *}, fieldValue: *, pocket: *, status: number}>}
   */
  validateExternalReceiverAccountSufficiency: async function (validatingFields) {
    let { RECEIVERPHONE, RECEIVERCLIENT, RECEIVERID, AMOUNT, CREDITFEE, CURRENCY } = validatingFields;
    let resultLog = { fieldValue: validatingFields, status: 0 };
    if (!RECEIVERID || isNaN(AMOUNT) || !CURRENCY) {
      resultLog.status = 1;
      return resultLog;
    }

    let user = await sails.models[RECEIVERCLIENT].findOne({ phone: RECEIVERPHONE, status: constant.STATUS.ACTIVE });
    resultLog.user = { accountType: user.accountType };
    if (user.accountType && user.accountType.type == 'internal') {
      return resultLog; //bypass
    }
    let pocket = await Pocket.findOne({ id: RECEIVERID });
    resultLog.pocket = !!pocket ? { id: pocket.id, balance: pocket.balance, status: pocket.status, currency: pocket.currency } : 'null';
    if (!pocket || pocket.currency !== CURRENCY || pocket.status != Pocket.STATUS.ACTIVE) {
      resultLog.status = 1;
      return resultLog;
    }

    let offer = null, pocketMinAmount = 0;
    if (user.offer) {
      offer = await OfferFactory.findOne({ id: user.offer });
      resultLog.offer = offer ? { id: offer.id, primPocketConfig: offer.primPocketConfig, secondaryPocketConfig: offer.secondaryPocketConfig } : 'null';
      pocketMinAmount = (pocket.type === 'prim' ? offer.primPocketConfig : offer.secondaryPocketConfig)[CURRENCY].min || 0;
    }

    if (!pocket || CREDITFEE > pocket.balance + AMOUNT - pocketMinAmount) {
      resultLog.status = 1;
    }

    return resultLog;
  },

  /**
   * @author Dev01 22042021
   * @description bypass for internal account, just validate external account
   * @param validatingFields
   * @returns {Promise<{offer: *, sender: {accountType: *}, fieldValue: *, pocket: *, status: number}|{fieldValue: *, status: number}|{sender: {accountType: *}, fieldValue: *, status: number}|{sender: {accountType: *}, fieldValue: *, pocket: *, status: number}>}
   */
  validateInternalReceiverAccountSufficiency: async function (validatingFields) {
    let { RECEIVERPHONE, RECEIVERCLIENT, RECEIVERID, AMOUNT, CREDITFEE, CURRENCY } = validatingFields;
    let resultLog = { fieldValue: validatingFields, status: 0 };
    if (!RECEIVERID || isNaN(AMOUNT) || !CURRENCY) {
      resultLog.status = 1;
      return resultLog;
    }

    let user = await sails.models[RECEIVERCLIENT].findOne({ phone: RECEIVERPHONE, status: constant.STATUS.ACTIVE });
    resultLog.user = { accountType: user.accountType };

    let pocket = await Pocket.findOne({ id: RECEIVERID });
    resultLog.pocket = !!pocket ? { id: pocket.id, balance: pocket.balance, status: pocket.status, currency: pocket.currency } : 'null';
    if (!pocket || pocket.currency !== CURRENCY || pocket.status != Pocket.STATUS.ACTIVE) {
      resultLog.status = 1;
      return resultLog;
    }

    let offer = null, pocketMinAmount = 0;
    if (user.offer) {
      offer = await OfferFactory.findOne({ id: user.offer });
      resultLog.offer = offer ? { id: offer.id, primPocketConfig: offer.primPocketConfig, secondaryPocketConfig: offer.secondaryPocketConfig } : 'null';
      pocketMinAmount = (pocket.type === 'prim' ? offer.primPocketConfig : offer.secondaryPocketConfig)[CURRENCY].min || 0;
    }

    if (user.accountType && user.accountType.type == 'internal') {
      pocket.balance += await sumPocketBalance(pocket.id);
    }
    if (!pocket || CREDITFEE > pocket.balance + AMOUNT - pocketMinAmount) {
      resultLog.status = 1;
    }

    return resultLog;
  },

  validateTransferToSameLevel: async (validatingFields) => {
    let { SENDERPHONE, SENDERCLIENT, OFFERID, USERID, RECEIVERPHONE, RECEIVERCLIENT } = validatingFields;

    let resultLog = { fieldValue: validatingFields, status: 0 };
    if (!SENDERCLIENT || SENDERCLIENT != RECEIVERCLIENT || !RECEIVERPHONE) {
      resultLog.status = 1;
      return resultLog;
    }

    // let sender = sails.models[SENDERCLIENT].findOne({where: {id: USERID}, select: ['phone', 'offer']});
    resultLog.receiver = await sails.models[RECEIVERCLIENT].findOne({ where: { phone: RECEIVERPHONE, status: constant.STATUS.ACTIVE }, select: ['phone', 'offer'] });
    if (resultLog.receiver.offer != OFFERID) {
      resultLog.status = 1;
    }

    return resultLog;

  },

  /**
   * validate for cash collection
   */
  validateReceiverServiceStatus: async function (validatingFields) {
    let { RECEIVERPHONE, RECEIVERCLIENT, SERVICEID } = validatingFields;
    let result = { fieldValue: validatingFields, status: 0 };
    if (!RECEIVERPHONE || !RECEIVERCLIENT || !SERVICEID) {
      result.status = 1;
      return result;
    }

    let user = await sails.models[RECEIVERCLIENT].findOne({ where: { phone: RECEIVERPHONE, status: constant.STATUS.ACTIVE }, select: ['services'] });
    result.services = Object.keys(user.services || {})
    if (!user.services || !user.services[SERVICEID]) {
      result.status = 1;
    }
    return result;
  },

  /**
   * validate for cash collection
   */
  validateReceiverProductStatus: async function (validatingFields) {
    let { RECEIVERPHONE, RECEIVERCLIENT, SERVICEID, PRODUCTID } = validatingFields;
    let result = { fieldValue: validatingFields, status: 0 };
    if (!RECEIVERPHONE || !RECEIVERCLIENT || !SERVICEID || !PRODUCTID) {
      result.status = 1;
      return result;
    }

    let user = await sails.models[RECEIVERCLIENT].findOne({ where: { phone: RECEIVERPHONE, status: constant.STATUS.ACTIVE }, select: ['services'] });
    result.product = (user.services || {})[PRODUCTID]
    if (!user.services || !user.services[SERVICEID] || !user.services[SERVICEID][PRODUCTID] || user.services[SERVICEID][PRODUCTID].status != constant.STATUS.ACTIVE) {
      result.status = 1;
    }
    return result;
  },

  validateRefundExpired: async (validatingFields) => {
    let { ORIGINTRANSREFID } = validatingFields;
    let resultLog = { fieldValue: validatingFields, status: 0 };

    if (!ORIGINTRANSREFID) {
      resultLog.status = 1
    } else {
      try {
        let transaction = await Transaction.findOne({ transRefId: ORIGINTRANSREFID }).select(['createdAt']);
        if (!transaction) {
          resultLog.status = 1
        } else {
          if (moment().diff(moment(transaction.createdAt), 'h') > 24) {
            resultLog.status = 1
          }
        }
      } catch (error) {
        log.logFile('TransValidation', 'validateRefundExpired', 'error', error.stack);
        resultLog.status = 1
      }
    }

    return resultLog;
  },
  /**
    * createdAt 18 Feb 2021 
    * @param {*} validatingFields 
    * @returns 
    */
  validateBankAccountIsValid: async (validatingFields) => {
    let resultLog = { fieldValue: validatingFields, status: 0 };
    let { ACCOUNTNO, SENDERCLIENT, SENDERPHONE, BENEFICIARYACCOUNTNO } = validatingFields;
    ACCOUNTNO = ACCOUNTNO || BENEFICIARYACCOUNTNO
    if (!ACCOUNTNO || !SENDERCLIENT || !SENDERPHONE) {
      resultLog.status = 1
    } else {
      const ACCOUNTNODECRYPT = crypto.decrypt(ACCOUNTNO) || ACCOUNTNO;
      let bankValids = Config.data.BANK_CONFIGURATION.subConfigs.VALIDATE_BANKCODE_VALID.value || [];
      let user = await sails.models[SENDERCLIENT.toLowerCase()].findOne({ where: { phone: SENDERPHONE, status: { '!=': [constant.STATUS.CLOSED, constant.STATUS.LOCKED, constant.STATUS.INIT] } } }).select(['type']);
      if (!user) {
        resultLog.status = 1;
        return resultLog;
      }
      if (SENDERCLIENT == 'customer' && user.type && user.type == 'corporate') {
        bankValids = Config.data.BANK_CONFIGURATION.subConfigs.VALIDATE_BANKCODE_BA_VALID.value || [];
      }
      const accountNoPrefix = ACCOUNTNODECRYPT.substring(0, 2);
      if (bankValids.indexOf(Number(accountNoPrefix)) == -1) {
        resultLog.status = 1
      }
    }
    return resultLog;
  },

  validateBankInfoIsMatchUserInfo: async (validatingFields) => {
    let resultLog = { fieldValue: validatingFields, status: 0 };
    const { SENDERPHONE, SENDERCLIENT, ACCOUNTNO } = validatingFields;

    if (!SENDERPHONE || !SENDERCLIENT || !ACCOUNTNO) {
      resultLog.status = 1;
    } else {
      try {
        let select = ['id', 'phone', 'gender', 'birth', 'nric', 'kycType', 'passportInfo', 'name'];
        if (SENDERCLIENT == 'merchant' || SENDERCLIENT == 'agent') select.push('owner');

        let user = await sails.models[SENDERCLIENT.toLowerCase()].findOne({ where: { phone: SENDERPHONE, status: { '!=': [constant.STATUS.CLOSED, constant.STATUS.LOCKED, constant.STATUS.INIT] } } }).select(select);
        if (!user) {
          resultLog.status = 1
        } else {
          if ((SENDERCLIENT == 'merchant' || SENDERCLIENT == 'agent') && user.owner && user.owner.id) {
            let ownerInfo = await sails.models[SENDERCLIENT].findOne({ where: { id: user.owner.id, status: { '!=': [constant.STATUS.CLOSED, constant.STATUS.LOCKED, constant.STATUS.INIT] } } }).select(select);
            if (!ownerInfo) {
              resultLog.status = 1
              return resultLog;
            };

            user.kycType = ownerInfo.kycType
            user.nric = ownerInfo.nric
          }

          if (['newNric', 'passport'].indexOf(user.kycType) == -1) {
            resultLog.status = 1
            return resultLog;
          }

          user.birth = moment(user.birth).format('YYYY-MM-DD');
          user.gender = user.gender.charAt(0).toUpperCase();
          if (user.kycType == 'newNric') {
            user.userUidval = `${user.nric.code}/${user.nric.name}(${user.nric.type})${user.nric.number}`.replace(/ /g, '').toUpperCase();
          } else {
            user.userUidval = `${user.passportInfo.countryCode}/${user.passportInfo.passportNo}/${user.passportInfo.expireDate}`.replace(/ /g, '').toUpperCase();
          }

          let url = Config.data.BANK_CONFIGURATION.subConfigs.URL.value + Config.data.BANK_CONFIGURATION.subConfigs.VALIDATE_BANK_ACCOUNT.value
          let result = await restApi.request(url, null, {
            USERACCOUNT: crypto.decrypt(ACCOUNTNO) || ACCOUNTNO,
            USERID: Config.data.BANK_CONFIGURATION.subConfigs.USERID.value,
            USERNRIC: user.userUidval,
            USERDOB: user.birth,
            USERGENDER: user.gender,
            USERPHONENO: user.phone,
            USERNAME: user.name
          });
          if (!result || result.err != 0) {
            resultLog.status = 1
          }
          resultLog.bankInfo = result.data
        }
      } catch (error) {
        log.logFile('TransValidation', 'validateBankLinkage', 'error', error.stack);
        resultLog.status = 1;
      }

      return resultLog;
    }
  },
  validateSenderIsCorporate: async (validatingFields) => {
    let resultLog = { fieldValue: validatingFields, status: 0 };
    const { SENDERCLIENT, SENDERPHONE } = validatingFields;
    if (!SENDERCLIENT || !SENDERPHONE) {
      resultLog.status = 1;
    } else {
      const user = await sails.models[SENDERCLIENT.toLowerCase()].findOne({ phone: SENDERPHONE, status: constant.STATUS.ACTIVE }).select(['id', 'phone', 'type']);
      if (!user || !user.type || user.type !== 'corporate') {
        resultLog.status = 1;
      } else {
        resultLog.sender = user;
      }
    }
    return resultLog;
  },
  validateReceiverIsCorporate: async (validatingFields) => {
    let resultLog = { fieldValue: validatingFields, status: 0 };
    const { RECEIVERCLIENT, RECEIVERPHONE } = validatingFields;
    if (!RECEIVERCLIENT || !RECEIVERPHONE) {
      resultLog.status = 1;
    } else {
      const user = await sails.models[RECEIVERCLIENT.toLowerCase()].findOne({ phone: RECEIVERPHONE, status: constant.STATUS.ACTIVE }).select(['id', 'phone', 'type']);
      if (!user || !user.type || user.type !== 'corporate') {
        resultLog.status = 1;
      } else {
        resultLog.receiver = user;
      }
    }
    return resultLog;
  },
  validateOfferIsAllowedAgentCashIn: async (validatingFields) => {
    let resultLog = { fieldValue: validatingFields, status: 0 };
    const { RECEIVERCLIENT, RECEIVERPHONE } = validatingFields;
    if (!RECEIVERCLIENT || !RECEIVERPHONE) {
      resultLog.status = 1;
    } else {
      const user = await sails.models[RECEIVERCLIENT.toLowerCase()].findOne({ phone: RECEIVERPHONE, status: constant.STATUS.ACTIVE }).select(['id', 'phone', 'offer']);
      if (!user || !user.offer ||
        (Config.data.SERVICE.subConfigs.OFFER_ISNOT_ALLOWED_AGENT_CASHIN &&
          Config.data.SERVICE.subConfigs.OFFER_ISNOT_ALLOWED_AGENT_CASHIN.value.indexOf(user.offer) !== -1)) {
        resultLog.status = 1;
      } else {
        resultLog.receiver = user;
      }
    }
    return resultLog;
  },
  validateOfferIsAllowedAgentCashOut: async (validatingFields) => {
    let resultLog = { fieldValue: validatingFields, status: 0 };
    const { SENDERCLIENT, SENDERPHONE } = validatingFields;
    if (!SENDERCLIENT || !SENDERPHONE) {
      resultLog.status = 1;
    } else {
      const user = await sails.models[SENDERCLIENT.toLowerCase()].findOne({ phone: SENDERPHONE, status: constant.STATUS.ACTIVE }).select(['id', 'phone', 'offer']);
      if (!user || !user.offer ||
        (Config.data.SERVICE.subConfigs.OFFER_ISNOT_ALLOWED_AGENT_CASHOUT &&
          Config.data.SERVICE.subConfigs.OFFER_ISNOT_ALLOWED_AGENT_CASHOUT.value.indexOf(user.offer) !== -1)) {
        resultLog.status = 1;
      } else {
        resultLog.sender = user;
      }
    }
    return resultLog;
  },
  validateAgentCanCashInForEachCustomerLevel: async (validatingFields) => {
    let resultLog = { fieldValue: validatingFields, status: 0 };
    const { RECEIVERCLIENT, RECEIVERPHONE, OFFERID } = validatingFields;
    const BAOffers = (Config.data.CORPORATE.subConfigs.BUSINESS_ACCOUNT_OFFER || {}).value || []
    if (!RECEIVERCLIENT || !RECEIVERPHONE || !OFFERID) {
      resultLog.status = 1;
      return resultLog;
    }
    try {
      const user = await sails.models[RECEIVERCLIENT.toLowerCase()].findOne({ phone: RECEIVERPHONE, status: constant.STATUS.ACTIVE }).select(['id', 'phone', 'offer']);
      if (!user) {
        resultLog.status = 1;
        return resultLog;
      }
      // business level - Only Master Agent is allowed
      if (BAOffers.indexOf(user.offer) !== -1) {
        const agentOffer = await OfferFactory.findOne({ id: OFFERID }).select(['name', 'code', 'level']);
        if (!agentOffer || agentOffer.level !== 2) {
          resultLog.status = 1;
          return resultLog;
        }
      }

      // default - agent can cash in for all customer level(retail, corporate)
      return resultLog;
    } catch (err) {
      log.logFile('TransValidation', 'validateAgentCanCashInForCorporate', 'error', err.stack);
      resultLog.status = 1
      return resultLog;
    }
  },
  validateDuplicateRPATrans: async function (validatingFields) {
    let resultLog = { status: 0, fieldValue: validatingFields };
    try {
      let { SERVICEID, REFID } = validatingFields;
      let paymentRPA = await Transaction.find({ where: { 'refFields.REFID': REFID, service: SERVICEID } }).meta({ enableExperimentalDeepTargets: true }).limit(1);
      if (paymentRPA && paymentRPA.length)
        resultLog.status = 1;

      return resultLog;
    } catch (error) {
      resultLog.status = 1;
      return resultLog;
    }
  },

  validateDuplicateHostedTrans: async function (validatingFields) {
    let resultLog = { status: 0, fieldValue: validatingFields };
    try {
      let { SERVICEID, EXTERNALTRANSID } = validatingFields;
      let paymentHostedForm = await Transaction
        .find({ where: { 'refFields.EXTERNALTRANSID': EXTERNALTRANSID, service: SERVICEID } })
        .meta({ enableExperimentalDeepTargets: true }).limit(1);
      if (paymentHostedForm && paymentHostedForm.length)
        resultLog.status = 1;

      return resultLog;
    } catch (error) {
      resultLog.status = 1;
      return resultLog;
    }
  },

  validateExpriedTimeHostedForm: async function (validatingFields) {
    let resultLog = { status: 0, fieldValue: validatingFields };
    try {
      let { TIMEEXPIRED } = validatingFields;

      let resultLog = { status: 0, fieldValue: validatingFields };
      if (TIMEEXPIRED && moment().diff(moment(TIMEEXPIRED), "seconds") >= 0) {
        resultLog = { status: 1 }
      }
      return resultLog;
    } catch (error) {
      resultLog.status = 1;
      return resultLog;
    }
  },

  validateSignatureHostedForm: async function (validatingFields) {
    let resultLog = { status: 0, fieldValue: validatingFields };
    try {
      // AMOUNT: SENDERID: CURRENCY: TIMEEXPIRED: EXTERNALTRANSID: ORIGINTRANSREFID: SIGNATURE: USERID: SENDERCLIENT
      const { SIGNATURE, USERID, SENDERCLIENT, SERVICEID, RECEIVERUSERID, RECEIVERCLIENT } = validatingFields;
      let userId = USERID, client = SENDERCLIENT
      delete validatingFields.SIGNATURE
      delete validatingFields.USERID
      delete validatingFields.SENDERCLIENT
      delete validatingFields.SERVICEID
      delete validatingFields.RECEIVERUSERID
      delete validatingFields.RECEIVERCLIENT
      if (SERVICEID === Config.data.SERVICE.subConfigs.HOSTEDFORM.value.EXECUTEHOSTEDFORM) {
        userId = RECEIVERUSERID, client = RECEIVERCLIENT
        validatingFields.MERCHANTID = RECEIVERUSERID
      }
      let userObject = await sails.models[client].findOne({ id: userId, status: constant.STATUS.ACTIVE });
      if (!userObject || !userObject.encryptionKey) {
        return { sender: 'null', fieldValue: validatingFields, status: 1 }
      }
      let newSignature = common.encryptedByBodyA2Z(
        validatingFields,
        userObject.encryptionKey
      );
      console.log("newSignature= " + newSignature, "SIGNATURE= " + SIGNATURE)
      if (newSignature !== SIGNATURE) {
        return { fieldValue: validatingFields, status: 1 }
      }
      return resultLog;
    } catch (error) {
      resultLog.status = 1;
      return resultLog;
    }
  },

  validateReceiverBlacklist: async function (validatingFields) {
    let { RECEIVERPHONE, BENEFICIARYPHONE, RECEIVERCLIENT, TRANSREFID, CITIZENID } = validatingFields;
    let resultLog = { status: 0, fieldValue: validatingFields };

    let blacklistQuery = { or: [], 'blockLevel.type': { '!=': Blacklist.LEVEL.UPGRADE_KYM } }
    //find device if case receiver
    if (RECEIVERPHONE) {
      let user = await sails.models[RECEIVERCLIENT].findOne({ phone: RECEIVERPHONE, status: constant.STATUS.ACTIVE });
      let devices = await Device.find({ 'user.id': user.id, client: RECEIVERCLIENT }).meta({ enableExperimentalDeepTargets: true });
      if (devices && devices.length) {
        blacklistQuery.or.push({ 'blockBy.deviceId': devices.map(el => el.deviceId) })
      }
    }

    //check phone for both case RECEIVER and BENEFICIARY
    let phone = BENEFICIARYPHONE || RECEIVERPHONE;
    blacklistQuery.or.push({ 'blockBy.phone': phone })
    if (CITIZENID) blacklistQuery.or.push({ 'blockBy.citizenId': CITIZENID });
    let blacklists = await Blacklist.find(blacklistQuery).meta({ enableExperimentalDeepTargets: true });
    for (let bl of blacklists) {
      let templateId = bl.blockLevel.notification;
      let target = bl.blockLevel.target;
      Notification.pushTemplateToGroupUser({ templateId: templateId, groups: target, data: { ...bl, receiverPhone: BENEFICIARYPHONE || RECEIVERPHONE, transRefId: TRANSREFID } }).then(rs => {
        log.logFile('validateReceiverBlacklist', 'checkBlacklist', 'noti SUCCESS', rs);
      }, err => {
        log.logFile('validateReceiverBlacklist', 'checkBlacklist', 'noti FAILED', { err: err.stack || err.message });
      });
      resultLog.blacklist = { id: bl.id, name: bl.name, phone: bl.blockBy.phone, deviceId: bl.blockBy.deviceId };
      if (bl.blockLevel.level !== Blacklist.LEVEL.WARNING) {
        resultLog.status = 1;
        break;
      }
    }

    // if (blacklists && blacklists.length) {
    //   resultLog.blacklist = { id: blacklists[0].id, name: blacklists[0].name, phone: blacklists[0].blockBy.phone, deviceId: blacklists[0].blockBy.deviceId };
    //   resultLog.status = 1;
    // }

    return resultLog; //if case beneficairy then just return
  },
  verifyDeviceIsAvailable: async function (validatingFields) {
    let resultLog = { status: 1, fieldValue: validatingFields };
    try {
      let { DEVICEID, CLIENT } = validatingFields
      if (!DEVICEID || !CLIENT) return resultLog;
      let query = {
        skip: 0, limit: 1,
        where: { deviceId: DEVICEID, client: CLIENT }
      }
      let dt = await Device.find(query);
      if (dt && dt.length > 0) {
        if (dt[0].status && dt[0].status == constant.STATUS.LOCKED) {
          return resultLog;
        } else {
          resultLog.status = 0;
          return resultLog;
        }
      } else {
        return resultLog;
      }
    } catch (error) {
      log.logFile('Transvalidation', 'verifyDeviceIsAvailable', 'ERROR', error.stack || error.message);
      return resultLog;
    }
  },
  validatePhoneNumber: async function (validatingFields) {
    let resultLog = { status: 1, fieldValue: validatingFields };
    try {
      let { PHONE, CLIENT } = validatingFields;
      PHONE = await common.standardizedPhone(PHONE);
      let checkPhone = await auth.checkPhone(PHONE, CLIENT);
      if (!checkPhone) {
        return resultLog;
      } else {
        resultLog.status = 0;
        return resultLog
      }

    } catch (error) {
      log.logFile('Transvalidation', 'validatePhoneNumber', 'ERROR', error.stack || error.message);
      return resultLog;
    }
  },
  verifyUserIsNotExisted_deprecated: async function (validatingFields) {
    let resultLog = { status: 1, fieldValue: validatingFields };
    try {
      let { PHONE, CLIENT } = validatingFields
      if (!PHONE || !CLIENT) return resultLog;
      let phone = PHONE
      let user = await sails.models[CLIENT].findOne({ phone, status: [sails.models[CLIENT].STATUS.ACTIVE, sails.models[CLIENT].STATUS.INACTIVE, sails.models[CLIENT].STATUS.LOCKED] });
      if (user) { return resultLog; }
      resultLog.status = 0
      return resultLog;
    } catch (error) {
      log.logFile('Transvalidation', 'verifyDeviceIsAvailable', 'ERROR', error.stack || error.message);
      return resultLog;
    }
  },
  verifyUserIsNotExisted: async function (validatingFields) {
    let resultLog = { status: 0, fieldValue: validatingFields };
    try {
      let { PHONE, CLIENT, CITIZENID } = validatingFields

      let result = await User.checkExistUser({ phone: PHONE, citizenId: CITIZENID, client: CLIENT })
      if (!result || (result.err == 0 && result.user == 'active')) {
        resultLog.status = 1
      }

      return resultLog;
    } catch (error) {
      log.logFile('Transvalidation', 'verifyDeviceIsAvailable', 'ERROR', error.stack || error.message);
      return resultLog;
    }
  },
  verifyOTP: async function (validatingFields) {
    let resultLog = { status: 1, fieldValue: validatingFields };
    try {

      let { PHONE, OTP, PIN, DEVICEID, CLIENT, TYPEOTP, URLREQUEST, IP, DECRYPT = 'false' } = validatingFields
      /*
      DECRYPT==true. decrypt pin and otp
      */
      if (!PHONE || (!OTP && !PIN) || !DEVICEID || !CLIENT || !URLREQUEST || !IP || !TYPEOTP) { return resultLog }
      if (String(DECRYPT) == 'true') {
        if (OTP) {
          let otpDec = await expression.parse('decryptParameters(key, ciphertext)').evaluate({ key: 'otp', ciphertext: OTP });
          OTP = otpDec.data
        }
        if (PIN) {
          let pinDec = await expression.parse('decryptParameters(key, ciphertext)').evaluate({ key: 'pin', ciphertext: PIN });
          PIN = pinDec.data
        }
      }
      let modeType = sails.models['otp'].TYPE
      if (modeType[TYPEOTP] == modeType['REGISTER']) {
        let checkOTP = await sails.models['otp']['checkOTPV2']({ phone: PHONE, client: CLIENT, otp: OTP, type: sails.models['otp'].TYPE[TYPEOTP], status: 0, deviceId: DEVICEID, url: URLREQUEST, ip: IP });
        if (checkOTP.status === 0) {
          resultLog.status = 0
          return resultLog;
        }
      } else if (modeType[TYPEOTP] == modeType['UPDATE_KYC']) {

        let user = await sails.models[CLIENT].findOne({ phone: PHONE, status: { '!=': [constant.STATUS.CLOSED, constant.STATUS.LOCKED, constant.STATUS.INIT] } })
        if (!user?.id) return resultLog

        if (Config.data.CONFIG_KYC.subConfigs.TYPE.value == 'OTP' && OTP) {
          let result = await sails.models['otp'].checkOTPV2({ phone: user.phone, client: CLIENT, otp: OTP, type: sails.models['otp'].TYPE.UPDATE_KYC, status: 0, deviceId: DEVICEID, url: URLREQUEST, ip: IP, user })
          if (result?.status == 0) {
            resultLog.status = 0
            return resultLog
          }
          return resultLog
        } else if (Config.data.CONFIG_KYC.subConfigs.TYPE.value == 'PIN' && PIN) {
          let auths = await Auth.findOne({ user: user.id, client: CLIENT })
          if (auths) {
            if (!sails.services.auth.comparePassword(PIN, auths.password)) {
              return resultLog
            } else {
              if (auths.checksum && !Auth.isValidAuth(auths)) {
                return resultLog
              }
              resultLog.status = 0
              return resultLog
            }
          }
          return resultLog
        }
        else if (Config.data.CONFIG_KYC.subConfigs.TYPE.value == '2FA' && PIN && OTP) {
          let auths = await Auth.findOne({ user: user.id, client: CLIENT })
          if (auths) {
            if (!sails.services.auth.comparePassword(PIN, auths.password)) {
              pubsub.publish('PIN_OTP_FAILED', {
                phone: user.phone, client: CLIENT, lockEvent: URLREQUEST, type: constant.AUTH_METHOD.PIN, deviceId: DEVICEID, ip: IP, createdBy: { phone: user.phone, client: CLIENT }, user
              });
              return resultLog
            } else {
              if ((auths.checksum && !Auth.isValidAuth(auths))) {
                pubsub.publish('PIN_OTP_FAILED', {
                  phone: user.phone, client: CLIENT, lockEvent: URLREQUEST, type: constant.AUTH_METHOD.PIN, deviceId: DEVICEID, ip: IP, createdBy: { phone: user.phone, client: CLIENT }, user
                });
                return resultLog
              }
              let result = await sails.models['otp'].checkOTPV2({ phone: user.phone, client: CLIENT, otp: OTP, type: sails.models['otp'].TYPE.UPDATE_KYC, status: 0, deviceId: DEVICEID, url: URLREQUEST, ip: IP, user })
              if (result?.status == 0) {
                resultLog.status = 0
                return resultLog
              }
              return resultLog
            }
          }

          return resultLog

        }
        else if (Config.data.CONFIG_KYC.subConfigs.TYPE.value == 'NO2FA') {
          resultLog.status = 0
          return resultLog
        }
      }

      return resultLog;
    } catch (error) {
      log.logFile('Transvalidation', 'verifyOTP', 'ERROR', error.stack || error.message);
      return resultLog;
    }
  },
  validateToken: async function (validatingFields) {
    let resultLog = { status: 1, fieldValue: validatingFields };
    try {
      let { TOKEN, TOKENTYPE, CLIENT } = validatingFields
      if (!TOKEN || !TOKENTYPE) return resultLog;
      let token = await Token.findOne({ token: TOKEN, status: Token.STATUS[TOKENTYPE] })
      if (!token || !Token.isValidToken(token)) return {};
      if (moment().diff(moment(token.expiredAt), 'seconds') >= 0) {
        return resultLog;
      } else {
        resultLog.status = 0
        return resultLog;
      }

    } catch (error) {
      log.logFile('Transvalidation', 'validateToken', 'ERROR', error.stack || error.message);
      return resultLog;
    }
  },
  validateUniqueKYC: async function (validatingFields) {
    let resultLog = { status: 1, fieldValue: validatingFields };
    try {
      let { USERID, CLIENT, nric, oldNric, nricBack, nricFront, photo, passport, passportImage, type, photoRight, photoLeft, } = validatingFields

      if (!USERID || !CLIENT || !photo || !photoRight || !photoLeft) {
        return resultLog
      }
      type = type || constant.KYC_TYPE.NEW_NRIC
      let user = await sails.models[CLIENT].findOne({ id: USERID });
      if (!user) return resultLog

      if (type == constant.KYC_TYPE.NEW_NRIC) {
        if (!nricBack || !nricFront || !nric || !common.validateNameImage(nricFront) || !common.validateNameImage(nricBack) || photo == nricFront || photo == nricBack || nricFront == nricBack) {
          return resultLog
        }
        try {
          nric = typeof nric == 'string' ? JSON.parse(nric) : nric;
        } catch (err) {
          return resultLog
        }
        let checkNewNric = validateData.validateTypeNewNRIC({ nric: nric, nricFront, nricBack });
        if (checkNewNric.status) {
          return resultLog
        }
        let validateUniqueKYC = await validateData.validateUniqueKYC(type, CLIENT, { nric: nric }, user);
        if (!validateUniqueKYC.status) {
          return resultLog
        }
        resultLog.status = 0;
        return resultLog
      }
      // check old format
      else if (type == constant.KYC_TYPE.OLD_NRIC) {
        if (!nricBack || !nricFront || !oldNric || !common.validateNameImage(nricFront) || !common.validateNameImage(nricBack) || photo == nricFront || photo == nricBack || nricFront == nricBack) {
          return resultLog
        }
        let validateUniqueKYC = await validateData.validateUniqueKYC(type, CLIENT, { oldNric: oldNric }, user);
        if (!validateUniqueKYC.status) {
          return resultLog
        }
        resultLog.status = 0;
        return resultLog
      }
      // check passport
      else if (type == constant.KYC_TYPE.PASSPORT) {
        if (!passport || !passportImage || !common.validateNameImage(passportImage) || photo == passportImage) {
          return resultLog
        }
        try {
          passport = typeof passport == 'string' ? JSON.parse(passport) : passport;
        } catch (err) {
          return resultLog
        }

        if (!passport.countryCode || !passport.passportNo || !passport.expireDate)
          return resultLog
        let checkExpiryDate = validateData.validateExpiryDate('', '', passport.expireDate);
        if (checkExpiryDate.status) {
          return resultLog

        }
        let validateUniqueKYC = await validateData.validateUniqueKYC(type, CLIENT, { passport: passport }, user);
        if (!validateUniqueKYC.status) {
          return resultLog
        }
        resultLog.status = 0;
        return resultLog
      }
      else {
        return resultLog
      }
    } catch (error) {
      log.logFile('Transvalidation', 'validateUniqueKYC', 'ERROR', error.stack || error.message);
      return resultLog;
    }
  },

  validateSubmitDocument: async (validatingFields) => {
    let resultLog = { status: 1, fieldValue: validatingFields };
    try {
      let { USERDOCID } = validatingFields
      if (!USERDOCID) return resultLog
      let rs = await UserDocument.findOne({ id: USERDOCID, status: UserDocument.STATUS.PENDING })
      if (rs?.id) {
        resultLog.status = 0
        return resultLog
      }
      return resultLog
    } catch (error) {
      log.logFile('Transvalidation', 'validateUserDocument', 'ERROR', error.stack);
      return resultLog
    }
  },

  validateAuthLoginWithCitizenID: async (validatingFields) => {
    let resultLog = { status: 0, fieldValue: validatingFields };
    try {
      const { PHONE, CLIENT, CITIZENID, PASSWORD } = validatingFields;
      if (!PHONE || !CLIENT || !CITIZENID || !PASSWORD) {
        resultLog.status = 1;
        return resultLog;
      }

      const authQuery = {
        where: {
          citizenId: CITIZENID, phone: PHONE, client: CLIENT,
          status: constant.STATUS.ACTIVE
        }
      };
      let auth = await Auth.find(authQuery).sort('createdAt DESC').limit(1);
      auth = auth[0]
      if (!auth) {
        resultLog.status = 1;
        return resultLog;
      }

      // handle lock event later

      if (!sails.services.auth.comparePassword(PASSWORD, auth.password) || !Auth.isValidAuth(auth)) {
        resultLog.status = 1;
      }

      return resultLog;
    } catch (err) {
      log.logFile('TransValidation', 'validateAuthLoginWithCitizenID', 'error', err);
      resultLog.status = 1
      return resultLog;
    }
  },

  validateOtp: async (validatingFields) => {
    const resultLog = { status: 0, fieldValue: validatingFields };
    const { PHONE, OTP, DEVICEID, CLIENT, TYPEOTP, URLREQUEST, IP, USERID } = validatingFields
    try {
      if (!PHONE || !OTP || !DEVICEID || !CLIENT || !TYPEOTP || !URLREQUEST) {
        resultLog.status = 1
        return resultLog;
      }
      let otpChecked = await sails.models['otp'].checkOTPV2({
        phone: PHONE,
        client: CLIENT,
        otp: OTP,
        type: sails.models['otp'].TYPE[TYPEOTP],
        status: 0,
        deviceId: DEVICEID,
        url: URLREQUEST,
        ip: IP,
        user: { id: USERID, phone: PHONE, client: CLIENT }
      })
      if (!otpChecked || otpChecked.status != 0) {
        resultLog.status = 1
        resultLog.authenFailureLogs = otpChecked.authenFailureLogs
      }

      return resultLog;
    } catch (err) {
      log.logFile('TransValidation', 'validateOtp', 'error', err);
      resultLog.status = 1
      return resultLog;
    }
  },
  validateTrustedDevice: async function (validatingFields) {
    const resultLog = { status: 0, fieldValue: validatingFields };
    const { PHONE, CITIZENID, DEVICEID, CLIENT } = validatingFields;
    if (!PHONE || !CITIZENID || !DEVICEID || !CLIENT) {
      resultLog.status = 1
      return resultLog;
    }

    try {
      let device = await Device.findOne({
        deviceId: DEVICEID, client: CLIENT,
        status: Device.STATUS.ACTIVE,
        'user.phone': PHONE,
        'user.citizenId': CITIZENID
      }).meta({ enableExperimentalDeepTargets: true });

      if (!device) resultLog.status = 1
    } catch (e) {
      resultLog.status = 1
    }

    return resultLog;
  },
  validateUserPIN: async function (validatingFields) {
    const resultLog = { status: 0, fieldValue: validatingFields };
    const { USERID, PASSWORD, DEVICEID, URL, IP, CLIENT, USERPHONE } = validatingFields;
    if (!USERID || !PASSWORD) {
      resultLog.status = 1
    } else {
      try {
        let result = await Auth.VerifyPINAsync({ user: { id: USERID, client: CLIENT, phone: USERPHONE }, PIN: PASSWORD, url: URL, deviceId: DEVICEID, ip: IP });
        if (!result || result.errorCode !== 0) {
          resultLog.status = 1
          resultLog.authenFailureLogs = result.authenFailureLogs
        }
      } catch (e) {
        resultLog.status = 1
      }
    }

    return resultLog;
  },
  validateRegistrationBlacklist: async function (validatingFields) {
    const resultLog = { status: 0, fieldValue: validatingFields };
    try {
      const { PHONE, CITIZENID, DEVICEID } = validatingFields;
      if (!PHONE || !CITIZENID || !DEVICEID) {
        resultLog.status = 1
      } else {
        let blacklists = await Blacklist.find({
          where: {
            'blockLevel.type': Blacklist.LEVEL.REGISTRATION,
            or: [
              { 'blockBy.citizenId': CITIZENID },
              { 'blockBy.phone': PHONE },
              { 'blockBy.deviceId': DEVICEID },
            ]
          }
        })
          .sort('createdAt DESC')
          .limit(1)
          .meta({ enableExperimentalDeepTargets: true });
        if (blacklists.length) {
          resultLog.status = 1
          if (blacklists[0].expiredAt && moment().diff(moment(blacklists[0].expiredAt)) >= 0) {
            resultLog.status = 0
          }
        }
      }
    } catch (e) {
      resultLog.status = 1
    }
    return resultLog;
  },
  validateVersionGlobalConfig: async function (validatingFields) {
    let resultLog = { status: 1, fieldValue: validatingFields };
    try {
      let { GCODE, GVERSION } = validatingFields
      if (!GCODE | !GVERSION) return resultLog

      let data = await GlobalConfig.find({ code: GCODE, status: GlobalConfig.STATUS.ACTIVE, version: GVERSION })
      if (!data?.length) {
        return resultLog;
      }
      data = data[0];
      if (data?.status !== GlobalConfig.STATUS.ACTIVE || moment(data.startAt).isAfter()) {
        // notfound 
        return resultLog
      }
      if (!data?.endAt || data?.endAt && moment(data.endAt).isAfter()) {
        resultLog.status = 0
        return resultLog
      }
      return resultLog

    } catch (error) {
      log.logFile('TransValidation', 'validateVersionGlobalConfig', error.stack);
      return resultLog
    }
  },
  validateUniqueTransIdRequest: async (validatingFields) => {
    const resultLog = { status: 0, fieldValue: validatingFields };
    const { TRANSACTIONID, SERVICEID } = validatingFields;
    try {
      if (!TRANSACTIONID || !SERVICEID) {
        resultLog.status = 1;
        return resultLog;
      }
      let trans = await Transaction.find({ service: SERVICEID, 'refFields.TRANSACTIONID': TRANSACTIONID, status: constant.STATUS.DONE }).limit(1).meta({ enableExperimentalDeepTargets: true });
      if (trans && trans.length) {
        resultLog.status = 1;
      }
      return resultLog;
    } catch (error) {
      log.logFile('TransValidation', 'validateUniqueTransIdRequest', 'error', err);
      resultLog.status = 1
      return resultLog;
    }
  }


}
let sumPocketBalance = async function (pocketId) {
  let summary = await PocketEntry.getDatastore().manager.collection(PocketEntry.tableName).aggregate(
    [
      { $match: { or: [{ debit: pocketId, statusDebit: 'pending' }, { credit: pocketId, statusCredit: 'pending' }] } },
      {
        $group: {
          _id: { debit: "$debit", debitN: "$debitN", statusDebit: "$statusDebit", date: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, credit: "$credit", creditN: "$creditN", statusCredit: "$statusCredit" },
          amount: { $sum: "$amount" },
          count: { $sum: 1 }
        }
      }
    ]
  )

  let pockets = {};
  summary.forEach(group => {
    if (group._id.debit && group._id.statusDebit == 'pending') {
      pockets[group._id.debit] = pockets[group._id.debit] || 0;
      pockets[group._id.debit] -= group.amount;
    }

    if (group._id.credit && group._id.statusCredit == 'pending') {
      pockets[group._id.credit] = pockets[group._id.credit] || 0;
      pockets[group._id.credit] += group.amount;
    }
  })

  return pockets[pocketId] || 0;
}

/**
 * purpose replace user statistic - just a idea
 * @param pocketId
 * @param side
 * @param startDate
 * @param endDate
 * @returns {Promise<*|number>}
 */
let sumPeriodTxtAmount = async function (pocketId, side, startDate, endDate) {
  let query = { createdAt: { '$gte': startDate, '$lt': endDate } };
  query[side] = pocketId;
  let summary = await PocketEntry.getDatastore().manager.collection(PocketEntry.tableName).aggregate(
    [
      { $match: query },
      {
        $group: {
          _id: { debit: "$debit", debitN: "$debitN", statusDebit: "$statusDebit", date: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, credit: "$credit", creditN: "$creditN", statusCredit: "$statusCredit" },
          amount: { $sum: "$amount" },
          count: { $sum: 1 }
        }
      }
    ]
  )

  let pockets = {};
  summary.forEach(group => {
    if (group._id[side]) {
      pockets[group._id[side]] = pockets[group._id[side]] || { debit: 0, credit: 0 };
      pockets[group._id[side]] += (side == 'debit' ? -1 : 1) * group.amount;
    }
  })

  return pockets[pocketId][side] || 0;
}