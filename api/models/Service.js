/**
 * Service.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

const _ = require('lodash');
const apm = require('../../apmHelper');
const expressionEval = require("expression-eval")
let { parse, eval, compile } = expressionEval;
const moment = require('moment')
const { ObjectId } = require("mongodb");
const common = require('../services/common');

let self = module.exports = {
  triggerAction: ['history'],//history',
  PUBLIC_FIELDS: ['code', 'name', 'desc', 'status', 'channels', 'related'],
  id: {
    CASHIN: 'DXM845108', // cashin from  bank
    CASHIN_AGENT: 'OPERATORCASHINTOAGENT', /// cashin from agent

    CASHOUT_AGENT: 'SUBSCRIBERCASHOUTATAGENT', // service code of subscriber cash-out at agent
    MERCHANT_CASHOUT_MA: 'MERCHANTCASHOUTATMASTERAGENT', // merchant cash-out at master agent
    CORPORATE_CASHOUT_AGENT: 'CORPORATECASHOUTATAGENT',
    CORPORATE_CASHOUT_MASTERAGENT: 'CORPORATECASHOUTATMASTERAGENT',
    TRANSFER: 'TRANSFERTOWALLET',
    TRANSFER_AGENT: 'TRANSFERTOAGENT',

    TOPUP: 'D3KUYDL4',

    GAME_CARD: 'RUK738204',
    GAME_CARD_BANK: 'V6Z502658',
    GAME_CARD_AGENT: 'N56586545',

    PAY_BILL: 'TMN613252',
    PAY_BILL_AGENT: '',

    PAY_MERCHANT: 'SUBSCRIBERPAYMERCHANT',
    REQUEST_TRANSFER: 'REQ100001',
    PAY_ONLINE_MERCHANT: 'SUBSPAYONLINEMERCHANT',
    RTP_PAYMENT: 'RTPPAYMENT'

  },

  ACTIONS: {
    GENCASHCODE: 'cashcode',
    GENPAYMENTCODE: 'paymentCode',
    GENPAYMENTPUSH: 'paymentPush',
    REQBILLER: 'billerTrans',
    REQTELCO: 'telcoTrans',
    REQBANK: 'bankTrans',
    LINKBANKACC: 'linkBankTrans',
    APPLYVOUCHER: 'applyVoucher',
    REDEEMCASHCODE: 'redeemCashcode',
    PAYMENTGATEWAY: 'paymentGateway'
  },
  TRANS_TYPE: ['non-trans', 'normal', 'refund', 'reversal', 'biller', 'gl', 'adjustment', 'cashback'],
  CATEGORY: ['personal', 'business'],

  CHANNEL: ['mobile', "web"],
  cache: {},
  attributes: {
    code: { type: 'string', required: true },
    name: { type: 'string', required: true },
    fullName: { type: 'string', defaultsTo: '', allowNull: true },
    desc: { type: 'string', defaultsTo: '', allowNull: true },
    channels: { type: 'json', defaultsTo: [], columnType: 'array' },//mobile/web
    related: { type: 'json', defaultsTo: [], columnType: 'array' },

    version: { type: 'number', columnType: 'integer', defaultsTo: 2 },

    /* deprecated */
    /**
     * @description refer to ACTIONS set
     */
    action: { type: 'string', defaultsTo: '' },

    transType: { type: 'string', isIn: ['non-trans', 'normal', 'refund', 'reversal', 'biller', 'gl', 'adjustment', 'cashback'], defaultsTo: 'normal' },

    // for reveral
    isRefund: { type: 'boolean', defaultsTo: false, allowNull: true },
    /**
     * @description if service need to connect to 3rd (topup, bill payment...), store id of biller service, refer to Biller model
     */
    billerService: { type: 'string', defaultsTo: 'none', allowNull: true },
    /**
     * @description action is cashcode, params is expiry in minutes, action is requestBiller params is billerId
     */
    actionParams: { type: 'json', defaultsTo: {} }, //{type:'NRICtoNRIC',expired:90,formatCashCode:'aa00000',formatTransId:'0000aa, additionalField:[]}
    /* end deprecated */

    /**
     * {
     *         actionId: 'auto_generated'
     *         actionCode: 'an_action_code'
     *         entryPoint: 'operatorModule/URL',
     *         method: 'getListParties',
     *         type: internal_ingression/directional_integration/glposting
     *         entryConditions: "errorCode == 0",
     *         hasEnquiry: true/false, //affect only directional_integration
     *         params:[
     *           {name: 'userId', source: 'input', field: 'senderId', defaultValue: ''},
     *           {name: 'bank', source: 'system', field: 'swiftCode', defaultValue: ''},
     *           {name: 'name', source: 'input', field: 'MoMoney', defaultValue: ''}
     *         ],
     *         valueToSet:[], //if method is update, mapping format like params mapping
     *         output: [
     *           {name: 'userId', source: 'input', field: 'senderId', defaultValue: ''},
     *           {name: 'bank', source: 'system', field: 'swiftCode', defaultValue: ''},
     *           {name: 'name', source: 'input', field: 'MoMoney', defaultValue: ''},
     *           {name: 'settlementAccount', source: 'metadata', field: 'settlementBankAccount', defaultValue: ''},
     *           {name: 'amount', source: 'metadata', field: 'totalAmount', defaultValue: 0, mapToTransaction: 'outputMessage.AMOUNT'}.
     *         ],
     *         error: [
     *           {code: 'errorCode', value: '-900001', mapping: '404', message: 'Not Found', nextActinos: [actionId]},
     *           {code: 'errorCode', value: '-900002', mapping: '400', message: 'Something went wrong', nextActinos: [actionId]},
     *           {code: 'errorCode', value: 'default', mapping: '400', message: 'Something went wrong', nextActinos: [actionId]},
     *         ],
     *       }
     */
    actions: { type: 'json', columnType: 'array' },
    startAction: { type: 'string', allowNull: true },
    confirmation: { type: 'boolean', defaultsTo: false },

    status: { type: 'number', defaultsTo: 0, columnType: 'integer' },//0,1
    lockedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    activatedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    statusChangedAt: { type: 'ref', columnType: 'datetime' },

    createdBy: { type: 'json' },//{id, name, roles, client}
    updatedBy: { type: 'json' },//{id, name, roles, client}

    note: { type: 'string', defaultsTo: '', allowNull: true },

    devGrp: { type: 'number', defaultsTo: 0, columnType: 'integer' },//for only dev
    serviceToRefund: { type: 'string', defaultsTo: '', allowNull: true },
    inputFields: { type: 'json', columnType: 'longtext', defaultsTo: {} },
    outputFields: { type: 'json', columnType: 'longtext', defaultsTo: {} },
    paymentResult: { type: 'json', columnType: 'longtext', defaultsTo: {} },
    paymentPreview: { type: 'json', columnType: 'longtext', defaultsTo: {} },
    paymentShortResult: { type: 'json', columnType: 'longtext', defaultsTo: {} },
    serviceTarget: { type: 'string', defaultsTo: '', allowNull: true },// use for service dynamic

    // refundByService: { type: 'string', defaultsTo: '', allowNull: true },// don't user

    /**
     * with services need to call to 3rd, this field indicates which action should be performed first among 2 actions doGLPosting and request to 3rd
     */
    actionPriority: { type: 'string', isIn: ['before', 'after'], defaultsTo: 'before' },

    /**
     * [field*]
     * field = {priority, name, rule, source, datatype, query, variable, alterVariable, isReplaceIfExisted, isRefreshed}
     */
    fieldBuilder: { type: 'json', columnType: 'array', defaultsTo: [] },
    actionResult: { type: 'json', columnType: 'array', defaultsTo: [] },
    webResult: { type: 'json', columnType: 'longtext', defaultsTo: {} },
    typeResult: { type: 'string', defaultsTo: 'none' },//dynamic , web
    category: { type: 'string', defaultsTo: '', allowNull: true },
    /**
     * {SENDERAMOUNT:"formula", RECEIVERAMOUNT: "formula"}
     */
    amountFormula: { type: 'json', defaultsTo: {} },//indicate formula to calculate real amount user have to pay or receive
    icon: { type: 'string', allowNull: true },
    historyResult: { type: 'json', columnType: 'array', defaultsTo: [] },
    allowMoveCategory: { type: 'number', defaultsTo: 0, columnType: 'integer' }

  },


  /****
  * @author  Dev01
  * @function: buildTransactionFields (Use for build field for engine)
  * @creator  : Dev01: init function (05/08/2020)
  * @editor1  : Dev02: Edit service Where  (05/08/2020)
  * @editor2  : Dev02: Edit check fieldConfig.isReplaceIfExisted (17/08/2020)


  */
  buildTransactionFields: async (serviceId, requestParams, userObj) => {
    // temporarily turn off => common.filterDataPublicFields(userObj, false, ['id', 'name', 'phone', 'client', 'offer', 'owner', 'swiftCode', 'onBoard', 'accountType', 'organizationName', 'organizationId', 'type', 'code'])
    let workflow = { SERVICEID: serviceId, dataObject: { parameters: requestParams, user: userObj } };
    try {
      if (workflow.SERVICEID)
        workflow.dataObject.service = await Service.findOne({ where: { id: workflow.SERVICEID }, select: ['id', 'code', 'name', 'action', 'actionPriority', 'version', 'confirmation', 'actionParams', 'fieldBuilder', 'actions', 'startAction', 'status', 'inputFields', 'outputFields', 'paymentPreview', 'paymentResult', 'transType', 'amountFormula'] });
      console.log('Check service: ', workflow.SERVICEID, workflow.dataObject.service)
    } catch (e) { sails.log(e) }
    if (!workflow.SERVICEID || !workflow.dataObject.service) {
      return { err: -1 }; // return invalid params
    }

    //default parameters
    workflow = Object.assign(workflow, { TRANSTEP: 1, err: 0, USERID: userObj.id, CLIENT: userObj.client, OFFERID: userObj.offer });

    let fieldBuilder = workflow.dataObject.service.fieldBuilder;
    if (fieldBuilder && fieldBuilder.length > 0) {
      fieldBuilder.sort((a, b) => {
        return a.order - b.order
      });

      for (let i = 0; i < fieldBuilder.length; i++) {
        let fieldConfig = fieldBuilder[i];
        //{order, name, rule, source, datatype, query, variable, isReplaceIfExisted, isRefreshed}
        if (!fieldConfig.isReplaceIfExisted && workflow[fieldConfig.name])
          continue;
        if (fieldConfig.rule == 'fixed')
          workflow[fieldConfig.name] = common.castData(fieldConfig.source, fieldConfig.datatype);
        else if (fieldConfig.rule == 'mapping' || fieldConfig.rule == 'query') {
          if (fieldConfig.rule == 'query' && fieldConfig.query) {
            let span = apm.startSpan(fieldConfig.query, 'Transaction Building');
            let mObject = await expression.parse(fieldConfig.query).evaluate(workflow);
            if (span) span.end();
            workflow.dataObject[fieldConfig.source] = mObject;
          }

          if (!workflow.dataObject[fieldConfig.source]) workflow.dataObject[fieldConfig.source] = {};
          //to support nested object
          if (fieldConfig.variable || !fieldConfig.alterVariable)
            workflow[fieldConfig.name] = common.getField(workflow.dataObject[fieldConfig.source], fieldConfig.variable, fieldConfig.datatype);
          else
            workflow[fieldConfig.name] = common.getField(workflow.dataObject[fieldConfig.source], fieldConfig.alterVariable, fieldConfig.datatype);
        } else {
          workflow[fieldConfig.name] = null;
        }

        if (!workflow[fieldConfig.name] && fieldConfig.errorCode) {
          workflow.err = fieldConfig.errorCode;
          workflow.message = fieldConfig.errorMsg;
          return workflow;
        }

      }

      if (workflow.SENDERPHONE && workflow.SENDERCLIENT) {
        let userObj = workflow.SENDERPHONE == workflow.dataObject.user.phone && workflow.SENDERCLIENT == workflow.dataObject.user.client ?
          workflow.dataObject.user :
          (sails.models[workflow.SENDERCLIENT] ? await sails.models[workflow.SENDERCLIENT].findOne({ phone: workflow.SENDERPHONE, status: constant.STATUS.ACTIVE }) : null);
        workflow.SENDERUSERID = userObj ? userObj.id : null;
        workflow.SENDERSETTLEMENT = userObj && userObj.accountType && userObj.accountType.type == 'internal' ? 'T+n' : 'immediately';
        workflow.SENDERSETTLEMENTDATES = userObj && userObj.accountType ? userObj.accountType.n : 0;
      }

      if (workflow.RECEIVERPHONE && workflow.RECEIVERCLIENT) {
        let userObj = workflow.RECEIVERPHONE == workflow.dataObject.user.phone && workflow.RECEIVERCLIENT == workflow.dataObject.user.client ?
          workflow.dataObject.user :
          (sails.models[workflow.RECEIVERCLIENT] ? await sails.models[workflow.RECEIVERCLIENT].findOne({ phone: workflow.RECEIVERPHONE, status: constant.STATUS.ACTIVE }) : null);
        workflow.RECEIVERUSERID = userObj ? userObj.id : null;
        workflow.RECEIVERSETTLEMENT = userObj && userObj.accountType && userObj.accountType.type == 'internal' ? 'T+n' : 'immediately';
        workflow.RECEIVERSETTLEMENTDATES = userObj && userObj.accountType ? userObj.accountType.n : 0;
      }

      if (workflow.MASTERAGENTUSERID) {
        let userObj = await Agent.findOne({ id: workflow.MASTERAGENTUSERID, status: constant.STATUS.ACTIVE });
        workflow.ONBOARDAGENTSETTLEMENT = userObj && userObj.accountType && userObj.accountType.type == 'internal' ? 'T+n' : 'immediately';
        workflow.ONBOARDAGENTSETTLEMENTDATES = userObj && userObj.accountType ? userObj.accountType.n : 0;
      }

      return workflow; // should use this version of builder
    }

    workflow.err = 1
    return workflow; // should use previous version of builder
  },

  calculateTransTotalAmount: (transTrail) => {
    let amountFormula = transTrail.outputMessage.AMOUNTCONFIG || {};
    try {
      let roundingFunc = common.roundMoneyUp;
      try {
        let roundingRule = Config.data.MONEY_SETTING.subConfigs[`FEE_ROUNDING_RULE`].value;
        roundingFunc = roundingRule == 'up' ? common.roundMoneyUp : common.roundMoneyDown;
      } catch (e) { }
      let decimalDigits = 5;
      try {
        decimalDigits = Config.data.MONEY_SETTING.subConfigs[`${transTrail.outputMessage.CURRENCY}_DECIMAL_DIGITS`].value;
      } catch (e) { }

      Object.keys(amountFormula).forEach(key => {
        transTrail.outputMessage[key.toUpperCase()] = amountFormula[key] ? roundingFunc(eval(parse(amountFormula[key]), transTrail.outputMessage), decimalDigits) : transTrail.outputMessage.AMOUNT;
      });
    } catch (e) { }


    return transTrail;
  },

  /**
     * @author  Dev01
     * @function: performAction
     * @creator  : Dev01: init function
     * @editor1 : Dev02: add serviceTarget to  QRCode.createPaymentCode (26/2/2020)
     * @editor1 : Dev02: add discount to  QRCode.createPaymentCode (23/7/2020)


  */
  performAction: async function (service, transTrail) {
    let actionResult = null;
    if (service.action === Service.ACTIONS.GENCASHCODE) {
      let cashcodeLog = await CashCode.createCashCode(transTrail.outputMessage, service.actionParams);
      cashcodeLog.action = service.action;
      actionResult = cashcodeLog;
      // return cashcodeLog
    }
    else if (service.action === Service.ACTIONS.GENPAYMENTCODE) {
      let paymentCodeLog = await QRCode.createPaymentCode({ ...transTrail.outputMessage.TRANSBODY, merchant: transTrail.processedBy, fees: { debitFee: transTrail.outputMessage.DEBITFEE, creditFee: transTrail.outputMessage.CREDITFEE }, discounts: { debitDiscount: transTrail.outputMessage.DEBITDISCOUNT, creditDiscount: transTrail.outputMessage.CREDITDISCOUNT }, serviceTarget: service.serviceTarget });
      paymentCodeLog.action = service.action;
      actionResult = paymentCodeLog;
      // return cashcodeLog
    } else if (service.action === Service.ACTIONS.GENPAYMENTPUSH) {
      let paymentPushLog = await Request.createPaymentPush({ ...transTrail.outputMessage.TRANSBODY, merchant: transTrail.processedBy, fees: { debitFee: transTrail.outputMessage.DEBITFEE, creditFee: transTrail.outputMessage.CREDITFEE }, serviceTarget: service.serviceTarget });
      paymentPushLog.action = service.action;
      actionResult = paymentPushLog;
      // return cashcodeLog
    } else if (service.action === Service.ACTIONS.REQTELCO || service.action === Service.ACTIONS.REQBANK || service.action === Service.ACTIONS.REQBILLER || service.action === Service.ACTIONS.LINKBANKACC) {
      let billerLog = (await Biller.performBillerService(service.actionParams.billerId, transTrail.outputMessage));
      billerLog.action = service.action;
      actionResult = billerLog;
      if ((actionResult.err == 500 || actionResult.err == 0) && transTrail.outputMessage.DISCOUNTCALCULATING.length > 0) {
        let discountResult = await Discount.applyVoucher(transTrail.outputMessage.TRANSBODY);
        actionResult.voucher = discountResult;
      }
      // return billerLog;
    } else if (service.action === Service.ACTIONS.APPLYVOUCHER) {
      let voucherLog = await Discount.applyVoucher(transTrail.outputMessage.TRANSBODY);
      voucherLog.action = service.action;
      actionResult = voucherLog;
      // return billerLog;
    } else if (service.action === Service.ACTIONS.REDEEMCASHCODE) {
      let result = await CashCode.updateRedeemedCashcode(service.actionParams, transTrail.outputMessage.TRANSBODY);
      actionResult = result;
    }
    else if (service.action === Service.ACTIONS.PAYMENTGATEWAY) {
      let result = await PaymentGateWay.updatePaymentGateWay(transTrail.outputMessage.TRANSBODY);
      actionResult = result;
    }
    else {
      actionResult = { action: service.action, err: -1, message: 'Action not supported', status: 1 };
    }


    transTrail.transStepLog['3'].serviceActionLog = actionResult;
    if (actionResult.status === 0)
      transTrail.outputMessage[`${service.action.toUpperCase()}`] = actionResult;

    //if success, no need to update on db at this time
    else if (actionResult.status !== 0) {
      transTrail = await TransactionTrail.updateOne({ id: transTrail.id }, {
        transStepLog: transTrail.transStepLog, outputMessage: transTrail.outputMessage,
        status: Transaction.STATUS.FAILED,
        errorCode: Number(actionResult.err),
        errorMsg: actionResult.message
      })
    }

    return transTrail;
  },

  validateAction: async function (transTrail) {
    //db
    let service = await Service.findOne({ id: transTrail.outputMessage.SERVICEID || '' });
    //cache
    // let service =  Service.cache[transTrail.outputMessage.SERVICEID || '']

    //for some biller, client only sent amount in diferent currency (even not send amount), so we have to request to enquiry to biller to get real amount in local currency
    // if (!!service && !!service.action && service.action !== Service.ACTIONS.GENPAYMENTCODE && service.action !== Service.ACTIONS.GENCASHCODE && service.action !== Service.ACTIONS.GENPAYMENTPUSH && service.action !== Service.ACTIONS.APPLYVOUCHER) {
    if (!!service && [Service.ACTIONS.REQBANK, Service.ACTIONS.LINKBANKACC, Service.ACTIONS.REQBILLER, Service.ACTIONS.REQTELCO].indexOf(service.action) != -1) {
      //db
      let biller = await Biller.findOne({ id: service.actionParams.billerId });
      //cache
      // let biller = Biller.cache[service.actionParams.billerId];
      let pocket = await Pocket.findOne({ user: service.actionParams.billerId, client: 'biller' });

      let isValidBiller = !!biller && !!pocket;
      let billerLog = {
        biller: !!biller ? { id: biller.id, name: biller.name, billerCode: biller.billerCode } : 'null',
        pocket: !!pocket ? { user: pocket.user } : 'null',
        errorCode: isValidBiller ? 0 : 9058, errorMsg: isValidBiller ? '' : 'Biller is not valid', status: isValidBiller ? 0 : 1
      };

      transTrail.transStepLog[`${transTrail.transStep}`].validateServiceAction = { biller: billerLog, action: service.action };
      if (!biller || !pocket) {

        transTrail = await TransactionTrail.updateOne({ id: transTrail.id }, {
          transStepLog: transTrail.transStepLog,
          status: Transaction.STATUS.FAILED, errorCode: billerLog.errorCode, errorMsg: billerLog.errorMsg
        });
        return transTrail;
      }

      let fieldValidateLog = await Biller.validateFields(biller, transTrail.outputMessage.TRANSBODY);//biller.validateFields(transTrail.outputMessage.TRANSBODY);
      transTrail.transStepLog[`${transTrail.transStep}`].validateServiceAction.validateBillerFields = fieldValidateLog.validateBillerFields;
      if (!!fieldValidateLog.errorLog) {

        transTrail = await TransactionTrail.updateOne({ id: transTrail.id }, {
          transStepLog: transTrail.transStepLog,
          status: Transaction.STATUS.FAILED, errorCode: fieldValidateLog.errorLog.errorCode, errorMsg: fieldValidateLog.errorLog.errorMsg
        });
        return transTrail;
      }

      let billerValidateLog = await Biller.validateBiller(biller, transTrail.outputMessage);//biller.validateBiller(transTrail.outputMessage);
      transTrail.transStepLog[`${transTrail.transStep}`].validateServiceAction.validateBiller = billerValidateLog.validateBiller;
      if (!!billerValidateLog.errorLog) {

        transTrail = await TransactionTrail.updateOne({ id: transTrail.id }, {
          transStepLog: transTrail.transStepLog,
          status: Transaction.STATUS.FAILED, errorCode: billerValidateLog.errorLog.errorCode, errorMsg: billerValidateLog.errorLog.errorMsg
        });
        return transTrail;
      }

      if (service.action === Service.ACTIONS.REQBILLER || service.action === Service.ACTIONS.REQTELCO || service.action === Service.ACTIONS.LINKBANKACC) {
        let enquiryResult = await Biller.enquiryBillerPrice(biller, transTrail.outputMessage.TRANSBODY);//biller.enquiryBillerPrice(transTrail.outputMessage.TRANSBODY);
        let enquiryLog = { ...enquiryResult, errorCode: Number(enquiryResult.err), errorMsg: enquiryResult.message, status: Number(enquiryResult.err) === 0 ? 0 : 1 };
        let validateResult = { enquiryLog, amount: enquiryResult.transAmount, discountAmount: enquiryResult.discountAmount }

        transTrail.transStepLog[`${transTrail.transStep}`].validateServiceAction.billerEnquiry = validateResult.enquiryLog;
        if (validateResult.enquiryLog.status == 1) {
 
          transTrail = await TransactionTrail.updateOne({ id: transTrail.id }, {
            transStepLog: transTrail.transStepLog,
            status: Transaction.STATUS.FAILED, errorCode: validateResult.enquiryLog.errorCode, errorMsg: validateResult.enquiryLog.errorMsg
          });
          return transTrail;
        }

        //update amount in local currency returned from Biller
        transTrail.outputMessage.AMOUNT = validateResult.amount;
        transTrail.outputMessage.TOTALAMOUNT = validateResult.amount;
        transTrail.outputMessage.DISCOUNTAMOUNT = validateResult.discountAmount;
        transTrail.outputMessage.RECEIVERID = pocket.id;
        transTrail.outputMessage.RECEIVERUSERID = biller.id;
        transTrail.outputMessage.RECEIVERPHONE = biller.phone;
        transTrail.outputMessage.RECEIVERCLIENT = 'biller';
        transTrail.outputMessage.RECEIVERSETTLEMENT = biller.accountType && biller.accountType.type == 'internal' ? 'T+n' : 'immediately';
        transTrail.outputMessage.RECEIVERSETTLEMENTDATES = biller.accountType ? biller.accountType.n : 0;

        let aggregatorPocket = biller.referrerAggregator ? (await Pocket.findOne({ user: biller.referrerAggregator, client: 'aggregator', currency: transTrail.outputMessage.CURRENCY, isDefault: true, status: Pocket.STATUS.ACTIVE })) : {};
        transTrail.outputMessage.AGGREGATORID = aggregatorPocket.id;

      }

    } else if (service.action)
      transTrail.transStepLog[`${transTrail.transStep}`].validateServiceAction = { action: service.action };



    return transTrail;
  },
  /****
          * @author  Dev02
          * @function: validateActionBasic
          * @creator  :Dev02: init function(03/07/2020)
       */
  validateActionBasic: async function (transTrail) {
    //db
    let service = await Service.findOne({ id: transTrail.outputMessage.SERVICEID || '' });

    // if (!!service && !!service.action && service.action !== Service.ACTIONS.GENPAYMENTCODE && service.action !== Service.ACTIONS.GENCASHCODE && service.action !== Service.ACTIONS.GENPAYMENTPUSH && service.action !== Service.ACTIONS.APPLYVOUCHER) {
    if (!!service && [Service.ACTIONS.REQBANK, Service.ACTIONS.LINKBANKACC, Service.ACTIONS.REQBILLER, Service.ACTIONS.REQTELCO].indexOf(service.action) != -1) {
      //db
      let biller = await Biller.findOne({ id: service.actionParams.billerId });

      let pocket = await Pocket.findOne({ user: service.actionParams.billerId, client: 'biller' });

      let isValidBiller = !!biller && !!pocket;
      let billerLog = {
        biller: !!biller ? { id: biller.id, name: biller.name, billerCode: biller.billerCode } : 'null',
        pocket: !!pocket ? { user: pocket.user } : 'null',
        errorCode: isValidBiller ? 0 : 9058, errorMsg: isValidBiller ? '' : 'Biller is not valid', status: isValidBiller ? 0 : 1
      };

      transTrail.transStepLog[`${transTrail.transStep}`].validateServiceAction = { biller: billerLog, action: service.action };
      if (!biller || !pocket) {

        transTrail.status = Transaction.STATUS.FAILED;
        transTrail.errorCode = billerLog.errorCode;
        transTrail.errorMsg = billerLog.errorMsg;
        transTrail.transStepLog = transTrail.transStepLog;

        return transTrail;
      }

      let fieldValidateLog = await Biller.validateFields(biller, transTrail.outputMessage.TRANSBODY);//biller.validateFields(transTrail.outputMessage.TRANSBODY);
      transTrail.transStepLog[`${transTrail.transStep}`].validateServiceAction.validateBillerFields = fieldValidateLog.validateBillerFields;
      if (!!fieldValidateLog.errorLog) {


        transTrail.transStepLog = transTrail.transStepLog,
          transTrail.status = Transaction.STATUS.FAILED;
        transTrail.errorCode = fieldValidateLog.errorLog.errorCode;
        transTrail.errorMsg = fieldValidateLog.errorLog.errorMsg;
        return transTrail;
      }

      let billerValidateLog = await Biller.validateBiller(biller, transTrail.outputMessage);//biller.validateBiller(transTrail.outputMessage);
      transTrail.transStepLog[`${transTrail.transStep}`].validateServiceAction.validateBiller = billerValidateLog.validateBiller;
      if (!!billerValidateLog.errorLog) {

        transTrail.transStepLog = transTrail.transStepLog,
          transTrail.status = Transaction.STATUS.FAILED;
        transTrail.errorCode = billerValidateLog.errorLog.errorCode;
        transTrail.errorMsg = billerValidateLog.errorLog.errorMsg;
        return transTrail;
      }

      if (service.action === Service.ACTIONS.REQBILLER || service.action === Service.ACTIONS.REQTELCO || service.action === Service.ACTIONS.LINKBANKACC) {
        let enquiryResult = await Biller.enquiryBillerPrice(biller, transTrail.outputMessage.TRANSBODY);//biller.enquiryBillerPrice(transTrail.outputMessage.TRANSBODY);
        let enquiryLog = { ...enquiryResult, errorCode: Number(enquiryResult.err), errorMsg: enquiryResult.message, status: Number(enquiryResult.err) === 0 ? 0 : 1 };
        let validateResult = { enquiryLog, amount: enquiryResult.transAmount, discountAmount: enquiryResult.discountAmount }

        transTrail.transStepLog[`${transTrail.transStep}`].validateServiceAction.billerEnquiry = validateResult.enquiryLog;
        if (validateResult.enquiryLog.status == 1) {

          transTrail.transStepLog = transTrail.transStepLog;
          transTrail.status = Transaction.STATUS.FAILED;
          transTrail.errorCode = validateResult.enquiryLog.errorCode;
          transTrail.errorMsg = validateResult.enquiryLog.errorMsg;
          return transTrail;
        }

        //update amount in local currency returned from Biller
        transTrail.outputMessage.AMOUNT = validateResult.amount;
        transTrail.outputMessage.TOTALAMOUNT = validateResult.amount;
        transTrail.outputMessage.DISCOUNTAMOUNT = validateResult.discountAmount;
        transTrail.outputMessage.RECEIVERID = pocket.id;
        transTrail.outputMessage.RECEIVERUSERID = biller.id;
        transTrail.outputMessage.RECEIVERSETTLEMENT = biller.accountType && biller.accountType.type == 'internal' ? 'T+n' : 'immediately';
        transTrail.outputMessage.RECEIVERSETTLEMENTDATES = biller.accountType ? biller.accountType.n : 0;

        let aggregatorPocket = biller.referrerAggregator ? (await Pocket.findOne({ user: biller.referrerAggregator, client: 'aggregator', currency: transTrail.outputMessage.CURRENCY, isDefault: true, status: Pocket.STATUS.ACTIVE })) : {};
        transTrail.outputMessage.AGGREGATORID = aggregatorPocket.id;

      }

    } else if (service.action)
      transTrail.transStepLog[`${transTrail.transStep}`].validateServiceAction = { action: service.action };

    return transTrail;
  },

  requestReverseAction: async function (service, transTrail) {
    if (service.action === Service.ACTIONS.GENCASHCODE) {
      //set status of cashcode to locked
    }
    else if (service.action === Service.ACTIONS.GENPAYMENTCODE) {
      //set status of payment code to locked
    } else if (service.action === Service.ACTIONS.GENPAYMENTPUSH) {
      //set status of payment push to locked
    } else if (service.action === Service.ACTIONS.REQTELCO || service.action === Service.ACTIONS.REQBANK || service.action === Service.ACTIONS.REQBILLER) {
      await Biller.reverseBillerTransaction(service, transTrail.outputMessage)
    } else if (service.action === Service.ACTIONS.PAYMENTGATEWAY) {
      await PaymentGateWay.reverseTransaction(service, transTrail.outputMessage)
    }
    else {
      //do nothing
    }
  },
  /**
   * @author Dev02
   * @editor1 Dev02( 12/01/2021) change datatype to dataType
   */
  doAfterAction: async function (objectService, transTrail) {
    let status = true, stepOption = false, stepStatus = false;
    try {
      log.logFile('Service', 'startHandleTransactionSuccess', transTrail._id);
      if (!objectService.actionResult || objectService.actionResult.length == 0) {
        return status;
      } else {
        let actionResult = objectService.actionResult;
        let workflow = Object.assign({}, { service: objectService, transaction: transTrail });
        if (actionResult && actionResult.length > 0) {
          actionResult.sort((a, b) => {
            return a.order - b.order
          });
          process:
          for (let i = 0; i < actionResult.length; i++) {
            stepOption = actionResult[i].isRequired;
            stepStatus = false;
            let tierCondition = actionResult[i].condition;
            let isMatchCondition = !tierCondition ? true : compile(tierCondition)(workflow);
            if (!isMatchCondition) {
              continue;
            }
            if (actionResult[i].type == 'queryDatabase') {
              let opts = { where: {} };
              if (actionResult[i].select) {
                opts.select = actionResult[i].select;
              }
              let documents = {};

              if (actionResult[i].method && actionResult[i].collection) {
                let collection = actionResult[i].collection ? actionResult[i].collection.toLowerCase() : actionResult[i].collection;

                if (actionResult[i].queryCondition) {
                  actionResult[i].queryCondition = JSON.parse(common.replaceVariable(JSON.stringify(actionResult[i].queryCondition), workflow));
                  opts.where = actionResult[i].queryCondition;
                }
                if (actionResult[i].documents && actionResult[i].documents.length > 0) {
                  actionResult[i].documents.forEach(item => {
                    if (item.name && item.source) {
                      if (item.rule == 'mapping') {
                        item.getData = common.getField(workflow[item.source], item.variable, item.dataType);
                      } else {
                        item.getData = common.castData(item.source, item.dataType);
                      }
                      if (item.objectName) {
                        documents[item.objectName] = documents[item.objectName] ? documents[item.objectName] : {};
                        documents[item.objectName][item.name] = item.getData;
                      } else {
                        documents[item.name] = item.getData;
                      }
                    }

                  })
                }
                if (actionResult[i].method == 'findOne' && actionResult[i].collection && actionResult[i].source && actionResult[i].queryCondition) {
                  let data = await sails.models[collection].findOne(opts).meta({ enableExperimentalDeepTargets: true });
                  workflow[actionResult[i].source] = data;
                  stepStatus = data ? true : false;

                }
                else if (actionResult[i].method == 'find' && actionResult[i].collection && actionResult[i].source) {
                  let data = await sails.models[collection].findOne(opts).meta({ enableExperimentalDeepTargets: true });
                  if (actionResult[i].source) {
                    workflow[actionResult[i].source] = data;
                  }
                  stepStatus = data && data.length > 0 ? true : false;

                }
                else if (actionResult[i].method == 'createOrUpdate' && actionResult[i].queryCondition && actionResult[i].documents && actionResult[i].documents.length > 0) {
                  let data = await sails.models[collection].updateOne(opts).set(documents).meta({ enableExperimentalDeepTargets: true });
                  if (!data) {
                    data = await sails.models[collection].create(documents);
                    if (actionResult[i].source) {
                      workflow[actionResult[i].source] = data;
                    }
                    stepStatus = data ? true : false;

                  }
                }
                else if (actionResult[i].method == 'create' && actionResult[i].documents && actionResult[i].documents.length > 0) {
                  let data = await sails.models[collection].create(documents);
                  if (actionResult[i].source) {
                    workflow[actionResult[i].source] = data;
                  }
                  stepStatus = data ? true : false;

                }
                else if (actionResult[i].method == 'updateOne' && actionResult[i].documents && actionResult[i].documents.length > 0 && actionResult[i].queryCondition) {
                  let data = await sails.models[collection].updateOne(opts).set(documents).meta({ enableExperimentalDeepTargets: true });
                  if (actionResult[i].source) {
                    workflow[actionResult[i].source] = data;
                  }
                  stepStatus = data ? true : false;

                }
                else if (actionResult[i].method == 'update' && actionResult[i].documents && actionResult[i].documents.length > 0) {
                  let data = await sails.models[collection].update(documents)(opts).set(documents).meta({ enableExperimentalDeepTargets: true });
                  if (actionResult[i].source) {
                    workflow[actionResult[i].source] = data;
                  }
                  stepStatus = data ? true : false;

                }
              }
              else {
                status = false;
                break;
              }

            } else if (actionResult[i].type == 'builder') {
              // let mObject = await expression.parse(actionResult[i].query).evaluate(workflow);
              let mObject = await self.buildActionFields(workflow, actionResult[i], stepOption, status)
              stepOption = (mObject[actionResult[i].variable] != null || mObject[actionResult[i].variable] != undefined) ? true : false
            }
            status = status && !(stepOption && !stepStatus);
            if (!status) break
          }
          return status;
        } else {
          return status;

        }
      }
    } catch (err) {
      status = status && !(stepOption && !stepStatus);
      log.logFile('Service', 'doAfterAction', err.stack);
      return status;
    }
  },
  buildActionFields: async (workflow, fieldConfig) => {
    if (!fieldConfig.isReplaceIfExisted && workflow[fieldConfig.name]) {
      return true;
    }
    if (fieldConfig.rule == 'fixed')
      workflow[fieldConfig.name] = common.castData(fieldConfig.source, fieldConfig.datatype);
    else if (fieldConfig.rule == 'mapping' || fieldConfig.rule == 'query') {
      if (fieldConfig.rule == 'query' && fieldConfig.query) {
        let span = apm.startSpan(fieldConfig.query, 'Transaction Building');
        let mObject = await expression.parse(fieldConfig.query).evaluate(workflow);
        if (span) span.end();
        workflow[fieldConfig.source] = mObject;
      }

      if (!workflow[fieldConfig.source]) workflow[fieldConfig.source] = {};

      //to support nested object
      if (fieldConfig.variable || !fieldConfig.alterVariable) {
        workflow[fieldConfig.name] = common.getField(workflow[fieldConfig.source], fieldConfig.variable, fieldConfig.datatype);
        workflow[fieldConfig.name] = fieldConfig.needSecured ? crypto.decrypt(workflow[fieldConfig.name]) : workflow[fieldConfig.name];
      }
      else
        workflow[fieldConfig.name] = common.getField(workflow[fieldConfig.source], fieldConfig.alterVariable, fieldConfig.datatype);
    } else {
      workflow[fieldConfig.name] = null;
    }

    if (!workflow[fieldConfig.name] && fieldConfig.errorCode) {
      workflow.err = fieldConfig.errorCode;
      workflow.message = fieldConfig.errorMsg;
      return workflow;
    }

    return workflow; // should use this version of builder

  },

  /**
   * {
   *         actionId: 'auto_generated'
   *         actionName: 'Nam of Action'
   *         actionCode: 'an_action_code'
   *         entryPoint: 'operatorModule/URL',
   *         method: 'getListParties',
   *         type: internal_ingression/directional_integration/glposting
   *         entryConditions: "errorCode == 0",
   *         hasEnquiry: true/false, //affect only directional_integration
   *         params:[
   *           {name: 'userId', source: 'input', field: 'senderId', defaultValue: ''},
   *           {name: 'bank', source: 'system', field: 'swiftCode', defaultValue: ''},
   *           {name: 'name', source: 'input', field: 'MoMoney', defaultValue: ''}
   *         ],
   *         valueToSet:[], //if method is update, mapping format like params mapping
   *         output: [
   *           {name: 'userId', source: 'input', field: 'senderId', defaultValue: ''},
   *           {name: 'bank', source: 'system', field: 'swiftCode', defaultValue: ''},
   *           {name: 'name', source: 'input', field: 'MoMoney', defaultValue: ''},
   *           {name: 'settlementAccount', source: 'metadata', field: 'settlementBankAccount', defaultValue: ''},
   *           {name: 'amount', source: 'metadata', field: 'totalAmount', defaultValue: 0, mapToTransaction: 'outputMessage.AMOUNT'}.
   *         ],
   *         error: [
   *           {code: 'errorCode', value: '-900001', mapping: '404', message: 'Not Found', nextActions: [actionIds]},
   *           {code: 'errorCode', value: '-900002', mapping: '400', message: 'Something went wrong, nextActions: [actionIds]'},
   *           {code: 'errorCode', value: 'default', mapping: '400', message: 'Something went wrong', nextActinos: [actionId]},
   *         ],
   *       }
   */
  inquiryActions: async function (transTrail) {
    let service = await Service.findOne({ id: transTrail.outputMessage.SERVICEID || '' });

    let actions = {};
    //mapping action by actionId
    for (let action of service.actions) {
      actions[action.actionId] = action;
    }

    let inquiryActions = {};
    let sources = { parameters: transTrail.inputMessage.parameters, system: {}, transaction: transTrail.outputMessage, service, user: transTrail.processedBy, errorCode: 0 };
    let nextActions = [service.startAction];

    while (nextActions && nextActions.length) {
      let hasActionPerformed = false;
      for (let actionId of nextActions) { // only accept one action to process
        let action = actions[actionId];
        let isMatchCondition = false
        try {
          isMatchCondition = !action.entryConditions || expression.parse(action.entryConditions).evaluate(sources) == true
        } catch (e) {
          isMatchCondition = !action.entryConditions || eval(parse(action.entryConditions), sources) == true
        }
        if (isMatchCondition) {
          hasActionPerformed = true;
          let rs = await performAction(transTrail, sources, action, true);
          log.logFile('Service', 'inquiryActions', 'result', rs)
          inquiryActions[action.actionId] = { input: rs.input, output: rs.output };
          nextActions = rs.output.errorCode == 0 ? action.nextActions : null; // if meet failed inquiry, stop right there
          sources.errorCode = rs.output.errorCode;
          sources.errorMsg = rs.output.errorMsg;
          break; //stop nextActions chain when a action was performed
        }
      }

      if (!hasActionPerformed) {
        nextActions = null;
      }
    }

    transTrail.transStepLog[`${transTrail.transStep}`].inquiryActions = inquiryActions;
    if (sources.errorCode != 0) {
      transTrail = await TransactionTrail.updateOne({ id: transTrail.id }, {
        transStepLog: transTrail.transStepLog,
        status: Transaction.STATUS.FAILED, errorCode: sources.errorCode, errorMsg: sources.errorMsg
      });
    }
    return transTrail;
  },

  confirmActions: async function (transTrail) {
    let service = await Service.findOne({ id: transTrail.outputMessage.SERVICEID || '' });

    let actions = {};
    //mapping action by actionId
    for (let action of service.actions) {
      actions[action.actionId] = action;
    }

    let confirmActions = {};
    let sources = { parameters: transTrail.inputMessage.parameters, system: {}, transaction: transTrail.outputMessage, service, user: transTrail.processedBy, errorCode: 0 };
    sources.transaction.user = transTrail.processedBy;
    let nextActions = [service.startAction];
    while (nextActions && nextActions.length) {
      let hasActionPerformed = false;
      for (let actionId of nextActions) { // only accept one action to process
        let action = actions[actionId];
        let isMatchCondition = false
        try {
          isMatchCondition = !action.entryConditions || expression.parse(action.entryConditions).evaluate(sources) == true
        } catch (e) {
          isMatchCondition = !action.entryConditions || eval(parse(action.entryConditions), sources) == true
        }
        if (isMatchCondition) {
          hasActionPerformed = true;
          let rs = await performAction(transTrail, sources, action, false);
          log.logFile('Service', 'confirmActions', 'result', rs)
          confirmActions[action.actionId] = { input: rs.input, output: rs.output };
          nextActions = action.nextActions; //rs.nextActions;

          if (sources.errorCode == 0 && action.required) {
            sources.errorCode = rs.output.errorCode;
            sources.errorMsg = rs.output.errorMsg;
          }
          break; //stop nextActions chain when a action was performed
        }
      }
      if (!hasActionPerformed) {
        nextActions = null;
      }
    }

    transTrail.transStepLog[`${transTrail.transStep}`].confirmActions = confirmActions;
    if (sources.errorCode != 0) {

      if (transTrail.TRANSTEP == 3)
        await TransactionTrail.getDatastore().manager.collection(TransactionTrail.tableName)
          .updateOne({ _id: ObjectId(transTrail.id) }, {
            $set: {
              'transStepLog.3': transTrail.transStepLog['3'], outputMessage: transTrail.outputMessage,
              status: Transaction.STATUS.FAILED, errorCode: sources.errorCode, errorMsg: sources.errorMsg, updatedAt: new Date()
            }
          });
      transTrail.status = Transaction.STATUS.FAILED;
      transTrail.errorCode = sources.errorCode;
      transTrail.errorMsg = sources.errorMsg;
    }

    return transTrail;
  },

  validateActionConfigs: function (startAction, actions, confirmation) {
    //validate service action
    if (actions.length && !startAction)
      return { err: 1, message: 'Missing startAction' };
    //verify startAction is valid
    if (actions.filter(el => el.actionId == startAction).length == 0)
      return { err: 1, message: 'Invalid startAction' };
    // verify glposting in confirmation service
    if (confirmation && !actions.filter(el => el.type == 'glposting').length)
      return { err: 1, message: 'Invalid serivce actions' }
    //validate action format
    for (let action of actions) {
      if (!action.actionId || !action.actionCode || ['start', 'end', 'internal_ingression', 'directional_integration', 'glposting'].indexOf(action.type) == -1) {
        return { err: 1, message: 'Service action format is invalid' };
      }

      if (['start', 'end'].indexOf(action.type) != -1) {
        continue;
      }

      if (!action.entryPoint || !action.method) {
        return { err: 1, message: 'Service action params is missing' };
      }

      if (action.type == 'directional_integration' && !common.validURL(action.entryPoint))
        return { err: 1, message: 'Entry point format is invalid' };

      if (action.type == 'internal_ingression') {
        const [schema, dataset] = action.entryPoint.split(':');
        if (schema == 'model' && (!sails.models[dataset] || !sails.models[dataset][action.method])) {
          return { err: 1, message: 'Module entry point format is invalid' + action.method };
        }

        if (schema == 'service' && (!sails.services[dataset] || !sails.services[dataset][action.method])) {
          return { err: 1, message: 'Service entry point format is invalid' };
        }
      }
      if (action.params && action.params.length) {
        for (let el of action.params) {
          if (!el.name || !el.hasOwnProperty('source') || !el.hasOwnProperty('field'))
            return { err: 1, message: 'Service action param format is invalid' }
        }
      }
      if (action.valueToSet && action.valueToSet.length) {
        for (let el of action.valueToSet) {
          if (!el.name || !el.hasOwnProperty('source') || !el.hasOwnProperty('field'))
            return { err: 1, message: 'Service action valueToSet format is invalid' }
        }
      }

      if (action.output && action.output.length) {
        for (let el of action.output) {
          if (!el.name || !el.hasOwnProperty('source') || !el.hasOwnProperty('field'))
            return { err: 1, message: 'Service action output format is invalid' }
        }
      }

      if (action.error && action.error.length) {
        for (let el of action.error) {
          if (!el.code || !el.value || !el.mapping)
            return { err: 1, message: 'Service action error format is invalid' }
        }
      }
    }

    return { err: 0, message: 'Data is valid' };
  },

  bootstrap: () => {
    if (redis.status == 1) {
      redis.subscribe('SERVICE_CREATED', refreshServices);
      redis.subscribe('SERVICE_UPDATED', refreshServices);
      redis.subscribe('SERVICE_DELETED', refreshServices);
      redis.subscribe('SERVICE_ACTIVATED', refreshServices);
      redis.subscribe('SERVICE_LOCKED', refreshServices);
    }

    addMappingFunctions();

    refreshServices();
    setInterval(() => {
      refreshServices();
    }, 60 * 1000)
  }
};

