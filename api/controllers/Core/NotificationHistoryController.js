/**
 * Core/NotificationHistoryController
 *
 * @description :: Server-side logic for managing Core/notificationhistories
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {
    updateViewNotification: async (req, res) => {
        try {
            let { tags } = req.body;
            let { user, client } = req.info;

            await sails.models[`${client.code}statistic`].update({
                where: {
                    user: user.id
                }
            }, {
                numNewNotification: 0
            })

            log.logFile(req.info.client?.code, 'updateViewNotification', 'SUCCESS', {
                "reqId": req.id,
                "type": req.info.client?.code,
                "category": "notification",
                "action": 'Make all notification as read',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": `${req.info.client?.code}: Make all notification as read`,
                "input": {
                    "headers": common.getHeadersLog(req),
                    "body": { ...req.body }
                },
                "output": {
                    'statusCode': 200,
                    'data': { isRead: true }
                }
            });


            let query = { user: user.id }
            if (tags && typeof tags == 'string') query.tags = { 'contains': tags };
            await NotificationHistory.update(query, { isRead: true });
            return res.ok();
        } catch (error) {
            log.logFile('NotificationHistory', 'updateViewNotification', error.stack);
            return res.serverError();
        }

    },

    // Dev01 add listNotification for API MOBILE
    
    listNotification: async (req, res) => {
        let { start, number, tags } = req.body
        let { user, client } = req.info
        try {
            let select = ['id', 'title', 'content', 'fullContent', 'cmd', 'icon', 'createdAt', 'externalSys', 'isRead']
            if (start == null || !number) {

                return res.invalidParams()
            }
            let options = {
                where: {
                    needHidden: { '!=': true },
                    user: user.id,
                    client: client.code,
                    channel: constant.CHANNEL.PUSH
                }
            }

            if (tags && tags.length) {
                options.where.tags = tags
            } else {
                options.where.tags = ['transaction'];
            }

            let total = await NotificationHistory.count(options)
            options.skip = start
            options.limit = number
            options.select = select
            let result = await NotificationHistory.find(options).sort('id DESC')
            for (let item of result) {
                item.icon = item.icon && !item.externalSys ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + item.icon : item.icon;
                item.content = item.needSecured ? crypto.decrypt(item.content) : item.content;
                item.fullContent = item.needSecured ? crypto.decrypt(item.fullContent) : item.fullContent;

                if (item.isRead) {
                    item.readDetail = true
                } else {
                    item.readDetail = false
                }
            }

            log.logFile(req.info.client?.code, 'listNotification', 'SUCCESS', {
                "reqId": req.id,
                "type": req.info.client?.code,
                "category": "notification",
                "action": 'Get list notificaation',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": `${req.info.client?.code}: Get list notificaation`,
                "input": {
                    "headers": common.getHeadersLog(req),
                    "body": { ...req.body }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });

            return res.ok({
                total: total,
                data: result

            })
        } catch (err) {
            log.logFile('NotificationHistory', 'listNotification', err.stack);
            return res.serverError()
        }

    },


    getNtfDetail: async (req, res) => {
        try {
            let { id } = req.body
            let { user, client } = req.info;
            if (!id) return res.invalidParams();
            let lang = req.headers['accept-language'];
            let item = await NotificationHistory.findOne({ id, user: user.id, client: client.code });
            if (!item) return res.notFound();
            if (!item.isRead) {
                await NotificationHistory.update({ id }, { isRead: true });
            }
            let info = await getDataByActionV2(lang, item.cmd, item, client, user);
            return res.ok({ data: info })
        } catch (err) {
            log.logFile('NotificationHistoryController', 'getNtfDetail', err.message);
            return res.serverError({ message: err.message });
        }
    },
    listNotificationAdmin: async (req, res) => {
        try {
            let { limit, skip, status, action, title, name, language = 'en' } = req.body
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;

            let { user, client } = req.info
            let totalRead = 0
            let options = {
                where: {
                    channel: constant.CHANNEL.PUSH,
                    user: user.id, client: client.code
                }
            }
            if (title) {
                options.where.or = [
                    { [`content.${language}`]: { 'contains': title } },
                    { [`title.${language}`]: { 'contains': title } },
                ]
            }
            if (action) {
                options.where['cmd.action'] = action ? { 'like': '%' + action + '%' } : null
            }
            let countRead = JSON.parse(JSON.stringify(options));
            let total = await NotificationHistory.count(countRead).meta({ enableExperimentalDeepTargets: true })
            countRead.where.isRead = false;
            let totalNew = await NotificationHistory.count(countRead).meta({ enableExperimentalDeepTargets: true })
            options.skip = skip
            options.limit = limit

            if(status != undefined){
                options.where.isRead = status
            }

            let resultAll = await NotificationHistory.find(options).meta({ enableExperimentalDeepTargets: true }).sort('id DESC');
            return res.ok({
                totalNew: totalNew,
                total: total,
                data: resultAll,
                link: Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value
            })
        } catch (err) {
            log.logFile('NotificationHistoryController', 'listNotificationAdmin', err.message);
            return res.serverError();
        }
    },
    markAllRead: async (req, res) => {
        try {
            let { user, client } = req.info

            await NotificationHistory.update({ user: user.id, client: client.code }, { isRead: false });
            await sails.models[`${data.client}statistic`].update({ user: user.id }, { numNewNotification: 0 });

            return res.ok({ data: ntfHistory })
        } catch (err) {
            log.logFile('NotificationHistoryController', 'markAllRead', err.message);
            return res.serverError();
        }
    }
    ,
    // USE for detail app mobile

    getDetail: async (req, res) => {
        try {
            let { notificationId } = req.body
            let { user } = req.info
            if (!notificationId) {
                return res.invalidParams()
            }
            let result = await NotificationHistory.findOne({
                where: {
                    id: notificationId,
                    needHidden: { '!=': true },
                    user: user.id
                }
            })

            if (!result) {
                return res.notFound();
            } else {
                let rs = !result.isRead ? await NotificationHistory.update({ id: notificationId }, { isRead: true }) : '';
                if (result && result.cmd) {
                    result.content = result.needSecured ? crypto.decrypt(result.content) : result.content;
                    result.fullContent = result.needSecured ? crypto.decrypt(result.fullContent) : result.fullContent;
                    result.icon = result.icon ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + result.icon : '';
                    result.image = result.image ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + result.image : '';
                    let getData = await getDataByAction(result.cmd, result)
                    return res.ok({ data: getData })
                }
                else {
                    return res.notFound();
                }

            }
        } catch (err) {
            return res.serverError()
        }

    },

    getDetailV2: async (req, res) => {
        try {
            let lang = req.headers['accept-language'];
            let { notificationId } = req.body
            let { user, client } = req.info
            if (!notificationId) {
                return res.invalidParams()
            }
            let result = await NotificationHistory.findOne({
                where: {
                    id: notificationId,
                    needHidden: { '!=': true },
                    user: user.id
                }
            })

            if (!result) {
                return res.notFound();
            } else {
                let rs = !result.isRead ? await NotificationHistory.update({ id: notificationId }, { isRead: true }) : '';
                if (result && result.cmd) {
                    result.content = result.needSecured ? crypto.decrypt(result.content) : result.content;
                    result.fullContent = result.needSecured ? crypto.decrypt(result.fullContent) : result.fullContent;
                    result.icon = result.icon ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + result.icon : '';
                    result.image = result.image ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + result.image : '';
                    let getData = await getDataByActionV2(lang, result.cmd, result, client, user)
                    return res.ok({ data: getData })
                }
                else {
                    return res.notFound();
                }

            }
        } catch (err) {
            log.logFile('NotificationHistoryController', 'getDetailV2', err.stack)
            return res.serverError()
        }

    },
    getDetailV3: async (req, res) => {
        try {
            let lang = req.headers['accept-language'];
            let { notificationId } = req.body
            let { user, client } = req.info
            if (!notificationId) {
                return res.invalidParams()
            }
            let result = await NotificationHistory.findOne({
                where: {
                    id: notificationId,
                    needHidden: { '!=': true },
                    user: user.id
                }
            })

            if (!result) {
                return res.notFound();
            } else {
                let rs = !result.isRead ? await NotificationHistory.update({ id: notificationId }, { isRead: true }) : '';
                if (result && result.cmd) {
                    result.content = result.needSecured ? crypto.decrypt(result.content) : result.content;
                    result.fullContent = result.needSecured ? crypto.decrypt(result.fullContent) : result.fullContent;
                    result.icon = result.icon ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + result.icon : '';
                    result.image = result.image ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + result.image : '';
                    let getData = await getDataByActionV3(lang, result.cmd, result, client, user)

                    log.logFile(req.info.client?.code, 'getDetailV3', 'SUCCESS', {
                        "reqId": req.id,
                        "type": req.info.client?.code,
                        "category": "notification",
                        "action": 'Get detail Notification',
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": `${req.info.client?.code}: Get detail Notification`,
                        "input": {
                            "headers": common.getHeadersLog(req),
                            "body": { ...req.body }
                        },
                        "output": {
                            'statusCode': 200,
                            'data': {}
                        }
                    });



                    return res.ok({ data: getData })
                }
                else {
                    return res.notFound();
                }

            }
        } catch (err) {
            log.logFile('NotificationHistoryController', 'getDetailV2', err.stack)
            return res.serverError()
        }

    },


   countNewNotification: async (req, res) => {
        try {
            let { user, client } = req.info
            if (user) {
                let result = { totalNew: 0, detail: {} };
                const data = await NotificationHistory.find({
                    user: user.id,
                    isRead: false,
                    channel: 'push'
                });
                data.forEach(noti => {
                    if (noti.tags && noti.tags.length) {
                        noti.tags.forEach(tag => {
                            result.detail[tag] = (result.detail[tag] || 0) + 1;
                        });
                        result.totalNew++;
                    }
                });
                return res.ok({ data: result })

            }
        } catch (err) {
            log.logFile('NotificationHistoryController', 'countNewNotification', err.stack);
            return res.serverError()
        }

    },

    sendNotification: async (req, res) => {
        try {
            let { notificationId, title, content, fullContent, icon, channel, cmd, user, client, name, tags } = req.body;
            if (!title || !content || !fullContent || !icon || !user || !client || typeof (title) != 'object' || typeof (content) != 'object' || typeof (content) != 'object' || (channel !== 'sms' && channel != 'push' && channel != "mail") || !title.en || !content.en || !fullContent.en || typeof (cmd) != 'object' || !cmd.action || !cmd.detail || !name)
                return res.invalidParams();
            let language = localeService.getLocale() || sails.config.i18n.defaultLocale;
            let opts = {
                notificationId,
                title: title,
                content: content,
                fullContent: fullContent,
                icon: icon,
                externalSys: true,
                cmd: { detail: cmd.detail, action: cmd.action },
                isProcess: constant.STATUS.PENDING,
                titleLang: title,
                contentLang: content,
                fullContentLang: fullContent,
                user, client, sendBy: req.info.client ? req.info.client.code : "",
                name,
                tags
            }
            let item = await NotificationHistory.create(opts);
            Notification.pushToSingleUser({
                user: { id: item.user, client: item.client }, title: item.title[language], body: item.content[language], template: item.fullContent[language],
                action: item.cmd && item.cmd.action ? item.cmd.action : 'none', icon: item.icon, id: item.id, client: item.client, flag: item.flag, channel: item.channel
            }).then(rs => {

            }, err => {
                log.logFile('NotificationHistoryController', 'sendNotification', err.stack);
            })
            return res.ok({
                data: {
                    notificationId: item.id
                }
            });
        } catch (err) {
            log.logFile('NotificationHistoryController', 'sendNotification', err.stack);
            return res.serverError();
        }



    },

    adminGetNtfHistory: async (req, res) => {
        try {
            let { skip, limit, user, client, phone, email, channel, notificationId, fromDate, toDate } = req.body;
            let db = NotificationHistory.getDatastore().manager;
            let collection = db.collection(NotificationHistory.tableName);
            skip = skip || 0
            limit = limit || constant.NUM_LIST_ITEM
            let query = {
                ['cmd.ctg']: 'ntf'
            }

            if (client && client.length) query.client = { $in: client }
            if (phone) query['sendTo.phone'] = { '$regex': new RegExp(phone, 'i') }
            if (email) query['sendTo.email'] = { '$regex': new RegExp(email, 'i') }
            if (user) query['sendTo.name'] = { '$regex': new RegExp(user, 'i') }
            if (channel && channel.length) query.channel = { $in: channel }
            if (notificationId && notificationId.length) query.notificationId = { $in: notificationId }
            if (fromDate) {
                toDate = toDate || new Date();
                query.createdAt = {
                    '$gte': common.getDateTimeFormat(fromDate, 'start'),
                    '$lte': common.getDateTimeFormat(toDate)
                }
            }

            let data = await collection.find(query).skip(skip).limit(limit).sort({ createdAt: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }

            return res.ok({ data })
        } catch (error) {
            return res.serverError();
        }
    }

};


getDataByAction = async (cmd, noti) => {
    if (cmd && cmd.action == 'request' && cmd.requestId) {
        let req = await Request.findOne({ where: { id: cmd.requestId } })
        req.action = cmd.action;
        req.serviceTarget = req.serviceTarget ? req.serviceTarget : Config.data.SERVICE.subConfigs.PAY_MERCHANT_ID.value;

        if (req.user && (req.user.client == 'merchant' || req.user.client == 'agent')) {
            let data = await sails.models[req.user.client].findOne({ where: { id: req.processedBy && req.processedBy.owner ? req.processedBy.owner.id : req.user.id }, select: ['id', 'name', 'phone', 'shopImages'] });
            if (data.shopImages && data.shopImages.length > 0) {
                data.shopImage = data.shopImages[0] ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + data.shopImages[0] : data.shopImages[0];
            }
            req.subUser = req.processedBy;
            req.sender = data;
            req.user = req.processedBy && req.processedBy.owner ? req.processedBy.owner : req.processedBy;

            return (req)
        }
        else {
            return (req)
        }


    }
    else if (cmd && cmd.action == 'transaction' && cmd.transactionId) {
        let item = await Transaction.findOne({
            where: {
                id: cmd.transactionId
            },

            select: Transaction.PUBLIC_FIELDS

        })
        if (!item) {
            return (noti)

        }
        item.action = cmd.action;
        if (item && (!item.depositor || !item.depositor.phone)) {
            item.depositor = item.sender;
        }

        if (item && (!item.beneficiary || (!item.beneficiary.phone && !item.beneficiary.nric))) {
            item.beneficiary = item.receiver;
        }

        if (item.billerTrans && item.billerTrans.detail) {
            item.billerTrans.detail = crypto.decrypt(item.billerTrans.detail) ? JSON.parse(crypto.decrypt(item.billerTrans.detail)) : item.billerTrans.detail;
        }
        if (item.bankTrans && item.bankTrans.data) {
            item.bankTrans.data = crypto.decrypt(item.bankTrans.data) ? crypto.decrypt(item.bankTrans.data) : item.bankTrans.data;
        }

        return item


    }
    else {
        noti.action = cmd.action;
        return (noti)

    }


}


/****
            * @author  Dev02
            * @function: getDataByActionV2 (use for get detail Transaction)
            * @creator  : Dev02: init function
         * @creator  : Dev02: add discount (11/11/2020)
         */
