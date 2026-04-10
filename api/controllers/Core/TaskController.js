/**
 * Core/TaskController
 *
 * @description :: Server-side logic for managing core/tasks
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {


    createTask: async (req, res) => {
        try {
            let { name, model, action, cronType, taskType, startTime, endTime, rule, date, meta } = req.body;
            let { user } = req.info;

            if (!name || !cronType || !taskType || !model || !action) return res.badRequest();

            let checkName = await Task.find({ name }).limit(1)
            if (checkName && checkName.length != 0) return res.serverError({ message: 'Duplicate Name' })

            let checkOld = await Task.find({ model, action, taskType }).limit(1)
            if (checkOld && checkOld.length != 0) return res.serverError({ message: 'Duplicate Model Or Action' })

            let valueToSet = { name, model, action, cronType, taskType, startTime, endTime, rule, date, meta }

            Object.keys(valueToSet).forEach(key => (!valueToSet[key] || valueToSet[key] === null || valueToSet[key === ''] && delete valueToSet[key]))

            await Task.create(valueToSet)
            return res.ok()
        } catch (err) {
            log.logFile('TaskController', 'createTask', err.message)
            return res.serverError({ message: err.message })
        }
    },

    // Edit by Dev03 26/10/2019 
    findTasks: async (req, res) => {
        let { name, skip, limit, model, action, cronType, status, taskType, meta } = req.body;

        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;
        let db = Task.getDatastore().manager;
        let collection = db.collection(Task.tableName);
        let options = {}
        if (name) options.name = { '$regex': new RegExp(name, 'i') }
        if (model) options.model = { '$regex': new RegExp(model, 'i') }
        if (action) options.action = { '$regex': new RegExp(action, 'i') }
        if (cronType) options.cronType = { '$regex': new RegExp(cronType, 'i') }
        if (taskType) options.taskType = { '$regex': new RegExp(taskType, 'i') }
        
        if (status === 1) options.status = 1
        else if (status === 0) options.status = 0

        let count = await collection.countDocuments(options)
        let tasks = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
        for (let item of tasks) {
            item.id = item._id.toString()
            delete item._id
        }
        return res.ok({ data: tasks, count })

    },

    updateTask: async (req, res) => {
        try {
            let { id, name, model, action, cronType, taskType, startTime, endTime, rule, date, meta, status } = req.body;

            if (!id || !name || !cronType || !taskType || !model || !action) return res.badRequest();

            let task = await Task.findOne({ where: { id: id } });
            if (!task) return res.badRequest();
            status = status || task.status;
            if (task.status == Task.STATUS.ACTIVE) {
                await Task.stopTask(task);
            }

            let checkName = await Task.find({ id: { '!=': id }, name: name }).limit(1)
            if (checkName && checkName.length != 0) return res.serverError({ message: 'Duplicate Name' })

            if (task.model != model || task.action != action) {
                let checkOld = await Task.find({ model, action, taskType }).limit(1)
                if (checkOld && checkOld.length != 0) return res.serverError({ message: 'Duplicate Model Or Action' })
            }
            let valueToSet = { name, model, action, cronType, taskType, startTime, endTime, rule, date, meta }

            Object.keys(valueToSet).forEach(key => (!valueToSet[key] || valueToSet[key] === null || valueToSet[key === ''] && delete valueToSet[key]))

            await Task.updateOne({ id }, valueToSet)
            if (task.state == Task.STATUS.ACTIVE) {
                await Task.startTask(task);
            }
            return res.ok()
        } catch (err) {
            return res.serverError({ message: err.message });

        }
    },

    /**
     * editby Dev03 26/04/2020
     * active status of tast on admin portal
     */
    startTask: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id) return res.badRequest();
            let task = await Task.updateOne({ where: { id: id } }, {
                status: 1
            });
            if (!task) return res.notFound();
            res.ok({ rs: task })
        } catch (err) {
            return res.serverError({ message: err.message });
        }


    },

    /**
   * editby Dev03 26/04/2020
   * lock tast on admin portal.
   * @change : only update status:0 not run stopTask. task run or not decided by function checkCronJob
   */
    stopTask: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id) return res.badRequest();
            let task = await Task.updateOne({ where: { id: id } }, { status: 0 });
            if (!task) return res.notFound();
            res.ok({ rs: task })
        } catch (err) {
            return res.serverError({ message: err.message });

        }
    },

    deleteTask: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id) return res.badRequest();
            let task = await Task.findOne({ id });
            if (task) {
              await Task.stopTask(task);
            }
            await Task.destroy({ id });   
            res.ok()
        } catch (err) {
            return res.serverError({ message: err.message });

        }
    }
};