let refreshServices = (msg, data) => {
  try {
    Service.cache = {};
    Service.find().then(services => {
      services.forEach(s => {
        Service.cache[s.code] = s;
      });

    })
  } catch (err) {
    log.logFile('Service', 'refreshServices', err.stack)

  }
};

let addMappingFunctions = () => {
  expression.addFunction('queryUserByPhone', TRANS_BUILDER_FUNC.queryUserByPhone);
  expression.addFunction('queryUserById', TRANS_BUILDER_FUNC.queryUserById);
  expression.addFunction('queryPocketByUserId', TRANS_BUILDER_FUNC.queryPocketByUserId);
  expression.addFunction('queryPocketByPhone', TRANS_BUILDER_FUNC.queryPocketByPhone);
  expression.addFunction('queryUserStatistic', TRANS_BUILDER_FUNC.queryUserStatistic);
  expression.addFunction('queryPendingCashcode', TRANS_BUILDER_FUNC.queryPendingCashcode);
  expression.addFunction('queryTransaction', TRANS_BUILDER_FUNC.queryTransaction);
  expression.addFunction('queryQrDynamic', TRANS_BUILDER_FUNC.queryQrDynamic);
  expression.addFunction('queryPaymentGateway', TRANS_BUILDER_FUNC.queryPaymentGateway)
  expression.addFunction('queryUserInfoBankLinkage', TRANS_BUILDER_FUNC.queryUserInfoBankLinkage)
  expression.addFunction('decryptParameters', TRANS_BUILDER_FUNC.decryptParameters)
  expression.addFunction('queryUserByToken', TRANS_BUILDER_FUNC.queryUserByToken)
  expression.addFunction('standardizedParameters', TRANS_BUILDER_FUNC.standardizedParameters)
  expression.addFunction('validateParameters', TRANS_BUILDER_FUNC.validateParameters)
  expression.addFunction('queryUserDocumentById', TRANS_BUILDER_FUNC.queryUserDocumentById)
  expression.addFunction('queryUserDocumentByUserId', TRANS_BUILDER_FUNC.queryUserDocumentByUserId)
  expression.addFunction('formatBirth', TRANS_BUILDER_FUNC.formatBirth)
  expression.addFunction('queryOfferLevel', TRANS_BUILDER_FUNC.queryOfferLevel)
  expression.addFunction('queryBankDefault', TRANS_BUILDER_FUNC.queryBankDefault)
  expression.addFunction('queryUserByPhoneAndCitizenId', TRANS_BUILDER_FUNC.queryUserByPhoneAndCitizenId)
  expression.addFunction('queryRecievedPromptPayIn', TRANS_BUILDER_FUNC.queryRecievedPromptPayIn)
  expression.addFunction('queryGlobalConfig', TRANS_BUILDER_FUNC.queryGlobalConfig)
  expression.addFunction('queryRecievedRTP', TRANS_BUILDER_FUNC.queryRecievedRTP)
  expression.addFunction('validatePromptpayId', TRANS_BUILDER_FUNC.validatePromptpayId)
  expression.addFunction('queryUserByWalletId', TRANS_BUILDER_FUNC.queryUserByWalletId)



};

