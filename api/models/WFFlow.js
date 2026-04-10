/**
 * WFFlow.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */
const _ = require('lodash');
const moment = require('moment')

module.exports = {

  attributes: {
    code: {
      type: 'string', required: true, unique: true
    },
    name: { type: 'string', required: true },
    fields: { type: 'json', required: true, columnType: 'array' },
    validations: { type: 'json', defaultsTo: [], columnType: 'array' },
    fieldBuilder: { type: 'json', defaultsTo: [], columnType: 'array' },
    action: { type: 'json', required: true },// {type, link; function,params}
    formBuilder: { type: 'json', defaultsTo: {} },// {type:static,formName:"reversalTransaction", formData:[]}
    desc: { type: 'string', defaultsTo: '' },
    status: { type: 'string', isIn: ['active', 'pending', 'locked', 'closed', 'inactive', 'deleted'], defaultsTo: 'active' },
    type: { type: 'string', isIn: ['single', 'multiple'], defaultsTo: 'single' },
    icon: { type: 'string', defaultsTo: '' },
    createdBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    updatedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}

  },
  buildRequestFields: async (flow, flowConfig, requestParams, userObj, client, checker) => {
    let workflow = { dataObject: { parameters: requestParams, user: common.filterDataPublicFields(userObj, false, ['id', 'phone', 'client', 'offer', 'owner', 'swiftCode', 'onBoard', 'roles']), client, checker: checker } };

    //default parameters
    workflow = Object.assign(workflow, { TRANSTEP: 1, err: 0, USERID: userObj.id, user: userObj, client: client, OFFERID: userObj.offer, FLOW: flow, flowConfig: flowConfig, checker: checker, maker: userObj });

    let fieldBuilder = flow.fieldBuilder;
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
            let mObject = await expression.parse(fieldConfig.query).evaluate(workflow);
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
          workflow.errorCode = fieldConfig.errorCode;
          workflow.message = fieldConfig.errorMsg;
          return workflow;
        }

      }
      workflow.TRANSTEP = 1;//IF NOT ASSIGN HERE, MUST BE DECLARED IN SERVICE FIELD BUILDER
      workflow.errorCode = 0;

      return workflow; // should use this version of builder
    }
    return { errorCode: 1 }; // should use previous version of builder
  },

  validateFields: async function (requestTrail) {
    //db
    let fieldConfigs = requestTrail.flow.fields;
    //cache
    fieldConfigs.sort(function (a, b) { return a.order - b.order })



    for (let i = 0; i < fieldConfigs.length; i++) {
      let fieldName = fieldConfigs[i].fieldName;
      let fieldValue = null;
      if (fieldName.includes(".")) {
        let fields = fieldName.split(".");
        fieldValue = requestTrail.requestInput[fields[0]][fields[1]];
      }
      else fieldValue = requestTrail.requestInput[fieldConfigs[i].fieldName];

      let log = { ...fieldConfigs[i], fieldValue }

      let fieldLength = `${fieldValue}`.length

      if (fieldConfigs[i].isRequired && (!common.validateDatatype(fieldValue, fieldConfigs[i].fieldFormat) ||
        (fieldLength < fieldConfigs[i].minLength || fieldLength > fieldConfigs[i].maxLength) ||
        (fieldConfigs[i].regex && !common.validateInput(fieldValue, fieldConfigs[i].regex)))
      ) {
        log = { ...log, status: 1 }

        requestTrail = {
          
          status: Transaction.STATUS.FAILED,
          errorCode: fieldConfigs[i].errorCode,
          errorMsg: fieldConfigs[i].errorMsg,
          metadata: requestTrail.metadata
        }
        break;
      }

      log = { ...log, status: 0, errorMsg: '' }
    
      if (fieldConfigs[i].save) {
        requestTrail.metadata[fieldConfigs[i].fieldName] = fieldConfigs[i].needSecured == true ? crypto.encrypt(fieldValue) : fieldValue
      }
    }

    //no need to update to database at this time
    //requestTrail = await TransactionTrail.updateOne({id: requestTrail.id}, { transStepLog: requestTrail.transStepLog})//add for sails 1.0

    return requestTrail;
  },

  validateTransaction: async function (requestTrail) {

    //db
    let transConfigs = requestTrail.flow.validations;
    //cache
    transConfigs.sort(function (a, b) { return a.order - b.order });

    for (let i = 0; i < transConfigs.length; i++) {
      let funcName = transConfigs[i].validateFunc;
      let funcFields = transConfigs[i].validateFields.split(':');

      let validatingFields = {};
      funcFields.forEach(fieldName => {
        validatingFields[fieldName] = requestTrail.requestInput[fieldName];
      });

      let resultLog = VALIDATIONS[funcName] ? await VALIDATIONS[funcName](validatingFields) : { status: 1 };

      let validatingResultLog = Object.assign({}, transConfigs[i], resultLog, { status: resultLog.status, errorMsg: resultLog.status === 0 ? 'Success' : resultLog.message || transConfigs[i].errorMsg });

      if (validatingResultLog.status !== 0) {

        requestTrail = {
          status: Transaction.STATUS.FAILED,
          errorCode: validatingResultLog.errorCode, errorMsg: validatingResultLog.errorMsg
        }
        return requestTrail;
      }
    }

    return requestTrail;
  },
  detailTransaction: async function (body) {
    let result = {};
    if (body && body.transRefId) {
      result = await TransactionTrail.findOne({ id: body.transRefId }).select(['id', 'serviceId', 'serviceName', 'outputMessage', 'status', 'originTransRefId', 'extTransId', 'processedBy', 'errorCode', 'errorMsg', 'createdAt', 'processedAt', 'transType']);

      if (!result) {
        return respCode.ERR_TRANSACTION_INVALID
      }
      if (body.status && result.status != body.status) {
        return respCode.ERR_TRANSACTION_CANOT_REVERSED
      }
      if (body.diffStatus && result.status == body.diffStatus) {
        return respCode.ERR_TRANSACTION_CANOT_REVERSED
      }
      if (body.diffTransType && result.transType == body.diffTransType) {
        return respCode.ERR_TRANSACTION_CANOT_REVERSED
      }
      if (body.listService && !body.listService.includes(result.serviceId)) {
        return respCode.ERR_TRANSACTION_CANOT_REVERSED
      }

      if ((Config.data.SERVICE.subConfigs.SERVICE_USE_CASHCODE || {}).value && (Config.data.SERVICE.subConfigs.SERVICE_USE_CASHCODE || {}).value.includes(result.serviceId)) {
        let cashcode = await CashCode.findOne({ transRefId: body.transRefId }).select(['status']);
        if (!cashcode) return respCode.ERR_TRANSACTION_CANOT_REVERSED

        if (cashcode.status !== 'pending') return respCode.ERR_TRANSACTION_CANOT_REVERSED

        result.cashcodeStatus = cashcode.status
      }

      if (result.outputMessage.TRANSBODY.BENEFICIARYPHONE) result.BENEFICIARYPHONE = result.outputMessage.TRANSBODY.BENEFICIARYPHONE
      if (result.outputMessage.TRANSBODY.DEPOSITORPHONE) result.DEPOSITORPHONE = result.outputMessage.TRANSBODY.DEPOSITORPHONE
      delete result.outputMessage.TRANSBODY;
      delete result.outputMessage.CASHCODE;
      delete result.outputMessage.DISTRIBUTIONCALCULATING;
    }
    return result;
  },

  queryTxnForAdjustment: async function (body) {
    let result = {};
    if (body && body.transRefId) {
      result = await TransactionTrail.findOne({ id: body.transRefId }).select(['id', 'serviceId', 'serviceName', 'outputMessage', 'status', 'originTransRefId', 'extTransId', 'processedBy', 'errorCode', 'errorMsg', 'createdAt', 'processedAt', 'transType', 'transStepLog']);

      if (!result) {
        return respCode.ERR_TRANSACTION_INVALID
      }
      if (body.status && result.status != body.status) {
        return respCode.ERR_TRANSACTION_INVALID
      }

      if ((Config.data.SERVICE.subConfigs.SERVICE_USE_CASHCODE || {}).value && (Config.data.SERVICE.subConfigs.SERVICE_USE_CASHCODE || {}).value.includes(result.serviceId)) {
        let cashcode = await CashCode.findOne({ transRefId: body.transRefId }).select(['status']);
        if (!cashcode) return respCode.ERR_TRANSACTION_INVALID
        result.cashcodeStatus = cashcode.status
      }

      let serviceId = (Config.data.SERVICE.subConfigs.ADJUSTMENT_TRANSACTION || {}).value
      let adjTxns = await TransactionTrail.find({ serviceId, originTransRefId: body.transRefId }).select(['id']);
      if (adjTxns.length) result.adjTxns = adjTxns

      if (result.outputMessage.TRANSBODY.BENEFICIARYPHONE) result.BENEFICIARYPHONE = result.outputMessage.TRANSBODY.BENEFICIARYPHONE
      if (result.outputMessage.TRANSBODY.DEPOSITORPHONE) result.DEPOSITORPHONE = result.outputMessage.TRANSBODY.DEPOSITORPHONE
      delete result.outputMessage.TRANSBODY;
      delete result.outputMessage.CASHCODE;
      delete result.outputMessage.DISTRIBUTIONCALCULATING;

      result.glPostingLog = result.transStepLog && result.transStepLog["3"] && result.transStepLog["3"].glPostingLog
      delete result.transStepLog

      if (result.glPostingLog && result.glPostingLog.length) {
        let pocketIds = [], accCode = []
        result.glPostingLog.forEach(i => {
          if (i.credit.rule == 'manual' || i.debit.rule == 'manual' || i.credit.rule == 'mapping' || i.debit.rule == 'mapping') {
            if (i.credit.rule == 'manual' || i.credit.rule == 'mapping') {
              accCode.push(i.credit.target)
            }
            if (i.debit.rule == 'manual' || i.debit.rule == 'mapping') {
              accCode.push(i.debit.target)
            }
          }
          if (i.credit.pocketId) pocketIds.push(i.credit.pocketId)
          else if (i.debit.pocketId) pocketIds.push(i.debit.pocketId)

        })
        let pockets = await Pocket.find({ id: pocketIds }).select(['client', 'phone']);
        let coas = await Account.find({ code: accCode }).select(['name', 'code'])

        result.glPostingLog.forEach(item => {
          if (item.credit.rule == 'manual' || item.debit.rule == 'manual' || item.credit.rule == 'mapping' || item.debit.rule == 'mapping') {
            if (item.credit.rule == 'manual' || item.credit.rule == 'mapping') {
              item.credit.coaInfo = coas.find(c => c.code == item.credit.target)
            }
            if (item.debit.rule == 'manual' || item.debit.rule == 'mapping') {
              item.debit.coaInfo = coas.find(c => c.code == item.debit.target)
            }
          }
          if (item.credit.pocketId) {
            item.credit.userInfo = pockets.find(p => p.id == item.credit.pocketId)
          } else if (item.debit.pocketId) {
            item.debit.userInfo = pockets.find(p => p.id == item.debit.pocketId)
          }

        })
      }
    }
    return result;
  },
  detailListTransaction: async function (body) {
    try {
      let results = {};
      let dataResults = [];
      let files = body.files
      if (!files.file) return respCode.ERR_REQUEST_INVALID;
      let listTransRefId = await common.readFile(files.file)
      if (!listTransRefId.length) return respCode.ERR_REQUEST_INVALID;
      let wfConfig = await Config.findOne({ code: "WORKFLOW" });
      let limit = Number(wfConfig.subConfigs.LIMIT_BATCH.value) + 1 || 500;
      if (listTransRefId.length > limit) return respCode.ERR_LIMIT_DATA_IMPORT
      if (body) {
        let TransRefIds = [];
        for (let i = 1; i < listTransRefId.length; i++) {
          if (listTransRefId[i][1] && TransRefIds.indexOf(listTransRefId[i][1]) !== -1) {
            let resErr = { ...respCode.DUPLICATE_REQUEST };
            resErr.message += ` - (No: ${listTransRefId[i][0]})`
            return resErr
          }
          if (listTransRefId[i][1]) TransRefIds.push(listTransRefId[i][1]);
        }
        if (!TransRefIds.length) {
          return respCode.ERR_TRANSACTION_INVALID
        }
        results = await TransactionTrail.find().where({ id: TransRefIds }).select(['id', 'serviceId', 'serviceName', 'outputMessage', 'status', 'originTransRefId', 'extTransId', 'processedBy', 'errorCode', 'errorMsg', 'createdAt', 'processedAt', 'transType']);

        if (!results) {
          return respCode.ERR_TRANSACTION_INVALID
        }
        dataResults.push(["#", "Transaction RefID", "Name", "Amount", "Credit Fee", "Debit Fee", "Total", "Sender", "Receiver", "Created By", "Status", "Message", "Your Description", "Error Code", "Error Message"]);
        for (let i = 1; i < listTransRefId.length; i++) {
          let data = [];
          let trans = results.find(u => u.id == listTransRefId[i][1])
          let result = await checkTransactionRevesal(body, trans);
          if (result.ERROR_MSG) result.outputMessage = {};
          else result.ERROR_MSG = {}
          result.createdAt = result.createdAt ? moment(result.createdAt).format('DD-MM-YYYY HH:mm:ss') : '';
          data.push(i, listTransRefId[i][1], result.serviceName, result.outputMessage.AMOUNT, result.outputMessage.CREDITFEE, result.outputMessage.DEBITFEE, result.outputMessage.TOTALAMOUNT, result.outputMessage.SENDERPHONE, result.outputMessage.RECEIVERPHONE, result.createdAt, result.status, result.MESSAGE, listTransRefId[i][2], result.ERROR_MSG.err, result.ERROR_MSG.message)
          dataResults.push(data);
        }
        return dataResults;
      }
    } catch (error) {
      console.log(error);
    }
  },
  detailListCustomers: async function (body) {
    let { files } = body;
    let dataResults = [];
    if (!files.file) return respCode.ERR_REQUEST_INVALID;
    let listCustomers = await common.readFile(files.file)
    if (!listCustomers || listCustomers.length < 1) return respCode.ERR_REQUEST_INVALID;
    let wfConfig = await Config.findOne({ code: "WORKFLOW" });
    let limit = Number(wfConfig.subConfigs.LIMIT_BATCH.value) + 1 || 500;
    if (listCustomers.length > limit) return respCode.ERR_LIMIT_DATA_IMPORT
    let phoneNumbers = [];
    for (let i = 1; i < listCustomers.length; i++) {
      if (listCustomers[i][1] && phoneNumbers.indexOf(listCustomers[i][1]) !== -1) {
        let resErr = { ...respCode.DUPLICATE_REQUEST };
        resErr.message += ` - (No: ${listCustomers[i][0]})`
        return resErr
      }
      if (listCustomers[i][1]) phoneNumbers.push(listCustomers[i][1]);
    }
    if (!phoneNumbers.length) {
      return respCode.ERR_LOCK_ACCOUNT
    }
    let results = await Customer.find().where({ phone: phoneNumbers, status: ["locked", "active"], type: ["retail"] }).select(['id', 'phone', 'name', 'status']);
    if (!results.length) respCode.ERR_REQUEST_INVALID;
    dataResults.push(["#", "Phone", "Name", "Status", "Your Description", "Error Code", "Error Message"]);
    for (let i = 1; i < listCustomers.length; i++) {
      let data = [];
      let error = respCode.get('', respCode.ERR_LOCK_ACCOUNT);
      let phoneNumber = listCustomers[i][1];
      let regexPhone = /^(7)([0-9]{7,9})$/;
      let description = listCustomers[i][2]
      let customer = results.find(u => u.phone == phoneNumber) || {};
      if (!regexPhone.test(phoneNumber)) error = respCode.get('', respCode.ERR_FORMAT_PHONE);
      else if (!customer.status) error = respCode.get('', respCode.ERR_CUSTOMER_NOT_FOUND);

      if (customer.status !== 'active') {
        customer.errorCode = error.err;
        customer.errorMsg = error.message;
      }
      data.push(i, phoneNumber, customer.name, customer.status, description, customer.errorCode, customer.errorMsg);
      dataResults.push(data);
    }
    return dataResults;
  },
  // 
  detailListAgent: async function (body) {
    try {
      let { files } = body;
      let dataResults = [];
      if (!files.file) return respCode.ERR_REQUEST_INVALID;
      let listAgents = await common.readFile(files.file)
      if (!listAgents || listAgents.length < 1) return respCode.ERR_REQUEST_INVALID;
      let wfConfig = await Config.findOne({ code: "WORKFLOW" });
      let limit = Number(wfConfig.subConfigs.LIMIT_BATCH.value) + 1 || 500;
      if (listAgents.length > limit) return respCode.ERR_LIMIT_DATA_IMPORT
      let phoneNumbers = [];
      for (let i = 1; i < listAgents.length; i++) {
        if (listAgents[i][1] && phoneNumbers.indexOf(listAgents[i][1]) !== -1) {
          let resErr = { ...respCode.DUPLICATE_REQUEST };
          resErr.message += ` - (No: ${listAgents[i][0]})`
          return resErr
        }
        if (listAgents[i][1]) phoneNumbers.push(listAgents[i][1]);
      }
      if (!phoneNumbers.length) {
        return respCode.ERR_LOCK_ACCOUNT
      }
      let results = await Agent.find().where({ phone: phoneNumbers }).select(['id', 'phone', 'name', 'status']);
      if (!results.length) respCode.ERR_REQUEST_INVALID;
      dataResults.push(["#", "Phone", "Name", "Status", "Your Description", "Error Code", "Error Message"]);
      for (let i = 1; i < listAgents.length; i++) {
        let data = [];
        let error = {}
        let phoneNumber = listAgents[i][1];
        let regexPhone = /^(7)([0-9]{7,9})$/;
        let description = listAgents[i][2]
        let agent;

        /**
         * Check agent
         * if (in list agent (same phone) have a active return active)
         * else return closed
         */
        let agentsWithPhone = await results.map(u => (u.phone == phoneNumber) ? u : null);
        let agentWithStatusNotClosed = await agentsWithPhone.find(u => u?.phone == phoneNumber && u?.status != 'closed') || null;
        if (agentWithStatusNotClosed) {
          agent = agentWithStatusNotClosed;
        } else {
          agent = await agentsWithPhone.find(u => u?.phone == phoneNumber) || {};
        }

        if (!regexPhone.test(phoneNumber)) error = respCode.get('', respCode.ERR_FORMAT_PHONE);
        else if (!agent?.status) error = respCode.get('', respCode.ERR_AGENT_NOT_FOUND);

        if (agent?.status == 'closed') {
          error = respCode.get('', respCode.ERR_CLOSED_AGENT);

        }
        agent.errorCode = error.err;
        agent.errorMsg = error.message;
        data.push(i, phoneNumber, agent?.name, agent?.status, description, agent?.errorCode, agent?.errorMsg);
        dataResults.push(data);
      }
      return dataResults;
    } catch (err) {
      console.log(err);
      throw err;
    }

  },

  detailListUser: async function (body) {
    try {
      let results = {};
      let dataResults = [];
      let { files, service, flowId } = body;
      service = service && typeof service == 'string' ? JSON.parse(service) : service || {};
      let client = service.client;
      let serviceName = (service.service || {}).name;
      if (!files.file) return respCode.ERR_REQUEST_INVALID;
      let listTrans = await common.readFile(files.file)
      if (!listTrans.length) return respCode.ERR_REQUEST_INVALID;
      let wfConfig = await Config.findOne({ code: "WORKFLOW" });
      let limit = Number(wfConfig.subConfigs.LIMIT_BATCH.value) + 1 || 500;
      if (listTrans.length > limit) return respCode.ERR_LIMIT_DATA_IMPORT
      let wflowId = wfConfig ? (wfConfig.subConfigs.OPERATOR_CASH_IN_BY_BATCH || {}).value : "";
      if (body) {
        let listUserPhone = [];
        for (let i = 1; i < listTrans.length; i++) {
          if ((listTrans[i][1] && listUserPhone.indexOf(listTrans[i][1]) !== -1)) {
            let resErr = { ...respCode.DUPLICATE_REQUEST };
            resErr.message += ` - (No: ${listTrans[i][0]})`
            return resErr
          }
          if (listTrans[i][1]) {
            listUserPhone.push(listTrans[i][1])
          }
        }
        if (!listUserPhone.length) {
          return respCode.ERR_TRANSACTION_INVALID
        }
        dataResults.push(["#", "Service Name", "Account Number", "Account Name", "Current Balance", "Amount", "Balance", "Remarks", "Error Code", "Error Message"]);
        let query = { phone: listUserPhone, status: 'active' }
        let user = await sails.models[client].find({ where: query, select: sails.models[client].PUBLIC_LOCATION });
        if (!user) {
          return respCode.ERR_TRANSACTION_INVALID
        }
        const lengthUsers = listTrans.length;
        for (let i = 1; i < lengthUsers; i++) {
          let phoneNumber = listTrans[i][1];
          let userReq = user.find(u => u.phone == phoneNumber)
          let result = await validateDataUser(userReq) || {};
          let amountTrans = listTrans[i][2];
          let No = listTrans[i][0];
          let balance;
          if (wflowId == flowId)
            balance = Number(result.balance) + Number(amountTrans);
          else balance = Number(result.balance) - Number(amountTrans);
 
          dataResults.push([No, serviceName, phoneNumber, result.name, result.balance, amountTrans, balance, listTrans[i][3], result.err, result.errMessage]);
        }
        dataResults = dataResults.sort((a, b) => a[0] - b[0])
        return dataResults;
      }
    } catch (error) {
      console.log(error);
    }
  },

  detailUser: async (body) => {
    try {
      if (!body.search) return null;
      let client = body.client || 'customer';

      let userInfo = await sails.models[client].findOne({
        or: [
          { phone: body.search },
          { code: body.search }
        ],
        status: { '!=': [constant.STATUS.INIT, constant.STATUS.PENDING] }
      })
        .select(sails.models[client].PUBLIC_FIELDS);
      if (userInfo && userInfo.status == constant.STATUS.CLOSED) return respCode.ACCOUNT_IS_CLOSED;
      if (userInfo && userInfo.avatar) {
        userInfo.avatar = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + userInfo.avatar;
      }


      return userInfo;
    } catch (e) {
      return {}
    }
  },

  detailConsent: async function (body) {
    try {
      let { typeConsent, id } = body;
      let consent;
      if (!id && !typeConsent) return respCode.BAD_REQUEST;
      if (!id && typeConsent) {
        consent = await Consent.find({ type: typeConsent, isDeleted: false }).sort('version DESC').limit(1) || [];
        consent = consent[0];
      }
      else consent = await Consent.findOne({ id });
      if (!consent) return { err: 500, message: "Consent not found !" };
      return consent;
    } catch (error) {

    }
  },
  queryTxnForBatchAdjustment: async function (body) {
    try {
      let dataResults = [];
      let files = body.files
      let wfConfig = await Config.findOne({ code: "WORKFLOW" });
      let limit = Number(wfConfig.subConfigs.LIMIT_BATCH.value) + 1 || 500;
      if (!files.file) return respCode.ERR_REQUEST_INVALID;
      let listAdjustments = await common.readFile(files.file);

      if (!listAdjustments.length) return respCode.ERR_REQUEST_INVALID;
      if (listAdjustments.length > limit) return respCode.ERR_LIMIT_DATA_IMPORT
      //check Orig transRefd and no
      let listOrigTransCheck = {}; // [{transRefId : no}]
      let listAccounts = {};
      let pocketType = await PocketType.find();
      let listUser = [];
      for (let i = 1; i < listAdjustments.length; i++) {
        let origTran = listAdjustments[i][1];
        let no = listAdjustments[i][0];
        let source = listAdjustments[i][3] || '';
        let sourceType = listAdjustments[i][4];
        let sourceAccount = listAdjustments[i][5];
        let destination = listAdjustments[i][6] || '';
        let destinationType = listAdjustments[i][7];
        let destinationAccount = listAdjustments[i][8];

        if (listOrigTransCheck[no] == '-') {
          let resErr = { ...respCode.DUPLICATE_NO };
          resErr.message += ` - (No: ${no})`
          return resErr
        }

        if (origTran && origTran.length != 24) {
          let resErr = { ...respCode.ERR_TRANSACTION_INVALID };
          resErr.message += ` - (No: ${no})`
          return resErr
        }
        if (origTran && listOrigTransCheck.indexOf(origTran) !== -1) {
          let resErr = { ...respCode.DUPLICATE_REQUEST };
          resErr.message += ` - (No: ${no})`
          return resErr
        }
        if (source == destination && sourceType == destinationType && sourceAccount == destinationAccount) {
          return { err: 9040, message: `Destination account must be another account - (No: ${no})` };
        }

        listOrigTransCheck[no] = origTran || '-';

        switch (source.replace(/\s/g, '').toLowerCase()) {
          case 'productlevel':
            sourceType = sourceType.split("-")[0] || '';
            let infoSourceType = pocketType.find(u => u.glAccount == sourceType);
            if (!infoSourceType) //return { err: 9100, message: `Cannot find source type in system - (No: ${no})` }
              break;
            let info = await sails.models[infoSourceType.client].findOne({ code: sourceAccount, status: constant.STATUS.ACTIVE }).select(['phone'])
            if (!info || !info.phone)// return { err: 9101, message: `Cannot find user source in system - (No: ${no})`}
              break;
            listUser.push({ phone: info.phone, client: infoSourceType.client, code: sourceAccount });
            if (!listAccounts['pocket']) listAccounts['pocket'] = [];
            if (!listAccounts['pocket'].includes(sourceAccount)) listAccounts['pocket'].push(info.phone);
            break;
          case 'gllevel':
            sourceAccount = sourceAccount.split("-")[0];
            if (!sourceAccount)// return { err: 9102, message: `Cannot find source Account in system - (No: ${no})` }
              break;
            if (!listAccounts['account']) listAccounts['account'] = [];
            if (!listAccounts['account'].includes(sourceAccount)) listAccounts['account'].push(sourceAccount);
            break;
          default:
            return respCode.ERR_WRONG_DATA_SOURCE;
        }
        switch (destination.replace(/\s/g, '').toLowerCase()) {
          case 'productlevel':
            destinationType = destinationType.split("-")[0] || '';
            let infoDestinationType = pocketType.find(u => u.glAccount == destinationType);
            if (!infoDestinationType) //return { err: 9103, message: `Cannot find source type in system - (No: ${no})` }
              break;
            let info = await sails.models[infoDestinationType.client].findOne({ code: destinationAccount, status: constant.STATUS.ACTIVE }).select(['phone'])
            if (!info || !info.phone) //return { err: 9104, message: `Cannot find user destination in system - (No: ${no})` }
              break;
            listUser.push({ phone: info.phone, client: infoDestinationType.client, code: destinationAccount });
            if (!listAccounts['pocket']) listAccounts['pocket'] = [];
            if (!listAccounts['pocket'].includes(destinationAccount)) listAccounts['pocket'].push(info.phone);
            break;
          case 'gllevel':
            destinationAccount = destinationAccount.split("-")[0];
            if (!destinationAccount) //return { err: 9105, message: `Cannot find destination Account in system - (No: ${no})` }
              break;
            if (!listAccounts['account']) listAccounts['account'] = [];
            if (!listAccounts['account'].includes(destinationAccount)) listAccounts['account'].push(destinationAccount);
            break;
          default:
            return respCode.ERR_WRONG_DATA_SOURCE;
        }
      }
      let listOrigTrans = Object.values(listOrigTransCheck).filter(item => item !== '-') || [];
      let trans = [];
      if (listOrigTrans.length > 0) trans = await TransactionTrail.find().where({ id: listOrigTrans });
      let accounts = await Account.find({ code: listAccounts.account || [] }).select(['code']);
      let pocket = await Pocket.find({ phone: listAccounts.pocket, status: constant.STATUS.ACTIVE });
      dataResults.push(["#", "Transaction RefID", "Service Name", "Source(*)", "Source Type(*)", "Source Account(*)", "Destination(*)", "Destination Type(*)", "Destination Account(*)", "Amount(*)", "Remarks(*)", "Error Code", "Status"]);
      for (let i = 1; i < listAdjustments.length; i++) {
        let data = [];
        let err = {};
        let origTran = listAdjustments[i][1];
        let source = listAdjustments[i][3] || '';
        let sourceType = listAdjustments[i][4];
        let sourceAccount = listAdjustments[i][5];
        let destination = listAdjustments[i][6] || '';
        let destinationType = listAdjustments[i][7];
        let destinationAccount = listAdjustments[i][8];
        let amount = listAdjustments[i][9];
        // check origTransaction
        if (origTran && origTran.length) {
          result = trans.find(u => u.id === origTran);
          if (!result) {
            err = respCode.ERR_TRANSACTION_INVALID;
          }
          if (body.status && result.status != body.status) {
            err = respCode.ERR_TRANSACTION_INVALID
          }
          if ((Config.data.SERVICE.subConfigs.SERVICE_USE_CASHCODE || {}).value && (Config.data.SERVICE.subConfigs.SERVICE_USE_CASHCODE || {}).value.includes(result.serviceId)) {
            let cashcode = await CashCode.findOne({ transRefId: body.transRefId }).select(['status']);
            if (!cashcode) err = respCode.ERR_TRANSACTION_INVALID;
          }
        }
        if (!amount || isNaN(amount)) err = respCode.ERR_WRONG_AMOUNT;
        switch (source.replace(/\s/g, '').toLowerCase()) {
          case 'productlevel':
            sourceType = sourceType.split("-")[0] || '';
            let infoSourceType = pocketType.find(u => u.glAccount == sourceType);
            if (!infoSourceType) err = { err: 9100, message: "Cannot find source type in system" }
            let user = listUser.find(u => u.client == infoSourceType.client && u.code == sourceAccount) || {};
            let pocketInfo = pocket.find(u => u.client == infoSourceType.client && u.phone == user.phone);
            if (!pocketInfo) err = { err: 9101, message: "Cannot find user source in system." }
            break;
          case 'gllevel':
            sourceAccount = sourceAccount.split("-")[0];
            if (!sourceAccount) err = { err: 9102, message: "Cannot find source Account" };
            let sourceAccountInfo = accounts.find(u => u.code == sourceAccount)
            if (!sourceAccountInfo) err = { err: 9102, message: "Cannot find source Account" };
            break;
        }
        switch (destination.replace(/\s/g, '').toLowerCase()) {
          case 'productlevel':
            destinationType = destinationType.split("-")[0] || '';
            let infoDestinationType = pocketType.find(u => u.glAccount == destinationType);
            if (!infoDestinationType) return err = { err: 9103, message: "Cannot find source type in system" }
            let user = listUser.find(u => u.client == infoDestinationType.client && u.code == destinationAccount) || {};
            let pocketInfo = pocket.find(u => u.client == infoDestinationType.client && u.phone == user.phone);
            if (!pocketInfo) err = { err: 9104, message: "Cannot find user destination in system." }
            break;
          case 'gllevel':
            destinationAccount = destinationAccount.split("-")[0];
            if (!destinationAccount) err = { err: 9105, message: "Cannot find destination Account" };
            let destinationAccountInfo = accounts.find(u => u.code == destinationAccount)
            if (!destinationAccountInfo) err = { err: 9105, message: "Cannot find destination Account" };
            break;
        }

        data.push(i, listAdjustments[i][1] || '-', listAdjustments[i][2] || '-', listAdjustments[i][3] || '-', listAdjustments[i][4] || '-', listAdjustments[i][5] || '-', listAdjustments[i][6] || '-', listAdjustments[i][7] || '-', listAdjustments[i][8] || '-', listAdjustments[i][9] || '-', listAdjustments[i][10] || '-', err.err || '', err.message || '')
        dataResults.push(data);
      }
      return dataResults;
    } catch (error) {
      console.log(error);
    }
  },
  bootstrap: () => {
    addMappingFunctions();
  }
}