let getDataByActionV2 = async (lang = 'en', cmd, noti, client, user) => {
    let owner = user.owner ? user.owner : user;
    if (cmd && cmd.action == 'request' && cmd.requestId) {
        let req = await Request.findOne({ where: { id: cmd.requestId }, select: Request.PUBLIC_FIELDS });
        req = common.mapExternalFields(req, Request.INTERNAL_FIELDS);
        req.action = cmd.action;
        req.serviceTarget = req.serviceTarget ? req.serviceTarget : Config.data.SERVICE.subConfigs.PAY_MERCHANT_ID.value;
        if (req.user && (req.user.client == 'merchant' || req.user.client == 'agent')) {
            let data = await sails.models[req.user.client].findOne({ where: { id: req.processedBy && req.processedBy.owner ? req.processedBy.owner.id : req.user.id }, select: ['id', 'name', 'phone', 'shopImages'] });
            if (data.shopImages && data.shopImages.length > 0) {
                data.shopImage = data.shopImages[0] ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + data.shopImages[0] : data.shopImages[0];
            }
            data.client = req.user.client;
            req.subUser = req.processedBy;
            req.sender = data;
            req.user = req.processedBy && req.processedBy.owner ? req.processedBy.owner : req.processedBy;
            return (req)
        }
        else {
            return (req)
        }
    }
    else if (cmd && cmd.action == 'transaction' && cmd.transactionId) {
        let item = await Transaction.findOne({
            where: {
                id: cmd.transactionId
            },

        })
        if (!item) {
            return (noti)

        }
        if (item.billerTrans && item.billerTrans.detail) {
            item.billerTrans.detail = crypto.decrypt(item.billerTrans.detail) ? JSON.parse(crypto.decrypt(item.billerTrans.detail)) : item.billerTrans.detail;
        }
        if (item.bankTrans && item.bankTrans.data) {
            item.bankTrans.data = crypto.decrypt(item.bankTrans.data) ? crypto.decrypt(item.bankTrans.data) : item.bankTrans.data;
        }

        item.totalDistribution = {
            onBoardAgent: { debit: 0, credit: 0 },
            transAgent: {
                debit: 0,
                credit: 0
            },
            redeemAgent: {
                debit: 0,
                credit: 0
            },
            merchant: {
                debit: 0,
                credit: 0
            },
            system: {
                debit: 0,
                credit: 0
            },
            aggregator: {
                debit: 0,
                credit: 0
            },
            distributor: {
                debit: 0,
                credit: 0
            },
            customer: {
                debit: 0,
                credit: 0
            },
            beneficiary: {
                debit: 0,
                credit: 0
            }
        }
        if (item.distribution) {
            Object.keys(item.distribution).forEach(key => {
                item.totalDistribution.onBoardAgent.debit += item.distribution[key].onBoardAgent && item.distribution[key].onBoardAgent.debit ? item.distribution[key].onBoardAgent.debit : 0;
                item.totalDistribution.onBoardAgent.credit += item.distribution[key].onBoardAgent && item.distribution[key].onBoardAgent.credit ? item.distribution[key].onBoardAgent.credit : 0
                item.totalDistribution.transAgent.debit += item.distribution[key].transAgent && item.distribution[key].transAgent.debit ? item.distribution[key].transAgent.debit : 0;
                item.totalDistribution.transAgent.credit += item.distribution[key].transAgent && item.distribution[key].transAgent.credit ? item.distribution[key].transAgent.credit : 0;
                item.totalDistribution.redeemAgent.debit += item.distribution[key].redeemAgent && item.distribution[key].redeemAgent.debit ? item.distribution[key].redeemAgent.debit : 0;
                item.totalDistribution.redeemAgent.credit += item.distribution[key].redeemAgent && item.distribution[key].redeemAgent.credit ? item.distribution[key].redeemAgent.credit : 0;
                item.totalDistribution.merchant.debit += item.distribution[key].merchant && item.distribution[key].merchant.debit ? item.distribution[key].merchant.debit : 0;
                item.totalDistribution.merchant.credit += item.distribution[key].merchant && item.distribution[key].merchant.credit ? item.distribution[key].merchant.credit : 0;
                item.totalDistribution.system.debit += item.distribution[key].system && item.distribution[key].system.debit ? item.distribution[key].system.debit : 0;
                item.totalDistribution.system.credit += item.distribution[key].system && item.distribution[key].system.credit ? item.distribution[key].system.credit : 0;
                item.totalDistribution.aggregator.debit += item.distribution[key].aggregator && item.distribution[key].aggregator.debit ? item.distribution[key].aggregator.debit : 0;
                item.totalDistribution.aggregator.credit += item.distribution[key].aggregator && item.distribution[key].aggregator.credit ? item.distribution[key].aggregator.credit : 0;
                item.totalDistribution.distributor.debit += item.distribution[key].distributor && item.distribution[key].distributor.debit ? item.distribution[key].distributor.debit : 0;
                item.totalDistribution.distributor.credit += item.distribution[key].distributor && item.distribution[key].distributor.credit ? item.distribution[key].distributor.credit : 0;
                item.totalDistribution.customer.debit += item.distribution[key].customer && item.distribution[key].customer.debit ? item.distribution[key].customer.debit : 0;
                item.totalDistribution.customer.credit += item.distribution[key].customer && item.distribution[key].customer.credit ? item.distribution[key].customer.credit : 0;
                item.totalDistribution.beneficiary.debit += item.distribution[key].beneficiary && item.distribution[key].beneficiary.debit ? item.distribution[key].beneficiary.debit : 0;
                item.totalDistribution.beneficiary.credit += item.distribution[key].beneficiary && item.distribution[key].beneficiary.credit ? item.distribution[key].beneficiary.credit : 0;
            });
        }

        if (client && client.code == 'agent') {
            item.earning = 0;
            item.earning += item.sender && item.sender.onboard && item.sender.onboard.id == user.id ? item.totalDistribution.onBoardAgent.debit : 0;
            item.earning += item.receiver && item.receiver.onboard && item.receiver.onboard.id == user.id ? item.totalDistribution.onBoardAgent.credit : 0;
            item.earning += !item.redeemedCashcode && item.sender && item.sender.id == user.id && item.sender.client == client.code ? item.totalDistribution.transAgent.debit + item.totalDistribution.transAgent.credit : 0;
            item.earning += item.receiver && item.receiver.id == user.id && item.receiver.client == client.code ? item.totalDistribution.redeemAgent.debit + item.totalDistribution.redeemAgent.credit : 0;
            item.earning += item.discounts && item.sender && item.sender.id == user.id && item.sender.client == client.code ? item.discounts.debitDiscount : 0;
            item.earning += item.discounts && item.receiver && item.receiver.id == user.id && item.receiver.client == client.code ? item.discounts.creditDiscount : 0;
        }
        let services = Object.keys(Service.cache).map(g => Service.cache[g]).find(s => s.id == item.service);
        if (!services) {
            return respCode.BAD_SYSTEM_CONFIG_INFO;
        }
        services = JSON.parse(JSON.stringify(services));
        let publicFields = [];
        publicFields = (services.paymentResult && services.paymentResult['en'] && services.paymentResult[lang]) ? services.paymentResult[lang] : services.paymentResult['en'];
        if (publicFields.length > 0) {
            publicFields = publicFields.filter(function (it, index, arr) {
                if (!it.actor || (it.actor && it.actor == 'sender' && item.sender && (item.sender.id == user.id || item.sender.id == owner.id) || (it.actor && it.actor == 'receiver' && item.receiver && (item.receiver.id == user.id || item.receiver.id == owner.id)))) {
                    return it
                }
            })
        }
        let data = common.mappingDataFromObject(item, publicFields, 'currency')
        return { action: cmd.action, fields: data }
    } else if (cmd && cmd.action == 'workflow' && cmd.requestId) {
        let requests = await WFRequest.findOne({ id: cmd.requestId });
        let result = requests;
        if (requests && ((requests.checker && requests.checker.id == user.id) || (requests.maker && requests.maker.id == user.id))) {
            let flow = await WFFlow.findOne({ id: requests.flowId }).select(['formBuilder']);
            let flowConfig = await WFFlowConfig.findOne({ flowId: requests.flowId }).select(['authentication']);
            requests.actionType = (requests.checker && requests.checker.id == user.id) ? constant.WORKFLOW.CHECKER : constant.WORKFLOW.MAKER;
            if (requests.actionType == constant.WORKFLOW.MAKER) flow.formBuilder.maker.link = 'root.workflow.requestDetail.detail'
            result = ({ data: requests, formBuilder: flow.formBuilder[requests.actionType], method: flowConfig && flowConfig.authentication ? flowConfig.authentication[requests.actionType].method : "" })

        }
        return result;

    }
    else {
        noti.action = cmd.action;
        return (noti)

    }


}


