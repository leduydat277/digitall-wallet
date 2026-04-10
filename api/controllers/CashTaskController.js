/**
 * CashTaskController
 *
 * @description :: Server-side logic for managing Cashins
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

const moment = require('moment')
module.exports = {

    createCashTask: (req, res) => {

    },

    //Dev02 ADD
     
    findCashTasks: async (req, res) => {
        let { skip, limit, status, fromDate, toDate, createdBy, agent, batchStatus } = req.body;

        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;

        let options = {
            where: {

            }
        }
        if (status) {
            options.where.status = { 'like': '%' + status + '%' }
        }
        if (fromDate) {
            let sDate = moment(fromDate).format('YYYY-MM-DD 00:00:00')
            let eDate = moment(toDate).format('YYYY-MM-DD 23:59:00')
            options.where.createdAt = { ">=": sDate, "<=": eDate }
        }
        if (createdBy) {
            options.where['createdBy.name'] = { 'like': '%' + createdBy + '%' }
        }
        if (agent) {
            options.where['user.name'] = { 'like': '%' + agent + '%' }
        }
        if (batchStatus) {
            options.where.batchStatus = { 'like': '%' + batchStatus + '%' }
        }

        let total = await CashTask.count(options)
        options.skip = skip
        options.limit = limit
        let result = await CashTask.find(options)
        res.ok({ data: result, total: total })


    }

};

