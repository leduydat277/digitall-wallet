/**
 * BatchJobController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

module.exports = {


    findBatchJobs: async (req, res) => {
        try {
            let { skip, limit, name, desc, createdBy, fromDate, toDate, updatedBy } = req.body;
            let db = BatchJob.getDatastore().manager;
            let collection = db.collection(BatchJob.tableName);

            let query = {}
            if (name) query.name = { '$regex': new RegExp(name, 'i')}
            if (desc) query.desc = { '$regex': new RegExp(desc, 'i') }
            if (createdBy) query['createdBy.name'] = { '$regex': new RegExp(createdBy, 'i') }
            if (updatedBy) query['updatedBy.name'] = { '$regex': new RegExp(updatedBy, 'i') }
            if (fromDate) {
                toDate = toDate || new Date()
                query.createdAt = {
                    '$gte': common.getDateTimeFormat(fromDate, 'start'),
                    '$lte': common.getDateTimeFormat(toDate, 'end')
                }
            }

            let count = await collection.countDocuments(query)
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

    getAllBatchJobs: async (req, res) => {
        let { query = {} } = req.body;
        if (typeof query != 'object') return res.badRequest();
        let data = await BatchJob.find(query).select(['name', 'desc', 'actionOnFail', 'jobs', 'status']);
        return res.ok({ data });
    },

    detailBatchJobs: async (req, res) => {
        try {
            let { batchId } = req.body;
            if (!batchId) return res.invalidParams();

            let data = await BatchJob.findOne({ id: batchId });
            if (!data) return res.notFound();

            return res.ok({ data })
        } catch (error) {
            return res.serverError();
        }
    },

    findBatchHistory: async (req, res) => {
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

            let count = await BatchJobInst.count(query);
            query.skip = skip || 0
            query.limit = limit || constant.NUM_LIST_ITEM
            let data = await BatchJobInst.find(query).sort("id DESC");

            return res.ok({ count, data });
        } catch (error) {
            return res.serverError();
        }
    },

    batchHistoryDetail: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id) return res.invalidParams();

            let record = await BatchJobInst.findOne({ id });
            if (!record) return res.notFound();

            if (record.jobs && record.jobs.length) {
                let jobs = await JobInst.find({ batchId: id });
                record.jobs = jobs
            }

            return res.ok({ data: record })
        } catch (error) {
            return res.serverError();
        }
    },


    activeBatchJob: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id) return res.invalidParams();

            let record = await BatchJob.findOne({ id });
            if (!record) return res.notFound();

            await BatchJob.updateOne({ id }).set({ status: 1, statusChangedAt: new Date() });

            return res.ok();
        } catch (error) {
            return res.serverError();
        }
    },

    inactiveBatchJob: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id) return res.invalidParams();

            let record = await BatchJob.findOne({ id });
            if (!record) return res.notFound();

            await BatchJob.updateOne({ id }).set({ status: 0, statusChangedAt: new Date() });

            return res.ok();
        } catch (error) {
            return res.serverError();
        }
    }

};

