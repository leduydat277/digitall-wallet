/**
 * WFRequest.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    code: {
      type: 'string', required: true, unique: true
    }, name: { type: 'string', required: true },
    flowId: { type: 'string', required: true },
    flowName: { type: 'string', required: true },
    metadata: { type: 'json', defaultsTo: {} },
    checker: { type: 'json', defaultsTo: {} },// is user  checker 
    maker: { type: 'json', defaultsTo: {} },// is user checker
    // type: { type: 'string', isIn: ['transaction', 'none'], defaultsTo: 'transaction' },
    createdBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    cancelledBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    approvedAt: { type: 'ref', columnType: 'datetime' },
    cancelledAt: { type: 'ref', columnType: 'datetime' },
    expiredAt: { type: 'ref', columnType: 'datetime' },
    status: { type: 'string', isIn: ['init', 'pending', 'approved', 'rejected', 'done', 'cancelled', 'failed'], defaultsTo: 'init' },
    action: { type: 'json', required: true },
    type: { type: 'string', isIn: ['single', 'multiple'], defaultsTo: 'single' },
    result: { type: 'json', defaultsTo: {} },// is user  checker 
    transStepLog: { type: 'json', required: true, columnType: 'array' },
    comment: { type: 'string' },
    desc: { type: 'string' },
    errorCode: { type: 'number', columnType: 'integer', allowNull: true },
    errorMessage: { type: 'string', defaultsTo: '' },


  },

  /****
   * @author Dev01
   * @function: processRequestStep
   * @creator  : Dev01: init function
    * @editor1 : Dev02: add DEBITFEE, CREDITFEE for result (06/08/2020)
    * @editor2  Dev02 add filesAttached to metadata

   */

  processWFRequestStep: async function (requestTrail) {
    let { flowConfig, user, client, type, requestInput, reqInfo } = requestTrail;
    let result = {};
    result = await WFFlow.validateFields(requestTrail);
    if (result.status == constant.STATUS.FAILED) {
      return { errorCode: result.errorCode, errorMsg: result.errorMsg };
    }
    if (requestTrail.flow.type == "multiple") requestTrail.metadata.batchFile = requestTrail.requestInput.batchFile || {};
    requestTrail.metadata = common.convertToNestedFromFlat(result.metadata);
    result = await WFFlow.validateTransaction(requestTrail);
    if (result.status == constant.STATUS.FAILED) {
      return { errorCode: result.errorCode, errorMsg: result.errorMsg };
    }
    if (flowConfig.authentication && flowConfig.authentication[type] && (flowConfig.authentication[type].method == constant.METHOD["2FA"] || flowConfig.authentication[type].method == constant.METHOD["PIN"])) {
      result = await Auth.VerifyPINAsync({ user, client, PIN: requestInput.pin, url: reqInfo.url, deviceId: reqInfo.deviceId, ip: reqInfo.ip });
      if (result.errorCode) {
        return result;
      }
    }

    if (requestTrail.requestInput.filesAttached) requestTrail.metadata.filesAttached = requestTrail.requestInput.filesAttached

    requestTrail.request = await WFRequest.initRequest(requestTrail);
    if (flowConfig.authentication && flowConfig.authentication[type] && (flowConfig.authentication[type].method == constant.METHOD["2FA"] || flowConfig.authentication[type].method == constant.METHOD["OTP"])) {
      result = await WFFlowConfig.createOTP(requestTrail);
    }
    if (result.errorCode) {
      return result;
    }
    if (!requestTrail.request) {
      return respCode.ERR_FLOW_REQUEST_INVALID
    }
    if (!flowConfig.authentication || !flowConfig.authentication[type] || (flowConfig.authentication[type].method !== constant.METHOD["2FA"] && flowConfig.authentication[type].method !== constant.METHOD["OTP"])) {
      let crtRequest = await WFRequest.createRequest(requestTrail);
      if (!crtRequest) {
        result = respCode.ERR_CREATE_REQUEST;
      } else {
        WFFlowConfig.pushNotification(requestTrail);

      }

    }
    if (result) {
      result.requestId = requestTrail.request.id;
      result.requestCode = requestTrail.request.code;
      result.expiredAt = result.otp ? result.otp.expired : "";
    }
    return result;
  },


  initRequest: async function (requestTrail) {
    let { flow, flowConfig, user, client, type, requestInput, metadata } = requestTrail;
    let request = await WFRequest.create({
      code: common.createDigitsCode('WFRequest', 20),
      name: requestInput.name ? requestInput.name : flow.name,
      flowId: flow.id,
      flowName: flow.name,
      metadata: metadata,
      maker: user,
      checker: requestInput.checker,
      createdBy: { id: user.id, name: user.name, phone: user.phone, client, roles: user.roles },
      status: constant.STATUS.INIT,
      action: flow.action,
      type: flow.type,
      expiredAt: requestInput.expiredAt ? new Date(requestInput.expiredAt) : '',
      transStepLog:
      {
        "1": {
          timestamp: new Date(),
          name: "Init Request",
          status: constant.STATUS.DONE,
          "methodAuth": type && flowConfig.authentication && flowConfig.authentication[type].method ? flowConfig.authentication[type].method : ''
        }
      }


    })
    return request;
  },
  createRequest: async function (requestTrail) {
    requestTrail.request.transStepLog["2"] = {
      timestamp: new Date(),
      name: "Verify Request",
      status: constant.STATUS.DONE
    }
    requestTrail.request = await WFRequest.updateOne({
      id: requestTrail.request.id
    }).set({
      transStepLog: requestTrail.request.transStepLog,
      status: constant.STATUS.PENDING
    })
    return requestTrail;

  },

  processByAction: async function (requestTrail) {
    let { flow, flowConfig, user, client, type, requestInput, reqInfo, action } = requestTrail;
    let result = {
      errorCode: 0,
      errorMsg: 'Success'
    }
    if (result.errorCode == 0 && action == constant.STATUS.APPROVED) {
      result = await WFRequest.verifyRequestApproval(requestTrail);
      if (result.errorCode || result.err) {
        return res.error({ err: result.errorCode || result.err, message: result.errorMsg || result.message })
      }
      result = { otp: { expiredAt: result.otp ? result.otp.expired : "" }, request: result.request, client, requestId: result.requestId, method: (requestTrail.flowConfig.authentication && requestTrail.flowConfig.authentication[requestTrail.type]) ? requestTrail.flowConfig.authentication[requestTrail.type].method : "" };

    }
    else if (result.errorCode == 0 && action == constant.STATUS.CANCELLED) {
      result = await WFRequest.cancelRequest(requestTrail);
      if (result.errorCode || result.err) {
        return res.error({ err: result.errorCode || result.err, message: result.errorMsg || result.message })
      }
      result = { otp: { expiredAt: result.otp ? result.otp.expired : "" }, request: result.request, client, requestId: result.requestId, method: (requestTrail.flowConfig.authentication && requestTrail.flowConfig.authentication[requestTrail.type]) ? requestTrail.flowConfig.authentication[requestTrail.type].method : "" }

    } else {
      let verifyLogs = await WFRequest.verifyRequestReject(requestTrail);
      if (!verifyLogs.errorCode) {
        result.request = verifyLogs.request;
      }

    }

    return result;
  },
  rejectRequest: async function (requestTrail) {
    let { flow, flowConfig, user, client, type, requestInput, reqInfo } = requestTrail;
    let result = {
      errorCode: 0,
      errorMsg: 'Success'
    }
    if (flowConfig.authentication && flowConfig.authentication[type] && (flowConfig.authentication[type].method == constant.METHOD["2FA"] || flowConfig.authentication[type].method == constant.METHOD["PIN"])) {
      result = await Auth.VerifyPINAsync({ transRefId: requestTrail.request.id, user, client, PIN: requestInput.pin, url: reqInfo.url, deviceId: reqInfo.deviceId, ip: reqInfo.ip });
      if (result && result.errorCode) {
        return result
      }
    }
    if (flowConfig.authentication && flowConfig.authentication[type] && (flowConfig.authentication[type].method == constant.METHOD["2FA"])) {
      result = await WFFlowConfig.createOTP(requestTrail);
      if (result && !result.errorCode) {
        requestTrail.request.transStepLog["3"] = {
          timestamp: new Date(),
          name: "Reject",
          status: constant.STATUS.DONE
        }
        let updatelogs = await WFRequest.updateOne({
          id: requestTrail.request.id
        }).set({
          transStepLog: requestTrail.request.transStepLog
        })
      }

    } else {
      let verifyLogs = await WFRequest.verifyRequestReject(requestTrail);
      if (!verifyLogs.errorCode) {
        result.request = verifyLogs.request;
      }
    }

    return result;
  },
  approveRequest: async function (requestTrail) {
    let { flow, flowConfig, user, client, type, requestInput, reqInfo, request } = requestTrail;
    let result = {
      errorCode: 0,
      errorMsg: 'Success'
    }
    if (flowConfig.authentication && flowConfig.authentication[type] && (flowConfig.authentication[type].method == constant.METHOD["2FA"] || flowConfig.authentication[type].method == constant.METHOD["PIN"])) {
      result = await Auth.VerifyPINAsync({ transRefId: requestTrail.request.id, user, client, PIN: requestInput.pin, url: reqInfo.url, deviceId: reqInfo.deviceId, ip: reqInfo.ip });
      if (result && result.errorCode) {
        return result
      }
    }
    if (flowConfig.authentication && flowConfig.authentication[type] && (flowConfig.authentication[type].method == constant.METHOD["2FA"] || flowConfig.authentication[type].method == constant.METHOD["OTP"])) {
      result = await WFFlowConfig.createOTP(requestTrail);
    }
    if (result && result.errorCode) {
      return result;
    }
    requestTrail.request.transStepLog["3"] = {
      timestamp: new Date(),
      name: "Request Approval",
      status: constant.STATUS.DONE
    }
    let updatelogs = await WFRequest.updateOne({
      id: requestTrail.request.id
    }).set({
      transStepLog: requestTrail.request.transStepLog
    })
    if (!flowConfig.authentication || !flowConfig.authentication[type] || (flowConfig.authentication[type].method !== constant.METHOD["2FA"] && flowConfig.authentication[type].method !== constant.METHOD["OTP"])) {
      let verifyLogs = await WFRequest.verifyRequestApproval(requestTrail);
      if (verifyLogs.errorCode) {
        result = verifyLogs
      } else {
        result.request = verifyLogs.request;
      }

    }
    return result
  },
  verifyRequestApproval: async function (requestTrail) {
    let result = {
      errorCode: 0,
      errorMsg: 'Success'
    }
    let resultEvent = {
      errorCode: 0,
      errorMsg: 'Success'
    }
    requestTrail.request.transStepLog["4"] = {
      timestamp: new Date(),
      name: "Verify Approval",
      status: constant.STATUS.DONE
    }
    result.request = await WFRequest.updateOne({
      id: requestTrail.request.id
    }).set({
      transStepLog: requestTrail.request.transStepLog,
      status: constant.STATUS.APPROVED,
      approvedAt: new Date()
    })
    if (!result.request) {
      result = respCode.ERR_APPROVE_REQUEST
    } else {
      requestTrail.request = result.request;
      WFFlowConfig.pushNotification(requestTrail);
      if (result.request.type == constant.WORKFLOW.SINGLE_TYPE) {
        resultEvent = await WFEvent.createSingleEvent(requestTrail);

      } else if (result.request.type == constant.WORKFLOW.MULTIPLE_TYPE) {
        resultEvent = await WFEvent.createMutipleEvent(requestTrail);
      }
      if (resultEvent.errorCode) {
        return resultEvent;
      }
    }
    return result;

  },
  verifyRequestReject: async function (requestTrail) {
    let result = {
      errorCode: 0,
      errorMsg: 'Success'
    }
    let resultEvent = {
      errorCode: 0,
      errorMsg: 'Success'
    }
    requestTrail.request.transStepLog["4"] = {
      timestamp: new Date(),
      name: "Verify Rejection",
      status: constant.STATUS.DONE
    }
    result.request = await WFRequest.updateOne({
      id: requestTrail.request.id
    }).set({
      transStepLog: requestTrail.request.transStepLog,
      status: constant.STATUS.REJECTED,
      approvedAt: new Date(),
      comment : requestTrail.comment || ''

    })
    if (!result.request) {
      result = respCode.ERR_REJECT_REQUEST
    } else {
      WFFlowConfig.pushNotification(requestTrail);
    }
    return result;

  },
  cancelRequest: async function (requestTrail) {
    let result = {
      errorCode: 0,
      errorMsg: 'Success'
    }
    let resultEvent = {
      errorCode: 0,
      errorMsg: 'Success'
    }
    requestTrail.request.transStepLog["4"] = {
      timestamp: new Date(),
      name: "Verify cancellation",
      status: constant.STATUS.DONE,
      cancelledAt: new Date(),
      cancelledBy: requestTrail.user,

    }
    result.request = await WFRequest.updateOne({
      id: requestTrail.request.id
    }).set({
      transStepLog: requestTrail.request.transStepLog,
      status: constant.STATUS.CANCELLED,
      approvedAt: new Date()

    })
    if (!result.request) {
      result = respCode.ERR_REJECT_REQUEST
    } else {
      WFFlowConfig.pushNotification(requestTrail);
    }
    return result;

  },
  verifyWrong: async function (requestTrail) {
    let { step, actionName, } = requestTrail;
    let result = {
      errorCode: 0,
      errorMsg: 'Success'
    }
    let resultEvent = {
      errorCode: 0,
      errorMsg: 'Success'
    }
    requestTrail.request.transStepLog[step] = {
      timestamp: new Date(),
      name: actionName,
      status: constant.STATUS.FAILED
    }
    result.request = await WFRequest.updateOne({
      id: requestTrail.request.id
    }).set({
      transStepLog: requestTrail.request.transStepLog,
    })
    if (!result.request) {
      result = respCode.ERR_REJECT_REQUEST
    }
    return result;

  }






}