/****
            * @author  Dev02
            * @function: getDataByActionV3 (use for get detail Transaction)
            * @creator  : Dev02: init function
         * @creator  : Dev02: add discount (11/11/2020)
         */

getDataByActionV3 = async (lang = 'en', cmd, noti, client, user) => {
    let owner = user.owner && user.owner.id ? user.owner : user;
    if (cmd && cmd.action == 'request' && cmd.requestId) {
        let req = await Request.findOne({ where: { id: cmd.requestId }, select: Request.PUBLIC_FIELDS });
        // req = common.mapExternalFields(req, Request.INTERNAL_FIELDS);
        req.action = cmd.action;
        req.serviceTarget = req.serviceTarget ? req.serviceTarget : Config.data.SERVICE.subConfigs.PAY_MERCHANT_ID.value;
        if (req.user && (req.user.client == 'merchant')) {
            if (req.meta && req.meta.shopId) {
                req.shop = await Shop.findOne({ id: req.meta.shopId }).select(Shop.SHORT_FIELDS);
                if (req.shop) {
                    req.shop.shopImages = req.shop.shopImages && req.shop.shopImages[0] ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + req.shop.shopImages[0] : req.shop.shopImages;
                }
            } else {
                req.owner = await Merchant.findOne({ id: req.user.id }).select(['id', 'name', 'code', 'shopImages'])
                if (req.shop) {
                    req.shop.shopImages = req.owner && req.owner.shopImages && req.owner.shopImages[0] ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + req.owner.shopImages[0] : ""

                }

            }
        }
        let setPublicFields = JSON.parse(JSON.stringify(Config.data.CONFIG_REQUEST && Config.data.CONFIG_REQUEST.subConfigs.RESPONSE_FIELD ? Config.data.CONFIG_REQUEST.subConfigs.RESPONSE_FIELD.value[req.service.code].FIELD : {}));
        if (!setPublicFields) {
            return res.error(respCode.get(res, respCode.BAD_SYSTEM_CONFIG_INFO));
        }


        let fields = common.mappingDataFromObject(req, setPublicFields, 'currency')

        return { action: cmd.action, fields: fields }



    }
    else if (cmd && cmd.action == 'transaction' && cmd.transactionId) {
        let item = await Transaction.findOne({
            where: {
                id: cmd.transactionId
            },
           

        })
        if (!item) {
            return (noti)

        }
        if (item.billerTrans && item.billerTrans.detail) {
            item.billerTrans.detail = crypto.decrypt(item.billerTrans.detail) ? JSON.parse(crypto.decrypt(item.billerTrans.detail)) : item.billerTrans.detail;
        }
        if (item.bankTrans && item.bankTrans.data) {
            item.bankTrans.data = crypto.decrypt(item.bankTrans.data) ? crypto.decrypt(item.bankTrans.data) : item.bankTrans.data;
        }

        item.totalDistribution = {
            onBoardAgent: { debit: 0, credit: 0 },
            transAgent: {
                debit: 0,
                credit: 0
            },
            redeemAgent: {
                debit: 0,
                credit: 0
            },
            merchant: {
                debit: 0,
                credit: 0
            },
            system: {
                debit: 0,
                credit: 0
            },
            aggregator: {
                debit: 0,
                credit: 0
            },
            distributor: {
                debit: 0,
                credit: 0
            },
            customer: {
                debit: 0,
                credit: 0
            },
            beneficiary: {
                debit: 0,
                credit: 0
            }
        }
        if (item.distribution) {
            Object.keys(item.distribution).forEach(key => {
                item.totalDistribution.onBoardAgent.debit += item.distribution[key].onBoardAgent && item.distribution[key].onBoardAgent.debit ? item.distribution[key].onBoardAgent.debit : 0;
                item.totalDistribution.onBoardAgent.credit += item.distribution[key].onBoardAgent && item.distribution[key].onBoardAgent.credit ? item.distribution[key].onBoardAgent.credit : 0
                item.totalDistribution.transAgent.debit += item.distribution[key].transAgent && item.distribution[key].transAgent.debit ? item.distribution[key].transAgent.debit : 0;
                item.totalDistribution.transAgent.credit += item.distribution[key].transAgent && item.distribution[key].transAgent.credit ? item.distribution[key].transAgent.credit : 0;
                item.totalDistribution.redeemAgent.debit += item.distribution[key].redeemAgent && item.distribution[key].redeemAgent.debit ? item.distribution[key].redeemAgent.debit : 0;
                item.totalDistribution.redeemAgent.credit += item.distribution[key].redeemAgent && item.distribution[key].redeemAgent.credit ? item.distribution[key].redeemAgent.credit : 0;
                item.totalDistribution.merchant.debit += item.distribution[key].merchant && item.distribution[key].merchant.debit ? item.distribution[key].merchant.debit : 0;
                item.totalDistribution.merchant.credit += item.distribution[key].merchant && item.distribution[key].merchant.credit ? item.distribution[key].merchant.credit : 0;
                item.totalDistribution.system.debit += item.distribution[key].system && item.distribution[key].system.debit ? item.distribution[key].system.debit : 0;
                item.totalDistribution.system.credit += item.distribution[key].system && item.distribution[key].system.credit ? item.distribution[key].system.credit : 0;
                item.totalDistribution.aggregator.debit += item.distribution[key].aggregator && item.distribution[key].aggregator.debit ? item.distribution[key].aggregator.debit : 0;
                item.totalDistribution.aggregator.credit += item.distribution[key].aggregator && item.distribution[key].aggregator.credit ? item.distribution[key].aggregator.credit : 0;
                item.totalDistribution.distributor.debit += item.distribution[key].distributor && item.distribution[key].distributor.debit ? item.distribution[key].distributor.debit : 0;
                item.totalDistribution.distributor.credit += item.distribution[key].distributor && item.distribution[key].distributor.credit ? item.distribution[key].distributor.credit : 0;
                item.totalDistribution.customer.debit += item.distribution[key].customer && item.distribution[key].customer.debit ? item.distribution[key].customer.debit : 0;
                item.totalDistribution.customer.credit += item.distribution[key].customer && item.distribution[key].customer.credit ? item.distribution[key].customer.credit : 0;
                item.totalDistribution.beneficiary.debit += item.distribution[key].beneficiary && item.distribution[key].beneficiary.debit ? item.distribution[key].beneficiary.debit : 0;
                item.totalDistribution.beneficiary.credit += item.distribution[key].beneficiary && item.distribution[key].beneficiary.credit ? item.distribution[key].beneficiary.credit : 0;
            });
        }

        if (client && client.code == 'agent') {
            item.earning = 0;
            item.earning += item.sender && item.sender.onboard && item.sender.onboard.id == user.id ? item.totalDistribution.onBoardAgent.debit : 0;
            item.earning += item.receiver && item.receiver.onboard && item.receiver.onboard.id == user.id ? item.totalDistribution.onBoardAgent.credit : 0;
            item.earning += !item.redeemedCashcode && item.sender && item.sender.id == user.id && item.sender.client == client.code ? item.totalDistribution.transAgent.debit + item.totalDistribution.transAgent.credit : 0;
            item.earning += !item.redeemedCashcode && item.receiver && item.receiver.id == user.id && item.receiver.client == client.code ? item.totalDistribution.transAgent.debit + item.totalDistribution.transAgent.credit : 0;
            item.earning += item.receiver && item.receiver.id == user.id && item.receiver.client == client.code ? item.totalDistribution.redeemAgent.debit + item.totalDistribution.redeemAgent.credit : 0;
            item.earning += item.discounts && item.sender && item.sender.id == user.id && item.sender.client == client.code ? item.discounts.debitDiscount : 0;
            item.earning += item.discounts && item.receiver && item.receiver.id == user.id && item.receiver.client == client.code ? item.discounts.creditDiscount : 0;
        }
        let services = Object.keys(Service.cache).map(g => Service.cache[g]).find(s => s.id == item.service);
        if (!services) {
            return respCode.BAD_SYSTEM_CONFIG_INFO;
        }
        services = JSON.parse(JSON.stringify(services));
        let publicFields = [];
        publicFields = (services.paymentResult && services.paymentResult['en'] && services.paymentResult[lang]) ? services.paymentResult[lang] : services.paymentResult['en'];
        publicFields = publicFields.filter(function (it, index, arr) {
            if (!it.actor || (it.actor && it.actor == 'sender' && item.sender && (item.sender.id == user.id || item.sender.id == owner.id) || (it.actor && it.actor == 'receiver' && item.receiver && (item.receiver.id == user.id || item.receiver.id == owner.id))) || (it.actor && it.actor == 'masterAgent' && item.refFields.MASTERAGENTUSERID == user.id) || (item.actor && item.actor == 'masterAgent' && item.sender.id == user.id)) {
                return it
            }
        })
        let data = common.mappingDataFromObject(item, publicFields, 'currency')
        return { action: cmd.action, fields: data }
    }
    else {
        noti.action = cmd.action;
        return (noti)

    }


}


