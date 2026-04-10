/**
 * AggregatorController
 *
 * @description :: Server-side logic for managing aggregators
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
let moment = require('moment');
let self = module.exports = {
    findAggregatorMember: async (req, res) => {
        let { aggregatorId, ownMemberClient } = req.body;
        if (!aggregatorId || ['merchant', 'agent', 'biller', 'customer'].indexOf(ownMemberClient) == -1)
            return res.invalidParams();

        //find aggregator
        let aggregator = await Aggregator.findOne({ id: aggregatorId });
        if (!aggregator)
            return res.notFound();
        //find aggregator pocket
        let aggregatorPocket = await Pocket.findOne({ user: aggregatorId, client: 'aggregator', status: 'active' });

        if (!aggregatorPocket)
            return res.error();

        //find aggregator's members
        let members = await sails.models[ownMemberClient].find({ ownerAggregator: aggregatorId });
        let memberIds = [];
        //find aggregator's member pockets
        members.forEach(m => { memberIds.push(m.id) });
        let memberPockets = await Pocket.find({ user: memberIds, client: ownMemberClient, status: 'active' });

        //map aggregator, member balance
        aggregator.balance = Number(aggregatorPocket.balance.toString());
        let result = { aggregator, members: [] };
        members.forEach(m => {
            let mPocket = memberPockets.filters(p => p.user === m.id);
            m.balance = mPocket.length ? Number(mPocket[0].balance.toString()) : 0
            result.members.push(m);
        })

        return res.ok({ data: result });
    },

    /**
     * @author Dev02
     * @createdAt 25/06/2020
     */
    listAggregator: async (req, res) => {
        try {
            let { skip, limit, name, code, status } = req.body;
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let db = Aggregator.getDatastore().manager;
            let collection = db.collection(Aggregator.tableName);

            let query = {}

            if (status) query.status = status

            if (name) {
                const regexName = new RegExp(name, 'i')
                query.name = { '$regex': regexName }
            }

            if (code) {
                const regexCode = new RegExp(code, 'i')
                query.code = { '$regex': regexCode }
            }

            let total = await collection.countDocuments(query);
            let data = await collection.find(query).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }
            for (let item of data) {
                if (item.bankAccount && item.settlement == 'postpaid') {
                    item.bankAccount = crypto.decrypt(item.bankAccount)
                }
            }

            return { total, data };
        } catch (err) {
            log.logFile('AggregatorController', 'listAggregator', err.stack)
            return res.serverError()
        }
    },

    findAggregator: async (req, res) => {
        let result = await self.listAggregator(req, res)
        return res.ok({ total: result.total, data: result.data })
    },

    createAggregator: async (req, res) => {
        try {
            let { name, phone, settlement, bank_account, bank_name } = req.body;
            let { user } = req.info;
            if (!name || !phone || !settlement || ['prepaid', 'postpaid'].indexOf(settlement) < 0) return res.invalidParams();

            if (settlement === 'postpaid' && (!bank_name || !bank_account)) return res.invalidParams();

            let checkName = await Aggregator.find({ name }).limit(1)
            if (checkName && checkName.length > 0) return res.serverError({ message: sails.__('Name is already used.') })

            if (phone) {
                let checkPhone = await Aggregator.find({ phone }).limit(1)
                if (checkPhone && checkPhone.length > 0) return res.serverError({ message: sails.__('Phone is already used.') })
            }

            let options = {
                code: common.createCode('aggregator', 16),
                name, phone,
                settlement,
                createdBy: { id: user.id, name: user.name, roles: user.roles }
            }
            if (bank_name) options.bankName = bank_name
            if (bank_account) options.bankAccount = crypto.encrypt(bank_account)

            Object.keys(options).forEach(k => (!options[k] || options[k] === null) && delete options[k]);

            let created = await Aggregator.create(options);
            created.client = 'aggregator';
            pubsub.publish('USER_CREATED', { user: created });

            return res.ok();
        } catch (err) {
            log.logFile('AggregatorController', 'createAggregator', err.stack)
            return res.serverError()
        }
    },

    updateAggregator: async (req, res) => {
        try {
            let { id, name, phone, settlement, bank_account, bank_name } = req.body;
            let { user } = req.info;
            if (!id || !name || !phone || !settlement || ['prepaid', 'postpaid'].indexOf(settlement) < 0) return res.invalidParams();

            if (settlement === 'postpaid' && (!bank_name || !bank_account)) return res.invalidParams();

            let checkName = await Aggregator.find({ id: { '!=': id }, name }).limit(1)
            if (checkName && checkName.length > 0) return res.serverError({ message: sails.__('Name is already used.') })

            if (phone) {
                let checkPhone = await Aggregator.find({ id: { '!=': id }, phone }).limit(1)
                if (checkPhone && checkPhone.length > 0) return res.serverError({ message: sails.__('Phone is already used.') })
            }

            let options = {
                name, phone, settlement,
                updatedBy: { id: user.id, name: user.name, roles: user.roles }
            }
            if (bank_name) options.bankName = bank_name
            if (bank_account) options.bankAccount = crypto.encrypt(bank_account)

            Object.keys(options).forEach(k => (!options[k] || options[k] === null) && delete options[k]);

            await Aggregator.updateOne({ id }, options);

            return res.ok();
        } catch (err) {
            log.logFile('AggregatorController', 'updateAggregator', err.stack)
            return res.serverError()
        }
    },

    deleteAggregator: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id) return res.invalidParams();

            let info = await Aggregator.findOne({ id })
            if (!info) return res.notFound();

            let pocket = await Pocket.findOne({ user: id, client: 'aggregator', isDefault: true, type: Pocket.TYPE.PRIMARY })
            if (!pocket) return res.notFound();

            await Aggregator.destroy({ id });
            await Pocket.destroy({ user: id, client: 'aggregator' });

            return res.ok()
        } catch (err) {
            log.logFile('AggregatorController', 'deleteAggregator', err.stack)
            return res.serverError()
        }
    },

    activeAggregator: async (req, res) => {
        try {
            let { id } = req.body;
            let { user } = req.info;
            if (!id) return res.invalidParams();

            let info = await Aggregator.findOne({ id })
            if (!info) return res.notFound();

            await Aggregator.update({ id }, {
                status: constant.STATUS.ACTIVE,
                statusChangedAt: new Date(),
                activatedBy: { id: user.id, name: user.name, roles: user.roles }
            });

            return res.ok()
        } catch (err) {
            log.logFile('AggregatorController', 'activeAggregator', err.stack)
            return res.serverError()
        }
    },

    lockAggregator: async (req, res) => {
        try {
            let { id } = req.body;
            let { user } = req.info;
            if (!id) return res.invalidParams();

            let info = await Aggregator.findOne({ id })
            if (!info) return res.notFound();

            await Aggregator.update({ id }, {
                status: constant.STATUS.INACTIVE,
                statusChangedAt: new Date(),
                lockedBy: { id: user.id, name: user.name, roles: user.roles }
            });

            return res.ok()
        } catch (err) {
            log.logFile('AggregatorController', 'lockAggregator', err.stack)
            return res.serverError()
        }
    },

    exportAggregator: async (req, res) => {
        try {
            req.body.limit = -1;
            let result = await self.listAggregator(req, res)

            if (!result.data || result.data.length === 0) return res.serverError({ message: sails.__('No data to export!') })

            result.data.map((item, index) => {
                item.no = index + 1
                item.createdAt = moment(item.createdAt).format('YYYY-MM-DD HH:mm:ss')
            })

            let dt = await exportFile.genFile({ data: result.data }, constant.EXPORT_TEMP.AGGREGATOR, constant.EXPORT_NAME.AGGREGATOR);
            return res.ok(dt);
        } catch (err) {
            log.logFile('AggregatorController', 'exportAggregator', err.stack)
            return res.serverError()
        }
    },

    ownerAggregatorBiller: async (req, res) => {
        try {
            let { aggregatorId, skip, limit, name, code, status, type } = req.body;
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            if (!aggregatorId) return res.invalidParams();

            let query = {
                where: {
                    ownerAggregator: aggregatorId
                }
            }

            if (name) query.where.name = { contains: name }
            if (code) query.where.billerCode = { contains: code }
            if (status) query.where.status = status
            if (type) query.where.type = type

            let total = await Biller.count(query);
            let data = await Biller.find(query).skip(skip).limit(limit);

            return res.ok({ total, data });
        } catch (err) {
            log.logFile('AggregatorController', 'ownerAggregatorBiller', err.stack)
            return res.serverError()
        }
    },

    referrerAggregatorBiller: async (req, res) => {
        try {
            let { aggregatorId, skip, limit, name, code, status, type } = req.body;
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            if (!aggregatorId) return res.invalidParams();

            let query = {
                where: {
                    referrerAggregator: aggregatorId
                }
            }

            if (name) query.where.name = { contains: name }
            if (code) query.where.code = { contains: code }
            if (status) query.where.status = status
            if (type) query.where.type = type

            let total = await Biller.count(query);
            let data = await Biller.find(query).skip(skip).limit(limit);

            return res.ok({ total, data });
        } catch (err) {
            log.logFile('AggregatorController', 'referrerAggregatorBiller', err.stack)
            return res.serverError()
        }
    },


    /**** For Admin
    * @author  Dev02
    * @function: searchAggregator
    * @creator  : Dev02: init function (26/06/2020)
    * @editor1 : Dev02: edit check balance
    */
    searchAggregator: async (req, res) => {
        try {
            let { search } = req.body, idAggregators = [];
            let query = {
                where: {
                    status: constant.STATUS.ACTIVE
                },
                select: ['id', 'name', 'code', 'phone', 'settlement']
            };

            if (search)
                query.where.or = [
                    { name: { 'contains': search } },
                    { code: { 'contains': search } },
                    { phone: { 'contains': search } },
                    { id: search }
                ]

            let data = await Aggregator.find(query)

            if (data && data.length) {
                data.map(i => idAggregators.push(i.id))

                let pockets = await Pocket.find({
                    where: {
                        user: idAggregators, client: 'aggregator',
                        isDefault: true, type: Pocket.TYPE.PRIMARY
                    }, select: ['balance', 'user']
                })

                data.map(item => {
                    let itemPocket = pockets.find(i => i.user === item.id);
                    item.balance = itemPocket ? Number(itemPocket.balance.toString()) : 0
                })
            }

            return res.ok({ data });
        } catch (err) {
            log.logFile('AggregatorController', 'searchAggregator', err.stack)
            return res.serverError()
        }
    },



    /**** For Admin
    * @author  Dev02
    * @function: aggregatorBillerBalance
    * @creator  : Dev02: init function (09/07/2020)
    */
    aggregatorBillerBalance: async (req, res) => {
        try {
            let { search } = req.body, idAggregators = [], idBillers = [];
            let query = {
                where: {},
                select: ['code', 'name', 'phone', 'status']
            }

            let aggregators = await Aggregator.find(query)
            aggregators.map(i => idAggregators.push(i.id))

            let billers = await Biller.find({
                where: { ownerAggregator: idAggregators },
                select: ['name', 'billerCode', 'phone', 'status', 'ownerAggregator']
            })
            billers.map(i => idBillers.push(i.id))

            let pocketAggregator = await Pocket.find({ where: { user: idAggregators, client: 'aggregator' }, select: ['user', 'balance'] })
            let pocketBiller = await Pocket.find({ where: { user: idBillers, client: 'biller' }, select: ['user', 'balance'] })

            billers.map(item => {
                item.pocket = pocketBiller.find(i => i.user === item.id);
                if(item.pocket)
                    item.pocket.balance = Number(item.pocket.balance.toString())
                item.type = 'Biller'
            })

            aggregators.map(item => {
                item.child = billers.filter(i => i.ownerAggregator === item.id)
                item.pocket = pocketAggregator.find(i => i.user === item.id)
                if(item.pocket)
                    item.pocket.balance = Number(item.pocket.balance.toString())
                item.type = 'Aggregator'
            })
            aggregators.map(item => {
                item.child.map(i => { i.parent = item.name })
            })

            return res.ok({ data: aggregators })
        } catch (err) {
            log.logFile('AggregatorController', 'aggregatorBillerBalance', err.stack)
            return res.serverError()
        }
    },

    fnUpdateAdvanceConfig: async (req, res) => {
        try {
            let { id, type, n } = req.body;
            if (!id || !type || ['internal', 'external'].indexOf(type) == -1) return res.invalidParams();
            if (type == 'internal' && !n) return res.invalidParams();

            let info = await Aggregator.findOne({ id });
            if (!info) return res.notFound();

            await Aggregator.updateOne({ id }).set({ accountType: { type, n: n && Number(n) || '' } });

            return res.ok();
        } catch (error) {
            log.logFile('AggregatorController', 'fnUpdateAdvanceConfig', 'ERROR', err.stack);
            return res.serverError();
        }
    }
};

