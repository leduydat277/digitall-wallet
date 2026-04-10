/**
 * Biller.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {
  PUBLIC_FIELDS: ['name', 'billerCode', 'phone', 'type', 'logo', 'id', 'status'],
  TRANSACTION_FIELDS: ['name', 'billerCode', 'type', 'id', 'status', 'accountType'],
  PUBLIC_LOCATION: ['name', 'billerCode', 'type', 'id', 'status', 'accountType'],

  TYPE: {
    TELCO: 'telco',
    BANK: 'bank',
    BILLPAYMENT: 'billpayment'
  },
  cache: {},
  triggerAction: ['history'],//history',
  attributes: {
    name: { type: 'string', required: true },
    billerCode: { type: 'string', allowNull: true, unique: true },
    type: { type: 'string', isIn: ['telco', 'bank', 'billpayment'], required: true }, //telco, mfi, bank, ???
    logo: { type: 'string', defaultsTo: '', allowNull: true },


    //additional information, not in use yet
    aggID: { type: 'string', allowNull: true },//AggregatorID
    ctg: { type: 'json', defaultsTo: [], columnType: 'array' },
    contract: { type: 'string' },//ContractNumber
    document: { type: 'json', columnType: 'array' },//array of image url
    country: { type: 'string', defaultsTo: 'MM', allowNull: true },//ISO 3166-1 alpha 2
    city: { type: 'string', defaultsTo: '', allowNull: true },
    address: { type: 'string', defaultsTo: '', allowNull: true },
    phone: { type: 'string', allowNull: true },
    email: { type: 'string', defaultsTo: '', allowNull: true },

    settlement: { type: 'string', isIn: ['prepaid', 'postpaid'], defaultsTo: 'prepaid' },
    /**
     * @description bank account of biller, required if settlement is postpaid
     */
    bankAccount: { type: 'string', defaultsTo: '', allowNull: true },
    bankName: { type: 'string', defaultsTo: '', allowNull: true },

    ownerAggregator: { type: 'string', required: true }, //a biller must belong to an aggregator
    referrerAggregator: { type: 'string', allowNull: true },

    // status: { type: 'number', defaultsTo: 1, columnType: 'integer' }, //0 inactive, 1 active
    status: { type: 'string', defaultsTo: 'pending' },//active, pending, inactive
    lockedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    activatedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    statusChangedAt: { type: 'ref', columnType: 'datetime' },

    /**
     * @description indecated user is doing transaction or not, if doing transaction then lock user
     */
    state: { type: 'string', isIn: ['released', 'inProgress'], defaultsTo: 'released', allowNull: true },
    stateChangedAt: { type: 'ref', columnType: 'datetime' }, // date when status of customer change

    endPointUrl: { type: 'string', defaultsTo: '', allowNull: true }, //api url
    requestParams: { type: 'string', defaultsTo: '', allowNull: true }, // string json

    /**
     * validation of fields in request params
     * format: [
     *          {name, datatype, minLen, maxLen, needSecured, isRequired, regex, isActive}
     *         ]
     *         datatype: integer/string/float...
     *         active: execute validate this field or not needed
     */
    paramValidations: { type: 'json', defaultsTo: [], columnType: 'array' }, //
    billerValidations: { type: 'json', defaultsTo: [], columnType: 'array' },
    package: { type: 'json', defaultsTo: {} }, //{[amount:3000, currency:'USD']}

    // add 19/11/2019
    createdBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    updatedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}

    isReversible: { type: 'boolean', defaultsTo: false },
    reversalUrl: { type: 'string', defaultsTo: '', allowNull: true }, //api url
    reversalParams: { type: 'string', defaultsTo: '', allowNull: true }, // string json

    /**
     * {type: internal/external, n: 1} - n = settlement dates
    */
    accountType: { type: 'json', defaultsTo: { type: 'external' } },

    globalStatus: { type: "string", defaultsTo: 'live' } // use for create unique index with phone, live mean status = active/locked, if user is deleted, globalStatus = 'closed' + userid
  },

  bootstrap: () => {
    if (redis.status == 1) {
      redis.subscribe('BILLER_CREATED', refreshBillers);
      redis.subscribe('BILLER_UPDATED', refreshBillers);
      redis.subscribe('BILLER_DELETED', refreshBillers);
      redis.subscribe('BILLER_ACTIVATED', refreshBillers);
      redis.subscribe('BILLER_LOCKED', refreshBillers);
    }

    refreshBillers();

    addMappingFunctions();
  },

  /**
   * @description 
   * @param transTrail
   * @returns {Promise<*>}
   */
  validateFields: async function (biller, transBody) {

    let validateBillerFields = [], errorLog = null;
    for (let i = 0; i < biller.paramValidations.length; i++) {
      let validation = biller.paramValidations[i];
      if (validation.status != 1)
        continue;
      let fieldValue = transBody[validation.fieldName];

      errorLog = { ...biller.paramValidations[i], fieldValue, status: 0 }

      if (validation.needSecured == true)
        fieldValue = crypto.decrypt(fieldValue);
      let fieldLength = `${fieldValue}`.length;
      if (validation.isRequired && (!common.validateDatatype(fieldValue, validation.fieldFormat) ||
        (fieldLength < validation.minLength || fieldLength > validation.maxLength) ||
        (validation.regex && !common.validateInput(fieldValue, validation.regex)))
      ) {
        errorLog.status = 1;
        validateBillerFields.push(errorLog);
        break;
      }

      validateBillerFields.push(errorLog);
    }

    return { validateBillerFields, errorLog: (!errorLog || errorLog.status === 0 ? null : errorLog) };
  },

  validateBiller: async function (biller, outputMessage) {
    let billerValidations = biller.billerValidations || [];
    billerValidations.sort(function (a, b) { return a.order - b.order });

    let VALIDATIONS = TransValidation.getValidations();
    let validateBiller = [], errorLog = null;
    for (let i = 0; i < billerValidations.length; i++) {
      let funcName = billerValidations[i].validateFunc;
      let funcFields = billerValidations[i].validateFields.split(':');

      let validatingFields = {};
      funcFields.forEach(fieldName => {
        validatingFields[fieldName] = outputMessage.TRANSBODY[fieldName] || outputMessage[fieldName];
      })

      let resultLog = await VALIDATIONS[funcName](validatingFields);

      errorLog = Object.assign({}, billerValidations[i], resultLog, { status: resultLog.status, errorMsg: resultLog.status === 0 ? 'Success' : billerValidations[i].errorMsg })
      validateBiller.push(errorLog);

      if (errorLog.status !== 0) {
        return { validateBiller, errorLog }
      }
    }

    return { validateBiller };
  },


  enquiryBillerPrice: async function (biller, transBody) {
    let url = biller.endPointUrl;

    let fullTransBody = Object.assign({}, transBody);

    try {
      let requestParams = JSON.parse(biller.requestParams);
     
      let keys = Object.keys(requestParams);
      for (let i = 0; i < keys.length; i++) {
        let key = keys[i];
        let valueParsed = expression.parse(requestParams[key]).evaluate(fullTransBody);
        requestParams[key] = !!valueParsed && valueParsed.constructor.name == 'Promise' ? (await valueParsed) : valueParsed;
      }

      requestParams['enquiry'] = true;//add to just enquiry, not make payment

      let result = await restApi.request(url, null, requestParams);

      if (biller.type == Biller.TYPE.BANK && !!result.data)
        result.data = crypto.encrypt(JSON.stringify(result.data));

      result.status = Number(result.err) === 0 ? 0 : 1
      result.request = { url, requestParams: biller.type == Biller.TYPE.BANK ? crypto.encrypt(JSON.stringify(requestParams)) : requestParams }
      return result;
    } catch (e) {
      //json exception
      sails.log(e)
      return { status: 1, err: 500, message: e.message }
    }
  },

  performBillerService: async function (billerId, transOutputMessage) {
    let biller = await Biller.findOne({ id: billerId });

    transOutputMessage.RECEIVERPHONE = biller.phone;
    transOutputMessage.RECEIVERCLIENT = 'biller';

    let url = biller.endPointUrl;

    let fullTransBody = Object.assign({}, transOutputMessage.TRANSBODY);

    if (biller.type === 'bank') {

      fullTransBody['DESC'] = `${transOutputMessage.TRANSBODY.SERVICENAME || biller.name}, Ref ID ${transOutputMessage.TRANSBODY.TRANSREFID}, Sender ID ${transOutputMessage.TRANSBODY.SENDERPHONE}`;//{{Service name}} with Ref ID {{ID}}.
    }

    try {

      let requestParams = JSON.parse(biller.requestParams);
      let keys = Object.keys(requestParams);
      for (let i = 0; i < keys.length; i++) {
        let key = keys[i];
        let valueParsed = expression.parse(requestParams[key]).evaluate(fullTransBody);
        requestParams[key] = !!valueParsed && valueParsed.constructor.name == 'Promise' ? (await valueParsed) : valueParsed;
      }

      if (transOutputMessage.retryCount) requestParams.retryCount = transOutputMessage.retryCount // to check this is retry request
      let result = await restApi.request(url, null, requestParams);
      log.logFile('response', 'debug', 'Monitoring...', {
        billerResponse: result
      });

      if (biller.type == Biller.TYPE.BANK && !!result.data)
        result.data = crypto.encrypt(JSON.stringify(result.data));
      else if (biller.type == Biller.TYPE.BILLPAYMENT && result.detail)
        result.detail = crypto.encrypt(JSON.stringify(result.detail));

      result.status = Number(result.err) === 0 ? 0 : 1;
      result.request = { url, requestParams: biller.type == Biller.TYPE.BANK ? crypto.encrypt(JSON.stringify(requestParams)) : requestParams }
      return result;
    } catch (e) {
      //json exception
      sails.log(e);
      if (!transOutputMessage.retryCount || transOutputMessage.retryCount < 3) {
        console.log('publish event retry bill payment with refid ' + transOutputMessage.TRANSBODY.TRANSREFID)
        transOutputMessage.retryCount = (transOutputMessage.retryCount || 0) + 1;
        let event = {
          className: 'biller',
          funcName: 'retryBillerService',
          metadata: { billerId, transOutputMessage }
        }
        eventStream.scheduleEvent(eventStream.EVENT_TYPE.PARALLEL, event, 60000);
      }
      return { status: 1, err: 500, message: e.message }
    }
  },

  reverseBillerTransaction: async function (billerId, transOutputMessage) {
    let biller = await Biller.findOne({ id: billerId });
    if (biller && biller.isReversible == true) {
      let url = biller.reversalUrl;
      let fullTransBody = Object.assign({}, transOutputMessage.TRANSBODY);
      fullTransBody.ORIGINTRANSREFID = transOutputMessage.TRANSBODY.TRANSREFID
      fullTransBody.TRANSREFID = common.createCode('', 24);//generate new id

      if (biller.type === 'bank') {
        fullTransBody['DESC'] = `Reverse ${transOutputMessage.TRANSBODY.SERVICENAME || biller.name}. Ref ID ${transOutputMessage.TRANSBODY.TRANSREFID}, Sender ID ${transOutputMessage.TRANSBODY.SENDERPHONE}`;//{{Service name}}. Ref ID: {{ID}}.
      }

      try {

        let reversalParams = JSON.parse(biller.reversalParams);
        let keys = Object.keys(reversalParams);
        for (let i = 0; i < keys.length; i++) {
          let key = keys[i];
          let valueParsed = expression.parse(reversalParams[key]).evaluate(fullTransBody);
          reversalParams[key] = !!valueParsed && valueParsed.constructor.name == 'Promise' ? (await valueParsed) : valueParsed;
        }

        let result = await restApi.request(url, null, reversalParams);
        log.logFile('response', 'debug', 'Monitoring...', {
          billerReverse: result
        });

        result.status = Number(result.err) === 0 ? 0 : 1;
        result.reversal = { url, reversalParams: reversalParams }
        return result;
      } catch (e) {
        //json exception
        sails.log(e);
        return { status: 1, err: 500, message: e.message }
      }
    }
  },

  validateStateAndLock: async function (phone) {
    let sender = await Biller.findOne({ phone: phone, status: { '!=': constant.STATUS.CLOSED } });
    if (sender.state === 'inProgress')
      return { status: 1, errorCode: 9078, errorMsg: 'Account is being in progress' };

    //lock user account
    await Biller.update({ phone: phone, status: { '!=': constant.STATUS.CLOSED } }, { state: 'inProgress', stateChangedAt: new Date() });
    return { status: 0, errorCode: 0, errorMsg: '' };
  },
  /****
           * @author  Dev01
           * @function: releaseAccount
           * @creator  : Dev01: init function

        */

  releaseAccount: async function (phone) {
    await Biller.update({ phone: phone, status: { '!=': constant.STATUS.CLOSED } }, { state: 'released', stateChangedAt: new Date() });
  },

  retryBillerService: async function (params) {
    log.logFile('response', 'debug', 'Monitoring retry biller service...', { params });
    let { billerId, transOutputMessage } = params;
    if (!billerId || !transOutputMessage)
      return;

    try {
      let transTrail = await TransactionTrail.findOne({ id: transOutputMessage.TRANSBODY.TRANSREFID });
      if (!transTrail) return;
      let service = await Service.findOne({ id: transOutputMessage.TRANSBODY.SERVICEID });

      let billerLog = await Biller.performBillerService(billerId, transOutputMessage);
      transTrail.transStepLog['3'].serviceActionLog = billerLog;
      if (billerLog.status === 0) {
        transTrail.outputMessage[`${service.action.toUpperCase()}`] = billerLog;

        await Transaction.saveAfterServiceActionResult(transTrail);

        await TransactionTrail.updateOne({ id: transTrail.id }, {
          transStepLog: transTrail.transStepLog, outputMessage: transTrail.outputMessage,
          statusChangedAt: new Date(), status: Transaction.STATUS.DONE,
          errorCode: 0, errorMsg: 'Success'
        });
      } else if (billerLog.status !== 0) {
        if (billerLog.err !== 500 && billerLog.err !== 9999) {
          let reversalJournalEntry = await TransDefinition.generateReversalGLFlow(transTrail.id);

          let dbSession = mongoConnector.getSession();
          try {
            await dbSession.withTransaction(async function (session) {
              //update origin transaction to reversed
              let transColl = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(Transaction.tableName);
              await transColl.remove({ transRefId: transTrail.id }, { session: dbSession, justOne: 1 });

              //do posting
              await TransDefinition.doSettlement(reversalJournalEntry, dbSession);
            });

            transTrail.transStepLog['3'].glReversalLog = !!reversalJournalEntry ? reversalJournalEntry.glSteps : [];
            transTrail = await TransactionTrail.updateOne({ id: transTrail.id }, {
              transStepLog: transTrail.transStepLog, outputMessage: transTrail.outputMessage,
              status: Transaction.STATUS.FAILED,
              errorCode: Number(billerLog.err),
              errorMsg: billerLog.message
            });
          } catch (e) {
            log.logFile('Biller', 'retryBillerService', 'revert transaction error', e.stack);
          }
        }
      }
    } catch (error) {
      log.logFile('Biller', 'retryBillerService', 'error', error.stack);
    }
  }
};