let VALIDATIONS = {

  /**
   * @description validate sender is user makes request or not
   * @returns {Promise<void>}
   */
  validateCheckerPermission: async function (validatingFields) {
    let { flowConfig, checker, client, checkerType } = validatingFields;
    let resultLog = {
      status: 0
    };
    if (!flowConfig || !checkerType || !flowConfig || !checker.roles || !checker.roles.includes(flowConfig[checkerType].code)) {
      resultLog.status = 1;
    }
    return resultLog;
  },
  validateMakerPermission: async function (validatingFields) {
    let { flowConfig, maker, client, makerType } = validatingFields;
    let resultLog = {
      status: 0
    };
    if (!flowConfig || !makerType || !flowConfig || !maker.roles || !maker.roles.includes(flowConfig[makerType].code)) {
      resultLog.status = 1;
    }
    return resultLog;
  },
  validateTransactionCanBeReversed: async function (validatingFields) {
    let { transRefId, listService } = validatingFields;
    let resultLog = {
      status: 0
    };
    if (!transRefId || !listService) {
      resultLog.status = 1;

    } else {
      let trans = await TransactionTrail.findOne({ id: transRefId, status: { '!=': Transaction.STATUS.REVERSED } });
      // let trans = await Transaction.findOne({ transRefId: transRefId });
      if (!trans || !listService.includes(trans.serviceId))
        resultLog.status = 1;
    }

    return resultLog;
  },
  validateDifferentGroups: async function (validatingFields) {
    let { checker, maker } = validatingFields;
    let resultLog = {
      status: 0
    };
    if (!checker.roles || !maker.roles) {
      resultLog.status = 1;
    } else {
      checker.roles.forEach(itemChecker => {
        maker.roles.forEach(itemMaker => {
          if (itemChecker == itemMaker) {
            resultLog.status = 1;
          }


        })

      })

    }
    return resultLog;
  },
  validateBatch: async function (validatingFields) {
  },

  validateUniqueRequest: async function (validatingFields) {
    try {
      let { transRefId } = validatingFields;
      let resultLog = {
        status: 0
      };
      if (!transRefId) {
        resultLog.status = 1
      } else {
        let trans = await WFRequest.find({
          where: {
            'metadata.transRefId': transRefId,
            or: [{ status: constant.STATUS.PENDING }, { status: constant.STATUS.APPROVED }]
          }, limit: 1
        }).meta({ enableExperimentalDeepTargets: true });
        if (trans.length)
          resultLog.status = 1;
      }

      return resultLog;
    } catch (error) {
      return { status: 1 }
    }
  },

  validateCashCodeStatus: async function (validatingFields) {
    try {
      let { transRefId } = validatingFields;
      if (!transRefId) return { status: 1 }

      let cashcode = (await CashCode.find({ transRefId }).select(['status', 'expiredAt']).sort('createdAt DESC').limit(1))[0];
      if (!cashcode) return { status: 1 }

      if (cashcode.status !== 'pending') return { status: 1 }

      return { status: 0 }
    } catch (error) {
      return { status: 1 }
    }
  },

  validateUniqueRequestChangeCustomerInfo: async function (validatingFields) {
    try {
      let { walletId, requestType, status } = validatingFields;
      if (!walletId || !requestType) return { status: 1 }

      let request = await WFRequest.find({
        where: {
          'metadata.walletId': walletId,
          'metadata.requestType': requestType,
          'metadata.status': status,
          or: [{ status: constant.STATUS.PENDING }, { status: constant.STATUS.APPROVED }]
        }, limit: 1
      }).meta({ enableExperimentalDeepTargets: true }).limit(1);
      if (request.length)
        return { status: 1 }

      return { status: 0 }
    } catch (error) {
      return { status: 1 }
    }
  },

  validateUniquePhone: async function (validatingFields) {
    try {
      let { walletId, requestType, newPhone, client = 'customer' } = validatingFields;
      if (!walletId || !requestType) return { status: 1 }
      if (requestType === 'update_phone' && !newPhone) return { status: 1 };
      if (requestType !== 'update_phone') return { status: 0 };

      let user = await sails.models[client].find({ phone: newPhone, status: { '!=': constant.STATUS.CLOSED }, code: { '!=': walletId } }).limit(1)
      if (user.length)
        return { status: 1 }

      return { status: 0 }
    } catch (error) {
      return { status: 1 }
    }
  },
  validateUniquePhoneWhenCreateNewUser: async function (validatingFields) {
    try {
      let { phone, clientUser = 'customer' } = validatingFields;
      if (!phone || !clientUser) return { status: 1 }

      let user = await sails.models[clientUser].find({ phone: phone, status: { '!=': [constant.STATUS.CLOSED, constant.STATUS.INIT] } }).limit(1)
      if (user && user.length)
        return { status: 1 }

      return { status: 0 }
    } catch (error) {
      return { status: 1 }
    }
  },
  validateCitizenCardUnique: async function (validatingFields) {
    let { kycType, clientUser, idCard } = validatingFields;
    if (kycType !== 'idCard') return { status: 0 };
    if (!kycType || !clientUser) return { status: 1 };
    return validateUniqueKYC({ kycType, clientUser, idCard });
  },
  validateElectoralUnique: async function (validatingFields) {
    let { kycType, clientUser, electoral } = validatingFields;
    if (kycType !== 'electoral') return { status: 0 };
    if (!kycType || !clientUser) return { status: 1 };
    return validateUniqueKYC({ kycType, clientUser, electoral });
  },
  validatePassportUnique: async function (validatingFields) {
    let { kycType, clientUser, passportInfo } = validatingFields;
    if (kycType !== 'passport') return { status: 0 };
    if (!kycType || !clientUser) return { status: 1 };
    return validateUniqueKYC({ kycType, clientUser, passportInfo });
  },
  validateEmailUnique: async function (validatingFields) {
    let { clientUser, email } = validatingFields;
    if (!clientUser || !email) return { status: 1 };
    let user = await sails.models[clientUser].find({ email, status: { '!=': constant.STATUS.CLOSED } }).limit(1);
    if (user && user.length) return { status: 1 }
    else return { status: 0 };
  },
  validateTinNumberUnique: async function (validatingFields) {
    let { clientUser, tinNumber } = validatingFields;
    if (!clientUser || !tinNumber) return { status: 1 };
    let user = await sails.models[clientUser].find({ tinNumber, status: { '!=': constant.STATUS.CLOSED } }).limit(1);
    if (user && user.length) return { status: 1 }
    else return { status: 0 };
  },
  validateCloseCustomer: async function (validatingFields) {
    let { walletId, status } = validatingFields;
    try {
      if (status != constant.STATUS.CLOSED) return { status: 0 }
      let user = await Customer.findOne({ code: walletId });
      //check pocket
      let objPockets = await Pocket.find({ user: user.id, client: "customer" });
      if (objPockets.length > 0) {
        let accountBalance = objPockets.reduce(function (sum, obj) { return sum + obj.balance; }, 0);
        if (accountBalance > 0) {
          return { status: 1 };
        }
      }

      //check pending cashcode
      let cashcodes = await CashCode.getDatastore().manager.collection(CashCode.tableName).find({ 'sender.id': user.id, status: CashCode.STATUS.PENDING }).toArray();
      if (cashcodes && cashcodes.length > 0) {
        return { status: 1 };
      }

      return { status: 0 }
    } catch (error) {
      return { status: 1 }
    }
  }

}
let addMappingFunctions = () => {
  expression.addFunction('queryMaker', TRANS_BUILDER_FUNC.queryMarker);
};