const TRANS_BUILDER_FUNC = {
  queryUserByPhone: async function (phone, client) {
    if (typeof phone !== 'string' || typeof client !== 'string' || ['officer', 'agent', 'merchant', 'customer', 'biller', 'bank', 'aggregator', 'corporate'].indexOf(client) == -1)
      return null;
    let select = ['id', 'phone', 'name', 'code'];
    if (client == 'bank') select = ['id', 'phone', 'bankName', 'swiftCode'];
    else if (client == 'customer') select = select.concat(['onBoard', 'offer', 'type']);
    else if (client == 'agent') select = select.concat(['offer', 'owner', 'masterAgent']);
    else if (client == 'merchant') select = select.concat(['offer', 'owner']);
    else if (client == 'officer') select = select.concat(['offer']);
    return await sails.models[client].findOne({ where: { phone, status: { '!=': [constant.STATUS.CLOSED, constant.STATUS.LOCKED, constant.STATUS.INIT] } }, select: select })
  },

  queryUserById: async function (userId, client) {
    if (typeof userId !== 'string' || typeof client !== 'string' || ['officer', 'agent', 'merchant', 'customer', 'biller', 'bank', 'aggregator'].indexOf(client) == -1)
      return null;
    let select = ['id', 'phone', 'name', 'code', 'birth', 'email'];
    if (client == 'bank') select = ['id', 'phone', 'bankName', 'swiftCode'];
    else if (client == 'customer') select = select.concat(['onBoard', 'offer']);
    else if (client == 'agent') select = select.concat(['offer', 'owner', 'masterAgent']);
    else if (client == 'merchant') select = select.concat(['offer', 'owner']);
    else if (client == 'officer') select = select.concat(['offer']);

    return await sails.models[client].findOne({ where: { id: userId, status: { '!=': [constant.STATUS.CLOSED, constant.STATUS.LOCKED, constant.STATUS.INIT] } }, select: select });
  },

  queryPocketByUserId: async function (userId, client, currency, merchantType) {
    if (typeof userId !== 'string' || typeof client !== 'string' || typeof currency !== 'string')
      return null;
    if (merchantType && merchantType === 'individual' && client === 'merchant') client = 'customer'
    return await Pocket.findOne({ where: { user: userId, client, currency, status: Pocket.STATUS.ACTIVE, isDefault: true }, select: Pocket.TRANSACTION_FIELDS });
  },

  queryPocketByPhone: async function (phone, client, currency, merchantType) {
    console.log('queryPocketByPhone: ', { phone, client, currency, status: Pocket.STATUS.ACTIVE, isDefault: true });
    if (typeof phone !== 'string' || typeof client !== 'string' || typeof currency !== 'string')
      return null;
    if (merchantType && merchantType === 'individual' && client === 'merchant') client = 'customer'
    return await Pocket.findOne({ where: { phone, client, currency, status: Pocket.STATUS.ACTIVE, isDefault: true }, select: Pocket.TRANSACTION_FIELDS })
  },

  queryUserStatistic: async function (userId, client, serviceid) {
    if (typeof userId !== 'string' || typeof client !== 'string' || typeof serviceid !== 'string')
      return null;
    return await sails.models[`${client}statistic`].getStatistic(userId, serviceid);
  },

  queryPendingCashcode_v0: async function (code, phone, type) {
    if (typeof code !== 'string' || typeof type !== 'string' || typeof phone !== 'string')
      return null;
    return (await CashCode.find({ where: { code: crypto.encrypt(code), 'beneficiary.phone': phone, type, status: CashCode.STATUS.PENDING }, select: ['id', 'code', 'sender', 'beneficiary', 'transRefId'] }).meta({ enableExperimentalDeepTargets: true }).limit(1))[0];
  },

  queryPendingCashcode: async function (code, type, phone, amount, transId, nric, pin, senderPhone, kycType) {
    if (typeof code !== 'string' || typeof type !== 'string' || (typeof phone !== 'string' && typeof nric !== 'string'))
      return null;
    let cashcodes = await CashCode.find({
      where: {
        code: crypto.encrypt(code),
        type,
        status: CashCode.STATUS.PENDING
      }, select: ['id', 'code', 'sender', 'depositor', 'beneficiary', 'transRefId', 'pin', 'amount', 'transId', 'checksum', 'expiredAt', 'type', 'status', 'state', 'user']
    }).meta({ enableExperimentalDeepTargets: true });

    //filter cashcode in expiry reversal
    cashcodes = cashcodes.filter(cc => cc.state !== CashCode.STATE.INPROGRESS);

    //filter phone/nrc
    //cashcode to phone/atm: amount + phone
    //cashcode to nric/nric-nric: amount + nric
    if (phone && nric) {
      cashcodes = cashcodes.filter(cc => cc.beneficiary.phone == phone && cc.beneficiary.nric == nric && cc.beneficiary.kycType == kycType);
    } else
      if (phone) {//phone/atm
        cashcodes = cashcodes.filter(cc => cc.beneficiary.phone == phone);
      } else if (nric) {//nric/nric-nric
        cashcodes = cashcodes.filter(cc => cc.beneficiary.nric == nric);
      }
    if (cashcodes.length <= 1 || (cashcodes[0].checksum && CashCode.isValidCashCode(cashcodes[0])))
      return cashcodes[0] || null;

    //filter amount
    let cashcodesByAmt = cashcodes.filter(cc => cc.amount == amount);
    if (cashcodesByAmt.length <= 0) {//wrong amount
      // pubsub.publish('CASHCODE_FAILED', {cashcodeId: cashcodes[0].id});
      return cashcodes[0] || null;
    }
    cashcodes = cashcodesByAmt;

    //if is case nric-nric, filter by transId
    //if result is empty return any cashcode in cashcodes array, that means wrong transId
    //if result has one, return first element, that is correct cashcode
    //if result has more one, return any element. case sensitive !!!
    if (transId) {//nric-nric
      let cashcodesByTransId = cashcodes.filter(cc => cc.transId == crypto.encrypt(transId));
      if (senderPhone)
        cashcodesByTransId = cashcodesByTransId.filter(cc => cc.depositor.phone == senderPhone);

      let cashcode = cashcodesByTransId.length == 0 ? cashcodes[0] : cashcodesByTransId[0];
      if (cashcode && cashcode.checksum && !CashCode.isValidCashCode(cashcode)) {
        return null;
      }
      return cashcode || null;
    }

    if (senderPhone)
      cashcodes = cashcodes.filter(cc => cc.sender.phone == senderPhone);
    //if is case ATM, filter by pin
    //if result is empty return any cashcode in cashcodes array, that means wrong pin
    //if result has one, return first element, that is correct cashcode
    //if result has more one, return any element. case sensitive !!!
    if (pin) {//atm
      let cashcodesByPin = cashcodes.filter(cc => cc.pin == pin || cc.pin == crypto.encrypt(pin));

      let cashcode = cashcodesByPin.length == 0 ? cashcodes[0] : cashcodesByPin[0];
      if (cashcode && cashcode.checksum && !CashCode.isValidCashCode(cashcode)) {
        return null;
      }
      return cashcode || null;
    }

    //if case phone/nric, and has more than one cashcode have the same phone/nric and amount, return any cashcode in array cashcodes
    if (cashcodes[0] && cashcodes[0].checksum && !CashCode.isValidCashCode(cashcodes[0])) {
      return null;
    }
    return cashcodes[0] || null;
  },

  /**
     * @author  Dev02
     * @function: queryTransaction (use to get original transaction)
     * @creator  : Dev02: init function (05/08/2020)

  */
  queryTransaction: async function (transRefId) {
    if (!transRefId || typeof transRefId !== 'string')
      return null;
    return (await Transaction.findOne({ transRefId: transRefId }));
  },

  /**
      * @author  Dev02
      * @function: queryQR (use to query qr dynamic )
      * @creator  : Dev02: init function (05/08/2020)

   */
  queryQrDynamic: async (options) => {
    try {
      let { qrcode, deviceId, user, client, referenceNumber } = options;
      // let qr = await QRCode.findOne({ qrdata: qrcode, redeemChannel: client.code });
      if (!referenceNumber) {
        return respCode.ERR_INVALID_QR;

      }
      let qr = await QRCode.findOne({ code: referenceNumber });

      if (!qr || [QRCode.STATUS.INIT, QRCode.STATUS.ACTIVE].indexOf(qr.status) == -1 ||
        (qr.deviceId && qr.deviceId != deviceId)) {
        return respCode.ERR_INVALID_QR;
      }
      if (qr.expiredAt && moment().diff(moment(qr.expiredAt), 'seconds') >= 0) {
        return respCode.ERR_EXPIRED_QR;
      }

      return qr

    } catch (err) {
      log.logFile('QRCodeController', 'checkQrDynamic', err.stack);
      return respCode.INTERNAL_SERVER_ERROR
    }

  },
  /**
    * @author  Dev02
    * @function: queryPaymentGateway (use to query PaymentGateway )
    * @creator  : Dev02: init function (04/1/2020)
  
  */
  queryPaymentGateway: async function (requestTransRefId, gateway) {
    try {
      let paymentGateway = await PaymentGateWay.findOne({ requestTransRefId, gateway });
      return paymentGateway;
    } catch (err) {
      log.logFile('Service', 'queryPaymentGateway', 'ERROR', err.stack);
      return {};

    }

  },

  queryUserInfoBankLinkage: async function (phone, client, type) {
    try {
      if (typeof phone !== 'string' || typeof client !== 'string' || ['agent', 'merchant', 'customer', 'corporate'].indexOf(client) == -1)
        return null;

      let select = ['id', 'phone', 'gender', 'birth', 'nric', 'kycType', 'passportInfo', 'name', 'electoral'];
      if (client == 'merchant' || client == 'agent' || client == 'corporate') select.push('owner', 'ownerName');

      let query = { where: { phone, status: { '!=': [constant.STATUS.CLOSED, constant.STATUS.LOCKED, constant.STATUS.INIT] } } };
      if (type) query.type = type;

      let info = await sails.models[client].findOne({ ...query, select });
      if (!info) return null;

      if ((client == 'merchant' || client == 'agent') && info.owner && info.owner.id) {
        let ownerInfo = await sails.models[client].findOne({ where: { id: info.owner.id, status: { '!=': [constant.STATUS.CLOSED, constant.STATUS.LOCKED, constant.STATUS.INIT] } }, select: select });
        if (!ownerInfo) return null;

        info.kycType = ownerInfo.kycType
        info.nric = ownerInfo.nric
      }

      if (!info.kycType || ['idCard', 'electoral', 'passport'].indexOf(info.kycType) == -1) return null;

      info.birth = moment(info.birth).format('YYYY-MM-DD');
      info.gender = info.gender.charAt(0).toUpperCase();
      if (info.kycType == 'idCard') {
        info.userUidval = info.nric?.idNumber;
      } else if (info.kycType == 'electoral') {
        info.userUidval = info.electoral?.idNumber;
      }
      else {
        info.userUidval = info.passportInfo.passportNo
      }

      return info;
    } catch (error) {
      log.logFile('Service', 'queryUserInfoLinkBank', 'error', error.stack);
      return null;
    }
  },
  decryptParameters: function (key, ciphertext) {
    try {

      const pwdNames = ['password', 'PIN', 'reNewPass', 'mpin', 'oldCode', 'newCode', 'securityQuestions', 'code', 'otp'];
      if (!key || !ciphertext || !pwdNames.some(x => x == key)) {
        return { data: ciphertext };
      }
      if (key == 'securityQuestions') {
        let copiedSq = [];
        try {
          copiedSq = JSON.parse(ciphertext)
        } catch (e) {
          copiedSq = ciphertext
        }

        for (const sq of copiedSq) {
          sq.answer = crypto.privateDecrypt(Buffer.from(sq.answer, "base64"), configEnv.RSA_PRIVATE_KEY, 'RSA_PKCS1_PADDING');
        }
        return { data: copiedSq }
      } else {
        let result = crypto.privateDecrypt(Buffer.from(ciphertext, "base64"), configEnv.RSA_PRIVATE_KEY, 'RSA_PKCS1_PADDING');
        return { data: result }
      }

    } catch (error) {
      log.logFile('Service', 'decryptParameters', 'error', error.stack);
      return { data: null };
    }
  },
  queryUserByToken: async function (TOKEN, TOKENTYPE, client) {
    try {
      // TOKENTYPE: STRING $in Token.STATUS
      if (!TOKEN || !TOKENTYPE || !client) return {};
      let token = await Token.findOne({ token: TOKEN, status: Token.STATUS[TOKENTYPE] })
      if (!token || !Token.isValidToken(token)) return {};
      if (moment().diff(moment(token.expiredAt), 'seconds') >= 0) {
        return {}
      }
      let user = await sails.models[client].find({ where: { id: token.user } }).sort('id DESC').limit(1)
      return user[0]
    } catch (error) {
      log.logFile('Service', 'decryptPassword', 'error', error.stack);
      return {};
    }
  },
  standardizedParameters: async function (type, value) {
    try {
      if (!type || !value) return { data: '' }
      switch (type) {
        case 'toUpperCase':
          value = value.replace(/\s+/g, " ").trim();
          return { data: String(value).toUpperCase() }
        case 'toLowerCase':
          value = value.replace(/\s+/g, " ").trim();
          return { data: String(value).toLowerCase() }
        default:
          return { data: value }
      }


    } catch (error) {
      log.logFile('Service', 'standardizedParameters', 'error', error.stack);
      return { data: value };
    }
  },
  validateParameters: async function (fieldName, value, client) {
    try {
      if (!fieldName || !value) return { data: null }

      switch (fieldName) {
        case 'birth':
          let rs = await validateData.validateBirth({ birth: value })
          return rs
        case 'gender':
          return { data: value }

        default:
          return { data: value }
      }

    } catch (error) {
      log.logFile('Service', 'validateParameters', 'error', error.stack);
      return { data: null }
    }
  },
  queryUserDocumentById: async function (USERDOCID) {
    try {
      if (!USERDOCID) return {}
      let rs = await UserDocument.findOne({ id: USERDOCID })
      return (rs || {})
    } catch (error) {
      log.logFile('Service', 'queryUserDocumentById', 'error', error.stack);
      return {}
    }
  },
  queryUserDocumentByUserId: async function (userId) {
    try {
      if (!userId) return {}
      let rs = await UserDocument.findOne({ user: userId, status: 'approved' })
      rs.birth = moment(new Date(rs.dipchipInfo.birthDateE)).format('yyyy-MM-DD')
      return (rs || {})
    } catch (error) {
      log.logFile('Service', 'queryUserDocumentById', 'error', error.stack);
      return {}
    }
  },

  formatBirth: function (birth, format) {
    let formatedBirth = moment(new Date(birth)).format(format)
    if (formatedBirth === 'Invalid date') {
      return null
    }
    return { birth: formatedBirth }
  },
  queryOfferLevel: async function (CLIENT, LEVEL) {
    if (!CLIENT || !LEVEL) return null

    try {
      let offer = await OfferFactory.findOne({ role: CLIENT, level: LEVEL }).select(['id', 'name']);
      return offer;
    } catch (e) {
      log.logFile('Service', 'queryOfferLevel', 'error', e.stack);
      return null;
    }
  },
  queryBankDefault: async function () {
    return await Bank.findOne({ isDefault: true });
  },
  queryUserByPhoneAndCitizenId: async function (phone, citizenId, client) {
    if (!phone || !citizenId || !client) return null;
    try {
      const select = ['id', 'code', 'phone', 'citizenId']
      if (client === 'merchant') select.push('merchantId')
      return await sails.models[client].findOne({ where: { phone, citizenId, status: { '!=': [constant.STATUS.CLOSED, constant.STATUS.LOCKED, constant.STATUS.INIT] } }, select: select })
    } catch (e) {
      return null;
    }
  },
  queryRecievedPromptPayIn: async (tagType, proxyValue, proxyType, billerId, reference1, reference3) => {
    try {
      let queryRecieved = { status: { '!=': constant.STATUS.CLOSED } };
      let result = {};
      let terminalId = "";
      if (tagType === 'TAG29') {
        result.receiverClient = constant.CLIENT.CUSTOMER;
        switch (proxyType) {
          case 'NATID':
            queryRecieved.citizenId = proxyValue;
            break;
          case 'MSISDN':
            queryRecieved.phone = proxyValue;
            break;
          case 'EWALLETID':
            queryRecieved.code = proxyValue;
            break;
        }
      }
      else if (tagType === 'TAG30') {
        result.receiverClient = constant.CLIENT.MERCHANT;
        queryRecieved.billerId = billerId;
        queryRecieved.merchantId = reference1;
        terminalId = reference3;
      }
      else return {};
      let reciever = await sails.models[result.receiverClient].findOne(queryRecieved);
      if (!reciever) return {};

      result.clientPocket = result.receiverClient;
      if (result.receiverClient == constant.CLIENT.MERCHANT) {
        if (reciever.type == 'individual') {
          result.clientPocket = constant.CLIENT.CUSTOMER;
          result.billerTaxId = reciever.citizenId || "";
        }
        else result.billerTaxId = reciever.billerId;
        let shops = await Shop.find({
          "owner.id": reciever.id
        }).meta({ enableExperimentalDeepTargets: true });
        shops = shops.filter(s => s.terminals?.find(t => t.tid == terminalId)) || [];
        if (!shops.length) return {};
        result.shopId = shops[0]?.id;
        result.name_en = reciever.shortName_en || reciever.name_en || ""
      }
      result.status = reciever.status == 'active' ? 'ACTIVE' : 'INACTIVE';
      result.receiverPhone = reciever.phone;
      result.offer = reciever.offer;
      result.code = reciever.code;
      result.name = reciever.name;
      result.accountCode = reciever.accountCode;
      result.mccCode = reciever?.mcc?.groupId;
      return result;
    } catch (error) {
      console.error(error);
    }
  },
  queryGlobalConfig: async function (code) {
    // get value from collection globalConfig
    let result = { err: 1, message: "Error query", value: null, version: null }
    try {
      if (!code) return result

      let data = Config.data[GlobalConfig.CODE_CONFIG]?.subConfigs[code]?.value
      if (!data || data?.status !== GlobalConfig.STATUS.ACTIVE || moment(data.startAt).isAfter()) {
        // notfound 
        return result
      }
      if (!data?.endAt || data?.endAt && moment(data.endAt).isAfter()) {
        return { err: 0, message: 'Success', value: data.dataType == 'number' ? Number(expression.parse(data.formula).evaluate()) : data.formula, version: data.version }
      }
      return result

    } catch (error) {
      log.logFile('Service', 'queryGlobalConfig', error.stack);
      return result
    }
  },
  queryRecievedRTP: async function (MACHID, TID, PAYMENTTYPE) {
    let infoReceiver = {};
    let dataMappingService = Config.data.SERVICE.subConfigs.RTP_MAPPING_SERVICE?.value || {};
    if (dataMappingService[PAYMENTTYPE]?.type != 'MERCHANT') {
      infoReceiver = { name: dataMappingService[PAYMENTTYPE]?.name }
    }
    else if (MACHID) {
      infoReceiver = await Merchant.findOne({ merchantId: MACHID, status: constant.STATUS.ACTIVE, type: { '!=': 'individual' } }).select(['id', 'phone', 'name', 'code', 'citizenId', 'offer', 'type']);
      if (!infoReceiver) return {};
      shops = await Shop.find({ 'owner.id': infoReceiver.id, isDefault: true }).select(['id', 'name', 'shopImages', 'terminals']).meta({ enableExperimentalDeepTargets: true }).limit(1).sort('id asc') || [];
      shops = shops.filter(s => s.terminals.find(t => t.tid == TID)) || [];
      if (!shops.length) { };
      infoReceiver.client = constant.CLIENT.MERCHANT
      infoReceiver.tidStatus = shops[0].terminals?.find(t => t.tid == TID)?.status;
    }
    return infoReceiver;
  },
  validatePromptpayId: (promptpayId) => {
    try {
      if (!promptpayId) return {}
      let data = {
        refNo: moment().format(Config.data.REGEX_RULE.subConfigs.TRANSACTION_CODE_FORMAT.value) + common.createDigitsCode('transaction', 8),
        title: 'PromptPay ID',
        channelId: '06',
        proxyValue: promptpayId,
        localDatetime: moment(new Date()).format('YYYY-MM-DD HH:mm:ss'),
        senderType: 'E'
      }
      let dateGMT7 = new Date(data.localDatetime)
      data.transmitDateTime = moment(new Date(dateGMT7.getTime() + (dateGMT7.getTimezoneOffset() * 60000))).format('YYYY-MM-DD HH:mm:ss')
      if (promptpayId.length == 10) {
        data.proxyType = "MSISDN"
      } else if (promptpayId.length == 13) {
        data.proxyType = "NATID"
      } else if (promptpayId.length == 15) {
        data.proxyType = "EWALLETID"
      } else {
        return {}
      }
      return data
    } catch (error) {
      console.error(error);
    }
  },
  queryUserByWalletId: async function (walletId, client) {
    if (typeof walletId !== 'string' || typeof client !== 'string' || ['merchant', 'customer'].indexOf(client) == -1)
      return null;
    let select = ['id', 'phone', 'name', 'code', 'code'];
    return await sails.models[client].findOne({ where: { code: walletId, status: { '!=': [constant.STATUS.CLOSED, constant.STATUS.LOCKED, constant.STATUS.INIT] } }, select: select })
  }


};

