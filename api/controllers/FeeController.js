/**
 * FeeController
 *
 * @description :: Server-side logic for managing fees
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {
    createFee: async (req, res) => {
        try {
            log.logFile('officer', 'createFee', 'CHECKINPUT', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'createFee',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "temp",
                "message": "officer createFee",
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
            let { name, tiers, glTarget, currency, desc } = req.body;
            let officer = req.info.user;

            if (!name || !glTarget || !currency || tiers.length == 0)
                return res.invalidParams();
            try {

                for (let i = 0; i < tiers.length; i++) {

                    if (!tiers[i].type || !tiers[i].condition || !tiers[i].debit || !tiers[i].credit) {
                        return res.invalidParams();

                    }
                    else if (tiers[i].type && tiers[i].type == Fee.TYPE.STANDARD) {
                        if (((tiers[i].debit.percentage == null 
                            || tiers[i].debit.percentage == undefined 
                            || isNaN(tiers[i].debit.percentage)) && tiers[i].credit.percentage) 
                            || tiers[i].debit.fixed == null 
                            || isNaN(tiers[i].debit.fixed) 
                            || isNaN(tiers[i].credit.fixed) 
                            || tiers[i].credit.fixed == null 
                            || tiers[i].debit.fixed == undefined 
                            || tiers[i].credit.fixed == undefined 
                            || isNaN(tiers[i].credit.max) 
                            || isNaN(tiers[i].debit.max)) {
                            return res.invalidParams();

                        }
                        tiers[i].credit.value = Config.data.TIERES_FOMULAR.value;
                        tiers[i].debit.value = Config.data.TIERES_FOMULAR.value;

                    }
                    else if (tiers[i].type && tiers[i].type == Fee.TYPE.ADVANCE) {
                        if ((tiers[i].credit.max && isNaN(tiers[i].credit.max)) || (tiers[i].debit.max && isNaN(tiers[i].debit.max))) {
                            return res.invalidParams();
                        }
                    }
                    else return res.invalidParams();
                }

            } catch (err) {
                return res.badRequest();
            }

            let code = await common.createCode('fee', Config.data.LEN_CODE && Config.data.LEN_CODE.subConfigs.FEE ? Config.data.LEN_CODE.subConfigs.FEE.value : constant.LEN_CODE);

            let fee = await Fee.create({
                code, name, currency, glTarget, tiers, desc,
                createdBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                },
                updatedBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                },
            });
            pubsub.publish('FEE_CREATED', { fee, createdBy: officer });


            log.logFile('officer', 'createFee', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'createFee',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer createFee",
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
            log.logFile('FeeController', 'createFee', err.stack);
            return res.serverError();
        }
    },


    updateFee: async (req, res) => {
        let { id, code, name, tiers, glTarget, currency, desc } = req.body;
        let officer = req.info.user;

        if (!id || !code || !name || !glTarget || !currency || tiers.length == 0)
            return res.badRequest();
        try {
            for (let i = 0; i < tiers.length; i++) {
                if (!tiers[i].type || !tiers[i].condition || !tiers[i].debit || !tiers[i].credit) {
                    return res.badRequest();

                }
                else if (tiers[i].type && tiers[i].type == Fee.TYPE.STANDARD) {
                    if (((tiers[i].debit.percentage == null 
                        || tiers[i].debit.percentage == undefined
                        || isNaN(tiers[i].debit.percentage)) && tiers[i].credit.percentage)
                        || tiers[i].debit.fixed == null 
                        || isNaN(tiers[i].debit.fixed)
                        || isNaN(tiers[i].credit.fixed)
                        || tiers[i].credit.fixed == null
                        || tiers[i].debit.fixed == undefined 
                        || tiers[i].credit.fixed == undefined 
                        || tiers[i].debit.max == null
                        || tiers[i].debit.max == undefined 
                        || tiers[i].credit.max == null 
                        || tiers[i].credit.max == undefined
                        || isNaN(tiers[i].credit.max) 
                        || isNaN(tiers[i].debit.max)) {
                        return res.badRequest();

                    }
                    tiers[i].credit.value = Config.data.TIERES_FOMULAR.value;
                    tiers[i].debit.value = Config.data.TIERES_FOMULAR.value;

                }
                else if (tiers[i].type && tiers[i].type == Fee.TYPE.ADVANCE) {
                    if ((tiers[i].credit.max && isNaN(tiers[i].credit.max)) || (tiers[i].debit.max && isNaN(tiers[i].debit.max))) {
                        return res.invalidParams();
                    }
                }
                else return res.badRequest();
            }

        } catch (err) {
            log.logFile('FeeController', 'updateFee', err.stack);
            return res.badRequest();
        }
        try {
            let valueToSet = {
                name, tiers, glTarget, currency, desc,
                updatedBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                }
            }
            Object.keys(valueToSet).forEach(key => { valueToSet[key] === null && delete valueToSet[key] });
            let rs = await Fee.update({ id: id, code }, valueToSet);
            pubsub.publish('FEE_UPDATED', { fee: rs.length ? rs[0] : null, updatedBy: officer });


            log.logFile('officer', 'updateFee', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'updateFee',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer update Fee",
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



            res.ok({ data: rs });

        } catch (err) {
            log.logFile('FeeController', 'updateFee', err.stack);
            res.serverError();

        }
    },

    findFees: async (req, res) => {
        try {
            let { search, start, number } = req.body;
            let skip = start || 0;
            let limit = number || constant.NUM_LIST_ITEM;
            let db = Fee.getDatastore().manager;
            let collection = db.collection(Fee.tableName);

            let options = {};
            if (search) {
                options.$or = [{
                    name: { '$regex': new RegExp(search, 'i') }
                }, {
                    code: { '$regex': new RegExp(search, 'i') }
                }]
            }
            let total = await collection.countDocuments(options);
            let fees = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of fees) {
                item.id = item._id.toString()
                delete item._id
            }
            return res.ok({ data: fees, total: total });
        } catch (err) {
            log.logFile('FeeController', 'findFees', err.stack);
            return res.serverError();
        }
    },

    activateFee: async (req, res) => {
        try {
            let { fid, code, note } = req.body;
            let officer = req.info.user;

            if (!fid || !code)
                return res.badRequest();

            let fee = await Fee.findOne({ id: fid })
            if (!fee) return res.notFound();

            let valueToSet = {
                status: constant.STATUS_INT.ACTIVE,
                statusChangedAt: new Date(),
                actedBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                }
            }
            if (note)
                valueToSet.note = note;
            let rs = await Fee.update({ id: fid, code }, valueToSet);
            pubsub.publish('FEE_ACTIVATED', { fee: rs.length ? rs[0] : null, actedBy: officer });



            log.logFile('officer', 'activateFee', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Activate Fee',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer active Fee",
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
            log.logFile('FeeController', 'activateFee', err.stack);
            res.serverError();
        }
    },

    lockFee: async (req, res) => {
        try {
            let { fid, code, note } = req.body;
            let officer = req.info.user;

            if (!fid || !code)
                return res.badRequest();

            let fee = await Fee.findOne({ id: fid })
            if (!fee) return res.notFound();

            let valueToSet = {
                status: constant.STATUS_INT.INACTIVE,
                statusChangedAt: new Date(),
                lockedBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                }
            }
            if (note)
                valueToSet.note = note;
            let rs = await Fee.update({ id: fid, code }, valueToSet);
            pubsub.publish('FEE_LOCKED', { fee: rs.length ? rs[0] : null, lockedBy: officer });


            log.logFile('officer', 'lockFee', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Lock Fee',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer lock Fee",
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
            log.logFile('FeeController', 'lockFee', err.stack);
            return res.serverError();

        }
    },


    deleteFee: async (req, res) => {
        try {
            let { fid } = req.body;
            let { user, client } = req.info;

            if (!fid)
                return res.invalidParams();

            let fee = await Fee.findOne({ id: fid })
            if (!fee) return res.notFound();

            if (fee.status === 1) {
                return res.error({ message: 'Cannot delete this fee.' })
            }

            let rs = await Fee.delete({ id: fid }, {
                deletedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code },
                deletedAt: new Date()
            });
            pubsub.publish('FEE_DELETED', { fee: rs.length ? rs[0] : null, deletedBy: user });

            log.logFile('officer', 'deleteFee', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'deleteFee',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer deleteFee",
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
            log.logFile('FeeController', 'deleteFee', err.stack);
            return res.serverError();

        }
    }
};

