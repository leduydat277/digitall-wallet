/**
 * GLSettlementController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

const moment = require('moment');
const ReportGLController = require('./ReportGLController');

module.exports = {

    getServiceForGLSettlement: async (req, res) => {
        try {
            let services = await Service.find({ where: { transType: 'gl', status: 1 }, select: [...Service.PUBLIC_FIELDS, ...['actionParams']] });
            let srvId = [], accountCode = [];
            if (services.length) {
                services.forEach(i => srvId.push(i.id));

                let transDefs = await TransDefinition.find({ code: srvId });

                transDefs.forEach(item => {
                    try {
                        accountCode = [...accountCode, ...[item.glSteps[0].debit.target], ...[item.glSteps[item.glSteps.length - 1].credit.target]]
                    } catch (e) { }
                })

                let coaQuery = await ReportGLController.findReportGl_1({ body: { account: accountCode, currency: Config.data.LOCAL_CURRENCY.value } })
                if (coaQuery.err !== 200) {
                    return res.error(coaQuery);
                }
                services.forEach(srv => {
                    let transDef = transDefs.find(i => i.code == srv.id);
                    if (transDef) {
                        try {
                            if (!transDef.glSteps[0].debit) srv.from = {}
                            else srv.from = coaQuery.data.find(acc => acc.code == transDef.glSteps[0].debit.target)

                            if (!transDef.glSteps[transDef.glSteps.length - 1].credit) srv.to = {}
                            else srv.to = coaQuery.data.find(acc => acc.code == transDef.glSteps[transDef.glSteps.length - 1].credit.target)
                        } catch (e) { }
                    } else {
                        srv.from = {}
                        srv.to = {}
                    }
                })
            }
            return res.ok({ data: services });
        } catch (error) {
            log.logFile('GLSettlementController', 'getServiceForGLSettlement', error.stack);
            return res.serverError();
        }
    },

    findTransGLSettlement: async (req, res) => {
        return res.ok(await getListTransGLSettlement(req, res));
    },

    exportTransGLSettlement: async (req, res) => {
        let obj = await getListTransGLSettlement(req, res, 'export'), dt = [];

        obj.data.forEach((item, index) => {
            dt.push({
                no: index + 1,
                time: moment(item.createdAt).format('DD/MM/YYYY HH:mm'),
                status: item.status,
                createdBy: item.processedBy.name,
                amount: item.amount,
                remarks: item.message,
                biller: item.receiver.name
            })
        })

        let link = await exportFile.genFile({ data: dt }, constant.EXPORT_TEMP.GL_SETTLEMENT, constant.EXPORT_NAME.GL_SETTLEMENT);
        return res.ok(link);
    },

    getAccountInform: async (req, res) => {
        try {
            let { serviceId } = req.body, account = {}, data = {};
            if (!serviceId) return res.invalidParams()
            let service = await Service.findOne({ id: serviceId });
            if (!service) return res.notFound();

            let transDef = await TransDefinition.findOne({ code: serviceId });

            account = await Account.findOne(
                { where: { code: transDef.glSteps[0].debit.target, currency: Config.data.LOCAL_CURRENCY.value || 'USD' }, 
                select: ['code', 'name', 'balance'] }
            );
            data.from = account
            account = await Account.findOne(
                { where: { code: transDef.glSteps[transDef.glSteps.length - 1].credit.target, currency: Config.data.LOCAL_CURRENCY.value || 'USD' }, 
                select: ['code', 'name', 'balance'] }
            );
            data.to = account

            return res.ok({ data })
        } catch (error) {
            log.logFile('GLSettlementController', 'getAccountInform', error.stack);
            return res.serverError()
        }
    }
};

const getListTransGLSettlement = async (req, res, type = 'list') => {
    try {
        let { fromDate, toDate, skip, limit, status, createdBy, biller, refId } = req.body

        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;
        let db = Transaction.getDatastore().manager;
        let collection = db.collection(Transaction.tableName);

        let options = {}

        let services = await Service.find({ where: { transType: 'gl', status: 1 }, select: Service.PUBLIC_FIELDS });

        options.service = { $in: services.map(srv => srv.id) }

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
            options['processedBy.name'] = { '$regex': new RegExp(createdBy, 'i')  }
        }

        if (biller) {
            options['receiver.name'] = { '$regex': new RegExp(biller, 'i')  }
        }

        if (refId) {
            options.transRefId = { '$regex': new RegExp(refId, 'i')  }
        }

        let total = 0, data = [];
        if (type == 'export') {
            skip = 0, limit = 500;
            while (true) {
                let rs = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
                for (let item of rs) {
                    item.id = item._id.toString()
                    delete item._id
                }
                data = [...data, ...rs]
                skip += rs.length
                if (rs.length < limit) break;
            }
        } else {
            total = await collection.countDocuments(options)
            data = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }
        }

        return { data, total }
    } catch (error) {
        log.logFile('GLSettlementController', 'getListTransGLSettlement', error.stack);
        return res.serverError()
    }
}