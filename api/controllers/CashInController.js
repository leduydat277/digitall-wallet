/**
 * CashInController
 *
 * @description :: Server-side logic for managing transactionhistories
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const moment = require('moment');

let self = module.exports = {

    /**
        * @author  Dev02
        * @function: Find Transaction for Cash-in ( Use for Cash-in)
        * @creator  : Dev02: init function
    */
    findCashIn: async (req, res) => {
        let obj = await self.listCashIn(req, res)
        return res.ok({ data: obj.data, total: obj.total })
    },

    listCashIn: async (req, res) => {
        try {
            let { fromDate, toDate, skip, limit, status, createdBy, name, phone } = req.body

            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let db = Transaction.getDatastore().manager;
            let collection = db.collection(Transaction.tableName);
            let options = {}

            let config = await Config.find({ code: 'SERVICE' });
            if (!config || config.length == 0) {
                log.logFile('CashInController', 'findCashIn', 'error not config SERVICE');
                return res.serverError()
            }
            if (!config[0].subConfigs.CASHIN_AGENT_ID.value) return res.badRequest()

            options.service = config[0].subConfigs.CASHIN_AGENT_ID.value


            if (status) {
                options.status = status
            }
            if (fromDate) {
                options.createdAt = {
                    "$gte": new Date(moment(fromDate).startOf('day').format()),
                    "$lte": toDate ? new Date(moment(toDate).endOf('day').format()) : new Date(moment(new Date()).endOf('day').format())
                }
            }

            if (createdBy) {
                options['processedBy.name'] = { $regex: new RegExp(createdBy, 'i') }
            }

            if (name) {
                options['receiver.name'] = { $regex: new RegExp(name, 'i') }
            }

            if (phone) {
                options['receiver.phone'] = { $regex: new RegExp(phone, 'i')  }
            }

            let total = await collection.countDocuments(options)
            let selected = {}
            for (let item of Transaction.AGENT_FIELDS) {
                selected[item] = 1
            }
            let data = await collection.find(options).project(selected).skip(skip).limit(limit).sort({ createdAt: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }

            return { data, total }
        } catch (err) {
            return res.serverError({ message: err.message });
        }
    },

    /**
        * @author  Dev02
        * @function: Export Cash-In ( Use for Cash-in)
        * @creator  : Dev02: init function
    */
    exportCashIn: async (req, res) => {
        try {
            req.body.limit = -1
            let obj = await self.listCashIn(req, res)
            let data = obj.data
            let dt = [],
                no = 1;
            data.forEach(item => {
                dt.push({
                    no: no++,
                    time: new Date(item.createdAt).toLocaleDateString(),
                    code: item.code,
                    status: item.status,
                    phone: item.receiver.phone,
                    name: item.receiver.name,
                    createdBy: item.processedBy.name,
                    amount: item.amount,
                    credit: item.fees.creditFee,
                    debit: item.fees.debitFee,
                    totalAmount: item.origAmount,
                    remarks: item.message
                })
            })

            let link = await exportFile.genFile({ data: dt }, constant.EXPORT_TEMP.CASHIN_AGENT, constant.EXPORT_NAME.CASHIN_AGENT);
            return res.ok(link)
        } catch (err) {
            return res.serverError()
        }
    },

    getServiceOperatorCashInToCorporate: async (req, res) => {
        try {
            let serviceId = '';
            if (!Config.data || !Config.data.SERVICE) {
                let result = await Config.findOne({ code: 'SERVICE' });
                serviceId = ((result.subConfigs || {}).OPERATOR_CASHIN_TO_CORPORATE || {}).value
            } else {
                serviceId = ((Config.data.SERVICE.subConfigs || {}).OPERATOR_CASHIN_TO_CORPORATE || {}).value
            }
            return res.ok({ data: serviceId });

        } catch (err) {
            log.logFile('CashInController', 'getServiceOperatorCashInToCorporate', 'err---', err.stack);
            return res.serverError();
        }
    },

    findTxnOprtCashInToCorporate: async (req, res) => {
        try {
            let { fromDate, toDate, skip, limit, status, createdBy, name, phone } = req.body

            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;

            let db = Transaction.getDatastore().manager;
            let collection = db.collection(Transaction.tableName);
            let options = {}
            options.service = ((Config.data.SERVICE.subConfigs || {}).OPERATOR_CASHIN_TO_CORPORATE || {}).value
            if (!options.service) return res.invalidParams();


            if (status) {
                options.status = status
            }
            if (fromDate) {
                options.createdAt = {
                    "$gte": new Date(moment(fromDate).startOf('day').format()),
                    "$lte": toDate ? new Date(moment(toDate).endOf('day').format()) : new Date(moment(new Date()).endOf('day').format())
                }
            }

            if (createdBy) {
                options['processedBy.name'] = { '$regex': new RegExp(createdBy, 'i') }
            }

            if (name) {
                options['receiver.name'] = { '$regex': new RegExp(name, 'i') }
            }

            if (phone) {
                options['receiver.phone'] = { '$regex': new RegExp(phone, 'i') }
            }

            let total = await collection.countDocuments(options)
            let selected = {}
            for (let item of Transaction.PUBLIC_FIELDS) {
                selected[item] = 1
            }
            let data = await collection.find(options).project(selected).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }

            return res.ok({ data, total })
        } catch (err) {
            return res.serverError();
        }
    }

}