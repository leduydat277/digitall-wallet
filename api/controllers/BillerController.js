/**
 * BillerController
 *
 * @description :: Server-side logic for managing Billers
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
let request = require('request');

module.exports = {



    // add by Dev03
    // Edit by Dev03 05/11/2019 

    /****
       * @author Tunt
    * @function: createBiller
       * @creator  :Tunt: init function
       * @editor1 : Dev02: add bankName (22/3/2020)
    */
    createBiller: async (req, res) => {
        try {
            let { name, type, settlement, bankAccount, bankName, endPointUrl, requestParams, paramValidations, status, billerValidations, billerCode, phone,
                isReversible, reversalParams, reversalUrl, ownerAggregator, referrerAggregator } = req.body;
            let { user, client } = req.info;

            if (status === null) {
                status = 0
            }
            if (!billerCode || !name || !phone || !type || !endPointUrl || !requestParams || status === null || !settlement || !ownerAggregator) {
                return res.invalidParams();
            }
            if (settlement == 'postpaid' && (!bankAccount || !bankName)) {
                return res.invalidParams();
            }
            if (isReversible && (!reversalParams || !reversalUrl || !common.validURL(reversalUrl))) {
                return res.invalidParams();
            }
            if (paramValidations) paramValidations = typeof paramValidations === 'string' ? JSON.parse(paramValidations) : paramValidations;

            // let validate = common.validURL(endPointUrl)
            if (!common.validURL(endPointUrl)) {
                return res.invalidParams();
            }

            let valueToSet = {
                billerCode: billerCode.toUpperCase(), phone: phone.toUpperCase(),
                name, type, endPointUrl, requestParams, status, paramValidations,
                settlement: settlement, billerValidations,
                createdBy: {
                    id: user.id, name: user.name, roles: user.roles
                }, isReversible,
                reversalParams: isReversible ? reversalParams : '',
                reversalUrl: isReversible ? reversalUrl : '',
                ownerAggregator, referrerAggregator: referrerAggregator || ''

            }
            // valueToSet.phone = valueToSet.billerCode

            valueToSet.bankAccount = bankAccount ? crypto.encrypt(bankAccount) : '';
            valueToSet.bankName = bankName ? bankName : '';
            let checkCode = await Biller.find({ billerCode: valueToSet.billerCode }).limit(1)
            if (checkCode && checkCode.length > 0) return res.serverError({ message: 'Biller Code Existed' })

            let biller = await Biller.create(valueToSet)
            biller.client = 'biller';
            pubsub.publish('USER_CREATED', { user: biller });

            log.logFile('officer', 'createBiller', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'createBiller',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer createBiller",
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

            return res.ok({
                data: biller
            });

        } catch (err) {
            log.logFile('BillerController', ' createBiller', err.message);
            return res.serverError({ message: err.message });
        }


    },

    listTypeBiller: (req, res) => {
        let obj = Biller.TYPE
        let array = Object.keys(obj).map(function (key) { return obj[key]; });
        return res.ok({
            data: array
        })
    },

    // Edit by Dev03 16/10/2019 - edit by Dev02 19/11/2019
    findBillers: async (req, res) => {
        try {
            let { name, code, ownerAggregator, referrerAggregator, start, number } = req.body;
            start = start || 0;
            number = number || constant.NUM_LIST_ITEM;
            let { user, client } = req.info;
            if (start == null && !number) {
                return res.badRequest()
            }
            let db = Biller.getDatastore().manager;
            let collection = db.collection(Biller.tableName);

            let options = {}
            if (client.code != 'officer') {
                options.status = constant.STATUS.ACTIVE;
            }
            if (name) options.name = { '$regex': new RegExp(name, 'i') }
            if (code) options.billerCode = { '$regex': new RegExp(code, 'i') }
            if (ownerAggregator) options.ownerAggregator = ownerAggregator
            if (referrerAggregator) options.referrerAggregator = referrerAggregator

            let total = await collection.countDocuments(options)
            let projection = {};
            if (client.code != 'officer') {
                const publicFields = Biller.PUBLIC_FIELDS;
                publicFields.forEach(field => projection[field] = 1);
            }
            let rs = await collection.find(options)
                .project(projection)
                .skip(start)
                .limit(number)
                .sort({ _id: -1 })
                .toArray();
            for (let item of rs) {
                item.id = item._id.toString()
                delete item._id
            }
            if (total > 0) {
                let aggregatorIds = [], lsAggregator = [];
                rs.map(i => {
                    if (i.ownerAggregator) aggregatorIds.push(i.ownerAggregator)
                    if (i.referrerAggregator) aggregatorIds.push(i.referrerAggregator)
                })
                lsAggregator = await Aggregator.find({ where: { id: aggregatorIds }, select: ['id', 'name'] })
                rs.forEach(item => {
                    if (item.bankAccount) {
                        item.bankAccount = crypto.decrypt(item.bankAccount);
                    }
                    if (item.ownerAggregator) item.ownerAggregator = lsAggregator.find(i => i.id === item.ownerAggregator)
                    if (item.referrerAggregator) item.referrerAggregator = lsAggregator.find(i => i.id === item.referrerAggregator)
                })
            }
            return res.ok({ data: rs, total: total })
        } catch (err) {
            log.logFile('BillerController', 'findBillers', err.message)
            return res.serverError({ message: err.message })
        }
    },

    /****
         * @author Tunt
         * @function: updateBiller
         * @creator  :Tunt: init function
         * @editor1 : Dev02: add bankName (22/3/2020)
      */

    updateBiller: async (req, res) => {
        try {
            let { id, name, type, settlement, bankAccount, bankName, endPointUrl, requestParams, paramValidations, status,
                billerValidations, isReversible, reversalParams, reversalUrl, ownerAggregator, referrerAggregator } = req.body;
            let { user, client } = req.info;
            // (settlement === 'prepaid' && !bankAccount)
            if (!id || !name || !type || !endPointUrl || !requestParams || status === null || !settlement || !ownerAggregator) {
                return res.badRequest();
            }
            if (isReversible && (!reversalParams || !reversalUrl || !common.validURL(reversalUrl))) {
                return res.invalidParams();
            }
            if (settlement == 'postpaid' && (!bankAccount || !bankName)) {
                return res.invalidParams();
            }
            let validate = common.validURL(endPointUrl)
            if (!validate) {
                return res.badRequest();
            }

            let biller = await Biller.findOne({ id: id });
            if (!biller) {
                return res.notFound();
            }

            let valueToSet = {
                id, name, type, endPointUrl, requestParams, paramValidations, status,
                isReversible,
                reversalParams: isReversible ? reversalParams : '',
                reversalUrl: isReversible ? reversalUrl : '',
                settlement: settlement, billerValidations,
                updatedBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                },
                bankAccount: bankAccount ? crypto.encrypt(bankAccount) : '',
                bankName: bankName ? bankName : '',
                ownerAggregator: typeof ownerAggregator === 'object' ? ownerAggregator.id : ownerAggregator
            }
            // Object.keys(valueToSet).forEach(key => { !valueToSet[key] && delete valueToSet[key] });
            if (referrerAggregator) {
                if (typeof referrerAggregator === 'string') valueToSet.referrerAggregator = referrerAggregator
                else valueToSet.referrerAggregator = referrerAggregator.id
            } else valueToSet.referrerAggregator = ''


            let upt = await Biller.updateOne({ id: id }, valueToSet);

            log.logFile('officer', 'updateBiller', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'updateBiller',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer updateBiller",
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


            return res.ok({ upt })
        } catch (err) {
            log.logFile('BillerContrlller', 'findBillers', err.stack)
            return res.serverError()
        }

    },

    activateBiller: (req, res) => {
        let { id } = req.body;
        let { user, client } = req.info;

        if (!id)
            return res.badRequest();

        let valueToSet = {
            status: constant.STATUS.ACTIVE,
            statusChangedAt: new Date(),
            activatedBy: {
                id: user.id, name: user.name, roles: user.roles, client: client.code
            }
        }

        Biller.update({ id: id }, valueToSet).then(rs => {

            log.logFile('officer', 'activateBiller', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'activateBiller',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer activateBiller",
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
            res.ok()
        }, err => {
            res.serverError({ message: err.message });
        })
    },

    lockBiller: (req, res) => {
        let { id } = req.body;
        let { user, client } = req.info;

        if (!id)
            return res.badRequest();

        let valueToSet = {
            status: constant.STATUS.LOCKED,
            statusChangedAt: new Date(),
            lockedBy: {
                id: user.id, name: user.name, roles: user.roles, client: client.code
            }
        }

        Biller.update({ id: id }, valueToSet).then(rs => {


            log.logFile('officer', 'lockBiller', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'lockBiller',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer lockBiller",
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
            res.ok()
        }, err => {
            res.serverError({ message: err.message });
        })
    },

    deleteBiller: (req, res) => {
        let { id } = req.body;
        let { user, client } = req.info;

        if (!id)
            return res.badRequest();

        Biller.delete({ id: id }, {
            deletedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code },
            deletedAt: new Date()
        }).then(rs => {
            pubsub.publish('BILLER_DELETED', { biller: rs.length ? rs[0] : null, deletedBy: user });

            log.logFile('officer', 'deleteBiller', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'deleteBiller',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer deleteBiller",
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
            log.logFile('BillerContrlller', 'findBillerByType', err.stack);
            return res.serverError({ message: err.message });
        })
    },

    listAllBiller: async (req, res) => {
        
        try {
            let lsBilles = await Biller.find()
            return res.ok({ data: lsBilles })
        } catch (err) {
            return res.serverError({ message: err.message })
        }
    },

    checkPocketOfBiller: async (req, res) => {
        try {
            let { billerId } = req.body;
            if (!billerId) return res.badRequest();
    
            const biller = await Biller.findOne({ id: billerId })
            if (!biller) {
                return res.notFound();
            }
            const pocket = await Pocket.findOne({
                user: biller.id,
                client: 'biller',
                type: Pocket.TYPE.PRIMARY,
                isDefault: true
            })
            if (!pocket) {
                return res.notFound()
            }
            pocket.balance = Number(pocket.balance.toString());
            return res.ok({ data: pocket })
        } catch (err) {
            log.logFile('BillerController', 'checkPocketOfBiller', 'ERROR', err.stack);
            return res.serverError();
        }
    },

    /**
     * @author Dev02
     * @createdAt 01/07/2020
     */
    getListBiller: async (req, res) => {
        try {
            let data = await Biller.find({ select: ['id', 'ownerAggregator', 'name', 'phone'] });
            let billerIDs = data.map(i => i.id)

            let pockets = await Pocket.find({
                where: {
                    user: billerIDs,
                    client: 'biller',
                    type: Pocket.TYPE.PRIMARY,
                    isDefault: true
                },
                select: ['user', 'balance']
            })

            data.map(item => {
                item.balance = Number(pockets.find(i => i.user === item.id).balance.toString())
            })

            return res.ok({ data })
        } catch (err) {
            return res.serverError()
        }
    },

    fnUpdateAdvanceConfig: async (req, res) => {
        try {
            let { id, type, n } = req.body;
            if (!id || !type || ['internal', 'external'].indexOf(type) == -1) return res.invalidParams();
            if (type == 'internal' && !n) return res.invalidParams();

            let info = await Biller.findOne({ id });
            if (!info) return res.notFound();

            await Biller.updateOne({ id }).set({ accountType: { type, n: n && Number(n) || '' } });

            log.logFile('officer', 'fnUpdateAdvanceConfig', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Update Advance Config Biller +-  ',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer fnUpdateAdvanceConfig",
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
            log.logFile('BillerController', 'fnUpdateAdvanceConfig', 'ERROR', err.stack);
            return res.serverError();
        }
    }
};

