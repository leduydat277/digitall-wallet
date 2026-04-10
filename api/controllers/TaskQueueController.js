/**
 * TaskQueueController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */
let moment = require('moment')
let self = module.exports = {
    listTaskQueue: async function (req, res) {
        let { start, number, search } = req.body
        if (start == null || !number) {
            return res.invalidParams()
        }
        try {
            let db = TaskQueue.getDatastore().manager;
            let collection = db.collection(TaskQueue.tableName);
            let options = {
                type: TaskQueue.TYPE.FILE,
            }

            if (search && search.fileName) {
                options['meta.fileName'] = {'$regex': new RegExp(search.fileName, 'i') }
            }

            if (search && search.createdBy) {
                options['createdBy.name'] = {'$regex': new RegExp(search.createdBy, 'i') }
            }

            if (search && search.status) {
                options.status = search.status.name
            }
            if (search && search.type) {
                options.uploadFor = search.type.name
            }
            if (search && search.startDate && search.endDate) {
                let sDate = common.getDateTimeFormat(search.startDate)
                let eDate = common.getDateTimeFormat(search.endDate)
                options.createdAt = { "$gte": sDate, "$lte": eDate }
            }

            let total = await collection.countDocuments(options)
            let task = await collection.find(options).skip(start).limit(number).sort({ _id: -1 }).toArray()
            for (let item of task) {
                item.id = item._id.toString()
                delete item._id
            }
            if (task) {
                for (let item of task) {
                    item.totalRecord = await TaskQueue.count({ where: { parent: item.id } })
                    item.totalFail = await TaskQueue.count({ where: { parent: item.id, status: 'fail' } })
                    item.totalSuccess = await TaskQueue.count({ where: { parent: item.id, status: 'complete' } })
                }
            }
            return res.ok({
                total: total,
                data: task
            })
        } catch (error) {
            return res.serverError({ message: err.message });
        }

    },

    getTaskQueueDetail: async (req, res) => {
        let { taskId, start, number, status } = req.body

        let options = {
            where: {
                parent: taskId
            }
        }

        if (status) {
            options.where.status = status
        }

        let total = await TaskQueue.count(options)
        options.skip = start
        options.limit = number
        let data = await TaskQueue.find(options)
        let obj = { data, total }
        return obj;
    },

    listDetail: async (req, res) => {
        let obj = await self.getTaskQueueDetail(req, res);
        return res.ok({ data: obj.data, total: obj.total })

    },

    exportDetailTaskQueue: async (req, res) => {
        req.body.limit = -1;
        let objData = await self.getTaskQueueDetail(req, res);
        let data = objData.data
        let exportTemp, exportName;
        let dataExport = []
        let no = 1;
        data.forEach(item => {
            item.meta.jobParam.no = no++
            if (item.status == 'fail') {
                item.meta.jobParam.msgError = item.logDetail.message
            }
            dataExport.push(item.meta.jobParam)
        })
        switch (data[0].models) {
            case 'customer':
                exportTemp = constant.REPORT_TEMP.TASKQUEUE_CUSTOMER
                exportName = constant.REPORT.TASKQUEUE_CUSTOMER
                break;
            case 'agent':
                exportTemp = constant.REPORT_TEMP.TASKQUEUE_AGENT
                exportName = constant.REPORT.TASKQUEUE_AGENT
                break;
            case 'merchant':
                exportTemp = constant.REPORT_TEMP.TASKQUEUE_MERCHANT
                exportName = constant.REPORT.TASKQUEUE_MERCHANT
                break;
        }
        console.log(data[0].models, exportTemp, dataExport, exportName, data);
        let dt = await exportFile.genFile({ data: dataExport }, exportTemp, exportName);
        return res.ok(dt);
    },

    updateStatus: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id) return res.invalidParams()

            let task = await TaskQueue.findOne({ id })
            if (!task) return res.notFound()

            await TaskQueue.update({ id }, { status: TaskQueue.STATUS.FAIL })
            return res.ok()
        } catch (error) {
            return res.serverError({ message: error.message })
        }
    }

};

