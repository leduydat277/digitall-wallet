/**
 * TaxController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

module.exports = {

    findTaxs: async (req, res) => {
        try {
            let { search, start, number } = req.body;
            skip = start || 0;
            limit = number || constant.NUM_LIST_ITEM;
            let db = Tax.getDatastore().manager;
            let collection = db.collection(Tax.tableName);

            let options = {};
            if (search) {
                options.$or = [{
                    name: { '$regex': new RegExp(search, 'i')}
                }, {
                    code: { '$regex': new RegExp(search, 'i') }
                }]
            }
            let total = await collection.countDocuments(options);
            let data = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }
            return res.ok({ data, total });
        } catch (err) {
            log.logFile('TaxController', 'findTaxs', err.stack);
            return res.serverError();
        }

    },

    createTax: async (req, res) => {
        try {
            let { name, tiers, glTarget, currency, desc } = req.body;
            let officer = req.info.user;

            if (!name || !glTarget || !currency || tiers.length == 0)
                return res.invalidParams();
            //validate value
            try {
                for (let i = 0; i < tiers.length; i++) {
                    if (!tiers[i].type || !tiers[i].condition || !tiers[i].debit || !tiers[i].credit) {
                        return res.invalidParams();
                    }
                    else if (tiers[i].type && tiers[i].type == Tax.TYPE.STANDARD) {
                        if (((tiers[i].debit.percentage == null || tiers[i].debit.percentage == undefined || isNaN(tiers[i].debit.percentage)) && tiers[i].credit.percentage) || tiers[i].debit.fixed == null || isNaN(tiers[i].debit.fixed) || isNaN(tiers[i].credit.fixed) || tiers[i].credit.fixed == null || tiers[i].debit.fixed == undefined || tiers[i].credit.fixed == undefined || isNaN(tiers[i].credit.max) || isNaN(tiers[i].debit.max)) {
                            return res.invalidParams();

                        }
                        tiers[i].credit.value = Config.data.TIERES_FOMULAR.value;
                        tiers[i].debit.value = Config.data.TIERES_FOMULAR.value;

                    }
                    else if (tiers[i].type && tiers[i].type == Tax.TYPE.ADVANCE) {
                        if ((tiers[i].credit.max && isNaN(tiers[i].credit.max)) || (tiers[i].debit.max && isNaN(tiers[i].debit.max))) {
                            return res.invalidParams();
                        }
                    }
                    else return res.invalidParams();
                }

            } catch (err) {
                return res.badRequest();
            }

            let code = await common.createCode('tax', Config.data.LEN_CODE && Config.data.LEN_CODE.subConfigs.TAX ? Config.data.LEN_CODE.subConfigs.TAX.value : constant.LEN_CODE);

            let tax = await Tax.create({
                code, name, currency, glTarget, tiers, desc,
                createdBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                },
            });
            pubsub.publish('TAX_CREATED', { tax, createdBy: officer });

            log.logFile('officer', 'createTax', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Create Tax',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer createTax",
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
            log.logFile('TaxController', 'createTax', err.stack);
            return res.serverError();
        }
    },



    updateTax: async (req, res) => {
        let { id, name, tiers, glTarget, currency, desc } = req.body;
        let officer = req.info.user;
        if (!id || !name || !glTarget || !currency || !tiers || tiers.length == 0)
            return res.badRequest();
        try {
            for (let i = 0; i < tiers.length; i++) {
                if (!tiers[i].type || !tiers[i].condition || !tiers[i].debit || !tiers[i].credit) {
                    return res.badRequest();
                }
                else if (tiers[i].type && tiers[i].type == Tax.TYPE.STANDARD) {
                    if (((tiers[i].debit.percentage == null || tiers[i].debit.percentage == undefined || isNaN(tiers[i].debit.percentage)) && tiers[i].credit.percentage) || tiers[i].debit.fixed == null || isNaN(tiers[i].debit.fixed) || isNaN(tiers[i].credit.fixed) || tiers[i].credit.fixed == null || tiers[i].debit.fixed == undefined || tiers[i].credit.fixed == undefined || tiers[i].debit.max == null || tiers[i].debit.max == undefined || tiers[i].credit.max == null || tiers[i].credit.max == undefined || isNaN(tiers[i].credit.max) || isNaN(tiers[i].debit.max))

                     {
                        return res.badRequest();
                    }
                    tiers[i].credit.value = Config.data.TIERES_FOMULAR.value;
                    tiers[i].debit.value = Config.data.TIERES_FOMULAR.value;

                }
                else if (tiers[i].type && tiers[i].type == Tax.TYPE.ADVANCE) {
                    if ((tiers[i].credit.max && isNaN(tiers[i].credit.max)) || (tiers[i].debit.max && isNaN(tiers[i].debit.max))) {
                        return res.invalidParams();
                    }
                }
                else return res.badRequest();
            }
        } catch (err) {
            log.logFile('TaxController', 'updateTax', err.stack);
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
            let rs = await Tax.update({ id: id }, valueToSet);
            pubsub.publish('TAX_UPDATED', { tax: rs.length ? rs[0] : null, updatedBy: officer });



            log.logFile('officer', 'updateTax', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Update Tax',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer updateTax",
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
        } catch (err) {
            log.logFile('TaxController', 'updateTax', err.stack);
            return res.serverError();
        }
    },


    activateTax: async (req, res) => {
        try {
            let { fid, note } = req.body;
            let officer = req.info.user;
            if (!fid) return res.invalidParams();

            let tax = await Tax.findOne({ id: fid })
            if (!tax) return res.notFound();

            let valueToSet = {
                status: constant.STATUS_INT.ACTIVE,
                statusChangedAt: new Date(),
                actedBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                }
            }
            if (note) valueToSet.note = note;
            let rs = await Tax.update({ id: fid }, valueToSet);
            pubsub.publish('TAX_ACTIVATED', { tax: rs.length ? rs[0] : null, actedBy: officer });

            log.logFile('officer', 'activateTax', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Activate Tax',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer activateTax",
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
            log.logFile('TaxController', 'activateTax', err.stack);
            res.serverError();
        }
    },
    lockTax: async (req, res) => {
        try {
            let { fid, note } = req.body;
            let officer = req.info.user;

            if (!fid) return res.invalidParams();

            let tax = await Tax.findOne({ id: fid })
            if (!tax) return res.notFound();

            let valueToSet = {
                status: constant.STATUS_INT.INACTIVE,
                statusChangedAt: new Date(),
                lockedBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                }
            }
            if (note)
                valueToSet.note = note;
            let rs = await Tax.update({ id: fid }, valueToSet);
            pubsub.publish('TAX_LOCKED', { tax: rs.length ? rs[0] : null, lockedBy: officer });

            log.logFile('officer', 'lockTax', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Lock Tax',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer lockTax",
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
            log.logFile('TaxController', 'lockTax', err.stack);
            return res.serverError();

        }
    },
    deleteTax: async (req, res) => {
        try {
            let { fid } = req.body;
            let { user, client } = req.info;

            if (!fid) return res.invalidParams();

            let tax = await Tax.findOne({ id: fid })
            if (!tax) return res.notFound();

            if (tax.status === 1) {
                return res.error({ message: 'Cannot delete this tax.' })
            }

            let rs = await Tax.delete({ id: fid }, {
                deletedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code },
                deletedAt: new Date()
            });
            pubsub.publish('TAX_DELETED', { tax: rs.length ? rs[0] : null, deletedBy: user });

            log.logFile('officer', 'deleteTax', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Delete Tax',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer deleteTax",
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
            log.logFile('TaxController', 'deleteTax', err.stack);
            return res.serverError();

        }
    }

};

