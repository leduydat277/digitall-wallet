/**
 * ReportDayController
 *
 * @description :: Server-side logic for managing Reportdays
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

const moment = require('moment')

module.exports = {




    
    reportCustomer: async (req, res) => {
        let dataReq = validateData.validateFilterRequest("CUSTOMER_REPORT",req);
        let { startDate, endDate, start, limit } = dataReq;
        let result = []

        let skip = start || 0;
        let date = '';
        if (startDate) {
            endDate = endDate || new Date()
            date = {
                ">=": moment(startDate).startOf('day').format('YYYY-MM-DD'),
                "<=": moment(endDate).endOf('day').format('YYYY-MM-DD')
            }

        }
        let query = {
            date: date ? date : null,
            key: 'customer'
        }
        try {
            Object.keys(query).forEach(key => { (query[key] == null || query[key] == "") && delete query[key] })

            let offers = await OfferFactory.find({ role: 'customer' })
            let list = await ReportDay.find(query).sort('id DESC');
            let total = await ReportDay.count(query)

            let title = [];
            let temp = [];
            temp.push('no');
            title.push('No');
            title.push('Date');
            temp.push('date');
            offers.forEach(function (item, index) {
                title.push('Male - ' + item.name);
                title.push('Female - ' + item.name);
                temp.push({ male: item.id });
                temp.push({ female: item.id })
            })
            title.push('Total');
            temp.push('total');
            list.forEach(function (item, i) {
                let curr = [...temp];
                let ne = [];
                curr.forEach(function (it, j) {
                    if ((it.male && !item.value.male[it.male]) || (it.female && !item.value.female[it.female])) {
                        it = 0;
                    }

                    it = (it.male && item.value.male[it.male]) ? item.value.male[it.male] : it;
                    it = (it.female && item.value.female[it.female]) ? item.value.female[it.female] : it;
                    it = (it == 'date') ? moment(item.date).format('DD-MM-YYYY') : it;
                    it = (it == 'no') ? i + 1 : it;

                    it = (it == 'total' && item.total) ? item.total : it;
                    ne.push(it);
                })
                result.push(ne);

            })

            return res.ok({
                data: result,
                title: title,
                total: total ? total : 0
            })
        } catch (err) {
            return res.serverError();

        }


    },

    exportReportCustomer: async (req, res) => {
        let dataReq = validateData.validateFilterRequest("CUSTOMER_REPORT",req);
        let { startDate, endDate, start, limit } = dataReq;
        let result = []

        let skip = start || 0;
        let date = '';
        if (startDate) {
            endDate = endDate || new Date()
            date = {
                ">=": moment(startDate).startOf('day').format('YYYY-MM-DD'),
                "<=": moment(endDate).endOf('day').format('YYYY-MM-DD')
            }

        }
        let query = {
            date: date ? date : null,
            key: 'customer'
        }
        try {
            Object.keys(query).forEach(key => { (query[key] == null || query[key] == "") && delete query[key] })

            let offers = await OfferFactory.find({ role: 'customer' })
            let list = await ReportDay.find(query).sort('id DESC');
            let total = await ReportDay.count(query)

            let title = [];
            let temp = [];
            temp.push('no');
            title.push('No');
            title.push('Date');
            temp.push('date');
            offers.forEach(function (item, index) {
                title.push('Male - ' + item.name);
                title.push('Female - ' + item.name);
                temp.push({ male: item.id });
                temp.push({ female: item.id })
            })
            title.push('Total');
            temp.push('total');
            list.forEach(function (item, i) {
                let curr = [...temp];
                let ne = [];
                curr.forEach(function (it, j) {
                    if ((it.male && !item.value.male[it.male]) || (it.female && !item.value.female[it.female])) {
                        it = 0;
                    }

                    it = (it.male && item.value.male[it.male]) ? item.value.male[it.male] : it;
                    it = (it.female && item.value.female[it.female]) ? item.value.female[it.female] : it;
                    it = (it == 'date') ? moment(item.date).format('DD-MM-YYYY') : it;
                    it = (it == 'no') ? i + 1 : it;

                    it = (it == 'total' && item.total) ? item.total : it;
                    ne.push(it);
                })
                result.push({ item: ne });

            })

            let dt = await exportFile.genFile({ data: result, title: title }, constant.REPORT_TEMP.CUSTOMER, constant.REPORT_NAME.CUSTOMER);
            return res.ok(dt);
        } catch (err) {
            return res.serverError();

        }


    },
}

