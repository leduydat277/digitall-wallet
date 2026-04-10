/**
 * WFRequestController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */
const moment = require('moment');
module.exports = {
    createWFRequest: async (req, res) => {
        try {
            let { flowId, checkerId, expiredAt } = req.body;
            let { user, client } = req.info;
            client = client.code;
            user.client = client;
            user = common.filterDataPublicFields(user, false, ['id', 'name', 'phone', 'client', 'owner', 'roles', 'email']);
            let requestInput = { ...req.body, dataObject: { user, client } };
            if (!flowId || !checkerId || (expiredAt && moment().diff(moment(expiredAt), 'days') >= 0)) {
                return res.invalidParams()
            }
            requestInput.checker = await sails.models[client].findOne({ id: checkerId, status: constant.STATUS.ACTIVE }).select(['id', 'phone', 'name', 'roles', 'email', 'offer']);
            requestInput.checker.client = client;
            let requestTrail = {
                requestInput, user, client, metadata: {}, action: "request", type: "maker", reqInfo: { ip: req.ipSource, url: req.url, deviceId: req.info.deviceId }
            }
            requestTrail.flow = await WFFlow.findOne({ id: flowId });
            if (!requestTrail.flow || requestTrail.flow.status != constant.STATUS.ACTIVE) {
                return res.error(respCode.get(res, respCode.ERR_FLOW_REQUEST_INVALID));
            }
            requestTrail.flowConfig = await WFFlowConfig.findOne({ flowId: flowId });
            if (!requestTrail.flowConfig) {
                return res.error(respCode.get(res, respCode.ERR_FLOW_REQUEST_INVALID));
            }


            let workflow = await WFFlow.buildRequestFields(requestTrail.flow, requestTrail.flowConfig, req.body, user, client, requestInput.checker);
            if (workflow.errorCode == -1) {
                return res.invalidParams();
            }
            if (workflow.errorCode == 0) {
                requestTrail.requestInput = Object.assign(requestTrail.requestInput, workflow);

            }
            let result = await WFRequest.processWFRequestStep(requestTrail);
            if (!result) {
                return res.error(respCode.get(res, respCode.ERR_CREATE_REQUEST));
            }
            if (result.errorCode || result.err) {
                return res.error({ err: result.errorCode || result.err, message: result.errorMsg || result.message })
            }

            return res.ok({ data: { expiredAt: result.expiredAt, requestId: result.requestId, requestCode: result.requestCode, method: (requestTrail.flowConfig.authentication && requestTrail.flowConfig.authentication[requestTrail.type]) ? requestTrail.flowConfig.authentication[requestTrail.type].method : "" } })
        } catch (err) {
            log.logFile('WFRequestController', 'createWFRequest', err.stack);
            return res.serverError();
        }


    },
    createWFRequestMultiple: async (req, res) => {
        try {
            let { flowId, checkerId, batchFile, filesAttached } = req.body;
            let { user, client } = req.info;
            client = client.code;
            user.client = client;
            user = common.filterDataPublicFields(user, false, ['id', 'name', 'phone', 'client', 'owner', 'roles', 'email']);
            let requestInput = { ...req.body, dataObject: { user, client } };
            if (!flowId || !checkerId || !file) {
                return res.invalidParams()
            }
            if (!batchFile) return res.invalidParams();
            if (filesAttached) requestInput.filesAttached = filesAttached;
            requestInput.checker = await sails.models[client].findOne({ id: checkerId, status: constant.STATUS.ACTIVE }).select(['id', 'phone', 'name', 'roles', 'email', 'offer']);
            requestInput.checker.client = client;
            requestInput.batchFile = batchFile;
            let requestTrail = {
                requestInput, user, client, metadata: {}, action: "request", type: "maker", reqInfo: { ip: req.ipSource, url: req.url, deviceId: req.info.deviceId }
            }
            requestTrail.flow = await WFFlow.findOne({ id: flowId });
            if (!requestTrail.flow || requestTrail.flow.status != constant.STATUS.ACTIVE) {
                return res.error(respCode.get(res, respCode.ERR_FLOW_REQUEST_INVALID));
            }
            requestTrail.flow.fields = requestTrail.flow.fields.filter(x => x.isMultiple === 0)
            requestTrail.flow.validations = requestTrail.flow.validations.filter(x => x.isMultiple === 0)
            requestTrail.flowConfig = await WFFlowConfig.findOne({ flowId: flowId });
            if (!requestTrail.flowConfig) {
                return res.error(respCode.get(res, respCode.ERR_FLOW_REQUEST_INVALID));
            }
            let workflow = await WFFlow.buildRequestFields(requestTrail.flow, requestTrail.flowConfig, req.body, user, client, requestInput.checker);
            if (workflow.errorCode == -1) {
                return res.invalidParams();
            }
            if (workflow.errorCode == 0) {
                requestTrail.requestInput = Object.assign(requestTrail.requestInput, workflow);

            }
            let result = await WFRequest.processWFRequestStep(requestTrail);
            if (!result) {
                return res.error(respCode.get(res, respCode.ERR_CREATE_REQUEST));
            }
            if (result.errorCode || result.err) {
                return res.error({ err: result.errorCode || result.err, message: result.errorMsg || result.message })
            }
            return res.ok({ data: { expiredAt: result.expiredAt, requestId: result.requestId, requestCode: result.requestCode, method: (requestTrail.flowConfig.authentication && requestTrail.flowConfig.authentication[requestTrail.type]) ? requestTrail.flowConfig.authentication[requestTrail.type].method : "" } })
        } catch (err) {
            log.logFile('WFRequestController', 'createWFRequest', err.stack);
            return res.serverError();
        }


    },
    verifyWFRequest: async (req, res) => {
        try {
            let { requestId, otp } = req.body;
            let { user, client } = req.info;
            client = client.code;
            user.client = client;
            let requestTrail = { user, client, action: "request" };
            if (!requestId || !otp) {
                return res.invalidParams();
            }
            requestTrail.request = await WFRequest.findOne({ id: requestId });
            if (!requestTrail.request || requestTrail.request.status != constant.STATUS.INIT || requestTrail.request.maker.id != user.id) {
                return res.error(respCode.get(res, respCode.ERR_VERIFY));
            }
            requestTrail.flowConfig = await WFFlowConfig.findOne({ flowId: requestTrail.request.flowId });

            let result = await OTP.VerifyOTPAsync({ client, transRefId: requestTrail.request.id, user: user, otp: otp, url: req.url, deviceId: req.info.deviceId, ip: req.ipSource });
            if (result.errorCode || result.err) {
                return res.error({ err: result.errorCode || result.err, message: result.errorMsg || result.message })
            }
            result = await WFRequest.createRequest(requestTrail)
            if (!result) {
                return res.error(respCode.get(res, respCode.ERR_CREATE_REQUEST));
            }
            WFFlowConfig.pushNotification(requestTrail);
            return res.ok({ data: { requestId: requestTrail.request.id, requestCode: requestTrail.request.code } })

        } catch (err) {
            log.logFile('WFRequestController', 'verifyWFRequest', err.stack);
            return res.serverError();
        }

    },
    processRequest: async (req, res) => {
        try {
            let { requestId, pin, action, comment, metada } = req.body;
            let { user, client } = req.info;
            client = client.code;
            user.client = client;
            let result = ''
            if (!requestId || !action) {
                return res.invalidParams();
            }
            let requestTrail = { action, user, client, requestInput: { ...req.body }, type: (action == constant.STATUS.APPROVED || action == constant.STATUS.REJECTED) ? constant.WORKFLOW.CHECKER : constant.WORKFLOW.MAKER, reqInfo: { ip: req.ipSource, url: req.url, deviceId: req.info.deviceId }, comment };
            requestTrail.request = await WFRequest.findOne({ id: requestId });
            let actions = [constant.STATUS.REJECTED, constant.STATUS.APPROVED, constant.STATUS.CANCELLED];
            if (!action || !actions.includes(action) || !user || !client || !requestTrail.request) {
                return res.error(respCode.get(res, respCode.ERR_VERIFY));
            }
            if (action != constant.STATUS.CANCELLED && requestTrail.request.status != constant.STATUS.PENDING) {
                return res.error(respCode.get(res, respCode.ERR_VERIFY));
            }
            if ((action == constant.STATUS.APPROVED || action == constant.STATUS.REJECTED) && (requestTrail.request.checker.id != user.id || requestTrail.request.checker.client != client)) {
                return res.forbidden();
            } else if (action == constant.STATUS.CANCELLED && (requestTrail.request.maker.id != user.id || requestTrail.request.maker.client != client)) {
                return res.forbidden();

            }

            requestTrail.flowConfig = await WFFlowConfig.findOne({ flowId: requestTrail.request.flowId });
            if (requestTrail.flowConfig.authentication && requestTrail.flowConfig.authentication[requestTrail.type] && (requestTrail.flowConfig.authentication[requestTrail.type].method == constant.METHOD["2FA"] || requestTrail.flowConfig.authentication[requestTrail.type].method == constant.METHOD["PIN"])) {
                result = await Auth.VerifyPINAsync({ transRefId: requestTrail.request.id, user, client, PIN: pin, url: req.url, deviceId: req.info.deviceId, ip: req.ipSource, });

            }
            if (result && (result.errorCode || result.err)) {
                return res.error({ err: result.errorCode || result.err, message: result.errorMsg || result.message })
            }
            if (requestTrail.flowConfig.authentication && requestTrail.flowConfig.authentication[requestTrail.type] && (requestTrail.flowConfig.authentication[requestTrail.type].method == constant.METHOD["2FA"] || requestTrail.flowConfig.authentication[requestTrail.type].method == constant.METHOD["OTP"])) {
                result = await WFFlowConfig.createOTP(requestTrail);
                if (result.errorCode || result.err) {
                    return res.error({ err: result.errorCode || result.err, message: result.errorMsg || result.message })
                }

                requestTrail.request.transStepLog["3"] = {
                    timestamp: new Date(),
                    name: constant.WORKFLOW.ACTION_TYPE ? constant.WORKFLOW.actionType[action].name : action,
                    status: constant.STATUS.DONE
                }
                let updatelogs = await WFRequest.updateOne({
                    id: requestTrail.request.id
                }).set({
                    transStepLog: requestTrail.request.transStepLog
                })
                return res.ok({ data: { otp: { expiredAt: result.otp ? result.otp.expired : "" }, request: updatelogs, client, requestId: updatelogs.id, method: (requestTrail.flowConfig.authentication && requestTrail.flowConfig.authentication[requestTrail.type]) ? requestTrail.flowConfig.authentication[requestTrail.type].method : "" } })
            }
            else {
                let result = await WFRequest.processByAction(requestTrail);
                if (!result.errorCode) {
                    result.request = result.request;
                }
                if (result.errorCode || result.err) {
                    return res.error({ err: result.errorCode || result.err, message: result.errorMsg || result.message })
                }
                return res.ok({ data: result })

            }



        } catch (err) {
            log.logFile('WFRequestController', 'verifyWFRequest', err.stack);
            return res.serverError();
        }

    },
    processVerification: async (req, res) => {
        try {
            let { requestId, otp, action } = req.body;
            let { user, client } = req.info;
            client = client.code;
            user.client = client;
            if (!requestId || !action || !otp) {
                return res.invalidParams();
            }
            let requestTrail = { action, user, client, type: (action == constant.STATUS.APPROVED || action == constant.STATUS.REJECTED) ? constant.WORKFLOW.CHECKER : constant.WORKFLOW.MAKER, reqInfo: { ip: req.ipSource, url: req.url, deviceId: req.info.deviceId } };
            requestTrail.request = await WFRequest.findOne({ id: requestId });
            if (!user || !client || !requestTrail.request) {
                return res.error(respCode.get(res, respCode.ERR_VERIFY));
            }
            if (action != constant.STATUS.CANCELLED && requestTrail.request.status != constant.STATUS.PENDING) {
                return res.error(respCode.get(res, respCode.ERR_VERIFY));
            }
            if ((action == constant.STATUS.APPROVED || action == constant.STATUS.REJECTED) && requestTrail.request.checker.id != user.id && requestTrail.request.checker.client != client) {
                return res.forbidden();
            } else if (action == constant.STATUS.CANCELLED && (requestTrail.request.maker.id != user.id || requestTrail.request.maker.client != client)) {
                return res.forbidden();

            }
            requestTrail.flowConfig = await WFFlowConfig.findOne({ flowId: requestTrail.request.flowId });
            let result = await WFFlowConfig.VerifyOTPAsync({ transRefId: requestTrail.request.id, user: user, otp: otp, url: req.url, deviceId: req.info.deviceId, ip: req.ipSource });
            if (result.errorCode || result.err) {
                requestTrail.step = 4;
                requestTrail.actionName = action == constant.STATUS.APPROVED ? 'Verify Approval' : "Verify rejection";
                await WFRequest.verifyWrong(requestTrail);
                return res.error({ err: result.errorCode || result.err, message: result.errorMsg || result.message })
            }

            if (result.errorCode == 0 && action == constant.STATUS.APPROVED) {
                result = await WFRequest.verifyRequestApproval(requestTrail)
            }
            else if (result.errorCode == 0 && action == constant.STATUS.REJECTED) {
                result = await WFRequest.verifyRequestReject(requestTrail);
            }
            else {
                result = await WFRequest.cancelRequest(requestTrail);
            }
            if (result.errorCode || result.err) {
                return res.error({ err: result.errorCode || result.err, message: result.errorMsg || result.message })
            }

            return res.ok({ data: { request: result.request } })

        } catch (err) {
            log.logFile('WFRequestController', 'verifyWFRequest', err.stack);
            return res.serverError();
        }

    },
    resendOTP: async (req, res) => {
        try {
            let { requestId, type } = req.body;
            let { user, client } = req.info;
            client = client.code;
            let requestTrail = { user, client, type: type, reqInfo: { ip: req.ipSource, url: req.url, deviceId: req.info.deviceId } };
            let listType = [constant.WORKFLOW.CHECKER, constant.WORKFLOW.MAKER];
            if (!requestId || !type || !listType.includes(type)) {
                return res.invalidParams()
            }
            requestTrail.request = await WFRequest.findOne({ id: requestId });
            if (!user || !client || !requestTrail.request || (type == constant.WORKFLOW.CHECKER && (requestTrail.request.status != constant.STATUS.PENDING || requestTrail.request.checker.id != user.id || requestTrail.request.checker.client != client))) {
                return res.invalidParams()
            }
            if (!user || !client || !requestTrail.request || (type == constant.WORKFLOW.MAKER && ([constant.STATUS.INIT, constant.STATUS.PENDING].indexOf(requestTrail.request.status) == -1 || requestTrail.request.maker.id != user.id || requestTrail.request.maker.client != client))) {
                return res.invalidParams()
            }
            if (moment().diff(moment(requestTrail.request.expiredAt), 'seconds') > 0) {
                return res.error(respCode.get(res, respCode.ERR_EXPIRED_REQUEST));
            }
            requestTrail.flowConfig = await WFFlowConfig.findOne({ flowId: requestTrail.request.flowId });
            if (!requestTrail.flowConfig) {
                return res.invalidParams()
            }
            let result = await WFFlowConfig.createOTP(requestTrail);
            if (result.errorCode == 0) {
                return res.ok({ data: { requestId: requestTrail.request.id, expiredAt: result.otp.expired } })
            } else {
                return res.error({ err: result.errorCode || result.err, message: result.errorMsg || result.message })
            }

        } catch (err) {
            log.logFile('WFRequestController', 'verifyWFRequest', err.stack);
            return res.serverError();
        }

    },

    getListTask: async (req, res) => {
        try {
            let { skip, limit, name, status, code, comment, desc, startDate, endDate, transRefId, flowName } = req.body;
            let { user, client } = req.info
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let createdAt = '';
            if (startDate && endDate) {
                createdAt = {
                    "$gte": common.getDateTimeFormat(startDate, 'start'),
                    "$lte": common.getDateTimeFormat(endDate, 'end')
                };
            }
            let db = WFRequest.getDatastore().manager;
            let collection = db.collection(WFRequest.tableName);
            let valueToSet = {
                'checker.id': user.id,
                status: status ? status : { "$ne": constant.STATUS.INIT },
                code: code ? code : null,
                createdAt: createdAt || null,
                'metadata.transRefId': transRefId || null
            };
            if (comment) valueToSet.comment = { $regex: new RegExp(comment, 'i') }
            if (name) valueToSet.name = { $regex: new RegExp(name, 'i') }
            if (flowName) valueToSet.flowName = { $regex: new RegExp(flowName, 'i') }
            if (desc) valueToSet.desc = { $regex: new RegExp(desc, 'i') }

            Object.keys(valueToSet).forEach(key => {
                valueToSet[key] === null && delete valueToSet[key];
                if (valueToSet[key]) {
                    Object.keys(valueToSet[key]).forEach(subKey => {
                        if (subKey && valueToSet[key][subKey] === null) {
                            delete valueToSet[key][subKey];
                            delete valueToSet[key];
                        }

                    })
                }
            });

            let list = await collection.find(valueToSet).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of list) {
                item.id = item._id.toString()
                delete item._id
            }
            let count = await collection.countDocuments(valueToSet)

            return res.ok({ data: list, total: count })

        } catch (err) {
            log.logFile('WFFlowController', ' getFlow', err.stack);
            return res.serverError();
        }
    },
    detailTask: async (req, res) => {
        try {
            let { requestId, search } = req.body;
            let { user, client } = req.info
            if (!requestId || !user) {
                return res.invalidParams()
            }
            let requests = await WFRequest.findOne({ id: requestId });
            if (!requests || (!requests.checker || requests.checker.id != user.id)) {
                return res.error(respCode.get(res, respCode.ERR_REQUEST_INVALID));
            }
            requests.metadata.bankAccount = crypto.decrypt(requests.metadata.bankAccount);
            let flow = await WFFlow.findOne({ id: requests.flowId }).select(['formBuilder']);
            let flowConfig = await WFFlowConfig.findOne({ flowId: requests.flowId }).select(['authentication']);
            return res.ok({ data: requests, formBuilder: flow.formBuilder.checker, method: flowConfig && flowConfig.authentication ? flowConfig.authentication.checker.method : "" })
        } catch (err) {
            log.logFile('WFFlowController', ' getFlow', err.stack);
        }
    },
    /**
     * @author Dev02
     * @created 09/03/2021
     */
    getMyRequest: async (req, res) => {
        try {
            let { status, name, startDate, toDate, type, checker, skip, limit, transRefId } = req.body, { user } = req.info;
            let db = WFRequest.getDatastore().manager;
            let collection = db.collection(WFRequest.tableName);

            let query = {
                ['maker.id']: user.id
            }

            if (status) query.status = status;
            if (name) {
                query.$or = [
                    { name: { $regex: new RegExp(name, 'i') } },
                    { code: { $regex: new RegExp(name, 'i') } }
                ]
            }
            if (type) query.type = type;
            if (checker) query['checker.name'] = { $regex: new RegExp(checker, 'i') }
            if (startDate) {
                query.createdAt = {
                    '$gte': common.getDateTimeFormat(startDate, 'start'),
                    '$lte': toDate ? common.getDateTimeFormat(toDate, 'end') : common.getDateTimeFormat(new Date(), 'end')
                }
            }
            if (transRefId) query['metadata.transRefId'] = transRefId

            let total = await collection.countDocuments(query)
            skip = skip || 0
            limit = limit || constant.NUM_LIST_ITEM;
            let data = await collection.find(query).skip(skip).limit(limit).sort({ createdAt: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }

            return res.ok({ total, data })
        } catch (error) {
            log.logFile('WFRequestController', 'getMyRequest', 'ERROR', error.stack);
            return res.serverError();
        }
    },

    /**
     * @author Dev02
     * @created 10/03/2021
     */
    adminGetRequest: async (req, res) => {
        try {
            let { status, name, startDate, toDate, type, checker, skip, limit, maker, transRefId } = req.body;
            let db = WFRequest.getDatastore().manager;
            let collection = db.collection(WFRequest.tableName);

            let query = {}

            if (status) query.status = status;
            if (name) {
                query.$or = [
                    { name: { $regex: new RegExp(name, 'i') } },
                    { code: { $regex: new RegExp(name, 'i') } }
                ]
            }
            if (type) query.type = type;
            if (checker) query['checker.name'] = { $regex: new RegExp(checker, 'i') }
            if (maker) query['maker.name'] = { $regex: new RegExp(maker, 'i') }
            if (startDate) {
                query.createdAt = {
                    '$gte': common.getDateTimeFormat(startDate, 'start'),
                    '$lte': toDate ? common.getDateTimeFormat(toDate, 'end') : common.getDateTimeFormat(new Date(), 'end')
                }
            }
            if (transRefId) query['metadata.transRefId'] = transRefId

            let total = await collection.countDocuments(query)
            skip = skip || 0
            limit = limit || constant.NUM_LIST_ITEM;
            let data = await collection.find(query).skip(skip).limit(limit).sort({ createdAt: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }

            return res.ok({ total, data })
        } catch (error) {
            log.logFile('WFRequestController', 'adminGetRequest', 'ERROR', error.stack);
            return res.serverError();
        }
    },


    adminGetOverviewRequest: async (req, res) => {
        try {
            let { startDate, endDate } = req.body;
            if (!startDate || !endDate) return res.invalidParams()
            let pipeline = [
                {
                    "$match": {
                        "status": {
                            "$in": ["pending", "done", "rejected"]
                        },
                        "createdAt": {
                            "$gte": new Date(moment(startDate).startOf('day')),
                            "$lt": new Date(moment(endDate).endOf('day'))
                        }
                    }
                }, {
                    "$group": {
                        "_id": {
                            "__alias_0": "$status"
                        },
                        "__alias_1": {
                            "$sum": 1
                        }
                    }
                }, {
                    "$project": {
                        "_id": 0,
                        "__alias_0": "$_id.__alias_0",
                        "__alias_1": 1
                    }
                }, {
                    "$project": {
                        "group": "$__alias_0",
                        "value": "$__alias_1",
                        "_id": 0
                    }
                }
            ]
            let queryTotal = {
                where: {
                    createdAt: {
                        ">=": common.getDateTimeFormat(startDate, "start"),
                        "<=": common.getDateTimeFormat(endDate, "end")
                    }
                }
            }

            let total = await WFRequest.count(queryTotal);
            let result = await WFRequest.getDatastore().manager.collection(WFRequest.tableName).aggregate(pipeline).toArray();

            let data = { total };

            result.map(i => {
                if (i.group == 'pending') data.totalOpen = i.value
                else if (i.group == 'done') data.totalCompleted = i.value
                else if (i.group == 'rejected') data.totalRejected = i.value
            })

            return res.ok({ data });
        } catch (error) {
            log.logFile('WFRequestController', 'adminGetOverviewRequest', 'ERROR', error.stack);
            return res.serverError();
        }
    },

    adminGetRequestSummary: async (req, res) => {
        try {
            let pipelineSummary = [
                {
                    "$addFields": {
                        "createdAt": {
                            "$cond": {
                                "if": {
                                    "$eq": [
                                        {
                                            "$type": "$createdAt"
                                        },
                                        "date"
                                    ]
                                },
                                "then": "$createdAt",
                                "else": null
                            }
                        }
                    }
                }, {
                    "$addFields": {
                        "__alias_0": {
                            "year": {
                                "$year": "$createdAt"
                            },
                            "month": {
                                "$subtract": [
                                    {
                                        "$month": "$createdAt"
                                    }, 1
                                ]
                            }
                        }
                    }
                }, {
                    "$group": {
                        "_id": {
                            "__alias_0": "$__alias_0"
                        },
                        "__alias_1": {
                            "$sum": 1
                        }
                    }
                }, {
                    "$project": {
                        "_id": 0,
                        "__alias_0": "$_id.__alias_0",
                        "__alias_1": 1
                    }
                }, {
                    "$project": {
                        "y": "$__alias_1",
                        "x": "$__alias_0",
                        "_id": 0
                    }
                }, {
                    "$sort": {
                        "x.year": 1,
                        "x.month": 1
                    }
                }, {
                    "$limit": 5000
                }
            ]

            let { startDate, endDate } = req.body;
            if (!startDate || !endDate) {
                startDate = moment().startOf('year'),
                    endDate = moment().endOf('year')
            }
            let pipelinePercentage = [
                {
                    "$match": {
                        "status": {
                            "$in": ["pending", "done", "rejected"]
                        },
                        "createdAt": {
                            "$gte": new Date(startDate),
                            "$lt": new Date(endDate)
                        }
                    }
                }, {
                    "$group": {
                        "_id": {
                            "__alias_0": "$status"
                        },
                        "__alias_1": {
                            "$sum": 1
                        }
                    }
                }, {
                    "$project": {
                        "_id": 0,
                        "__alias_0": "$_id.__alias_0",
                        "__alias_1": 1
                    }
                }, {
                    "$project": {
                        "group": "$__alias_0",
                        "value": "$__alias_1",
                        "_id": 0
                    }
                }
            ]

            let summary = await WFRequest.getDatastore().manager.collection(WFRequest.tableName).aggregate(pipelineSummary).toArray();
            let percentage = await WFRequest.getDatastore().manager.collection(WFRequest.tableName).aggregate(pipelinePercentage).toArray();

            return res.ok({ summary, percentage })
        } catch (error) {
            log.logFile('WFRequestController', 'adminGetRequestSummary', 'ERROR', error.stack);
            return res.serverError();
        }
    },

    detailRequest: async (req, res) => {
        try {
            let { requestId } = req.body, linkStatic = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value;
            if (!requestId) {
                return res.invalidParams()
            }
            let request = await WFRequest.findOne({ id: requestId });
            if (!request) {
                return res.error(respCode.get(res, respCode.ERR_REQUEST_INVALID));
            }
            request.metadata.bankAccount = crypto.decrypt(request.metadata.bankAccount);
            // let flow = await WFFlow.findOne({ id: requests.flowId }).select(['formBuilder']);
            let flowConfig = await WFFlowConfig.findOne({ flowId: request.flowId }).select(['authentication']);
            return res.ok({ data: request, method: flowConfig && flowConfig.authentication ? flowConfig.authentication.maker.method : "", linkStatic })
        } catch (error) {
            log.logFile('WFRequestController', 'detailRequest', 'ERROR', error.stack);
            return res.serverError();
        }
    },

    adminFindBankLinkageRequest: async (req, res) => {
        try {
            let { code, phone, name, bankAccount, skip, limit, checker, maker, startDate, endDate } = req.body;
            let query = {
                where: {
                    flowId: Config.data.WORKFLOW.subConfigs.BANK_LINKAGE_ID.value
                }
            };

            if (code) query.where.code = code
            if (phone) query.where['metadata.phone'] = { contains: phone }
            if (name) query.where['metadata.name'] = { contains: name }
            if (checker) query.where['checker.name'] = { contains: checker }
            if (maker) query.where['maker.name'] = { contains: maker }
            if (bankAccount) query.where['metadata.bankAccount'] = crypto.encrypt(bankAccount);
            if (startDate) {
                endDate = endDate || new Date();
                query.where.createdAt = {
                    '>=': common.getDateTimeFormat(startDate, 'start'),
                    '<=': common.getDateTimeFormat(endDate, 'end')
                }
            }


            let total = await WFRequest.count(query).meta({ enableExperimentalDeepTargets: true });
            query.skip = skip || 0
            query.limit = limit || constant.NUM_LIST_ITEM;
            let data = await WFRequest.find(query).sort('createdAt DESC').meta({ enableExperimentalDeepTargets: true });

            return res.ok({ total, data });
        } catch (error) {
            log.logFile('WFRequestController', 'adminFindBankLinkageRequest', 'ERROR', error.stack);
            return res.serverError();
        }
    },

    uploadFile: async (req, res) => {
        try {
            let { file } = req.files, data = [];
            let { bucket } = req.body;
            if (!file) return res.invalidParams();
            let rs = await common.uploadFile(file, bucket);
            data = { link: rs.data, name: file.name, Bucket: rs.all.Bucket, Key: rs.all.key }

            return res.ok({ data })
        } catch (error) {
            return res.serverError();
        }
    },
    detailBatchRevesal: async (req, res) => {
        try {
            let { requestId } = req.body;
            let wfRequest = await WFRequest.findOne({ id: requestId });
            let wfevents = await WFEvent.find({ requestId: requestId });
            let dataResults = [];
            if (!wfRequest) return res.notFound();
            let listTransRefId = await common.readFileMinioOrS3(wfRequest.metadata.batchFile)
            dataResults.push(["#", "Transaction RefID", "Your Description", "Update At", "Status", "Error Code", "Error Message"]);
            for (let i = 1; i < listTransRefId.length; i++) {
                let rs = {};
                rs.data = [];
                rs.transRefId = listTransRefId[i][1];
                rs.no = listTransRefId[i][0];
                rs.description = listTransRefId[i][2];
                if (wfRequest.metadata.listFail && wfRequest.metadata.listFail[rs.no] && wfRequest.metadata.listFail[rs.no].data.TransactionRefID == rs.transRefId) {
                    rs.err = wfRequest.metadata.listFail[rs.no]
                    rs.errorCode = rs.err.errorCode
                    rs.errorMsg = rs.err.errorMsg
                    rs.updatedAt = wfRequest.updatedAt
                    rs.status = "failed"
                }
                else if (wfevents && wfevents.length) {
                    let wfevent = wfevents.find(u => u.metadata.TransactionRefID == rs.transRefId) || {};
                    rs.status = wfevent.status
                    rs.updatedAt = wfevent.updatedAt;
                    rs.errorCode = wfevent.result.err;
                    rs.errorMsg = wfevent.result.message;
                }
                rs.updatedAt = rs.updatedAt ? moment(rs.updatedAt).format('DD-MM-YYYY HH:mm:ss') : '';
                rs.data.push(rs.no, rs.transRefId, rs.description, rs.updatedAt, rs.status, rs.errorCode, rs.errorMsg)
                dataResults.push(rs.data);
            }
            return res.ok({ data: dataResults });

        } catch (error) {
            console.log(error);
        }
    },
    detailBatchLockSubscriber: async (req, res) => {
        try {
            let { requestId } = req.body;
            let wfRequest = await WFRequest.findOne({ id: requestId });
            let wfevents = await WFEvent.find({ requestId: requestId }).sort('createdAt DESC');
            let dataResults = [];
            if (!wfRequest) return res.notFound();
            let Customers = await common.readFileMinioOrS3(wfRequest.metadata.batchFile)
            dataResults.push(["#", "Phone Number", "Your Description", "Update At", "Status", "Error Code", "Error Message"]);
            for (let i = 1; i < Customers.length; i++) {
                let rs = {};
                rs.data = [];
                rs.phone = Customers[i][1];
                rs.no = Customers[i][0];
                rs.description = Customers[i][2];
                if (wfRequest.metadata.listFail && wfRequest.metadata.listFail[rs.no] && wfRequest.metadata.listFail[rs.no].data.TransactionRefID == rs.transRefId) {
                    rs.err = wfRequest.metadata.listFail[rs.no]
                    rs.errorCode = rs.err.errorCode
                    rs.errorMsg = rs.err.errorMsg
                    rs.updatedAt = wfRequest.updatedAt
                    rs.status = "failed"
                }
                else if (wfevents && wfevents.length) {
                    let wfevent = wfevents.find(u => u.metadata.PhoneNumber == rs.phone) || {};
                    rs.status = wfevent.status
                    rs.updatedAt = wfevent.updatedAt;
                    rs.errorCode = wfevent.result.err;
                    rs.errorMsg = wfevent.result.message;
                }
                rs.updatedAt = rs.updatedAt ? moment(rs.updatedAt).format('DD-MM-YYYY HH:mm:ss') : '';
                rs.data.push(rs.no, rs.phone, rs.description, rs.updatedAt, rs.status, rs.errorCode, rs.errorMsg)
                dataResults.push(rs.data);
            }
            return res.ok({ data: dataResults });

        } catch (error) {
            console.log(error);
        }
    },
    detailBatchCloseAgent: async (req, res) => {
        try {
            let { requestId } = req.body;
            let wfRequest = await WFRequest.findOne({ id: requestId });
            let wfevents = await WFEvent.find({ requestId: requestId }).sort('createdAt DESC');
            let dataResults = [];
            if (!wfRequest) return res.notFound();
            let Agents = await common.readFileMinioOrS3(wfRequest.metadata.batchFile)
            dataResults.push(["#", "Phone Number", "Your Description", "Update At", "Status", "Error Code", "Error Message"]);
            for (let i = 1; i < Agents.length; i++) {
                let rs = {};
                rs.data = [];
                rs.phone = Agents[i][1];
                rs.no = Agents[i][0];
                rs.description = Agents[i][2];
                if (wfRequest.metadata.listFail && wfRequest.metadata.listFail[rs.no] && wfRequest.metadata.listFail[rs.no].data.TransactionRefID == rs.transRefId) {
                    rs.err = wfRequest.metadata.listFail[rs.no]
                    rs.errorCode = rs.err.errorCode
                    rs.errorMsg = rs.err.errorMsg
                    rs.updatedAt = wfRequest.updatedAt
                    rs.status = "failed"
                }
                else if (wfevents && wfevents.length) {
                    let wfevent = wfevents.find(u => u.metadata.PhoneNumber == rs.phone) || {};
                    rs.status = wfevent.status
                    rs.updatedAt = wfevent.updatedAt;
                    rs.errorCode = wfevent.result.err;
                    rs.errorMsg = wfevent.result.message;
                }
                rs.updatedAt = rs.updatedAt ? moment(rs.updatedAt).format('DD-MM-YYYY HH:mm:ss') : '';
                rs.data.push(rs.no, rs.phone, rs.description, rs.updatedAt, rs.status, rs.errorCode, rs.errorMsg)
                dataResults.push(rs.data);
            }
            return res.ok({ data: dataResults });

        } catch (error) {
            console.log(error);
        }
    },
    detailBatchDisableSecretCode: async (req, res) => {
        try {
            let { requestId } = req.body;
            let wfRequest = await WFRequest.findOne({ id: requestId });
            let wfevents = await WFEvent.find({ requestId: requestId });
            let dataResults = [];
            if (!wfRequest) return res.notFound();
            let listTransRefId = await common.readFileMinioOrS3(wfRequest.metadata.batchFile)
            dataResults.push(["#", "Transaction RefID", "Your Description", "Update At", "Status", "Error Code", "Error Message"]);
            for (let i = 1; i < listTransRefId.length; i++) {
                let rs = {};
                rs.data = [];
                rs.transRefId = listTransRefId[i][1];
                rs.no = listTransRefId[i][0];
                rs.description = listTransRefId[i][2];
                if (wfRequest.metadata.listFail && wfRequest.metadata.listFail[rs.no] && wfRequest.metadata.listFail[rs.no].data.TransactionRefID == rs.transRefId) {
                    rs.err = wfRequest.metadata.listFail[rs.no]
                    rs.errorCode = rs.err.errorCode
                    rs.errorMsg = rs.err.errorMsg
                    rs.updatedAt = wfRequest.updatedAt
                    rs.status = "failed"
                }
                else if (wfevents && wfevents.length) {
                    let wfevent = wfevents.find(u => u.metadata.TransactionRefID == rs.transRefId) || {};
                    rs.status = wfevent.status
                    rs.updatedAt = wfevent.updatedAt;
                    rs.errorCode = wfevent.result.err;
                    rs.errorMsg = wfevent.result.message;
                }
                rs.updatedAt = rs.updatedAt ? moment(rs.updatedAt).format('DD-MM-YYYY HH:mm:ss') : '';
                rs.data.push(rs.no, rs.transRefId, rs.description, rs.updatedAt, rs.status, rs.errorCode, rs.errorMsg)
                dataResults.push(rs.data);
            }
            return res.ok({ data: dataResults });

        } catch (error) {
            console.log(error);
        }
    },
    detailOperatorCashInByBatch: async (req, res) => {
        try {
            let { requestId } = req.body;
            let wfRequest = await WFRequest.findOne({ id: requestId });
            let wfevents = await WFEvent.find({ requestId: requestId });
            let dataResults = [];
            if (!wfRequest) return res.notFound();
            let services = await Service.findOne({ id: wfRequest.metadata.serviceId });
            let client = wfRequest.metadata.receiverClient;
            let listdata = await common.readFileMinioOrS3(wfRequest.metadata.batchFile)
            let listUserPhone = [];
            for (let i = 1; i < listdata.length; i++) {
                if ((listdata[i][1] && listUserPhone.indexOf(listdata[i][1]) !== -1)) {
                    let resErr = { ...respCode.DUPLICATE_REQUEST };
                    resErr.message += ` - (No: ${listdata[i][0]})`
                    return resErr
                }
                if (listdata[i][1]) {
                    listUserPhone.push(listdata[i][1])
                }
            }
            if (!listUserPhone.length) {
                return respCode.ERR_TRANSACTION_INVALID
            }
            let query = { phone: listUserPhone, status: 'active' }
            let users = await sails.models[client].find({ where: query, select: sails.models[client].PUBLIC_LOCATION });
            dataResults.push(["#", "Service Name", "Account Number", "Account Name", "Amount", "Remarks", "Update At", "Status", "Error Code", "Error Message"]);
            for (let i = 1; i < listdata.length; i++) {
                let rs = {};
                rs.data = [];
                rs.phone = listdata[i][1];
                rs.no = listdata[i][0];
                rs.description = listdata[i][3];
                rs.amount = listdata[i][2];
                if (wfRequest.metadata.listFail && wfRequest.metadata.listFail[rs.no] && wfRequest.metadata.listFail[rs.no].data.PhoneNumber == rs.phone) {
                    rs.err = wfRequest.metadata.listFail[rs.no]
                    rs.errorCode = rs.err.errorCode
                    rs.errorMsg = rs.err.errorMsg
                    rs.updatedAt = wfRequest.updatedAt
                    rs.status = "failed"
                }
                else if (wfevents && wfevents.length) {
                    let wfevent = wfevents.find(u => u.metadata.PhoneNumber == rs.phone) || {};
                    rs.status = wfevent.status
                    rs.updatedAt = wfevent.updatedAt;
                    rs.errorCode = wfevent.result.err;
                    rs.errorMsg = wfevent.result.message;
                }
                rs.updatedAt = rs.updatedAt ? moment(rs.updatedAt).format('DD-MM-YYYY HH:mm:ss') : '';
                rs.accountName = (users.find(u => u.phone == rs.phone) || {}).name;
                rs.serviceName = services.name;
                rs.data.push(rs.no, rs.serviceName, rs.phone, rs.accountName, rs.amount, rs.description, rs.updatedAt, rs.status, rs.errorCode, rs.errorMsg)
                dataResults.push(rs.data);
            }
            return res.ok({ data: dataResults });

        } catch (error) {
            console.log(error);
        }
    },
    detailOperatorCashOutByBatch: async (req, res) => {
        try {
            let { requestId } = req.body;
            let wfRequest = await WFRequest.findOne({ id: requestId });
            let wfevents = await WFEvent.find({ requestId: requestId });
            let dataResults = [];
            if (!wfRequest) return res.notFound();
            let services = await Service.findOne({ id: wfRequest.metadata.serviceId });
            let client = wfRequest.metadata.senderClient;
            let listdata = await common.readFileMinioOrS3(wfRequest.metadata.batchFile)
            let listUserPhone = [];
            for (let i = 1; i < listdata.length; i++) {
                if ((listdata[i][1] && listUserPhone.indexOf(listdata[i][1]) !== -1)) {
                    let resErr = { ...respCode.DUPLICATE_REQUEST };
                    resErr.message += ` - (No: ${listdata[i][0]})`
                    return resErr
                }
                if (listdata[i][1]) {
                    listUserPhone.push(listdata[i][1])
                }
            }
            if (!listUserPhone.length) {
                return respCode.ERR_TRANSACTION_INVALID
            }
            let query = { phone: listUserPhone, status: 'active' }
            let users = await sails.models[client].find({ where: query, select: sails.models[client].PUBLIC_LOCATION });
            dataResults.push(["#", "Service Name", "Account Number", "Account Name", "Amount", "Remarks", "Update At", "Status", "Error Code", "Error Message"]);
            for (let i = 1; i < listdata.length; i++) {
                let rs = {};
                rs.data = [];
                rs.phone = listdata[i][1];
                rs.no = listdata[i][0];
                rs.description = listdata[i][3];
                rs.amount = listdata[i][2];
                if (wfRequest.metadata.listFail && wfRequest.metadata.listFail[rs.no] && wfRequest.metadata.listFail[rs.no].data.PhoneNumber == rs.phone) {
                    rs.err = wfRequest.metadata.listFail[rs.no]
                    rs.errorCode = rs.err.errorCode
                    rs.errorMsg = rs.err.errorMsg
                    rs.updatedAt = wfRequest.updatedAt
                    rs.status = "failed"
                }
                else if (wfevents && wfevents.length) {
                    let wfevent = wfevents.find(u => u.metadata.PhoneNumber == rs.phone) || {};
                    rs.status = wfevent.status
                    rs.updatedAt = wfevent.updatedAt;
                    rs.errorCode = wfevent.result.err;
                    rs.errorMsg = wfevent.result.message;
                }
                rs.updatedAt = rs.updatedAt ? moment(rs.updatedAt).format('DD-MM-YYYY HH:mm:ss') : '';
                rs.accountName = (users.find(u => u.phone == rs.phone) || {}).name;
                rs.serviceName = services.name;
                rs.data.push(rs.no, rs.serviceName, rs.phone, rs.accountName, rs.amount, rs.description, rs.updatedAt, rs.status, rs.errorCode, rs.errorMsg)
                dataResults.push(rs.data);
            }
            return res.ok({ data: dataResults });

        } catch (error) {
            return res.serverError();
        }
    },
    detailBatchAdjustment: async (req, res) => {
        try {
            let { requestId } = req.body;
            let wfRequest = await WFRequest.findOne({ id: requestId });
            let wfevents = await WFEvent.find({ requestId: requestId });
            let dataResults = [];
            if (!wfRequest) return res.notFound();
            listTransRefId = await common.readFileMinioOrS3(wfRequest.metadata.batchFile)
            dataResults.push(["#", "Transaction RefID", "Service Name", "Source", "Source Type", "Source Account", "Destination", "Destination Type", "Destination Account", "Amount", "Remarks", "Error Code", "Status"]);
            for (let i = 1; i < listTransRefId.length; i++) {
                let rs = {};
                rs.data = [];
                rs.no = listTransRefId[i][0];
                rs.transRefId = listTransRefId[i][1];
                rs.source = listTransRefId[i][3];
                rs.sourceType = listTransRefId[i][4];
                rs.sourceAccount = listTransRefId[i][5];
                rs.destination = listTransRefId[i][6];
                rs.destinationType = listTransRefId[i][7];
                rs.destinationAccount = listTransRefId[i][8];
                rs.amount = listTransRefId[i][9];
                rs.remark = listTransRefId[i][10];
                if (wfRequest.metadata.listFail && wfRequest.metadata.listFail[rs.no] && wfRequest.metadata.listFail[rs.no].data.TransactionRefID == rs.transRefId) {
                    rs.err = wfRequest.metadata.listFail[rs.no]
                    rs.errorCode = rs.err.errorCode
                    rs.errorMsg = rs.err.errorMsg
                    rs.updatedAt = wfRequest.updatedAt
                    rs.status = "failed"
                }
                else if (wfevents && wfevents.length) {
                    let wfevent = wfevents.find(u => u.metadata.No == rs.no) || {};
                    rs.status = wfevent.status
                    rs.updatedAt = wfevent.updatedAt;
                    rs.errorCode = wfevent.result.err;
                    rs.errorMsg = wfevent.result.message;
                }
                rs.updatedAt = rs.updatedAt ? moment(rs.updatedAt).format('DD-MM-YYYY HH:mm:ss') : '';
                rs.data.push(rs.no, rs.transRefId, '', rs.source, rs.sourceType, rs.sourceAccount, rs.destination, rs.destinationType, rs.destinationAccount, rs.amount, rs.remark, rs.errorCode, rs.errorMsg)
                dataResults.push(rs.data);
            }
            return res.ok({ data: dataResults });
        } catch (error) {
            console.log(error);
            return
        }
    }
};