const TRANS_BUILDER_FUNC = {
  queryMaker: async function (markerId, user, client) {
    if (typeof markerId !== 'string' || typeof client !== 'string' || ['officer', 'agent', 'merchant', 'customer', 'biller', 'bank', 'aggregator'].indexOf(client) == -1)
      return null;
    let select = ['id', 'phone', 'name', 'roles', 'email'];
    let maker = markerId == user.ID ? user : await sails.models[client].findOne({ where: { phone, status: { '!=': [constant.errorMsg.CLOSED, constant.errorMsg.LOCKED] } }, select: select })
    return maker
  }
}
const checkTransactionRevesal = async (body, data) => {
  if (!data) {
    return { ERROR_MSG: respCode.ERR_TRANSACTION_INVALID };
  }
  if (body.status && data.status != body.status) {
    data.ERROR_MSG = respCode.ERR_TRANSACTION_CANOT_REVERSED; return data;
  }
  if (body.diffStatus && data.status == body.diffStatus) {
    data.ERROR_MSG = respCode.ERR_TRANSACTION_CANOT_REVERSED; return data;
  }
  if (body.diffTransType && data.transType == body.diffTransType) {
    data.ERROR_MSG = respCode.ERR_TRANSACTION_CANOT_REVERSED; return data;
  }
  if (body.listService && !body.listService.includes(data.serviceId)) {
    data.ERROR_MSG = respCode.ERR_TRANSACTION_CANOT_REVERSED; return data;
  }

  if ((Config.data.SERVICE.subConfigs.SERVICE_USE_CASHCODE || {}).value && (Config.data.SERVICE.subConfigs.SERVICE_USE_CASHCODE || {}).value.includes(data.serviceId)) {
    let cashcode = await CashCode.findOne({ transRefId: data.id }).select(['status']);
    if (!cashcode) { data.ERROR_MSG = respCode.ERR_TRANSACTION_CANOT_REVERSED; return data; }

    if (cashcode.status !== 'pending') { data.ERROR_MSG = respCode.ERR_TRANSACTION_CANOT_REVERSED; return data; }

    data.cashcodeStatus = cashcode.status
  }
  return data;
}
const validateDataUser = async (user) => {
  if (!user) {
    return { err: 500, errMessage: 'Cannot find user in system!' }
  }
  try {
    let poc = await Pocket.findOne({ user: user.id, client: user.client, isDefault: true, type: Pocket.TYPE.PRIMARY })
    if (poc) {
      user.balance = Number(poc.balance.toString());
      return user;
    }
    else {
      return { err: 500, errMessage: 'Cannot find Pocket user in system!' }
    }
  } catch (error) {
    console.log(error);
  }
}
const validateUniqueKYC = async (optionCreate) => {
  let { kycType, idCard = {}, passportInfo = {}, electoral = {}, clientUser } = optionCreate;
  let validateUniqueKYC = await validateData.validateUniqueKYC(kycType, clientUser, { nric: idCard, passport: passportInfo, electoral: electoral }, { id: "", type: clientUser });
  if (!validateUniqueKYC.status) {
    return { status: 1 };
  }
  return { status: 0 };
}