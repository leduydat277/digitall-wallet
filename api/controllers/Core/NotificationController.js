/**
 * Core/NotificationController
 *
 * @description :: Server-side logic for managing core/notifications
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const moment = require('moment');

const self = module.exports = {
    createNotification: async (req, res) => {
        req.body = common.convertToNestedFromFlat(req.body);
        let { title, body, name, image, fullContent, desc, channel, tags, action, flag, cliTarget, usrTarget, type, sentAt, priority, userTypeTarget, cmd } = req.body;
        let { user, client } = req.info;
        let defaultLang = await Language.getDefaultLang();
        defaultLang = defaultLang.code

        if (!title[defaultLang] || !body[defaultLang] || !name || !channel || !type || !action || !fullContent[defaultLang] || (type === Notification.TYPE.AUTO && !sentAt))
            return res.invalidParams();

        try {
            tags = tags || [];
            tags = typeof tags === 'string' ? [tags] : tags;

            if (req.files && req.files.file) {
                channel = typeof channel === 'string' ? [channel] : channel;
            } else {
                channel = typeof channel === 'string' ? JSON.parse(channel) : channel;
            }
            if (cliTarget) cliTarget = typeof cliTarget === 'string' ? JSON.parse(cliTarget) : cliTarget;
            if (usrTarget) usrTarget = typeof usrTarget === 'string' ? JSON.parse(usrTarget) : usrTarget;
            if (cmd && typeof cmd === 'object') cmd.action = action;
        } catch (err) {
            return res.invalidParams();
        }

        let userUpload = ''
        try {
            if (req.files && req.files.file) {
                let s3ImageObj = await common.uploadFile(req.files.file);
                console.log('s3ImageObj', s3ImageObj);
                if (!s3ImageObj || !s3ImageObj.all || !s3ImageObj.all.Key || !s3ImageObj.all.Bucket) {
                    return res.error(respCode.get(res, respCode.UPLOAD_FILE_ERR));
                }

                userUpload = { ...s3ImageObj.all, name: req.files.file.name };
            }
        } catch (e) {
            return res.serverError();
        }

        let icon = image ? image.data : ''
        try {
            const notification = await Notification.create({
                code: common.createCode('notification', 15),
                title, body: body, name, flag: flag || Firebase.FLAG.SYSTEM_MESSAGE,
                icon, desc, channel, tags, target: { client: cliTarget, user: usrTarget, file: userUpload, userType: userTypeTarget }, type, sentAt: new Date(sentAt), fullContent, action,
                createdBy: {
                    id: user.id, name: user.name, roles: user.roles
                },
                priority, cmd
            })
            res.ok({ data: notification });
            if (type === Notification.TYPE.AUTO) {
                const task = await Task.createTask({
                    name: 'Schedule pushing notification',
                    cronType: Task.CRON_TYPE.DATE,
                    taskType: Task.TASK_TYPE.SYSTEM,
                    date: new Date(sentAt),
                    meta: { id: notification.id },
                    model: 'Notification',
                    action: 'pushNotification',
                    status: constant.STATUS_INT.ACTIVE
                })
                eventStream.publishEvent(eventStream.EVENT_TYPE.SEQUENCE, { className: 'task', funcName: 'startTask', metadata: task })
            }
            return
        } catch (err) {
            log.logFile('NotificationController', 'createNotification', 'Create notification FAIL !!!', { message: err.message });
            return res.serverError({ message: err.message });
        }
    },


    findNotifications: async (req, res) => {
        try {
            let { skip, limit, code, search, type, cliTarget, sendToDate, sendFromDate, status, tags } = req.body;

            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;

            let db = Notification.getDatastore().manager;
            let collection = db.collection(Notification.tableName);

            let options = {
                ctg: 'ntf',
            }
            if (type) options.type = type

            if (cliTarget && cliTarget.length) {
                options['target.client'] = { $in: cliTarget }
            }

            if (sendFromDate) {
                sendToDate = sendToDate || new Date()
                options.sentAt = {
                    "$gte": common.getDateTimeFormat(sendFromDate, 'start'),
                    "$lte": common.getDateTimeFormat(sendToDate)
                }
            }

            if (code) {
                options.code = code
            }

            if (tags && tags.length) {
                options.tags = { $in: tags }
            } else {
                options.tags = { $in: ['transaction'] };
            }

            if (status) {
                options.status = status
            }

            let currentLanguage = await Language.getDefaultLang();

            let titleLang = `title.${currentLanguage.code}`;
            let bodyLang = `body.${currentLanguage.code}`;
            if (search) {
                options.$or = [
                    {
                        [titleLang]: { '$regex': new RegExp(search, 'i') }
                    },
                    {
                        [bodyLang]: { '$regex': new RegExp(search, 'i') }
                    },
                    {
                        name: { '$regex': new RegExp(search, 'i') }
                    }
                ]
            }

            let count = await collection.countDocuments(options)
            let ntfs = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of ntfs) {
                item.id = item._id.toString()
                delete item._id
            }
           
            return res.ok({ data: ntfs, count });
        } catch (err) {
            return res.serverError();

        }

    },

    updateNotification: async (req, res) => {
        req.body = common.convertToNestedFromFlat(req.body);
        let { nId, title, body, image, fullContent, desc, channel, tags, flag, cliTarget, usrTarget, type, sentAt, name, action, needSecured, needHidden, priority, userTypeTarget, cmd } = req.body;
        let { user } = req.info;
        let defaultLang = await Language.getDefaultLang();
        defaultLang = defaultLang.code

        if (!nId || !title[defaultLang] || !body[defaultLang] || !name || !channel || !type || !action || !fullContent[defaultLang] || (type === Notification.TYPE.AUTO && !sentAt))
            return res.badRequest();

        try {
            tags = tags || [];
            tags = typeof tags === 'string' ? [tags] : tags;

            if (req.files && req.files.file) {
                channel = typeof channel === 'string' ? [channel] : channel;
            } else {
                channel = typeof channel === 'string' ? JSON.parse(channel) : channel;
            }
            if (cliTarget) cliTarget = typeof cliTarget === 'string' ? JSON.parse(cliTarget) : cliTarget;
            if (usrTarget) usrTarget = typeof usrTarget === 'string' ? JSON.parse(usrTarget) : usrTarget;

        } catch (err) {
            return res.badRequest();
        }

        let userUpload = ''
        try {
            if (req.files && req.files.file) {
                let s3ImageObj = await common.uploadFile(req.files.file);
                console.log('s3ImageObj', s3ImageObj);
                if (!s3ImageObj || !s3ImageObj.all || !s3ImageObj.all.Key || !s3ImageObj.all.Bucket) {
                    return res.error(respCode.get(res, respCode.UPLOAD_FILE_ERR));
                }

                userUpload = { ...s3ImageObj.all, name: req.files.file.name };
            }
        } catch (e) {
            return res.serverError();
        }

        let icon = image ? image.data : ''
        let valueToSet = {
            title, body, flag, action, name, fullContent,
            icon, desc, channel, tags, type, sentAt: new Date(sentAt), needSecured, needHidden,
            updatedBy: {
                id: user.id, name: user.name, roles: user.roles
            },
            priority, cmd
        }

        if (cliTarget || usrTarget || userTypeTarget)
            valueToSet.target = { client: cliTarget, user: usrTarget, userType: userTypeTarget };

        if (userUpload)
            valueToSet.target = { ...(valueToSet.target || {}), file: userUpload };

        Object.keys(valueToSet).forEach(key => { (valueToSet[key] === null || valueToSet[key] === undefined) && delete valueToSet[key] });

        let ntf = await Notification.findOne({ id: nId, ctg: 'ntf' })
        if (!ntf) return res.notFound();
        let preType = ntf.type;

        ntf = Object.assign(ntf, valueToSet);
        await Notification.updateOne({ id: nId }, valueToSet);
        res.ok({ data: ntf });
        try {
            if (type === Notification.TYPE.AUTO) {
                let newTask = await Task.createTask({
                    name: 'Schedule pushing notification',
                    cronType: Task.CRON_TYPE.DATE,
                    taskType: Task.TASK_TYPE.SYSTEM,
                    date: new Date(ntf.sentAt),
                    meta: { id: ntf.id },
                    model: 'Notification',
                    action: 'pushNotification',
                    status: constant.STATUS_INT.ACTIVE
                })
                if (preType === Notification.TYPE.AUTO) {
                    eventStream.publishEvent(eventStream.EVENT_TYPE.SEQUENCE, { className: 'task', funcName: 'destroyTask', metadata: { taskType: Task.TASK_TYPE.SYSTEM, metaId: ntf.id, dfrTaskId: newTask.id } });
                }
                eventStream.publishEvent(eventStream.EVENT_TYPE.SEQUENCE, { className: 'task', funcName: 'startTask', metadata: newTask })
            }
        } catch (err) {
            log.logFile('NotificationController', 'updateNotification', 'Schedule pushing notification FAIL !!!', { message: err.message, ntf });
        }
    },

    deleteNotification: async (req, res) => {
        try {
            let { nId } = req.body;
            let { user } = req.info;

            if (!nId) return res.badRequest();

            let ntf = await Notification.findOne({ id: nId });
            if (!ntf) return res.notFound();

            if (ntf.status == 'created' && ntf.type === Notification.TYPE.AUTO) eventStream.publishEvent(eventStream.EVENT_TYPE.SEQUENCE, { className: 'task', funcName: 'destroyTask', metadata: { taskType: Task.TASK_TYPE.SYSTEM, metaId: nId } });

            await Notification.delete({ id: nId, ctg: 'ntf' }, {
                deletedBy: {
                    id: user.id, name: user.name, roles: user.roles
                },
                deletedAt: new Date()
            })
            return res.ok();
        } catch (error) {
            return res.serverError()
        }

    },

    pushNotification: async (req, res) => {
        let { nId } = req.body;
        let { user, client } = req.info;

        if (!nId) return res.badRequest();


        try {
            const ntf = await Notification.findOne({ id: nId, ctg: 'ntf', status: 'created' })
            if (!ntf) return res.notFound();
            if (ntf.type === Notification.TYPE.AUTO) eventStream.publishEvent(eventStream.EVENT_TYPE.SEQUENCE, { className: 'task', funcName: 'destroyTask', metadata: { taskType: Task.TASK_TYPE.SYSTEM, metaId: nId } });
            await Notification.pushNotificationImpl({ id: nId, ntf })
            res.ok();
            await Notification.updateOne({ id: nId }, {
                status: 'sent',
                sentAt: new Date(),
                sentBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                }
            })
            return
        } catch (err) {
            log.logFile('NotificationController', 'pushNotification', 'Push notification FAIL !!!', { message: err.message });
            return res.serverError({ message: err.message });
        }
    },

    createNtfTemplate: async (req, res) => {
        try {
            let { title, name, body, icon, flag, desc, channel, tags, action, fullContent, needSecured, needHidden, image, priority, voiceContent, cmd } = req.body;
            let { user, client } = req.info;
            let tempChannel = []

            let defaultLang = await Language.getDefaultLang();
            defaultLang = defaultLang.code

            if (!title[defaultLang] || !body[defaultLang] || !channel || !fullContent[defaultLang] || !action || !name)
                return res.invalidParams();

            let checkDuplicate = await Notification.find({ name }).limit(1)
            if (checkDuplicate && checkDuplicate.length != 0) return res.serverError({ message: 'Duplicate Data' })
            if (cmd && typeof cmd == 'object') cmd.action = action;
            try {
                tags = tags || [];
                tags = typeof tags === 'string' ? JSON.parse(tags) : tags;

                channel = typeof channel === 'string' ? JSON.parse(channel) : channel;
                const isPushChannelIncluded = channel.map(item => item.id).includes('push');
                if (isPushChannelIncluded && !flag)
                    return res.badRequest();
            } catch (err) {
                return res.invalidParams();
            }

            for (let item of channel) {
                tempChannel.push(item.id)
            }
            if (icon) icon = icon.data
            else icon = ''
            if (image) image = image.data
            else image = ''

            let valueToSet = {
                code: common.createCode('notification', 15),
                title, body: body, flag, action, fullContent, name, voiceContent,
                icon, desc, channel: tempChannel, tags, type: 'auto', ctg: 'tmp',
                createdBy: {
                    id: user.id, name: user.name, roles: user.roles
                },
                needSecured, needHidden, image,
                priority, cmd
            }

            Object.keys(valueToSet).forEach(key => { !valueToSet[key] && delete valueToSet[key] });

            let data = await Notification.create(valueToSet)
            return res.ok({ data })
        } catch (err) {
            return res.serverError({ message: err.message })
        }
    },

    // Dev02 add 29/11/2019
    listNtfTemplate: async (req, res) => {
        try {
            let { skip, limit, code, search, createdBy } = req.body;
            let currentLanguage = await Language.getDefaultLang();

            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let db = Notification.getDatastore().manager;
            let collection = db.collection(Notification.tableName);

            let options = {
                type: 'auto',
                ctg: 'tmp',
            }

            if (code) {
                options.code = { '$regex': new RegExp(code, 'i') }
            }

            let titleLang = `title.${currentLanguage.code}`;
            let bodyLang = `body.${currentLanguage.code}`;

            if (search) {
                options.$or = [
                    {
                        [titleLang]: { '$regex': new RegExp(search, 'i') }
                    },
                    {
                        [bodyLang]: { '$regex': new RegExp(search, 'i') }
                    },
                    {
                        "name": { '$regex': new RegExp(search, 'i') }
                    }
                ]
            }

            if (createdBy) {
                options['createdBy.name'] = { '$regex': new RegExp(createdBy, 'i') }
            }


            let count = await collection.countDocuments(options)
            let ntfs = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of ntfs) {
                item.id = item._id.toString()
                delete item._id
            }

            let obj = { ntfs, count }
            return obj;
        } catch (err) {
            return res.serverError({ message: err.message })
        }
    },



    findNtfTemplates: async (req, res) => {
        try {
            let obj = await self.listNtfTemplate(req, res)
            return res.ok({ count: obj.count, link: Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value, data: obj.ntfs })
        } catch (err) {
            return res.serverError({ message: err.message })
        }
    },

    updateNtfTemplate: async (req, res) => {
        try {
            let { id, title, name, content, icon, flag, desc, channel, tags, action, fullContent, image, priority, voiceContent, needSecured, needHidden, cmd } = req.body;
            let { user, client } = req.info;
            let tempChannel = []
            let defaultLang = await Language.getDefaultLang();
            defaultLang = defaultLang.code

            if (!id || !title[defaultLang] || !content[defaultLang] || !channel || !fullContent[defaultLang] || !action || !name)
                return res.badRequest();

            let ntfOld = await Notification.find({ id }).limit(1)
            if (ntfOld && ntfOld.length == 0) return res.notFound()

            if (name.trim() !== ntfOld[0].name.trim()) {
                let checkDuplicate = await Notification.find({ name }).limit(1)
                if (checkDuplicate && checkDuplicate.length != 0) return res.serverError({ message: 'Duplicate Data' })
            }

            try {
                tags = tags || [];
                tags = typeof tags === 'string' ? JSON.parse(tags) : tags;

                if (channel) channel = typeof channel === 'string' ? JSON.parse(channel) : channel;
                const isPushChannelIncluded = channel.map(item => item.id).includes('push');
                if (isPushChannelIncluded && !flag)
                    return res.badRequest();
            } catch (err) {
                return res.badRequest();
            }
            for (let item of channel) {
                tempChannel.push(item.id)
            }


            let valueToSet = {
                action, body: content, fullContent, channel: tempChannel, tags, name, title, icon, image, desc, flag, voiceContent, needSecured, needHidden,
                updatedBy: {
                    id: user.id, name: user.name, roles: user.roles
                },
                priority, cmd
            }

            Object.keys(valueToSet).forEach(key => { (valueToSet[key] === null || valueToSet[key] === undefined) && delete valueToSet[key] });

            let rs = await Notification.updateOne({ id }, valueToSet)
            return res.ok({ data: rs })
        } catch (err) {
            return res.serverError({ message: err.message })
        }
    },

    deleteNtfTemplate: async (req, res) => {
        try {
            let { nId } = req.body;
    
            if (!nId) return res.badRequest();
    
            await Notification.delete({ id: nId, ctg: 'tmp' })
            return res.ok()
        } catch (err) {
            log.logFile('NotificationController', 'deleteNtfTemplate', 'Delete notification template FAIL !!!', { message: err.message });
            return res.serverError({ message: err.message });
        }
    },

    exportNotification: async function (req, res) {
        try {
            req.body.limit = -1
            let obj = await self.listNtfTemplate(req, res)
            let dt = await exportFile.genFile({ data: obj.ntfs }, constant.EXPORT_TEMP.NOTIFICATION, constant.EXPORT_NAME.NOTIFICATION);
            return res.ok(dt);
        } catch (err) {
            log.logFile('NotificationController', 'exportNotification', 'Export notification FAIL !!!', { message: err.message });
            return res.serverError({ message: err.message });
        }
    },


    getNtfForWorkflow: async (req, res) => {
        try {
            let ntfs = await Notification.find({ action: 'workflow' });

            return res.ok({ data: ntfs })
        } catch (error) {
            log.logFile('NotificationController', 'getNtfForWorkflow', 'ERROR', error.stack);
            return res.serverError();
        }
    },

    reSendNotification: async (req, res) => {
        try {
            let { nId } = req.body;
            let { user, client } = req.info;
    
            if (!nId) return res.badRequest();
    
    
            const ntf = await Notification.findOne({ id: nId, ctg: 'ntf', status: 'sent', type: 'manual' })
            if (!ntf) return res.notFound();
            let reSendInfo = ntf.reSendInfo || [];
            reSendInfo.push({
                sentAt: new Date(),
                sentBy: {
                    id: user.id,
                    name: user.name,
                    roles: user.roles,
                    client: client?.code
                }
            })
            await Notification.pushNotificationImpl({ id: nId, ntf })
            res.ok();
            await Notification.updateOne(
                { id: nId },
                {
                    reSendInfo: reSendInfo
                }
            )
            return
        } catch (err) {
            log.logFile('NotificationController', 'reSendNotification', 'Push notification FAIL !!!', { message: err.message });
            return res.serverError({ message: err.message });
        }
    }

};