let refreshBillers = (msg, data) => {
  Biller.find().then(ls => {
    Biller.cache = {};
    ls.forEach(f => {
      Biller.cache[f.id] = f;
    });
  })
}

let addMappingFunctions = () => {
  expression.addFunction('getTrustedAccount', BILLERFUNC.getTrustedAccount)
  expression.addFunction('getTrustedAccountName', BILLERFUNC.getTrustedAccountName)
  expression.addFunction('getBillerCorpAccount', BILLERFUNC.getBillerCorpAccount)
  expression.addFunction('getBillerCorpAccountName', BILLERFUNC.getBillerCorpAccountName)
  expression.addFunction('getUserBankAccount', BILLERFUNC.getUserBankAccount)
  expression.addFunction('getUserBankAccountName', BILLERFUNC.getUserBankAccountName)

  expression.addFunction('getAggregatorCorpAccount', BILLERFUNC.getAggregatorCorpAccount);
  expression.addFunction('getAggregatorCorpAccountName', BILLERFUNC.getAggregatorCorpAccountName);

  expression.addFunction('decryptData', BILLERFUNC.decryptData);

}

let BILLERFUNC = {
  getTrustedAccount: async function (bankAccountId) {
    let query = {};
    if (!!bankAccountId) {
      let bankAccount = await BankAccount.findOne({ id: bankAccountId });
      query.id = bankAccount.refBank;
    } else {
      query = { isDefault: true, status: 'active' };
    }
    let bank = await Bank.findOne(query);
    return !!bank ? crypto.decrypt(bank.trustAccountNumber) : null;
  },
  getTrustedAccountName: async function (bankAccountId) {
    let query = {};
    if (!!bankAccountId) {
      let bankAccount = await BankAccount.findOne({ id: bankAccountId });
      query.id = bankAccount.refBank;
    } else {
      query = { isDefault: true, status: 'active' };
    }
    let bank = await Bank.findOne(query);
    return !!bank ? bank.trustAccountName : null;
  },


  /**
   * @description get bank account, if prepaid return operation account, if postpaid return biller corporation account
   * @param settlement
   * @param billerId
   * @returns {Promise<void>}
   */
  getBillerCorpAccount: async function (billerId) {
    let biller = await Biller.findOne({ id: billerId });
    if (!biller)
      return null;

    if (biller.settlement == 'postpaid')
      return crypto.decrypt(biller.bankAccount);

    if (biller.settlement == 'prepaid') {
      let bank = await Bank.findOne({ isDefault: true, status: 'active' });
      return !!bank ? crypto.decrypt(bank.operationAccountNumber) : null;
    }

    return null;

  },

  getBillerCorpAccountName: async function (billerId) {
    let biller = await Biller.findOne({ id: billerId });
    if (!biller)
      return null;

    if (biller.settlement == 'postpaid')
      return !!biller ? biller.bank_name : null;


    if (biller.settlement == 'prepaid') {
      let bank = await Bank.findOne({ isDefault: true, status: 'active' });
      return !!bank ? bank.operationAccountName : null;
    }

    return null;

  },

  getUserBankAccount: async function (bankAccountId) {
    let bankAccount = await BankAccount.findOne({ id: bankAccountId });
    return !!bankAccount ? crypto.decrypt(bankAccount.accountNo) : null;
  },
  getUserBankAccountName: async function (bankAccountId) {
    let bankAccount = await BankAccount.findOne({ id: bankAccountId });
    return !!bankAccount ? bankAccount.accountName : null;
  },


  /**
   * @description get bank account, if prepaid return operation account, if postpaid return aggregator corporation account
   * @param settlement
   * @param aggregatorId
   * @returns {Promise<void>}
   */
  getAggregatorCorpAccount: async function (aggregatorId) {
    let aggregator = await Aggregator.findOne({ id: aggregatorId });
    if (!aggregator)
      return null;

    if (aggregator.settlement == 'postpaid')
      return crypto.decrypt(aggregator.bankAccount);

    if (aggregator.settlement == 'prepaid') {
      let bank = await Bank.findOne({ isDefault: true, status: 'active' });
      return !!bank ? crypto.decrypt(bank.operationAccountNumber) : null;
    }

    return null;

  },

  getAggregatorCorpAccountName: async function (aggregatorId) {
    let aggregator = await Aggregator.findOne({ id: aggregatorId });
    if (!aggregator)
      return null;

    if (aggregator.settlement == 'postpaid')
      return !!aggregator ? aggregator.bank_name : null;


    if (aggregator.settlement == 'prepaid') {
      let bank = await Bank.findOne({ isDefault: true, status: 'active' });
      return !!bank ? bank.operationAccountName : null;
    }

    return null;

  },

  decryptData: async function (data) {
    if (!data) {
      return null;
    }
    data = crypto.decrypt(data)
    return data;

  }


}


