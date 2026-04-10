/**
 * TransationDesignController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */
const moment = require('moment')

module.exports = {
    findTransactionDesign: async (req, res) => {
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
            let services = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of services) {
                item.id = item._id.toString()
                delete item._id
            }
            if (services && services.length > 0) {
                for (let item of services) {
                    let currentVersion = await TransactionDesignVersion.findOne({ service: item.id, isUsing: true });
                    if (currentVersion) {
                        item.currentVersion = currentVersion ? currentVersion : { version: 1, createdAt: item.createdAt, updatedAt: item.updatedAt, updatedBy: item.updatedBy, createdBy: item.createdBy };
                    }
                }
            }
            return res.ok({ err: 200, data: services, count: count });
        } catch (err) {
            log.logFile('TransactionDesignVersionController', 'findTransactionDesign', err.stack);
            return res.serverError();
        }

    },


    createVersion: async (req, res) => {
        try {
            let { serviceId } = req.body;
            let { user, client } = req.info;
            if (!serviceId)
                return res.invalidParams();

            let opts = {
                service: serviceId,
                transDefinition: [],
                transField: [],
                transValidation: [],
                createdAt: new Date(),
                updatedAt: new Date(),
                createdBy: {
                    id: user.id, name: user.name, roles: user.roles
                },
                updatedBy: {
                    id: user.id, name: user.name, roles: user.roles
                },
            }
            let services = await Service.findOne({ id: serviceId });
            if (!services)
                return res.invalidParams();
            let dt = await TransactionDesignVersion.find({ service: serviceId }).sort('id desc').limit(1);
            if (dt && dt.length == 0) {
                opts.version = 1;
                opts.isUsing = 1;
            }
            else {
                opts.version = dt[0].version + 1;
            }
            let crt = await TransactionDesignVersion.create(opts);

            log.logFile('officer', 'createTransationDesign', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'createTransationDesign',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer createTransationDesign",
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

            return res.ok({ data: crt });

        } catch (err) {
            log.logFile('TransactionDesignVersionController', 'createVersion', err.stack);
            return res.serverError();
        }

    },
    updateVersion: async (req, res) => {
        try {
            let { serviceId, id, isUsing, desc } = req.body;
            let { user, client } = req.info;
            if (!serviceId || !id)
                return res.invalidParams();

            let valueToSet = {
                service: serviceId,
                isUsing,
                desc,
                updatedAt: new Date(),
                updatedBy: {
                    id: user.id, name: user.name, roles: user.roles
                },
            }
            let checkVersion = await TransactionDesignVersion.findOne({ service: serviceId, id: id });
            if (!checkVersion) {
                return res.invalidParams();
            }
            if (isUsing) {
                let uptLast = await TransactionDesignVersion.update({ service: serviceId, isUsing: 1 }).set({ isUsing: 0 });
                if (!checkVersion.isUsing) {
                    let ser = await Service.findOne({ id: serviceId });
                    if (ser) {
                        let query = {
                            code: serviceId, name: ser.name, desc: ser.desc,
                            glSteps: checkVersion.transDefinition,
                            createdBy: { id: user.id, name: user.name, roles: user.roles },
                            updateBy: { id: user.id, name: user.name, roles: user.roles }
                        };
                        let oldDefinitions = await TransDefinition.findOne({ code: serviceId });
                        if (oldDefinitions) {
                            let transDef = await TransDefinition.updateOne({ id: oldDefinitions.id }).set({
                                glSteps: checkVersion.transDefinition,
                                updateBy: { id: user.id, name: user.name, roles: user.roles }
                            });
                        }
                        else {
                            let transDef = await TransDefinition.create(query);
                        }
                        await TransValidation.destroy({ service: serviceId });
                        await TransValidation.createEach(checkVersion.transValidation);
                        await TransField.destroy({ service: serviceId });
                        await TransField.createEach(checkVersion.transField);

                    }

                }
            }
            if (!isUsing) {
                let findUsing = await TransactionDesignVersion.findOne({ service: serviceId, id: { "!=": id }, isUsing: 1 });
                if (!findUsing) {
                    return res.error(respCode.get(res, respCode.ERR_UNUSE_VERSION));
                }
            }
            let upt = await TransactionDesignVersion.updateOne({ id: id }).set(valueToSet);
            let data = Object.assign({ type: constant.TRANSACTION_DESIGN.INFORMATION_VERSION.id, title: constant.TRANSACTION_DESIGN.INFORMATION_VERSION.name }, upt);
            pubsub.publish('TRANSACTION_DESIGN_UPDATE', { data: data });


            log.logFile('officer', 'updateTransationDesign', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'updateTransationDesign',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer updateTransationDesign",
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
                    'data': { ...upt }
                }
            });

            return res.ok({ data: upt });

        } catch (err) {
            log.logFile('TransactionDesignVersionController', 'updateVersion', err.message);
            return res.serverError();
        }


    },
    findVersion: async (req, res) => {
        let { skip, limit, startDate, endDate, serviceId, status, isUsing, version } = req.body;
        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;
        try {
            let createdAt = {
                ">=": startDate ? new Date(moment(startDate).startOf('day').format()) : null,
                "<=": endDate ? new Date(moment(endDate).endOf('day').format()) : null
            }
            let valueToSet = {
                where: {
                    service: serviceId ? serviceId : null,
                    version: version ? version : null,
                    isUsing: isUsing != null && isUsing != undefined ? isUsing : null,
                    createdAt
                }
            }
            
            Object.keys(valueToSet.where).forEach(key => {
                valueToSet.where[key] === null && delete valueToSet.where[key];
                if (typeof (valueToSet.where[key]) == 'object') {
                    Object.keys(valueToSet.where[key]).forEach(item => {
                        valueToSet.where[key][item] === null && delete valueToSet.where[key][item];

                        if (valueToSet.where[key][item] && typeof (valueToSet.where[key][item]) == 'object') {
                            Object.keys(valueToSet.where[key][item]).forEach(el => {
                                valueToSet.where[key][item][el] == null && delete valueToSet.where[key][item][el];
                            })

                        }

                    })

                    if (Object.keys(valueToSet.where[key]).length === 0)
                        delete valueToSet.where[key];
                }

            });
            let count = await TransactionDesignVersion.count(valueToSet)
            let dt = await TransactionDesignVersion.find(valueToSet).skip(skip).limit(limit).sort('id DESC')

            return res.ok({ err: 200, data: dt, count: count });
        } catch (err) {
            log.logFile('TransactionDesignVersionController', 'findVersion', err.stack);
            return res.serverError();
        }

    },

    activeVersion: async (req, res) => {
        let { serviceId, version } = req.body;
        try {
            if (!serviceId || !version) {
                return res.invalidParams();
            }
            let checkVersion = await TransactionDesignVersion.findOne({ service: serviceId, id: version });
            if (!checkVersion) return res.invalidParams();
            await TransactionDesignVersion.update({ service: serviceId, isUsing: 1 }).set({ isUsing: 0 });
            let uptNew = await TransactionDesignVersion.updateOne({ service: serviceId, id: version }).set({ isUsing: 1 });
            Object.assign({ type: constant.TRANSACTION_DESIGN.DELETE_VERSION.id, title: constant.TRANSACTION_DESIGN.DELETE_VERSION.name }, checkVersion);
            pubsub.publish('TRANSACTION_DESIGN_UPDATE', { data: uptNew });

            log.logFile('officer', 'activeTransationDesign', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'activeTransationDesign',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer activeTransationDesign",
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
                    'data': { ...uptNew }
                }
            });
            return res.ok();
        } catch (err) {
            log.logFile('TransactionDesignVersionController', 'activeVersion', err.message);
            return res.serverError();
        }

    },

    deleteVersion: async (req, res) => {
        let { serviceId, id } = req.body;
        try {
            if (!serviceId || !id) {
                return res.invalidParams();
            }
            let checkVersion = await TransactionDesignVersion.findOne({ service: serviceId, id: id });
            if (!checkVersion) return res.invalidParams();
            if (checkVersion.isUsing) {
                return res.error(respCode.get(res, respCode.ERR_DELETE_VERSION));
            }
            let del = await TransactionDesignVersion.destroyOne({ service: serviceId, id: id });
            let data = Object.assign({ type: constant.TRANSACTION_DESIGN.DELETE_VERSION.id, title: constant.TRANSACTION_DESIGN.DELETE_VERSION.name }, del);
            pubsub.publish('TRANSACTION_DESIGN_UPDATE', { data: data });


            log.logFile('officer', 'deleteTransationDesign', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Delete TransationDesign',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer deleteTransationDesign",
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


            return res.ok();
        } catch (err) {
            log.logFile('TransactionDesignVersionController', 'activeVersion', err.message);
            return res.serverError();
        }

    },

    createOneTransactionDesign: async (req, res) => {
        try {
            let { serviceId, id, isUsing, desc } = req.body;
            let { user, client } = req.info;
            if (!serviceId || !id)
                return res.invalidParams();

            let valueToSet = {
                service: serviceId,
                isUsing,
                desc,
                updatedAt: new Date(),
                updatedBy: {
                    id: user.id, name: user.name, roles: user.roles
                },
            }
            let checkVersion = await TransactionDesignVersion.findOne({ service: serviceId, id: id });
            if (!checkVersion) {
                return res.invalidParams();
            }
            if (isUsing) {
                await TransactionDesignVersion.update({ service: serviceId, isUsing: 1 }).set({ isUsing: 0 });
                if (!checkVersion.isUsing) {
                    let ser = await Service.findOne({ id: serviceId });
                    if (ser) {
                        let query = {
                            code: serviceId, name: ser.name, desc: ser.desc,
                            glSteps: checkVersion.transDefinition,
                            createdBy: { id: user.id, name: user.name, roles: user.roles },
                            updateBy: { id: user.id, name: user.name, roles: user.roles }
                        };
                        let oldDefinitions = await TransDefinition.findOne({ code: serviceId });
                        if (oldDefinitions) {
                            await TransDefinition.updateOne({ id: oldDefinitions.id }).set({
                                glSteps: checkVersion.transDefinition,
                                updateBy: { id: user.id, name: user.name, roles: user.roles }
                            });
                        }
                        else {
                            await TransDefinition.create(query);
                        }
                        await TransValidation.destroy({ service: serviceId });
                        await TransValidation.createEach(checkVersion.transValidation);
                        await TransField.destroy({ service: serviceId });
                        await TransField.createEach(checkVersion.transField);
                    }

                }
            }
            if (!isUsing) {
                let findUsing = await TransactionDesignVersion.findOne({ service: serviceId, id: { "!=": id }, isUsing: 1 });
                if (!findUsing) {
                    return res.error(respCode.get(res, respCode.ERR_UNUSE_VERSION));
                }
            }
            let upt = await TransactionDesignVersion.updateOne({ id: id }).set(valueToSet);
            let data = Object.assign({ type: constant.TRANSACTION_DESIGN.INFORMATION_VERSION.id, title: constant.TRANSACTION_DESIGN.INFORMATION_VERSION.name }, upt);
            pubsub.publish('TRANSACTION_DESIGN_UPDATE', { data: data });

            return res.ok({ data: upt });

        } catch (err) {
            log.logFile('TransactionDesignVersionController', 'updateVersion', err.message);
            return res.serverError();
        }


    },


};

