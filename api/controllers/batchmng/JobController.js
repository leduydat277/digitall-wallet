/**
 * JobController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

module.exports = {

    findJobs: async (req, res) => {
        try {
            let { skip, limit, name, className, funcName, fromDate, toDate } = req.body;
            let db = Job.getDatastore().manager;
            let collection = db.collection(Job.tableName);

            let query = {}

            if (name) query.name = { '$regex': new RegExp(name, 'i') }
            if (className) query.className = { '$regex': new RegExp(className, 'i') }
            if (funcName) query.funcName = { '$regex': new RegExp(funcName, 'i')}
            if (fromDate) {
                toDate = toDate || new Date()
                query.createdAt = {
                    '$gte': common.getDateTimeFormat(fromDate, 'start'),
                    '$lte': common.getDateTimeFormat(toDate, 'end')
                }
            }

            let count = await collection.countDocuments(query);
            skip = skip || 0
            limit = limit || constant.NUM_LIST_ITEM
            let data = await collection.find(query).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }

            return res.ok({ count, data });
        } catch (error) {
            return res.serverError();
        }
    },

    getAllJobs: async (req, res) => {
        let { query = {} } = req.body;
        if (typeof query != 'object') return res.badRequest();
        let data = await Job.find(query).select(['name', 'className', 'funcName', 'metadata', 'status']);
        return res.ok({ data });
    },

    findJobHistory: async (req, res) => {
        try {
            let { skip, limit, name, desc, status, fromDate, toDate } = req.body;
            let query = { where: {} }

            if (name) query.where.name = { 'contains': name }
            if (desc) query.where.desc = { 'contains': desc }
            if (status) query.where.status = status
            if (fromDate) {
                toDate = toDate || new Date();
                query.where.createdAt = {
                    '>=': common.getDateTimeFormat(fromDate, 'start'),
                    '<=': common.getDateTimeFormat(toDate, 'end')
                }
            }

            let count = await JobInst.count(query);
            query.skip = skip || 0
            query.limit = limit || constant.NUM_LIST_ITEM
            let data = await JobInst.find(query).sort("id DESC");

            return res.ok({ count, data });
        } catch (error) {
            return res.serverError();
        }
    },

    activeJob: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id) return res.invalidParams();

            let record = await Job.findOne({ id });
            if (!record) return res.notFound();

            await Job.updateOne({ id }).set({ status: 1, statusChangedAt: new Date() });

            return res.ok();
        } catch (error) {
            return res.serverError();
        }
    },

    inactiveJob: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id) return res.invalidParams();

            let record = await Job.findOne({ id });
            if (!record) return res.notFound();

            await Job.updateOne({ id }).set({ status: 0, statusChangedAt: new Date() });

            return res.ok();
        } catch (error) {
            return res.serverError();
        }
    }
};

