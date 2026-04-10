/**
 * WFEvent.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */
const ObjectId = require("mongodb").ObjectId;
const expr = require("expression-eval");

module.exports = {
  attributes: {
    code: { type: "string", required: true },
    requestId: { type: "string", required: true },
    name: { type: "string", required: true },
    parent: { type: "string", defaultsTo: "" },
    totalSub: { type: "number", defaultsTo: 0 },
    flowId: { type: "string", required: true },
    metadata: { type: "json", defaultsTo: {} },
    action: { type: "json", required: true }, // {type, link; function,params}
    type: { type: "string", isIn: ["single", "mutiple"], defaultsTo: "single" },
    typeTask: {
      type: "string",
      isIn: ["realtime, cronjob"],
      defaultsTo: "realtime",
    },
    taskTime: { type: "ref", columnType: "datetime" },
    endTime: { type: "ref", columnType: "datetime" },
    result: { type: "json", defaultsTo: {} },
    status: {
      type: "string",
      isIn: ["pending", "inProgress", "done", "failed"],
      defaultsTo: "pending",
    },
    state: {
      type: "string",
      isIn: ["released", "inProgress"],
      defaultsTo: "released",
      allowNull: true,
    },
  },
  createSingleEvent: async function (requestTrail) {
    let result = {
      errorCode: 0,
      errorMessage: "Success",
    };
    let crt = await WFEvent.create({
      code: common.createDigitsCode("WFEvent", 20),
      requestId: requestTrail.request.id,
      name: requestTrail.request.name,
      flowId: requestTrail.request.flowId,
      metadata: requestTrail.request.metadata,
      action: requestTrail.request.action,
      taskTime: requestTrail.request.TASKTIME || new Date(),
    });

    if (!crt) {
      result = respCode.ERR_CREATE_EVENT;
    }
    let cronjobEvent = {
      className: "wfevent",
      funcName: "doEvent",
      metadata: {
        eventId: crt.id,
        metadata: crt.metadata,
        requestId: crt.requestId,
        action: crt.action,
      },
    };
    try {
      eventStream.publishEvent(eventStream.EVENT_TYPE.PARALLEL, cronjobEvent);
    } catch (err) {
      log.logFile("WFEvent", "createSingleEvent", err.stack);
      result = respCode.ERR_CREATE_EVENT;
    }
    return result;
  },
  createMutipleEvent: async function (requestTrail) {
    try {
      let result = {
        errorCode: 0,
        errorMessage: "Success",
      };
      let arrItem = [];
      let worksheet = await common.readFileMinioOrS3(
        requestTrail.request.metadata.batchFile
      );
      requestTrail.flow = await WFFlow.findOne({
        id: requestTrail.flowConfig.flowId,
      });
      for (let i = 1; i < worksheet.length; i++) {
        let objectParams = {};
        for (let j = 0; j < worksheet[0].length; j++) {
          let key = worksheet[0][j].split(" ").join("");
          objectParams[key] = worksheet[i][j];
        }
        arrItem.push(objectParams);
      }
      if (arrItem.length < 0) result = respCode.ERR_CREATE_EVENT;
      for (let i = 0; i < arrItem.length; i++) {
        let rqTrail = { ...requestTrail };
        let processEvent = {
          className: "wfevent",
          funcName: "processMutipleEvent",
          metadata: { metadata: { rqTrail, data: arrItem[i] } },
        };
        try {
          eventStream.publishEvent(
            eventStream.EVENT_TYPE.PARALLEL,
            processEvent
          );
        } catch (err) {
          log.logFile("WFEvent", "createSingleEvent", err.stack);
          result = respCode.ERR_CREATE_EVENT;
        }
      }
      return result;
    } catch (error) {
      return respCode.ERR_SERVER_ERROR;
    }
  },

  doEvent: async function (opts) {
    let { eventId, requestId, metadata, action, status, type } = opts;
    console.log("doEventImpl 0000: ", eventId);

    try {
      let result = await WFEvent.doAction(opts);
      let valueSet = {
        status:
          result && result.err == 200
            ? constant.STATUS.DONE
            : constant.STATUS.FAILED,
        result: result,
      };
      let updEvent = await WFEvent.updateOne({ id: eventId }).set(valueSet);
      if (type && type == 'mutiple') {
        return true;
      }
      let valueSetReq = {
        status:
          result && result.err == 200
            ? constant.STATUS.DONE
            : constant.STATUS.FAILED,
        result: result,
        errorCode: result.err ? result.err : 0,
        errorMessage: result.message ? result.message : "",
        "transStepLog.5": {
          name: "Complete",
          status:
            result && result.err == 200
              ? constant.STATUS.DONE
              : constant.STATUS.FAILED,
          timestamp: new Date(),
          action: "trigger",
          trigger: action.name,
        },
      };
      const collection = mongoConnector
        .getClient()
        .db(mongoConnector.getClient().s.options.dbName)
        .collection("wfrequest");
      let rs = await collection.updateOne(
        {
          _id: ObjectId(requestId),
        },
        {
          $set: valueSetReq,
        }
      );
      return true;
    } catch (e) {
      log.logFile("WFEvent", "doEvent", e.stack);
      return false;
    }
  },

  doAction: async function (opts) {
    let { eventId, requestId, metadata, action, status } = opts;
    let result = {
      err: 0,
      message: "Can not make event",
    };
    if (action && action.type == "function") {
      let funcParams = JSON.parse(action.funcParams);
      let keys = Object.keys(funcParams);
      for (let i = 0; i < keys.length; i++) {
        let key = keys[i];
        let valueParsed = expression.parse(funcParams[key]).evaluate(metadata);
        valueParsed = valueParsed
          ? valueParsed
          : expr.eval(expr.parse(funcParams[key]), metadata);
        funcParams[key] =
          !!valueParsed && valueParsed.constructor.name == "Promise"
            ? await valueParsed
            : valueParsed;
      }
      if (
        sails.models[action.model] &&
        sails.models[action.model][action.funcName]
      ) {
        result = await sails.models[action.model][action.funcName](funcParams);
      } else {
        result = await WFEvent[action.funcName](funcParams);
      }
    } else if (action && action.type == "request") {
      let requestParams = JSON.parse(action.requestParams);
      let keys = Object.keys(requestParams);
      for (let i = 0; i < keys.length; i++) {
        let key = keys[i];
        let valueParsed = expression
          .parse(requestParams[key])
          .evaluate(metadata);
        valueParsed = valueParsed
          ? valueParsed
          : expr.eval(expr.parse(funcParams[key]), metadata);
        requestParams[key] =
          !!valueParsed && valueParsed.constructor.name == "Promise"
            ? await valueParsed
            : valueParsed;
      }
      result = await restApi.request(action.url, null, action.requestParams);
      log.logFile("response", "debug", "Monitoring...", {
        requestResponse: result,
      });
    }

    return result;
  },
  reverseAnyTransaction: (funcParams) => {
    let result = {
      err: 0,
      message: "Can not make event",
    };
    if (funcParams && funcParams.transRefId) {
      return Transaction.reverseTransaction(funcParams.transRefId);
    } else {
      return result;
    }
  },
  reverseTransaction: async (funcParams) => {
    let result = {
      err: 0,
      message: "Can not make event",
    };
    if (funcParams && funcParams.transRefId) {
      let rs = await  Transaction.reverseTransaction(funcParams.transRefId);
      if (rs.data && rs.data.hasOwnProperty('_id')) {
        rs.data.id = rs.data['_id'].toString();
        delete rs.data['_id'];
      }
      return rs;
    } else {
      return result;
    }
  },

  disableCashCode: (funcParams) => {
    let result = {
      err: 0,
      message: "Can not make event",
    };
    if (funcParams && funcParams.transRefId) {
      return CashCode.disableCashCode(funcParams);
    } else {
      return result;
    }
  },

  doAdjustment: (funcParams) => {
    let result = {
      err: 0,
      message: "Can not make event",
    };
    if (funcParams && funcParams.adjFlow && funcParams.adjParams) {
      return Transaction.funcAdjustmentTransaction(funcParams);
    } else {
      return result;
    }
  },
  doBatchAdjustment: async (params) => {
    let result = {
      err: 0,
      message: "Can not make event",
    };
    let titleCase = (str) => {
      if (str) {
        let newStr = ''
        let splitStr = str.toLowerCase().split(' ');
        if (splitStr.length > 1) {
          for (let i = 1; i < splitStr.length; i++) {
            splitStr[i] = splitStr[i].charAt(0).toUpperCase() + splitStr[i].substring(1);
          }
          newStr = splitStr.join('');
        } else newStr = str;
        return newStr;
      }
    }
    let pocketType = await PocketType.find();
    let requestData = {
      adjFlow: {
        source: { type: titleCase(params.source), rule: params.sourceType, target: params.sourceAccount },
        destination: { type: titleCase(params.destination), rule: params.destinationType, target: params.destinationAccount }
      },
      adjParams: {
        amount: params.amount, reason: params.remark, user: params.user, serviceId: params.serviceId
      }
    }

    switch (params.source.replace(/\s/g, '').toLowerCase()) {
      case 'productlevel':
        sourceType = params.sourceType.split("-")[0] || '';
        let infoSourceType = pocketType.find(u => u.glAccount == sourceType);
        if (!infoSourceType) return result;
        requestData.adjFlow.source.rule = infoSourceType.id;
        requestData.adjFlow.source.target = params.sourceAccount;
        break;
      case 'gllevel':
        sourceAccount = params.sourceAccount.split("-")[0];
        if (!sourceAccount) return result;
        requestData.adjFlow.source.target = sourceAccount;
        break;
    }
    switch (params.destination.replace(/\s/g, '').toLowerCase()) {
      case 'productlevel':
        destinationType = params.destinationType.split("-")[0] || '';
        let infoDestinationType = pocketType.find(u => u.glAccount == destinationType);
        if (!infoDestinationType) return result;
        requestData.adjFlow.destination.rule = infoDestinationType.id;
        requestData.adjFlow.destination.target = params.destinationAccount;
        break;
      case 'gllevel':
        destinationAccount = params.destinationAccount.split("-")[0];
        if (!destinationAccount) return result;
        requestData.adjFlow.destination.target = destinationAccount;
        break;
    }
    if (params && params.source && params.destination) {
      return Transaction.funcAdjustmentTransaction(requestData);
    } else {
      return result;
    }
  },
  retryServiceAction: (funcParams) => {
    let result = {
      err: 0,
      message: "Can not make event",
    };
    if (funcParams && funcParams.transRefId) {
      return Transaction.retryServiceAction(funcParams.transRefId);
    } else {
      return result;
    }
  },
  updateTransactionStatus: (funcParams) => {
    let result = {
      err: 0,
      message: "Can not make event",
    };
    if (funcParams && funcParams.transRefId && funcParams.status) {
      return Transaction.updateTransactionStatus(funcParams);
    } else {
      return result;
    }
  },
  oprtMakeCashOut: (funcParams) => {
    const {
      serviceId,
      senderClient,
      senderPhone,
      message,
      user,
      deviceId,
      amount,
    } = funcParams;
    if (!serviceId || !senderClient || !senderPhone || !user || !amount) {
      return respCode.INVALID_PARAMS;
    }

    return Transaction.oprtMakeTransaction({
      parameters: {
        serviceId,
        senderClient,
        senderPhone,
        message,
        deviceId,
        amount,
      },
      user,
    });
  },
  oprtMakeCashIn: (funcParams) => {
    const {
      serviceId,
      receiverClient,
      receiverPhone,
      message,
      user,
      deviceId,
      amount,
    } = funcParams;
    if (!serviceId || !receiverClient || !receiverPhone || !user || !amount) {
      return respCode.INVALID_PARAMS;
    }

    return Transaction.oprtMakeTransaction({
      parameters: {
        serviceId,
        receiverClient,
        receiverPhone,
        message,
        deviceId,
        amount,
      },
      user,
    });
  },
  oprtMakeBillerSettlement: (funcParams) => {
    const {
      serviceId,
      senderClient,
      senderPhone,
      message,
      user,
      deviceId,
      amount,
      billerId,
    } = funcParams;
    if (
      !serviceId ||
      !senderClient ||
      !senderPhone ||
      !user ||
      !amount ||
      !billerId
    ) {
      return respCode.INVALID_PARAMS;
    }

    return Transaction.oprtMakeTransaction({
      parameters: {
        serviceId,
        senderClient,
        senderPhone,
        message,
        deviceId,
        amount,
        billerId,
      },
      user,
    });
  },
  oprtMakeGLSettlement: (funcParams) => {
    const { serviceId, message, user, deviceId, amount } = funcParams;
    if (!serviceId || !user || !amount) {
      return respCode.INVALID_PARAMS;
    }

    return Transaction.oprtMakeTransaction({
      parameters: { serviceId, message, deviceId, amount },
      user,
    });
  },
  lockSubscriber: async (funcParams) => {
    const { phoneNumber, checkerId } = funcParams;
    if (!phoneNumber || !checkerId) {
      return respCode.INVALID_PARAMS;
    }
    let user = await Officer.findOne({ id: checkerId });
    if (!user) return respCode.INVALID_PARAMS;
    let rs = await Customer.lockCustomerByPhone(
      phoneNumber,
      Customer.STATUS.LOCKED,
      user
    );
    return rs;
  },

  closedAgent: async (funcParams) => {
    /**
     * 1. Check params
     * 2. Closed Agent
     */
    try {
      // 1.
      const { phoneNumber, checkerId, user, remark } = funcParams;
      if (!phoneNumber || !checkerId) {
        return respCode.INVALID_PARAMS;
      }

      // find one agent with status not close
      let agentUser = await Agent.findOne({
        phone: phoneNumber,
        status: { '!=': 'closed' }
      });
      if (!agentUser) return respCode.INVALID_PARAMS;

      // 2.
      let rs = await Agent.closedAgentImpl({
        agent: agentUser, remark, officer: user
      });
      return rs;
    } catch (error) {
      console.log(error)
    }
  },

  bankLinkage: (funcParams) => {
    let result = {
      err: 500,
      message: "Can not make event",
    };

    if (funcParams) {
      let transInput = {
        ACCOUNTNO: crypto.decrypt(funcParams.bankAccount),
        SENDERPHONE: funcParams.phone,
        SENDERCLIENT: funcParams.client,
        USERNRIC: funcParams.userUidval,
        USERDOB: funcParams.birth,
        USERGENDER: funcParams.gender,
        BANKREFID: funcParams.refBank,
        DEVICEID: funcParams.deviceId || "AUTO",
        ACCOUNTNAME: funcParams.accountName,
        SENDERNAME: funcParams.senderName,
        TYPE: funcParams.type,
      };
      let user = funcParams.checker;
      return Transaction.bankLinkage(transInput, user);
    }

    return result;
  },

  retryApplyVoucher: async (funcParams) => {
    if (!funcParams || !funcParams.transRefId) {
      return respCode.INVALID_PARAMS;
    }
    let rs = await Discount.retryApplyVoucher({
      transRefId: funcParams.transRefId,
    });

    return {
      ...rs,
      err: rs.err == 0 ? 200 : rs.err,
    };
  },
  settlementFrAggregatorTBA: (funcParams) => {
    const {
      serviceId,
      aggregatorId,
      senderPhone,
      amount,
      message,
      user,
      deviceId,
    } = funcParams;
    if (!aggregatorId || !senderPhone || !amount) {
      return respCode.INVALID_PARAMS;
    }
    const senderClient = "aggregator";
    return Transaction.oprtMakeTransaction({
      parameters: {
        serviceId,
        senderPhone,
        message,
        amount,
        aggregatorId,
        senderClient,
        deviceId,
      },
      user,
    });
  },
  transferFromBillerToAggregator: (funcParams) => {
    const {
      serviceId,
      listBiller,
      receiverPhone,
      user,
      deviceId,
      senderClient,
    } = funcParams;
    if (!listBiller || !receiverPhone || !serviceId || !user) {
      return respCode.INVALID_PARAMS;
    }
    for (let data of listBiller) {
      let senderPhone = data.phone;
      let amount = data.amount;
      let message = data.remarks;
      let receiverClient = "aggregator";
      let opts = {
        parameters: {
          serviceId,
          senderPhone,
          message,
          amount,
          receiverPhone,
          senderClient,
          deviceId,
          receiverClient,
        },
        user,
      };
      eventStream.publishEvent(eventStream.EVENT_TYPE.PARALLEL, {
        className: "transaction",
        funcName: "oprtMakeTransaction",
        metadata: opts,
      });
    }

    return { err: 200 };
  },
  changeCustomerInfo: (opts) => {
    if (opts.requestType == 'update_status')
      return User.changeStatusCustomer(opts);
    else return User.changeCustomerInfo(opts);
  },

  processMutipleEvent: async function (opts) {
    let { eventId, requestId, metadata, action, status } = opts;
    let { rqTrail, data } = metadata;

    try {
      let metadataInput = { ...rqTrail.request.metadata, ...data };
      let requestInput = { ...data, dataObject: { ...rqTrail.user } };
      let client = rqTrail.client;
      requestInput.client = client;
      requestInput.checker = await sails.models[client]
        .findOne({
          id: metadataInput.checkerId,
          status: constant.STATUS.ACTIVE,
        })
        .select(["id", "phone", "name", "roles", "email", "offer"]);
      requestInput.checker.client = rqTrail.user.client;
      let workflow = await WFFlow.buildRequestFields(
        rqTrail.flow,
        rqTrail.flowConfig,
        metadataInput,
        rqTrail.user,
        client,
        requestInput.checker
      );
      if (workflow.errorCode == -1) {
        return res.invalidParams();
      }
      requestInput = { ...requestInput, ...workflow, ...metadataInput };
      let dataValidate = {};
      let rs = {};
      dataValidate = {
        flow: rqTrail.flow,
        requestInput,
        metadata: metadataInput,
      };
      rs = await WFFlow.validateFields(dataValidate);
      if (rs.status == constant.STATUS.FAILED) {
        rs.ERR = { errorCode: rs.errorCode, errorMsg: rs.errorMsg, data: data };
        let valueToUpdate = {};
        valueToUpdate[`metadata.listFail.${requestInput.No}`] = rs.ERR;

        await Customer.getDatastore()
          .manager.collection(WFRequest.tableName)
          .updateOne(
            { _id: ObjectId(rqTrail.requestInput.requestId) },
            { $set: valueToUpdate }
          );
        return rs.ERR;
      }
      dataValidate.flow.validations =
        dataValidate.flow.validations.filter((x) => x.isMultiple === 1) || [];
      rs = await WFFlow.validateTransaction(dataValidate);
      if (rs.status == constant.STATUS.FAILED) {
        rs.ERR = { errorCode: rs.errorCode, errorMsg: rs.errorMsg, data: data };
        let valueToUpdate = {};
        valueToUpdate[`metadata.listFail.${requestInput.No}`] = rs.ERR;

        await WFRequest.getDatastore()
          .manager.collection(WFRequest.tableName)
          .updateOne(
            { _id: ObjectId(rqTrail.requestInput.requestId) },
            { $set: valueToUpdate }
          );
        return rs.ERR;
      }
      let crt = await WFEvent.create({
        code: common.createDigitsCode("WFEvent", 20),
        requestId: rqTrail.request.id,
        name: rqTrail.request.name,
        flowId: rqTrail.request.flowId,
        metadata: metadataInput,
        action: rqTrail.request.action,
        taskTime: rqTrail.request.TASKTIME || new Date(),
      });
      let result = null
      if (!crt) {
        result = respCode.ERR_CREATE_EVENT;
      }
      let cronjobEvent = {
        className: "wfevent",
        funcName: "doEvent",
        metadata: {
          eventId: crt.id,
          metadata: crt.metadata,
          requestId: crt.requestId,
          action: crt.action,
          type: 'mutiple'
        },
      };
      // await WFEvent.doEvent(cronjobEvent.metadata);
      try {
        eventStream.publishEvent(eventStream.EVENT_TYPE.PARALLEL, cronjobEvent);
      } catch (err) {
        log.logFile("WFEvent", "createSingleEvent", err.stack);
        result = respCode.ERR_CREATE_EVENT;
        return result
      }
    } catch (e) {
      log.logFile("WFEvent", "doEvent", e.stack);
      return false;
    }
  },
  performActionConsent: async function (opts) {
    try {
      let { typeRequest } = opts
      dataAction = opts;
      if (typeRequest === 'create') return Consent.createConsent(dataAction);
      if (typeRequest === 'delete') return Consent.deleteConsent(dataAction);
      if (typeRequest === 'changeStatus') return Consent.changeStatus(dataAction)
    } catch (error) {
      return respCode.INTERNAL_SERVER_ERROR;
    }
  }
};