const performAction = async function (transTrail, sources, action, hasEnquiry) {
  if (hasEnquiry && (['directional_integration', 'internal_ingression'].indexOf(action.type) === -1 || !action.hasEnquiry)) {
    return { input: { actionType: action.type, hasEnquiry: action.hasEnquiry }, output: { errorCode: 0, errorMsg: 'No Enquiry' } };
  }

  //mapping param
  let params = {};
  for (let p of action.params) {
    //to support nested object
    params[p.name] = common.getField(sources[p.source] || {}, p.field, null) || p.defaultValue;
  }

  //do action
  let rs = null;
  try {
    if (action.type == 'start' || action.type == 'end') {
      return { input: { actionType: action.type }, output: { errorCode: 0, errorMsg: 'Success' } };
    }
    if (action.type == 'directional_integration') {
      params['enquiry'] = hasEnquiry;
      try {
        rs = await http[action.method.toLowerCase()](action.entryPoint, params); // {errorCode, errorMsg, data}
      } catch (e) {
        rs = { err: 7000, message: e.message };
      }
    } else if (action.type == 'internal_ingression') {
      //map value to set in update action
      let valueToSet = {};
      for (let p of action.valueToSet) {
        //to support nested object
        valueToSet[p.name] = common.getField(sources[p.source] || {}, p.field, null) || p.defaultValue;
      }

      //map select in query action
      let selects = {};
      action.selects = action.selects || [];
      for (let p of action.selects) {
        //to support nested object
        selects[p.name] = p.selection || 0;
      }

      let [schema, dataset] = action.entryPoint.split(':');
      if (schema == 'dataset') {
        rs = await sails['services']['dataset'][action.method](dataset, params, valueToSet, selects); // {errorCode, errorMsg, data}
      } else if (schema == 'service') {
        rs = await sails['services'][dataset][action.method](params, valueToSet, selects); // {errorCode, errorMsg, data}
      } else if (schema == 'model') {
        if (['update', 'updateOne', 'updateMany', 'upsert'].indexOf(action.method) != -1) { //mongo function
          rs = await sails['models'][dataset][action.method](params, valueToSet); // {errorCode, errorMsg, data}
          rs = { err: 0, data: rs }
        } else if (['find', 'findOne'].indexOf(action.method) != -1) { //mongo function
          if (selects && Object.keys(selects).length > 0) {
            rs = await sails['models'][dataset][action.method](params, selects); // {errorCode, errorMsg, data}
          } else
            rs = await sails['models'][dataset][action.method](params);
          rs = { err: 0, data: rs }
        } else if (['delete', 'deleteOne', 'deleteMany', 'create', 'createEach'].indexOf(action.method) != -1) { //mongo function
          rs = await sails['models'][dataset][action.method](params);
          rs = { err: 0, data: rs }
        } else {//custom function
          if(action.method == 'saveAfterServiceActionResult'){
            let result = await Transaction.saveAfterServiceActionResult(transTrail);
            rs = { err: 0, data: result }
          }else{
            params['enquiry'] = hasEnquiry;
            rs = await sails['models'][dataset][action.method](params, valueToSet, selects); // {errorCode, errorMsg, data}
          }
          
        }
      } else {
        rs = { err: 7000, message: 'Service action went wrong' };
      }
    } else if (action.type == 'glposting') {
      rs = await TransDefinition.performTransaction(transTrail, params); //{ errorCode, errorMsg, data {journalEntry: journalEntry, status: 0, transaction: transaction} }
    }
  } catch (e) {
    // sails.log(e);
    log.logFile('Service', 'performAction', 'error', e)
    rs = { err: 7000, message: 'Something went wrong' };
  }

  log.logFile('Service', 'performAction', 'actionResult', { action, result: rs, sources })

  //mapping error
  let metadata = { errorCode: -1, errorMsg: '', data: {} }; //, origin: rs};
  for (let e of action.error) {
    let partyErrorCode = rs[e.code];
    if (partyErrorCode == e.value || e.value == 'default') {
      metadata.errorCode = e.mapping;
      metadata.errorMsg = !e.message && rs.message ? rs.message : e.message || '';
      break;
    }
  }

  //check if miss case
  if (metadata.errorCode == -1) {
    metadata.errorCode = rs.errorCode || 500;
    metadata.errorMsg = rs.errorMsg || 'unknown error';
    //whole flow stop here
  }

  //mapping output
  if (metadata.errorCode == 0) {
    for (let o of action.output) {
      metadata.data[o.name] = common.getField(o.source == 'metadata' ? rs : (sources[o.source] || {}), o.field, null) || '';

      if (o.needSecured && !!metadata.data[o.name]) {
        metadata.data[o.name] = crypto.encrypt(typeof metadata.data[o.name] != 'string' ? JSON.stringify(metadata.data[o.name]) : metadata.data[o.name]);
        //metadata.origin.data[o.name] = crypto.encrypt(typeof metadata.origin.data[o.name] != 'string' ? JSON.stringify(metadata.origin.data[o.name]) : metadata.origin.data[o.name]);
      }
      if (o.mapToTransaction) {
        let nestedFields = o.mapToTransaction.split('.');
        let temp = transTrail;
        for (let i = 0; i < nestedFields.length - 1; i++) {
          temp[nestedFields[i]] = temp[nestedFields[i]] || {};
          temp = temp[nestedFields[i]];
        }
        temp[nestedFields[nestedFields.length - 1]] = metadata.data[o.name];
      }
    }
  }
  params = common.convertToNestedFromFlat(params);
  return { input: { entryPoint: action.entryPoint, params, actionType: action.type, hasEnquiry: action.hasEnquiry }, output: metadata };
}

