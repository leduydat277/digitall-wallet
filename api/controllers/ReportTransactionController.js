/**
 * ReportTransactionController
 *
 * @description :: Server-side logic for managing Reporttransactions
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const moment = require('moment')

module.exports = {
    
    reportTransaction: async function (req, res) {
        let dataReq = validateData.validateFilterRequest("TRANSACTION_REPORT",req);
        let { startDate, endDate, serviceId, start, limit } = dataReq
        let date = '';
        if (startDate && endDate) {
            date = {
                ">=": new Date(moment(startDate).startOf('day').format()),
                "<=": new Date(moment(endDate).endOf('day').format())
            }
        }
        start = start || 0;
        let options = {
            where: {
                key: serviceId ? serviceId : null,
                date: date ? date : null,
            }
        }

        try {
            Object.keys(options.where).forEach(key => {
                (options.where[key] == null || options.where[key] == "") && delete options.where[key]
            })

            let services = await Service.find();
            let total = await ReportTransaction.count(options);
            options.skip = start
            options.limit = limit
            let trans = await ReportTransaction.find(options).sort('date desc');
            await trans.forEach(item => {

                let check = services.filter(el => el.id == item.key)[0];
                if (check) {
                    item.service = check.name;
                }

            })

            return res.ok({
                data: trans,
                total: total ? total : 0
            })


        } catch (err) {
            return res.serverError();

        }

    },

    exportReport: async function (req, res) {
        let dataReq = validateData.validateFilterRequest("TRANSACTION_REPORT",req);
        let { startDate, endDate, serviceId } = dataReq
        let date = '';
        if (startDate && endDate) {
            date = {
                ">=": new Date(moment(startDate).startOf('day').format()),
                "<=": new Date(moment(endDate).endOf('day').format())
            }

        }
        let query = {
            key: serviceId ? serviceId : null,
            date: date ? date : null

        }

        try {
            Object.keys(query).forEach(key => { (query[key] == null || query[key] == "") && delete query[key] })

            let services = await Service.find();
            let trans = await ReportTransaction.find(query).sort('date desc');
            await trans.forEach(function (item, i) {
                item.index = i + 1;
                let check = services.filter(el => el.id == item.key)[0];
                item.date = moment(new Date(item.date)).format('DD-MM-YYYY');
                if (check) {
                    item.service = check.name;
                }

            })
            let dt = await exportFile.genFile({ dt: trans }, constant.REPORT_TEMP.TRANSACTION_SUMMARY, constant.REPORT_NAME.TRANSACTION_SUMMARY);

            return res.ok(dt);


        } catch (err) {
            return res.serverError();
        }
    },
};

