/**
 * RunnerController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

const moment = require('moment');

module.exports = {
    /**
     * create pending job => need to be activated
     * @param req
     * @param res
     * @returns {Promise<*>}
     */
    createRunner: async (req, res) => {
        //let {name, desc, type, schedule, batches} = req.body;
        let { user, client } = req.info;
        try {
            delete req.body.status;//just allow creating as pending
            let rs = Runner.validateInput(req.body, true);
            if (rs.err != 0) {
                return res.error(rs);
            }

            let data = rs.metadata;

            let isExist = await Runner.find({ name: data.name.trim() }).limit(1);
            if (isExist.length) return res.error(respCode.get(res, respCode.RUNNER_EXISTED));

            Object.keys(data).forEach(key => { (data[key] == null || data[key] == undefined) && delete data[key] });
            data.createdBy = {
                id: user.id, name: user.name, roles: user.roles, client: client.code
            }
            let result = await Runner.create(data);
            return res.ok({ data: result.id });
        } catch (e) {
            sails.log(e);
            return res.serverError();
        }
    },

    /**
     * create pending batch => need to be activated
     * @param req
     * @param res
     * @returns {Promise<*>}
     */
    createBatch: async (req, res) => {
        let { user, client } = req.info;
        try {
            let rs = BatchJob.validateInput(req.body, true);
            if (rs.err != 0) {
                return res.error(rs);
            }

            let data = rs.metadata;

            let isExist = await BatchJob.find({ name: data.name.trim() }).limit(1);
            if (isExist.length) return res.error(respCode.get(res, respCode.BATCH_EXISTED));

            Object.keys(data).forEach(key => { (data[key] == null || data[key] == undefined) && delete data[key] });
            data.createdBy = {
                id: user.id, name: user.name, roles: user.roles, client: client.code
            }

            let result = await BatchJob.create(data);
            res.ok({ data: result.id });
        } catch (e) {
            sails.log(e);
            return res.serverError();
        }

    },

    /**
     * create pending job => need to be activated
     * @param req
     * @param res
     * @returns {Promise<*>}
     */
    createJob: async (req, res) => {
        let { user, client } = req.info;
        try {
            let rs = Job.validateInput(req.body, true);
            if (rs.err != 0) {
                return res.error(rs);
            }

            let data = rs.metadata;

            let isExist = await Job.find({ name: data.name.trim() }).limit(1);
            if (isExist.length) return res.error(respCode.get(res, respCode.JOB_EXISTED));

            Object.keys(data).forEach(key => { (data[key] == null || data[key] == undefined) && delete data[key] });
            data.createdBy = {
                id: user.id, name: user.name, roles: user.roles, client: client.code
            }

            let result = await Job.create(data);
            res.ok({ data: result.id });
        } catch (e) {
            sails.log(e);
            return res.serverError();
        }
    },

    updateJob: async (req, res) => {
        let { id } = req.body;
        let { user, client } = req.info;
        try {
            if (!id) {
                return res.invalidParams();
            }

            let job = await Job.findOne({ id: id });
            if (!job) {
                return res.notFound();
            }

            let rs = Job.validateInput(req.body, true);
            if (rs.err != 0) {
                return res.error(rs);
            }
            let data = rs.metadata;

            let isExist = await Job.find({ id: { '!=': id }, name: data.name.trim() }).limit(1);
            if (isExist.length) return res.error(respCode.get(res, respCode.JOB_EXISTED));

            Object.keys(data).forEach(key => { (data[key] == null || data[key] == undefined) && delete data[key] });
            data.updatedBy = {
                id: user.id, name: user.name, roles: user.roles, client: client.code
            };

            if (job.status != data.status) {
                data.statusChangedAt = new Date();
            }

            await Job.updateOne({ id: id }, data);
            res.ok();
        } catch (e) {
            sails.log(e);
            return res.serverError();
        }
    },

    updateBatch: async (req, res) => {
        let { id } = req.body;
        let { user, client } = req.info;
        try {
            if (!id) {
                return res.invalidParams();
            }

            let batch = await BatchJob.findOne({ id: id });
            if (!batch) {
                return res.notFound();
            }

            let rs = BatchJob.validateInput(req.body, true);
            if (rs.err != 0) {
                return res.error(rs);
            }

            let data = rs.metadata;

            let isExist = await BatchJob.find({ id: { '!=': id }, name: data.name.trim() }).limit(1);
            if (isExist.length) return res.error(respCode.get(res, respCode.BATCH_EXISTED));

            Object.keys(data).forEach(key => { (data[key] == null || data[key] == undefined) && delete data[key] });
            data.updatedBy = {
                id: user.id, name: user.name, roles: user.roles, client: client.code
            };

            if (batch.status != data.status) {
                data.statusChangedAt = new Date();
            }

            await BatchJob.updateOne({ id: id }, data);
            res.ok();
        } catch (e) {
            sails.log(e);
            return res.serverError();
        }
    },

    updateRunner: async (req, res) => {
        let { id } = req.body;
        let { user, client } = req.info;
        try {
            if (!id) {
                return res.invalidParams();
            }

            let runner = await Runner.findOne({ id: id });
            if (!runner) {
                return res.notFound();
            }

            let rs = Runner.validateInput(req.body, true);
            if (rs.err != 0) {
                return res.error(rs);
            }

            let data = rs.metadata;

            let isExist = await Runner.find({ id: { '!=': id }, name: data.name.trim() }).limit(1);
            if (isExist.length) return res.error(respCode.get(res, respCode.RUNNER_EXISTED));

            Object.keys(data).forEach(key => { (data[key] == null || data[key] == undefined) && delete data[key] });
            data.updatedBy = {
                id: user.id, name: user.name, roles: user.roles, client: client.code
            };

            if (runner.status != data.status) {
                data.statusChangedAt = new Date();
            }

            await Runner.updateOne({ id: id }, data);

            // let event = {
            //     className: 'runner',
            //     cronjobFunc: 'checkAndScheduleRunner',
            //     metadata: { id: id }
            // }

            // eventStream.publishEvent(eventStream.EVENT_TYPE.SEQUENCE, event);
            res.ok();
        } catch (e) {
            sails.log(e);
            return res.serverError();
        }
    },

    retryRunner: async (req, res) => {
        let { id } = req.body;

        if (!id) {
            return req.invalidParams();
        }

        let runnerInst = null;
        try {
            runnerInst = await RunnerInst.findOne({ id: id });
        } catch (e) {
            return res.badRequest();
        }

        if (!runnerInst) {
            return res.notFound();
        }

        // only runner failed or inProgress more than 6h can be retried
        if (runnerInst.status != 'failed' && (runnerInst.status != 'inProgress' || moment().diff(moment(runnerInst.createdAt, 'seconds')) < 6 * 60 * 60)) {
            return res.error(respCode.CAN_NOT_RETRY);
        }

        await RunnerInst.retry(runnerInst);

        return res.ok();
    },

    retryBatch: async (req, res) => {
        let { id } = req.body;

        if (!id) {
            return req.invalidParams();
        }

        let batchInst = null;
        try {
            batchInst = await BatchJobInst.findOne({ id: id });
        } catch (e) {
            return res.badRequest();
        }

        if (!batchInst) {
            return res.notFound();
        }

        // only runner failed or inProgress more than 6h can be retried
        if (batchInst.status != 'failed' && (batchInst.status != 'inProgress' || moment().diff(moment(batchInst.createdAt, 'seconds')) < 6 * 60 * 60)) {
            return res.error(respCode.CAN_NOT_RETRY);
        }

        await BatchJobInst.retry(batchInst);

        return res.ok();
    },

    retryJob: async (req, res) => {
        let { id } = req.body;

        if (!id) {
            return req.invalidParams();
        }

        let jobInst = null;
        try {
            jobInst = await JobInst.findOne({ id: id });
        } catch (e) {
            return res.badRequest();
        }

        if (!jobInst) {
            return res.notFound();
        }

        // only runner failed or inProgress more than 30 can be retried
        if (jobInst.status != 'failed' && (jobInst.status != 'inProgress' || moment().diff(moment(jobInst.createdAt, 'seconds')) < 30 * 60)) {
            return res.error(respCode.CAN_NOT_RETRY);
        }

        await JobInst.retry(jobInst);

        return res.ok();
    },

    findRunners: async (req, res) => {
        try {
            let { skip, limit, name, type, status } = req.body;
            let db = Runner.getDatastore().manager;
            let collection = db.collection(Runner.tableName);
            let query = {}

            if (name) query.name = { '$regex': new RegExp(name, 'i') }
            if (type) query.type = type
            if (status) query.status = status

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

    findRunnerHistory: async (req, res) => {
        try {
            let { skip, limit, name, desc, status, type, fromDate, toDate } = req.body;
            let query = { where: {} }

            if (name) query.where.name = { 'contains': name }
            if (desc) query.where.desc = { 'contains': desc }
            if (status) query.where.status = status
            if (type) query.where.type = type
            if (fromDate) {
                toDate = toDate || new Date();
                query.where.createdAt = {
                    '>=': common.getDateTimeFormat(fromDate, 'start'),
                    '<=': common.getDateTimeFormat(toDate, 'end')
                }
            }

            let count = await RunnerInst.count(query);
            query.skip = skip || 0
            query.limit = limit || constant.NUM_LIST_ITEM
            let data = await RunnerInst.find(query).sort("id DESC");

            return res.ok({ count, data });
        } catch (error) {
            return res.serverError();
        }
    },

    runnerHistoryDetail: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id) return res.invalidParams();

            let record = await RunnerInst.findOne({ id });
            if (!record) return res.notFound();

            if (record.batches && record.batches.length) {
                let batchHistories = await BatchJobInst.find({ runnerId: id });
                record.batchHistories = batchHistories
            }

            return res.ok({ data: record });
        } catch (error) {
            return res.serverError();
        }
    },

    activeRunner: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id) return res.invalidParams();

            let runner = await Runner.findOne({ id });
            if (!runner) return res.notFound();

            await Runner.updateOne({ id }).set({ status: 1, statusChangedAt: new Date() });

            let event = {
                className: 'runner',
                funcName: 'checkAndScheduleRunner',
                metadata: { id: id }
            }

            eventStream.publishEvent(eventStream.EVENT_TYPE.SEQUENCE, event);

            return res.ok();
        } catch (error) {
            return res.serverError();
        }
    },

    inactiveRunner: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id) return res.invalidParams();

            let runner = await Runner.findOne({ id });
            if (!runner) return res.notFound();

            await Runner.updateOne({ id }).set({ status: 0, statusChangedAt: new Date() });

            let event = {
                className: 'runner',
                funcName: 'checkAndScheduleRunner',
                metadata: { id: id }
            }

            eventStream.publishEvent(eventStream.EVENT_TYPE.SEQUENCE, event);

            return res.ok();
        } catch (error) {
            return res.serverError();
        }
    }
};

