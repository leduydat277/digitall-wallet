/**
 * SettlementController
 *
 * @description :: Server-side logic for managing transactionhistories
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const moment = require('moment');

let self = module.exports = {

    /**
        * @author  Dev02
        * @function: List Transaction for Settlement ( Use for Settlement)
        * @creator  : Dev02: init function
    */
    listSettlement: async (req, res) => {
        try {
            let { fromDate, toDate, skip, limit, status, createdBy, biller, refId } = req.body

            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let db = Transaction.getDatastore().manager;
            let collection = db.collection(Transaction.tableName);

            let options = {}

            let config = await Config.find({ code: 'SERVICE' });
            if (!config || config.length == 0) {
                log.logFile('Settlement', 'findSettlement', 'error not config SERVICE');
                return res.serverError()
            }
            if (!config[0].subConfigs.SETTLEMENT_AGENT_ID.value) return res.badRequest()

            options.service = config[0].subConfigs.SETTLEMENT_AGENT_ID.value

            if (status) {
                options.status = status
            }
            if (fromDate && toDate) {
                options.createdAt = {
                    "$gte": common.getDateTimeFormat(fromDate, 'start'),
                    "$lte": common.getDateTimeFormat(toDate, 'end')
                }
            }

            if (createdBy) {
                options['processedBy.name'] = { '$regex': new RegExp(createdBy, 'i') }
            }

            if (biller) {
                options['receiver.name'] = { '$regex': new RegExp(biller, 'i') }
            }

            if (refId) {
                options.transRefId = { '$regex': new RegExp(refId, 'i')  }
            }

            let total = await collection.countDocuments(options)
            let data = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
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
        * @function: Find Transaction for Settlement ( Use for Settlement)
        * @creator  : Dev02: init function
    */
    findSettlement: async (req, res) => {
        let obj = await self.listSettlement(req, res);
        return res.ok({ data: obj.data, total: obj.total })
    },

    /**
        * @author  Dev02
        * @function: Export Settlement ( Use for Settlement)
        * @creator  : Dev02: init function
    */
    exportSettlement: async (req, res) => {
        try {
            req.body.limit = -1
            let obj = await self.listSettlement(req, res);
            let data = obj.data
            let dt = []
            let no = 1
            data.forEach(item => {
                dt.push({
                    no: no++,
                    time: new Date(item.createdAt).toLocaleDateString(),
                    status: item.status,
                    createdBy: item.processedBy.name,
                    amount: item.amount,
                    remarks: item.message,
                    biller: item.sender.name
                })
            })

            let link = await exportFile.genFile({ data: dt }, constant.EXPORT_TEMP.SETTLEMENT, constant.EXPORT_NAME.SETTLEMENT);
            return res.ok(link)
        } catch (err) {
            return res.serverError({ message: err.message })
        }
    }

}