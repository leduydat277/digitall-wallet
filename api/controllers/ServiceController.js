/**
 * ServiceController
 *
 * @description :: Server-side logic for managing Services
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
module.exports = {
    /**** For Mobile 
         * @author  Dev02
      * @function: listAllServices
         * @creator  : Dev02: init function
         * @editor1 : Dev03: changed for sails v1 (20/10/2019)
         * @editor2 : Dev02: fix get service with type != all 
      
      */
    listAllServices: async (req, res) => {
        let { client, user } = req.info;
        let { type } = req.body;
        try {
            if (type && type == 'all') {
                let services = [];
                let list = await Service.find({
                    select: Service.PUBLIC_FIELDS,
                    where: {
                        status: 1,
                        related: { 'in': [client.code] }
                    }
                })
                return res.ok({ data: list });
            }
            else {
                if (user && user.offer) {
                    let services = await ServiceConfig.find({ where: { offer: user.offer, serviceState: 1 }, select: ['service', 'offer'] })
                    // let offer = await OfferFactory.findOne({ id: user.offer });
                    let arr = services.map(item => item.service);
                    if (arr && arr.length > 0) {
                        let list = await Service.find({
                            select: Service.PUBLIC_FIELDS,
                            where: { id: arr, status: 1 }

                        })
                        return res.ok({ data: list });
                    }
                    else {
                        return res.ok({
                            data: []
                        })
                    }
                }
            }
        } catch (err) {
            log.logFile('serviceController', ' listAllServices', err.message);
            return res.serverError();
        }
    },

    findServices: async (req, res) => {
        let { skip, limit, text, status } = req.body;
        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;
        try {
            let db = Service.getDatastore().manager;
            let collection = db.collection(Service.tableName);

            let options = {}

            if (text) {
                const regex = new RegExp(text, "i")
                options = {
                    '$or': [
                        {
                            'name': {
                                '$regex': regex
                            },
                        },
                        {
                            'code': {
                                '$regex': regex
                            },
                        }
                    ],
                }

            }

            if (status == 0 || status == 1) {
                options.status = status
            }

            let count = await collection.countDocuments(options)
            let objServices = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of objServices) {
                item.id = item._id.toString();
                delete item._id
            }
            let billers = await Biller.find()
            if (objServices && objServices.length > 0) {
                for (let item of objServices) {
                    if (item.billerService && item.billerService != 'none') {
                        item.billerService = billers.find(i => i.id == item.billerService)
                    }
                }
            }
            return res.ok({ err: 200, data: objServices, count: count });
        } catch (err) {
            log.logFile('serviceController', ' findServices', err.message);
            return res.serverError({ message: err.message });
        }

    },

    createService: async (req, res) => {
        try {
            let officer = req.info.user;
            let { code, name, channels, status, desc, action, actionParams, cashcodeExpiry, note, related, fullName, category, icon,
                formatCashcode, formatTransId, isRefund, expiredOTP, formatOTP, serviceToRefund, serviceTarget, actionPriority, pin, transType, amountFormula, allowMoveCategory } = req.body
            let acParams = '';
            if (!code || !name || !transType || !actionPriority || (actionPriority != constant.ACTION_PRIORITY.BEFORE &&
                actionPriority != constant.ACTION_PRIORITY.AFTER) || (category && Service.CATEGORY.indexOf(category) == -1) || (amountFormula && !(amountFormula instanceof Object))) {
                return res.invalidParams();
            }
            if (!Service.TRANS_TYPE.includes(transType) || (isRefund && transType != 'refund')) {
                return res.error(respCode.get(res, respCode.ERR_TRANS_TYPE));
            }

            if (action && actionParams) {
                if (action == Service.ACTIONS.GENCASHCODE) {
                    if (actionParams.id == 'NRICtoNRIC') {
                        acParams = { expired: cashcodeExpiry, type: actionParams.id, formatCashcode, formatTransId }
                    } else if (actionParams.id == 'atm') {
                        acParams = { expired: cashcodeExpiry, type: actionParams.id, formatCashcode, expiredOTP, formatOTP }
                    }
                    else {
                        acParams = { expired: cashcodeExpiry, type: actionParams.id, formatCashcode: formatCashcode }
                    }
                } else {
                    acParams = { billerId: actionParams.id, billerName: actionParams.name }
                }
            }
            if (pin) {
                acParams.pin = pin;
            }

            if (!fullName) {
                fullName = name
            }
           

            let valueToSet = {
                code: code,
                name: name,
                desc: desc || '',
                channels: channels,
                status: status ? status : 0,
                allowMoveCategory: allowMoveCategory ? allowMoveCategory : 0,
                createdBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                },
                action: action ? action : '',
                actionParams: acParams ? acParams : {}, note, related, fullName,
                serviceTarget, actionPriority, transType, category,
                amountFormula: amountFormula ? amountFormula : { senderAmount: 'TOTALAMOUNT', receiverAmount: 'AMOUNT' }, icon
            }

            if (isRefund) {
                if (!serviceToRefund) return res.invalidParams();
                valueToSet.isRefund = isRefund
                valueToSet.serviceToRefund = serviceToRefund
            }

           
            Object.keys(valueToSet).forEach(key => { valueToSet[key] === null && delete valueToSet[key] });

            let service = await Service.findOne({ code })
            if (service) return res.error(respCode.get(res, respCode.ERR_EXISTED_DATA))

            let result = await Service.create(valueToSet)
            pubsub.publish('SERVICE_CREATED', { data: result, createdBy: officer });

            log.logFile('officer', 'createService', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Create Service',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer createService",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });
            return res.ok({ data: result });
        } catch (err) {
            log.logFile('ServiceController', 'createService', err.message)
            return res.serverError({ message: err.message })
        }
    },

    updateService: async (req, res) => {
        try {
            let { id, code, name, channels, status, statusInfo, desc, action, actionParams, cashcodeExpiry, note, related, fullName, category, icon,
                formatCashcode, formatTransId, isRefund, expiredOTP, formatOTP, serviceToRefund, serviceTarget, actionPriority, pin, transType, amountFormula, allowMoveCategory } = req.body;
            let officer = req.info.user;
            let issueBy = { id: officer.id, name: officer.name, roles: officer.roles };
            let acParams = ''
            let statusUpdate = !statusInfo ? status : statusInfo;
            // let isRefundUpdate = isRefund
            if (!id || !code || !name || !transType || !actionPriority || (actionPriority != constant.ACTION_PRIORITY.BEFORE
                && actionPriority != constant.ACTION_PRIORITY.AFTER) || (category && Service.CATEGORY.indexOf(category) == -1) || (amountFormula && !(amountFormula instanceof Object))) {
                return res.invalidParams();
            }
            if (!Service.TRANS_TYPE.includes(transType) || (isRefund && transType != 'refund')) {
                return res.error(respCode.get(res, respCode.ERR_TRANS_TYPE));
            }
            let lsService = [];
            let lsServiceIdRefunded = []    //array includes services id have refunded
            Object.keys(Service.cache).forEach(code => { lsService.push(Service.cache[code]) });
            lsService.forEach(item => { if (item.isRefund == true && item.serviceToRefund) lsServiceIdRefunded.push(item.serviceToRefund) })

            if (action && actionParams) {
                if (action == Service.ACTIONS.GENCASHCODE) {
                    if (actionParams.id == 'NRICtoNRIC') {
                        acParams = { expired: cashcodeExpiry, type: actionParams.id, formatCashcode: formatCashcode, formatTransId: formatTransId }
                    } else if (actionParams.id == 'atm') {
                        acParams = { expired: cashcodeExpiry, type: actionParams.id, formatCashcode, expiredOTP, formatOTP }
                    }
                    else {
                        acParams = { expired: cashcodeExpiry, type: actionParams.id, formatCashcode: formatCashcode }
                    }
                } else {
                    acParams = { billerId: actionParams.id, billerName: actionParams.name || actionParams.billerName }
                }
            }
            if (pin) {
                acParams.pin = pin;
            }
            

            if (!fullName) {
                fullName = name
            }

            let valueToSet = {
                code: code,
                name: name,
                status: statusUpdate,
                channels: channels,
                desc: desc || '',
                updatedBy: issueBy,
                action: action ? action : '',
                actionParams: acParams ? acParams : {}, note, related, fullName,
                serviceTarget, actionPriority,
                transType, category, amountFormula: amountFormula ? amountFormula : { senderAmount: 'TOTALAMOUNT', receiverAmount: 'AMOUNT' }, icon,
                allowMoveCategory
                
            }

            if (isRefund) {
                if (!serviceToRefund) return res.invalidParams()
                if (lsServiceIdRefunded.includes(id))
                    return res.serverError({ message: "Cannot update refund status of this service because this service was refunded by diffirent service. Please choose turn off refund status." })
                valueToSet.serviceToRefund = serviceToRefund
                valueToSet.isRefund = isRefund
            } else {
                valueToSet.serviceToRefund = ''
                valueToSet.isRefund = isRefund
            }

           
            Object.keys(valueToSet).forEach(key => { valueToSet[key] === null && delete valueToSet[key] });

            let service = await Service.findOne({ id: { '!=': id }, code: code })
            if (service) return res.error(respCode.get(res, respCode.ERR_EXISTED_DATA));

            let data = await Service.updateOne({ id: id }).set(valueToSet);
            pubsub.publish('SERVICE_UPDATED', { service: data, updatedBy: officer });


            log.logFile('officer', 'updateService', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Update Service',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer updateService",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });

            return res.ok({ data })
        } catch (err) {
            log.logFile('ServiceController', 'updateService', err.message)
            return res.serverError({ message: err.message })
        }
    },

    createServiceNewVersion: async (req, res) => {
        try {
            let officer = req.info.user;
            let { code, name, channels, status, desc, actions, startAction, note, related, fullName, category, icon,
                isRefund, serviceToRefund, serviceTarget, transType, amountFormula, confirmation, allowMoveCategory, actionPriority } = req.body

            if (!code || !name || !transType || (category && Service.CATEGORY.indexOf(category) == -1) || (amountFormula && !(amountFormula instanceof Object)) || (actionPriority != constant.ACTION_PRIORITY.BEFORE
                && actionPriority != constant.ACTION_PRIORITY.AFTER)) {
                return res.invalidParams();
            }

            if (isRefund && !serviceToRefund) {
                return res.invalidParams({ message: 'Missing serviceToRefund' });
            }

            if (!Service.TRANS_TYPE.includes(transType) || (isRefund && transType != 'refund')) {
                return res.error(respCode.get(res, respCode.ERR_TRANS_TYPE));
            }

            let rs = Service.validateActionConfigs(startAction, actions, confirmation);
            if (rs.err != 0) {
                return res.invalidParams({ message: rs.message });
            }

            let valueToSet = {
                code: code,
                name: name, fullName: fullName || name,
                desc: desc || '',
                channels: channels,
                status: status && typeof status == "number" ? 1 : 0,
                allowMoveCategory: allowMoveCategory && typeof allowMoveCategory == "number" ? 1 : 0,
                createdBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                },
                actions: actions ? actions : [],
                startAction: startAction ? startAction : '',
                version: 2,
                note, related,
                actionPriority,
                serviceTarget, transType, category,
                amountFormula: amountFormula ? amountFormula : { senderAmount: 'TOTALAMOUNT', receiverAmount: 'AMOUNT' },
                icon,
                isRefund: isRefund, serviceToRefund: serviceToRefund, confirmation
            }

            Object.keys(valueToSet).forEach(key => { valueToSet[key] === null && delete valueToSet[key] });

            let service = await Service.findOne({ code })
            if (service) return res.error(respCode.get(res, respCode.ERR_EXISTED_DATA))

            let result = await Service.create(valueToSet)
            pubsub.publish('SERVICE_CREATED', { data: result, createdBy: officer });


            log.logFile('officer', 'createServiceV2', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'createServiceV2',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer createServiceV2",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });

            return res.ok({ data: result });
        } catch (err) {
            log.logFile('ServiceController', 'createService', err.message)
            return res.serverError({ message: err.message })
        }
    },

    updateServiceNewVersion: async (req, res) => {
        try {
            let { id, code, name, channels, status, desc, startAction, actions, note, related, fullName, category, icon,
                isRefund, serviceToRefund, serviceTarget, transType, amountFormula, confirmation, allowMoveCategory, actionPriority } = req.body;
            let officer = req.info.user;
            let issueBy = { id: officer.id, name: officer.name, roles: officer.roles };

            // let isRefundUpdate = isRefund
            if (!id || !code || !name || !transType || (category && Service.CATEGORY.indexOf(category) == -1) || (amountFormula && !(amountFormula instanceof Object)) || (actionPriority != constant.ACTION_PRIORITY.BEFORE
                && actionPriority != constant.ACTION_PRIORITY.AFTER)) {
                return res.invalidParams();
            }
            if (!Service.TRANS_TYPE.includes(transType) || (isRefund && transType != 'refund')) {
                return res.error(respCode.get(res, respCode.ERR_TRANS_TYPE));
            }
            let lsService = [];
            let lsServiceIdRefunded = []    //array includes services id have refunded
            Object.keys(Service.cache).forEach(code => { lsService.push(Service.cache[code]) });
            lsService.forEach(item => { if (item.isRefund == true && item.serviceToRefund) lsServiceIdRefunded.push(item.serviceToRefund) });

            if (isRefund && (!serviceToRefund || lsServiceIdRefunded.includes(id))) {
                return res.invalidParams()
            }

            let rs = Service.validateActionConfigs(startAction, actions, confirmation);
            if (rs.err != 0) {
                return res.invalidParams({ message: rs.message });
            }


            let valueToSet = {
                code: code,
                name: name, fullName: fullName || name,
                status: status && typeof status == "number" ? 1 : 0,
                channels: channels,
                desc: desc || '',
                version: 2,
                updatedBy: issueBy,
                startAction: startAction || '',
                actions: actions || [],
                note, related,
                serviceTarget, transType, category,
                amountFormula: amountFormula ? amountFormula : { senderAmount: 'TOTALAMOUNT', receiverAmount: 'AMOUNT' },
                icon, isRefund, serviceToRefund, confirmation, actionPriority,
                allowMoveCategory
            }

            Object.keys(valueToSet).forEach(key => { valueToSet[key] === null && delete valueToSet[key] });

            let service = await Service.findOne({ id: { '!=': id }, code: code })
            if (service) return res.error(respCode.get(res, respCode.ERR_EXISTED_DATA));

            let data = await Service.updateOne({ id: id }).set(valueToSet);
            pubsub.publish('SERVICE_UPDATED', { service: data, updatedBy: officer });

            log.logFile('officer', 'updateServiceV2', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'updateServiceV2',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer updateServiceV2",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });
            return res.ok({ data })
        } catch (err) {
            log.logFile('ServiceController', 'updateService', err.message)
            return res.serverError({ message: err.message })
        }
    },

    configAdvance: async (req, res) => {
        try {
            let { id, paymentResult, paymentPreview, paymentShortResult, typeResult, webResult, outputFields, historyResult } = req.body;
            let officer = req.info.user;
            let updatedBy = { id: officer.id, name: officer.name, roles: officer.roles };
            if (!id || !paymentResult) {
                return res.invalidParams();
            }
            if ((paymentResult && typeof (paymentResult) != 'object') || (paymentPreview && typeof (paymentPreview) != 'object') || (paymentShortResult && typeof (paymentShortResult) != 'object')
                || (historyResult && !Array.isArray(historyResult))) {
                return res.invalidParams();
            }
            if (paymentResult) {
                Object.keys(paymentResult).forEach(key => {
                    if (!paymentResult[key] || paymentResult[key].length == 0) {
                        delete paymentResult[key];
                    }
                })
            }
            if (webResult && typeResult == 'web' && (!webResult.name || !webResult.title || !webResult.dataType || !webResult.rule || !webResult.variable)) {
                return res.invalidParams();

            }
            if (paymentPreview) {
                Object.keys(paymentPreview).forEach(key => {
                    if (!paymentPreview[key] || paymentPreview[key].length == 0) {
                        delete paymentPreview[key];
                    }
                    if (paymentPreview[key] && paymentPreview[key].length > 0) {
                        paymentPreview[key].forEach(item => {
                            if (item['action']) {
                                try {
                                    item['action'] = JSON.parse(item['action']);
                                }
                                catch (err) {
                                    return res.error(respCode.get(res, respCode.ERR_SERVICE_ACTION));
                                }
                            }
                            if (item['additionalStyle']) {
                                try {
                                    item['additionalStyle'] = JSON.parse(item['additionalStyle']);
                                }
                                catch (err) {
                                    return res.error(respCode.get(res, respCode.ERR_SERVICE_ADDITIONAL_STYLE));
                                }
                            }
                        })
                    }


                })
            }
            if (paymentShortResult) {
                Object.keys(paymentShortResult).forEach(key => {
                    if (!paymentShortResult[key] || paymentShortResult[key].length == 0) {
                        delete paymentShortResult[key];
                    }
                    if (paymentShortResult[key] && paymentShortResult[key].length > 0) {
                        paymentShortResult[key].forEach(item => {
                            if (item['action']) {
                                try {
                                    item['action'] = JSON.parse(item['action']);
                                }
                                catch (err) {
                                    return res.error(respCode.get(res, respCode.ERR_SERVICE_ACTION));
                                }
                            }
                            if (item['additionalStyle']) {
                                try {
                                    item['additionalStyle'] = JSON.parse(item['additionalStyle']);
                                }
                                catch (err) {
                                    return res.error(respCode.get(res, respCode.ERR_SERVICE_ADDITIONAL_STYLE));
                                }
                            }
                        })
                    }


                })
            }

            if (outputFields || !outputFields.length || outputFields.length == 0) {
                outputFields = [];
            }
            let valueToSet = {
                paymentResult,
                paymentPreview,
                paymentShortResult: (!typeResult || typeResult == 'dynamic') ? paymentShortResult : "",
                outputFields,
                typeResult,
                webResult: (typeResult == 'web') ? webResult : "",
                historyResult
            }
            Object.keys(valueToSet).forEach(key => { valueToSet[key] === null && delete valueToSet[key] });
            let data = await Service.updateOne({ id: id }).set(valueToSet);
            if (!data) {
                return res.error(respCode.get(res, respCode.ERR_EXISTED_DATA));
            }
            pubsub.publish('SERVICE_UPDATED', { service: data, updatedBy: officer });
            return res.ok({ data })
        } catch (err) {
            log.logFile('ServiceController', 'updateService', err.message)
            return res.serverError({ message: err.message })
        }
    },

    lockService: (req, res) => {
        let { sid, status } = req.body;
        let officer = req.info.user;

        if (!sid)
            return res.badRequest();

        let lockedBy = { id: officer.id, name: officer.name, roles: officer.roles };
        let valueToSet = {
            status: status,
            lockedBy: lockedBy,
            statusChangedAt: new Date(),
        }

        Object.keys(valueToSet).forEach(key => { (valueToSet[key] === null) && delete valueToSet[key] });


        Service.update({ id: sid }, valueToSet).then(rs => {
            if (rs.length) {
                pubsub.publish('SERVICE_LOCKED', { service: rs[0] })
            }

            log.logFile('officer', 'lockService', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'lockService',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer lockService",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });
            res.ok();
        }, err => {
            res.serverError({ message: err.message });
        })
    },

 

    activeService: async (req, res) => {
        try {
            let { sid, status } = req.body;
            let officer = req.info.user;

            if (!sid)
                return res.badRequest();

            let activatedBy = { id: officer.id, name: officer.name, roles: officer.roles };
            let valueToSet = {
                status: status,
                activatedBy: activatedBy,
                statusChangedAt: new Date(),
                updatedBy: {
                    id: officer.id, name: officer.name, roles: officer.roles

                }
            }

            Object.keys(valueToSet).forEach(key => { (valueToSet[key] === null) && delete valueToSet[key] });

            await Service.update({ id: sid }).set(valueToSet);

            log.logFile('officer', 'activeService', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'activeService',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer activeService",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });

            res.ok();
        } catch (err) {
            log.logFile('ServiceController', 'activeService', err.message)
            return res.serverError({ message: err.message })
        }
    },


    deleteService: (req, res) => {
        let { sid } = req.body;
        let { user } = req.info;

        if (!sid)
            return res.badRequest();

        Service.delete({ id: sid }, {}).then(rs => {
            pubsub.publish('SERVICE_DELETED', { service: rs.length ? rs[0] : null, deletedBy: user });

            log.logFile('officer', 'deleteService', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Delete Service',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer deleteService",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });
            res.ok();
        }, err => {
            log.logFile('serviceController', ' deleteService', err.message);
            return res.serverError();
        })
    },

    getDetailConfig: async (req, res) => {
        try {
            let { serviceId } = req.body;
            if (!serviceId)
                return res.invalidParams();

            let rs = await Service.findOne({ id: serviceId });
            if (rs) {
                let def = await TransDefinition.findOne({ code: serviceId });
                let val = await TransValidation.find({ service: serviceId }).select(TransValidation.PUBLIC_FIELDS).sort('order ASC');
                let fields = await TransField.find({ service: serviceId }).select(TransField.PUBLIC_FIELDS).sort('id DESC');
                rs.definition = def;
                rs.validation = val;
                rs.field = fields;
                let currentVersion = await TransactionDesignVersion.findOne({ service: serviceId, isUsing: true });
                rs.currentVersion = currentVersion ? currentVersion : { version: 1, createdAt: null, updatedAt: null, updatedBy: {}, createdBy: {} };

                log.logFile('officer', 'getDetailConfig', 'SUCCESS', {
                    "reqId": req.id,
                    "type": "admin",
                    "category": "operation",
                    "action": 'get Detail Config',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": "officer export Transaction design item",
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': {}
                    }
                });
                return res.ok({ data: rs });

            }
            else {
                return res.ok({});

            }
        }
        catch (err) {
            log.logFile('ServiceController', 'getDetail', err.stack);
            return res.serverError()

        }

    },
    detailService: async (req, res) => {
        try {
            let { serviceId } = req.body;
            if (!serviceId)
                return res.invalidParams();

            let rs = await Service.findOne({ id: serviceId });
            if (!rs) {
                return res.notFound();
            }
            if (rs.paymentPreview) {
                Object.keys(rs.paymentPreview).forEach(key => {
                    rs.paymentPreview[key].forEach(item => {
                        item['action'] = item['action'] ? JSON.stringify(item['action']) : "";
                        item['additionalStyle'] = item['additionalStyle'] ? JSON.stringify(item['additionalStyle']) : "";
                    })
                })
            }

            log.logFile('officer', 'detailService', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'DetailService',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer detailService",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });
            return res.ok({ data: rs, link: Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value });
        }
        catch (err) {
            log.logFile('ServiceController', 'getDetail', err.stack);
            return res.serverError()

        }

    },

    findBillerByType: (req, res) => {
        let { billerType } = req.body;

        if (!billerType) {
            return res.badRequest()
        }
        let options = {
            where: {}
        }
        if (billerType) {
            options.where.type = {
                'like': '%' + billerType + '%'
            }
        }
        Biller.find(options).then(result => {
            res.ok({ data: result })
        }, err => {
            log.logFile('ServiceController', 'findBillerByType', err.stack);
            return res.serverError()
        })
    },

    allService: async (req, res) => {
        let lsService = await Service.find().select(Service.PUBLIC_FIELDS)
        return res.ok({ data: lsService })
    },
    findServerByCode: async (req, res) => {
        let { code } = req.body
        try {
            if (!code) {
                return res.invalidParams();
            }

            let service = await Service.findOne({ where: { code: code } })
            return res.ok({ data: service })
        } catch (err) {
            log.logFile('ServiceController', 'findServerByCode', err.stack);
            return res.serverError()
        }
    },

    listServiceNonRefund: async (req, res) => {
        try {
            let data = await Service.find({ isRefund: { '!=': true } })
            return res.ok({ data })
        } catch (err) {
            log.logFile('ServiceController', 'listServiceNonRefund', err.stack);
            return res.serverError()
        }
    },
    listRefundServices: async (req, res) => {
        let { client, user } = req.info;
        let { type } = req.body;
        try {
            let list = [];
            if (user && user.offer) {
                let services = await ServiceConfig.find({ where: { offer: user.offer, serviceState: 1 }, select: ['service', 'offer'] })
                let listRelate = await Service.find({
                    select: Service.PUBLIC_FIELDS,
                    where: {
                        status: 1,
                        related: { 'in': [client.code] }
                    }
                })
                let arr = services.map(item => item.service);
                let arrRelate = listRelate.map(item => item.id);
                if (arr && arr.length > 0 && arrRelate && arrRelate.length > 0) {
                    list = await Service.find({
                        select: ['id', 'code', 'name', 'serviceToRefund'],
                        where: {
                            id: arr,
                            serviceToRefund: arrRelate,
                            status: 1
                        }

                    })
                }
            }
            return res.ok({ data: list });
        } catch (err) {
            log.logFile('ServiceController', 'listRefundServices', err.stack);
            return res.serverError();
        }
    },

    createFieldBuilder: async (req, res) => {
        try {
            log.logFile('officer', 'transactionDesignUpdate', 'CHECKINPUT', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'transactionDesignUpdate',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "temp",
                "message": "officer transactionDesignUpdate",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });
            let { serviceId, arr, version } = req.body;
            let { user } = req.info;
            let val = [];
            if (!serviceId || !arr || !version) {
                return res.invalidParams();
            }
            try {
                arr = typeof arr === 'string' ? JSON.parse(arr) : arr;
                arr.forEach(item => {
                    if (!item.name || !item.order || !item.rule || !item.datatype) {
                        return res.invalidParams();
                    }
                    if (item.rule == 'query' && !item.query) {
                        return res.invalidParams();
                    }
                    if ((item.rule == 'fixed' || item.rule == 'mapping') && !item.source) {
                        return res.invalidParams();

                    }
                    if (item.rule == 'mapping' && !item.variable) {
                        return res.invalidParams();
                    }
                    if (item.errorCode && isNaN(item.errorCode)) {
                        return res.invalidParams();
                    }
                    val.push({
                        order: item.order,
                        name: item.name,
                        rule: item.rule,
                        datatype: item.datatype,
                        variable: item.variable,
                        source: item.source,
                        query: item.query,
                        isReplaceIfExisted: item.isReplaceIfExisted,
                        errorCode: item.errorCode,
                        errorMsg: item.errorMsg
                    })
                })
            } catch (err) {
                sails.log(err);
                return res.invalidParams();
            }
            let ser = await Service.findOne({ id: serviceId });
            if (ser) {
                let upt = await TransactionDesignVersion.updateOne({ id: version }).set({ fieldBuilder: val, updatedBy: { id: user.id, name: user.name, roles: user.roles } });
                let data = Object.assign({ type: constant.TRANSACTION_DESIGN.FIELDS_BUILDER.id, title: constant.TRANSACTION_DESIGN.FIELDS_BUILDER.name, updatedBy: { id: user.id, name: user.name, roles: user.roles } }, upt);
                let uptService = await Service.updateOne({ id: serviceId }).set({ fieldBuilder: val });
                pubsub.publish('TRANSACTION_DESIGN_UPDATE', { data: data });

                log.logFile('officer', 'transactionDesignUpdate', 'SUCCESS', {
                    "reqId": req.id,
                    "type": "admin",
                    "category": "operation",
                    "action": 'transactionDesignUpdate',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": "officer transactionDesignUpdate",
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': {}
                    }
                });

                return res.ok({ data: uptService.fieldBuilder });
            }
            else {
                return res.invalidParams();
            }
        } catch (err) {
            log.logFile('TransValidationController', 'createTransVal', err.stack);
            return res.serverError();
        }

    },

    createActionResult: async (req, res) => {
        try {
            let { serviceId, actionResult, version } = req.body;
            let { user, client } = req.info;
            let val = [];

            if (!serviceId || !actionResult || !version) {
                return res.invalidParams();
            }
            try {
                for (let i = 0; i <= actionResult.length; i++) {
                    // actionResult.forEach(async (ac) => {
                    let ac = actionResult[i];
                    if (ac && ac.isRequired && (ac.isRequired != true && ac.isRequired != false)) {
                        return res.invalidParams();
                        break;

                    }
                    if (ac && !ac.type) {
                        return res.invalidParams();
                        break;

                    }
                    if (ac && ac.type == 'builder' && (!ac.rule || !ac.source)) {
                        return res.invalidParams();
                        break;


                    }
                    if (ac && ac.type == 'queryDatabase' && (!ac.collection || !ac.method)) {
                        return res.invalidParams();
                        break;

                    }
                    if (ac && ac.documents) {
                        ac.documents = typeof ac.documents === 'string' ? JSON.parse(ac.documents) : ac.documents;
                        for (let i = 0; i < ac.documents.length; i++) {
                            // ac.documents.forEach(item => {
                            let item = ac.documents[i];
                            if (!item.name || !item.order || !item.rule || !item.datatype) {
                                return res.invalidParams();
                                break;

                            }
                            if (item.rule == 'query' && !item.query) {
                                return res.invalidParams();
                                break;

                            }
                            if ((item.rule == 'fixed' || item.rule == 'mapping') && !item.source) {
                                return res.invalidParams();
                                break;


                            }
                            if (item.rule == 'mapping' && !item.variable) {
                                return res.invalidParams();
                                break;

                            }

                        }
                    }          

                    if (ac && ac.type == 'builder') {
                        val.push({
                            "order": ac.order,
                            "type": ac.type,
                            "source": ac.source,
                            "name": ac.name,
                            "variable": ac.variable,
                            "rule": ac.rule,
                            "dataType": ac.dataType,
                            "needSecured": ac.needSecured,
                            "isRequired": ac.isRequired || false
                        })
                    }
                    if (ac && ac.type == 'queryDatabase') {
                        let dataSources = await DataSource.findOne({ collection: ac.collection });
                        if (!dataSources) {
                            return res.error(respCode.get(res, respCode.ERR_WRONG_DATA_SOURCE));
                        }
                        else if (dataSources.method && !dataSources.method.includes(ac.method)) {
                            return res.error(respCode.get(res, respCode.ERR_WRONG_METHOD));
                        }
                        val.push({
                            "order": ac.order,
                            "type": ac.type,
                            "collection": ac.collection,
                            "method": ac.method,
                            "documents": ac.documents,
                            "queryCondition": ac.queryCondition,
                            "group": ac.group,
                            "isRequired": ac.isRequired || false

                        })
                    }
                }


            } catch (err) {
                log.logFile('TransValidationController', 'createActionResult', err.stack);

                sails.log(err);
                return res.invalidParams();
            }
            let ser = await Service.findOne({ id: serviceId });
            if (ser) {
                let upt = await TransactionDesignVersion.updateOne({ id: version }).set({ actionResult: val, updatedBy: { id: user.id, name: user.name, roles: user.roles } });
                let data = Object.assign({ type: constant.TRANSACTION_DESIGN.ACTION_RESULT.id, title: constant.TRANSACTION_DESIGN.ACTION_RESULT.name, updatedBy: { id: user.id, name: user.name, roles: user.roles } }, upt);
                let uptService = await Service.updateOne({ id: serviceId }).set({ actionResult: val });
                pubsub.publish('TRANSACTION_DESIGN_UPDATE', { data: data });
                return res.ok({ data: uptService.actionResult });
            }
            else {
                return res.invalidParams();
            }
        } catch (err) {
            log.logFile('TransValidationController', 'createActionResult', err.stack);
            return res.serverError();
        }

    },

    getListServiceOprtCashOut: async (req, res) => {
        try {
            let configs = (Config.data.SERVICE.subConfigs.OPERATOR_CASHOUT_SERVICES || {}).value
            if (configs) {
                let serviceCodes = configs.map(c => c.serviceCode)
                let services = await Service.find({ where: { code: serviceCodes }, select: Service.PUBLIC_FIELDS })

                configs.forEach(c => {
                    c.service = services.find(s => s.code == c.serviceCode)
                })

                return res.ok({ data: configs })
            } else {
                return res.ok({ data: [] })
            }
        } catch (err) {
            log.logFile('ServiceController', 'getListServiceOprtCashOut', 'error', err.stack);
            return res.serverError();
        }
    },

    getListServiceRelatedAgent: async (req, res) => {
        try {
            let serviceId = (Config.data.SERVICE.subConfigs.SERVICES_RELATED_AGENT || {}).value
            if (serviceId) {
                let services = await Service.find({ where: { id: serviceId }, select: ['name'] })

                return res.ok({ data: services })
            } else {
                return res.ok({ data: [] })
            }
        } catch (error) {
            return res.serverError();
        }
    },


    findServicesByClient: async (req, res) => {
        let { text, status, client } = req.body;
        if (!client) {
            return invalidParams();
        }
        try {
            let options = {
                where: { related: client }

            }
            if (text) {
                options.where.or = [{
                    name: { 'like': '%' + text + '%' }
                }, {
                    code: { 'like': '%' + text + '%' }
                }

                ]
            }
            if (status == 0 || status == 1) {
                options.where.status = status
            }
            let objServices = await Service.find(options).select(['id', 'code', 'name']);
            return res.ok({ data: objServices });
        } catch (err) {
            log.logFile('serviceController', ' findServicesByClient', err.stack);
            return res.serverError();
        }

    },

    getListServiceOprtCashIn: async (req, res) => {
        try {
            let configs = (Config.data.SERVICE.subConfigs.OPERATOR_CASHIN_SERVICES || {}).value
            if (configs) {
                let serviceCodes = configs.map(c => c.serviceCode)
                let services = await Service.find({ where: { code: serviceCodes }, select: Service.PUBLIC_FIELDS })

                configs.forEach(c => {
                    c.service = services.find(s => s.code == c.serviceCode)
                })

                return res.ok({ data: configs })
            } else {
                return res.ok({ data: [] })
            }
        } catch (err) {
            log.logFile('ServiceController', 'getListServiceOprtCashIn', 'error', err.stack);
            return res.serverError();
        }
    },

    getListServiceRelatedMerchant: async (req, res) => {
        try {
            let serviceId = (Config.data.SERVICE.subConfigs.SERVICES_RELATED_MERCHANT || {}).value
            if (serviceId) {
                let services = await Service.find({ where: { id: serviceId }, select: ['name'] })

                return res.ok({ data: services })
            } else {
                return res.ok({ data: [] })
            }
        } catch (error) {
            return res.serverError();
        }
    },

    getServiceForCashCollection: async (req, res) => {
        try {
            let srvCodes = (Config.data.SERVICE.subConfigs.CASH_COLLECTION || {}).value || [];

            let services = await Service.find({ code: srvCodes, status: 1 }).select(['name']);

            res.ok({ data: services })
        } catch (error) {
            sails.log(error)
            res.serverError();
        }
    },

    listAllServicesBA: async (req, res) => {
        try {
            let srvCodes = (Config.data.SERVICE.subConfigs.BUSINESS_ACCOUNT_SERVICES || {}).value;
            if (!srvCodes) return res.ok({ data: [] })

            let services = await Service.find({
                select: Service.PUBLIC_FIELDS,
                where: { status: 1, code: srvCodes }
            });

            res.ok({ data: services })
        } catch (error) {
            sails.log(error)
            res.serverError();
        }
    }
};



