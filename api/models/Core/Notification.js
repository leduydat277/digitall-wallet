/**
 * Core/Notification.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

let moment = require('moment');
let xlsx = require('node-xlsx')
const CHANNEL_WEIGHT = {
    sms: 4, mail: 3, push: 5
}
const PRIORITY_WEIGHT = {
    high: 3, medium: 2, low: 1, urgent: 3
}
module.exports = {

    TYPE: {
        AUTO: 'auto',
        MANUAL: 'man',
    },
    attributes: {
        code: { type: 'string', required: true },
        name: { type: 'string', required: true },
        title: { type: 'json', required: true },
        body: { type: 'json', required: true },
        fullContent: { type: 'json', required: true },//content format html
        icon: { type: 'string', defaultsTo: '' },
        image: { type: 'string', defaultsTo: '' },
        flag: { type: 'number', defaultsTo: 1, columnType: 'integer' },
        desc: { type: 'string', defaultsTo: '' },
        channel: { type: 'json', required: true, columnType: 'array' }, //isIn: ['sms', 'mail', 'push']},
        tags: { type: 'json', columnType: 'array' }, //eg. transaction, promotion, system, etc..
        target: { type: 'json' }, //{client: [], user: [], file: {Key, Bucket, Location}}

        type: { type: 'string', isIn: ['auto', 'manual'], required: true },//
        ctg: { type: 'string', isIn: ['ntf', 'tmp'], defaultsTo: 'ntf' }, //notification, template
        createdBy: { type: 'json', required: true },
        updatedBy: { type: 'json' },
        sentBy: { type: 'json' },
        sentAt: { type: 'ref', columnType: 'datetime' },
        action: { type: 'string', isIn: ['request', 'none', 'transaction', 'download', 'report', 'workflow', 'loginRequest', 'loginApproved', 'loginRejected', 'forceLogout', 'verifyEmailSS', 'verifyEmailFailed', 'documentVerification', 'features', 'url', 'promotion'] },
       
        cmd: { type: 'json' },
        //cmd:{type:'request', action:'requestId'},
        ///type:enum:['request','none','transaction']
        ///action : enum:['requestId', 'transactionId']

        status: { type: 'string', isIn: ['created', 'sent'], defaultsTo: 'created' },
        needSecured: { type: 'boolean', defaultsTo: false },
        needHidden: { type: 'boolean', defaultsTo: false },
        titleLang: { type: 'json' }, // title show in app {en:"title",my:"aaaa"}
        contentLang: { type: 'json' }, // content format plantText  {en:"contentLang",my:"aaaa"}
        fullContentLang: { type: 'json' },// content format html {en:"fullContentLang",my:"aaaa"}
        voiceContent: { type: 'json', defaultsTo: {} },

        priority: { type: 'string', isIn: ['urgent', 'high', 'medium', 'low'], defaultsTo: 'low' },
        reSendInfo: { type: 'json', defaultsTo: [] } // [{sendAt: 'mm/dd/yyyy', sendBy: user}]
    },


    pushNotificationImpl: async (opts) => {
        let { id, ntf } = opts;
        ntf = ntf ? ntf : (await Notification.findOne({ where: { id, ctg: 'ntf' }, select: ['id', 'code', 'name', 'title', 'body', 'fullContent', 'icon', 'flag', 'channel', 'tags', 'target', 'action', 'cmd', 'priority', 'voiceContent'] }));

        if (!ntf) throw new Error('Not found');

        let cliTags = [];
        let query = { status: 'active' };
        if (ntf.target.file) {
            let users = await loadUserFromFile(ntf.target.file);
            users.forEach(u => {
                if (cliTags.indexOf(u.client) == -1) cliTags.push(u.client);
                query.phone = query.phone || [];
                query.phone.push(u.phone)
                if (u.userType && ['retail', 'corporate'].indexOf(u.userType) !== -1)
                    query.type = u.userType
            })
        } else {
            //push to all or to specific client
            cliTags = !ntf.target || !ntf.target.client || !ntf.target.client.length ? [] : ntf.target.client;
            if (ntf.target.userType && ['retail', 'corporate'].indexOf(ntf.target.userType) !== -1)
                query.type = ntf.target.userType
        }

        let client = cliTags.pop();
        Notification.checkAndCreateBlockEvent(ntf, cliTags, query, client, 0).then(rs => { }, err => { });
        await Notification.updateOne({ id: ntf.id }, { status: 'sent' })
    },

    checkAndCreateBlockEvent: async (ntf, cliTags, query, client, offset) => {
        console.log('checkAndCreateBlockEvent: ', cliTags, client, offset, query);
        const block = 1000;
        if (!client)
            return;

        let q = Object.assign({}, query);
        if (client == 'merchant' || client == 'agent') {
            q.or = [{ owner: null }, { owner: "" }]
            delete q.type
        }

        let checkUser = await sails.models[client].find({ where: q, select: ['name', 'phone', 'email'] }).skip(offset).limit(1);
        console.log('find user: ', offset, client, q, checkUser[0])
        checkUser = (checkUser || [])[0] || null;
        if (checkUser) {
            eventStream.publishEvent(eventStream.EVENT_TYPE.PARALLEL, {
                className: 'notification',
                funcName: 'pushToBlockOfUser',
                metadata: { start: offset, limit: block, query: q, client: client, ntf }
            });
            offset += block;
        } else {
            client = cliTags.pop();
            offset = 0;
        }

        Notification.checkAndCreateBlockEvent(ntf, cliTags, query, client, offset).then(rs => { }, err => { })
    },

    pushToBlockOfUser: async (metadata) => {
        let { start, limit, client, query, ntf } = metadata;

        let users = await sails.models[client.toLowerCase()].find({ where: query, select: ['name', 'phone', 'email'] }).skip(start).limit(limit);
        console.log('push: ', start, limit, users.length, query, client)
        users.forEach(u => {
            u.client = client;
        });
        await pushToUsers(ntf, users);

        let data = []
        for (let i = 0; i < users.length; i++) {
            ntf.channel.forEach(channel => {
                data.push({
                    notificationId: ntf.id,
                    code: common.createCode('notification', 10),
                    channel: channel,
                    tags: ntf.tags || [],
                    user: users[i].id,
                    sendTo: {
                        id: users[i].id,
                        name: users[i].name,
                        phone: users[i].phone,
                        email: users[i].email
                    },
                    client: users[i].client,
                    title: ntf.title,
                    content: ntf.body,
                    fullContent: ntf.fullContent,
                    cmd: { ...ntf.cmd, ctg: 'ntf', action: ntf.action },
                    tags: ntf.tags,
                    name: ntf.name
                })
            })
        }
        await NotificationHistory.createEach(data);
    },

    pushNtfTemplate: (opts) => {
        return new Promise((resolve, reject) => {
            let { tmpCode, cliTags, usrTags, data } = opts;

            Notification.findOne({ code: tmpCode, ctg: 'tmp' }).then(ntf => {
                if (!ntf) return reject();
                try {
                    if (data) {
                        let dataCopied = Object.assign({}, data);
                        flatFields(dataCopied, '', '', dataCopied);
                        // console.log('flatted', dataCopied);
                        Object.keys(dataCopied).forEach(key => {
                            let replaced = '{{' + key + '}}';
                            let regExp = new RegExp(replaced, 'g');
                            ntf.body = ntf.body.replace(regExp, dataCopied[key]);
                        })
                    }
                } catch (err) {
                    sails.log(err);
                }

                // console.log('check noti: ' + JSON.stringify(ntf));

                let query = {};
                usrTags = ntf.usrTags || usrTags;
                if (usrTags && usrTags.length)
                    query.id = usrTags;

                //push to all or to specific client
                cliTags = ntf.cliTags || cliTags;
                cliTags = !cliTags || !cliTags.length ? ['officer', 'customer', 'agent'] : cliTags;
                // console.log('query: ' + JSON.stringify(cliTags) + ', ' + JSON.stringify(query))
                queryUsers(cliTags, query).then(users => {
                    // console.log('users: ' + users.length + ', ' + JSON.stringify(users))
                    pushToUsers(ntf, users).then(() => {
                        resolve();
                    });
                })
            })
        })
    },
    listNotication: (opts) => {
        return new Promise((resolve, reject) => {
            let { category } = opts
            if (category && category !== 'ntf' && category !== 'tmp') {
                reject({
                    err: 1,
                    msg: req.__('Error parameter')
                })
            } else {
                let options = {
                    where: {}
                }
                if (category) {
                    options.where.ctg = category
                }
                Notification.find(options).then(rs => {
                    resolve({
                        err: 0,
                        data: rs
                    })
                })
            }
        })

    },

    pushTemplateToSingleUser: async function (opts) {
        try {
            let { templateId, user, data,  usrTags} = opts;

            if (!templateId || !data)
                return respCode.INVALID_PARAMS;
            let notification = await Notification.findOne({ id: templateId, ctg: 'tmp' })
            if (!notification) return ({ status: 1, errorMsg: 'Missing notification config' });
            notification.voiceContent = notification?.voiceContent || {}

            if (data) {
                if (user && user.walletId && user.client === constant.CLIENT.MERCHANT) {
                    let userSub = await Customer.findOne({ code: user.walletId, status: constant.STATUS.ACTIVE }).select(["id", "name"]);
                    if (userSub) {
                        user.id = userSub.id;
                        user.client = constant.CLIENT.CUSTOMER;
                    }
                }
                if (data.processedAt) {
                    data.date = moment(data.processedAt).format('HH:mm DD/MM/YYYY')
                }
                if (data.cashcode && data.cashcode.cashcode) {
                    data.expired = moment(data.cashcode.cashcode.expiredAt).format('HH:mm DD/MM/YYYY')
                }


                if (user && user.client == 'agent') {
                    data.totalDistribution = {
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
                    if (data.distribution) {
                        Object.keys(data.distribution).forEach(key => {
                            data.totalDistribution.onBoardAgent.debit += data.distribution[key].onBoardAgent && data.distribution[key].onBoardAgent.debit ? data.distribution[key].onBoardAgent.debit : 0;
                            data.totalDistribution.onBoardAgent.credit += data.distribution[key].onBoardAgent && data.distribution[key].onBoardAgent.credit ? data.distribution[key].onBoardAgent.credit : 0
                            data.totalDistribution.transAgent.debit += data.distribution[key].transAgent && data.distribution[key].transAgent.debit ? data.distribution[key].transAgent.debit : 0;
                            data.totalDistribution.transAgent.credit += data.distribution[key].transAgent && data.distribution[key].transAgent.credit ? data.distribution[key].transAgent.credit : 0;
                            data.totalDistribution.redeemAgent.debit += data.distribution[key].redeemAgent && data.distribution[key].redeemAgent.debit ? data.distribution[key].redeemAgent.debit : 0;
                            data.totalDistribution.redeemAgent.credit += data.distribution[key].redeemAgent && data.distribution[key].redeemAgent.credit ? data.distribution[key].redeemAgent.credit : 0;
                            data.totalDistribution.merchant.debit += data.distribution[key].merchant && data.distribution[key].merchant.debit ? data.distribution[key].merchant.debit : 0;
                            data.totalDistribution.merchant.credit += data.distribution[key].merchant && data.distribution[key].merchant.credit ? data.distribution[key].merchant.credit : 0;
                            data.totalDistribution.system.debit += data.distribution[key].system && data.distribution[key].system.debit ? data.distribution[key].system.debit : 0;
                            data.totalDistribution.system.credit += data.distribution[key].system && data.distribution[key].system.credit ? data.distribution[key].system.credit : 0;
                            data.totalDistribution.aggregator.debit += data.distribution[key].aggregator && data.distribution[key].aggregator.debit ? data.distribution[key].aggregator.debit : 0;
                            data.totalDistribution.aggregator.credit += data.distribution[key].aggregator && data.distribution[key].aggregator.credit ? data.distribution[key].aggregator.credit : 0;
                            data.totalDistribution.distributor.debit += data.distribution[key].distributor && data.distribution[key].distributor.debit ? data.distribution[key].distributor.debit : 0;
                            data.totalDistribution.distributor.credit += data.distribution[key].distributor && data.distribution[key].distributor.credit ? data.distribution[key].distributor.credit : 0;
                            data.totalDistribution.customer.debit += data.distribution[key].customer && data.distribution[key].customer.debit ? data.distribution[key].customer.debit : 0;
                            data.totalDistribution.customer.credit += data.distribution[key].customer && data.distribution[key].customer.credit ? data.distribution[key].customer.credit : 0;
                            data.totalDistribution.beneficiary.debit += data.distribution[key].beneficiary && data.distribution[key].beneficiary.debit ? data.distribution[key].beneficiary.debit : 0;
                            data.totalDistribution.beneficiary.credit += data.distribution[key].beneficiary && data.distribution[key].beneficiary.credit ? data.distribution[key].beneficiary.credit : 0;
                        });

                    }
                    data.earning = 0;
                    data.earning += data.sender && data.sender.onboard && data.sender.onboard.id == user.id ? data.totalDistribution.onBoardAgent.debit : 0;
                    data.earning += data.receiver && data.receiver.onboard && data.receiver.onboard.id == user.id ? data.totalDistribution.onBoardAgent.credit : 0;
                    data.earning += !data.redeemedCashcode && data.sender && data.sender.id == user.id && data.sender.client == user.client ? data.totalDistribution.transAgent.debit + data.totalDistribution.transAgent.credit : 0;
                    data.earning += !data.redeemedCashcode && data.receiver && data.receiver.id == user.id && data.receiver.client == user.client ? data.totalDistribution.transAgent.debit + data.totalDistribution.transAgent.credit : 0;
                    data.earning += data.receiver && data.receiver.id == user.id && data.receiver.client == user.client ? data.totalDistribution.redeemAgent.debit + data.totalDistribution.redeemAgent.credit : 0;
                    data.earning += data.discounts && data.sender && data.sender.id == user.id && data.sender.client == user.client ? data.discounts.debitDiscount : 0;
                    data.earning += data.discounts && data.receiver && data.receiver.id == user.id && data.receiver.client == user.client ? data.discounts.creditDiscount : 0;
                    data.earnTransAgent = data.earning;
                    data.earnRedeemAgent = data.earning;

                }

                let dataCopied = Object.assign({}, data);
                flatFields(dataCopied, '', '', dataCopied);
                // console.log('notibody', notification.body,' - flatted', dataCopied);
                Object.keys(dataCopied).forEach(key => {
                    let replaced = '{{' + key + '}}';
                    let regExp = new RegExp(replaced, 'g');
                    Object.keys(notification.body).forEach(bKey => notification.body[bKey] = notification.body[bKey].replace(regExp, dataCopied[key]))
                    Object.keys(notification.fullContent || {}).forEach(fKey => notification.fullContent[fKey] = notification.fullContent[fKey].replace(regExp, dataCopied[key]))
                    Object.keys(notification.voiceContent || {}).forEach(vKey => notification.voiceContent[vKey] = notification.voiceContent[vKey].replace(regExp, dataCopied[key]))
                })
            }


            let cmd = notification.cmd || {}
            cmd.action = notification.action

            if (cmd && cmd.action == 'transaction') {
                cmd.transactionId = data.id
            }
            if (notification.action == 'request') {
                cmd.requestId = data.id
            }
            if (cmd && cmd.action == 'workflow') {
                cmd.requestId = data.id
            }
            if (cmd && cmd.action == 'documentVerification') {
                cmd.documentId = data.documentId
                cmd.type = data.type
            }
            // if (notification.channel.indexOf('sms') !== -1) {

            // }
            let crtList = await NotificationHistory.createData({
                notificationId: templateId,
                code: common.createCode('notification', 10),
                channel: notification.channel,
                name: notification.name,
                title: notification.title,
                content: notification.needSecured ? needSecured(notification.body) : notification.body,
                fullContent: notification.needSecured ? needSecured(notification.fullContent) : notification.fullContent,
                voiceContent: notification.needSecured ? needSecured(notification.voiceContent) : notification.voiceContent,
                // customer: customer, agent: agent, merchant: merchant, 
                cmd: cmd, icon: notification.icon,
                client: user && user.client ? user.client : (usrTags?.user?.client || ''), user: user && user.id ? user.id : '', sendTo: user,
                tags: notification.tags
                // client: clientNoti, user: userId
            })
            if (crtList) {
                let language = data?.language || localeService.getLocale() || sails.config.i18n.defaultLocale;
                crtList.forEach(async (item) => {
                    // notification.id = created.data.id;
                    let pushSingle = await Notification.pushToSingleUser({
                        cmd: item.cmd,
                        user, title: item.title[language], body: notification.body[language], template: notification.fullContent[language],
                        voiceContent: notification.voiceContent[language],
                        action: item.cmd && item.cmd.action ? item.cmd.action : 'none',
                        icon: item.icon ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + item.icon : '',
                        id: item.id,
                        client: item.client,
                        flag: notification.flag,
                        channel: item.channel,
                        data,
                        language
                    });
                })

            }
            return;
        } catch (err) {
            log.logFile('Notification', 'pushTemplateToSingleUser', 'FAILED', { error: err.stack });
        }

    },

    pushToSingleUser: (notification) => {
        return new Promise((resolve, reject) => {
            if (!notification.channel) {
                return resolve();
            }
            let pushTasks = [];
            if (notification.channel == constant.CHANNEL.PUSH) {
                pushTasks.push(Firebase.pushMessage(notification));
            }

            if (notification.channel == constant.CHANNEL.SMS) {
                pushTasks.push(SMS.pushMessage(notification));
            }

            if (notification.channel == constant.CHANNEL.MAIL) {
                pushTasks.push(Mail.pushMessage(notification));
            }

            Promise.all(pushTasks).then(rs => {
                return resolve({ status: 0 })
            }, err => {
                log.logFile('Notification', 'pushToSingleUser', err.stack);
                return resolve({ status: 1, errorMsg: err.message });
            })
        })
    },

    pushTemplateToGroupUser: async function (opts = {}) {
        opts = common.convertToNestedFromFlat(opts)
        let { templateId, groups, data } = opts;

        try {
            if (!templateId || !data)
                return respCode.INVALID_PARAMS;
            let notification = await Notification.findOne({ id: templateId, ctg: 'tmp' })
            notification.voiceContent = notification.voiceContent || {}
            if (!notification) return ({ status: 1, errorMsg: 'Missing notification config' });

            if (data) {
                data.date = moment().format('HH:mm DD/MM/YYYY')

                let dataCopied = Object.assign({}, data);
                flatFields(dataCopied, '', '', dataCopied);
                // console.log('notibody', notification.body,' - flatted', dataCopied);
                Object.keys(dataCopied).forEach(key => {
                    let replaced = '{{' + key + '}}';
                    let regExp = new RegExp(replaced, 'g');
                    Object.keys(notification.body).forEach(bKey => notification.body[bKey] = notification.body[bKey].replace(regExp, dataCopied[key]))
                    Object.keys(notification.fullContent || {}).forEach(fKey => notification.fullContent[fKey] = notification.fullContent[fKey].replace(regExp, dataCopied[key]))
                    Object.keys(notification.voiceContent || {}).forEach(vKey => notification.voiceContent[vKey] = notification.voiceContent[vKey].replace(regExp, dataCopied[key]))
                })
            }


            let cmd = notification.cmd || {}
            cmd.action = notification.action

            if (cmd && cmd.action == 'transaction') {
                cmd.transactionId = data.id
            }
            if (notification.action == 'request') {
                cmd.requestId = data.id
            }
            if (cmd && cmd.action == 'workflow') {
                cmd.requestId = data.id
            }

            if (cmd && cmd.action == 'wallettoken') {
                // using wallet token
                cmd.requestId = (data.id || data.REQUESTID)
            }

            let officers = await Officer.find({ where: { roles: groups, status: constant.STATUS.ACTIVE }, select: ['name', 'phone', 'email', 'firebaseToken'] }).skip(0).limit(1000);

            let history = [];
            for (let officer of officers) {
                officer.client = constant.CLIENT.OFFICER;
                notification.channel.forEach(channel => {
                    history.push({
                        notificationId: notification.id,
                        code: common.createCode('notification', 10),
                        channel: channel,
                        tags: notification.tags || [],
                        user: officer.id,
                        sendTo: {
                            id: officer.id,
                            name: officer.name,
                            phone: officer.phone,
                            email: officer.email
                        },
                        client: officer.client,
                        name: notification.name,
                        title: notification.title,
                        content: notification.body,
                        fullContent: notification.fullContent,
                        voiceContent: notification.voiceContent,
                        cmd: { ctg: 'ntf', action: notification.action },
                        tags: notification.tags
                    })
                })
            }

            let crtList = await NotificationHistory.createEach(history);

            if (crtList?.length) {
                let language = localeService.getLocale() || sails.config.i18n.defaultLocale;
                for (const item of crtList) {
                    await Notification.pushToSingleUser({
                        cmd: item.cmd,
                        user: item.sendTo,
                        title: item.title[language],
                        body: notification.body[language],
                        template: notification.fullContent[language],
                        voiceContent: notification.voiceContent[language],
                        action: item.cmd && item.cmd.action ? item.cmd.action : 'none',
                        icon: item.icon ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + item.icon : '',
                        id: item.id,
                        client: item.client,
                        flag: notification.flag,
                        channel: item.channel,
                        data,
                        language
                    });
                }


            }

            return respCode.OK;
        } catch (err) {
            log.logFile('Notification', 'pushTemplateToGroupUser', 'FAILED', { error: err.stack });
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },

    pushTemplateToDevice: async function (opts) {
        try {
            let { templateId, device, data, user } = opts;

            if (!templateId || !data)
                return respCode.INVALID_PARAMS;
            let notification = await Notification.findOne({ id: templateId, ctg: 'tmp' })
            notification.voiceContent = notification.voiceContent || {}
            if (!notification) return ({ status: 1, errorMsg: 'Missing notification config' });

            if (data) {
                data.expired = moment(data.expiredAt).format('HH:mm DD/MM/YYYY')

                let dataCopied = Object.assign({}, data);
                flatFields(dataCopied, '', '', dataCopied);
                // console.log('notibody', notification.body,' - flatted', dataCopied);
                Object.keys(dataCopied).forEach(key => {
                    let replaced = '{{' + key + '}}';
                    let regExp = new RegExp(replaced, 'g');
                    Object.keys(notification.body).forEach(bKey => notification.body[bKey] = notification.body[bKey].replace(regExp, dataCopied[key]))
                    Object.keys(notification.fullContent || {}).forEach(fKey => notification.fullContent[fKey] = notification.fullContent[fKey].replace(regExp, dataCopied[key]))
                    Object.keys(notification.voiceContent || {}).forEach(vKey => notification.voiceContent[vKey] = notification.voiceContent[vKey].replace(regExp, dataCopied[key]))
                })
            }


            let cmd = notification.cmd || {}
            cmd.action = notification.action

            if (notification.action == 'request') {
                cmd.requestId = data.id
            }
            let crtList = await NotificationHistory.createData({
                notificationId: templateId,
                code: common.createCode('notification', 10),
                channel: notification.channel,
                name: notification.name,
                title: notification.title,
                content: notification.needSecured ? needSecured(notification.body) : notification.body,
                fullContent: notification.needSecured ? needSecured(notification.fullContent) : notification.fullContent,
                voiceContent: notification.needSecured ? needSecured(notification.voiceContent) : notification.voiceContent,
                // customer: customer, agent: agent, merchant: merchant,
                cmd: cmd, icon: notification.icon,
                client: user && user.client ? user.client : '', user: user && user.id ? user.id : '', sendTo: device,
                tags: notification.tags
                // client: clientNoti, user: userId
            })
            if (crtList) {
                let language = localeService.getLocale() || sails.config.i18n.defaultLocale;
                crtList.forEach(async (item) => {
                    // notification.id = created.data.id;
                    let pushSingle = await Notification.pushToSingleDevice({
                        cmd: item.cmd,
                        user, title: item.title[language], body: notification.body[language], template: notification.fullContent[language],
                        voiceContent: item.voiceContent[language],
                        action: item.cmd && item.cmd.action ? item.cmd.action : 'none',
                        icon: item.icon ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + item.icon : '',
                        id: item.id,
                        client: item.client,
                        flag: notification.flag,
                        channel: item.channel, data: { expiredAt: data.expired },
                        device,
                        language: device.language || language
                    });
                })

            }
            return;
        } catch (err) {
            log.logFile('Notification', 'pushTemplateToDevice', 'FAILED', { error: err.stack });
        }

    },

    pushToSingleDevice: (notification) => {
        return new Promise((resolve, reject) => {
            if (!notification.channel) {
                return resolve();
            }
            let pushTasks = [];
            if (notification.channel == constant.CHANNEL.PUSH) {
                pushTasks.push(Firebase.pushMessageToDevice(notification));
            }

            if (notification.channel == constant.CHANNEL.SMS) {
                pushTasks.push(SMS.pushMessage(notification));
            }

            if (notification.channel == constant.CHANNEL.MAIL) {
                pushTasks.push(Mail.pushMessage(notification));
            }

            Promise.all(pushTasks).then(rs => {
                return resolve({ status: 0 })
            }, err => {
                log.logFile('Notification', 'pushToSingleUser', err.stack);
                return resolve({ status: 1, errorMsg: err.message });
            })
        })
    },

    bootstrap: () => {
        pubsub.subscribe('IMPORT_COMPLETE', handleImportComplete);
        pubsub.subscribe('CUSTOMER_CREATED_NOTIFICATION', handleCustomerCreated);
        pubsub.subscribe('AGENT_CREATED', handleAgentCreated);
        pubsub.subscribe('MERCHANT_CREATED', handleMerchantCreated);
        pubsub.subscribe('SUB_MERCHANT_CREATED', handleSubMerchantCreated);
        pubsub.subscribe('APPROVE_KYC', handleApproveKYC);
        pubsub.subscribe('REFUSE_KYC', handleRefuseKYC);
        pubsub.subscribe('RESET_KYC', handleResetKYC)
        pubsub.subscribe('CORPORATE_CREATED_NOTIFICATION', handleCorporateCreated);
        pubsub.subscribe('UPDATE_SECURITY_QUESTION_SUCCESS', handleUpdateSqSuccess);
        pubsub.subscribe('FORGOT_PIN_SUCCESS', handleForgotPinSuccess);
        eventStream.initNotification(CHANNEL_WEIGHT, PRIORITY_WEIGHT);
    },

    opsCheckUserDocument: async (opts) => {
        const { reason, user, client, status, state, documentId, type } = opts;
        if ((!reason && !state) || !user || !client || !status || !documentId) return { err: 7006 };

        try {
            let userObj = await sails.models[client].findOne({ id: user }).select(['id', 'firstName', 'lastName', 'phone', 'email']);
            if (!userObj) return { err: 7006 };

            let ntfCode = (status === 'returned' && state === 'compliance') ?
                Config.data.NOTIFICATION.subConfigs.OPS_CHECK_USER_DOCUMENT.value['DOC_L3'] :
                (status === 'approved' && state === 'approval' ?
                    Config.data.NOTIFICATION.subConfigs.OPS_CHECK_USER_DOCUMENT.value['APPROVED_KYM'] :
                    (status === 'refused' && state === 'compliance' ?
                        Config.data.NOTIFICATION.subConfigs.OPS_CHECK_USER_DOCUMENT.value['REJECT_COMPLIANCE'] :
                        Config.data.NOTIFICATION.subConfigs.OPS_CHECK_USER_DOCUMENT.value[reason]))
            if (!ntfCode) return { err: 7006 }

            let notification = await Notification.findOne({ code: ntfCode }).select(['id']);
            if (!notification) return { err: 7006 }

            Notification.pushTemplateToSingleUser({ templateId: notification.id, user: { ...userObj, fullname: `$${userObj.firstName} ${user.lastName}`, client }, data: { documentId, type } })

            return { err: 0 }
        } catch (e) {
            log.logFile('Notification', 'opsCheckUserDocument', 'error', e);
            return { err: 500 }
        }
    }
};


let queryUsers = (cliTags, query, users = []) => {
    return new Promise((resolve, reject) => {
        if (cliTags.length === 0) return resolve([]);
        let client = cliTags.pop();//pop client

        let q = Object.assign({}, query)

        if (client == 'merchant' || client == 'agent') {
            q.or = [{ owner: null }, { owner: "" }]
        }
        sails.models[client.toLowerCase()].find(q).then(urs => {
            urs.forEach(u => {
                u.client = client;
            });
            users = users.concat(urs);
            queryUsers(cliTags, query, users).then(usr => {
                resolve(users);
            })
        }, err => {
            reject(err);
        })
    })
}

let pushToUsers = (ntf, users) => {
    return new Promise((resolve, reject) => {
        if (!ntf.channel || !ntf.channel.length) ntf.channel = ['sms', 'mail', 'push'];

        users.forEach(user => {
            // console.log('channel', ntf.channel)
            let language = localeService.getLocale() || sails.config.i18n.defaultLocale;
            if (ntf.channel.indexOf('push') !== -1) {
                Firebase.pushMessage({
                    user,
                    title: ntf.title[language],
                    body: ntf.body[language],
                    icon: ntf.icon,
                    client: user.client,
                    flag: ntf.flag,
                    priority: ntf.priority,
                    cmd: ntf.cmd
                }).then(() => {
                }, err => {
                })
            }

            if (ntf.channel.indexOf('sms') !== -1) {
                SMS.pushMessage({
                    user,
                    title: ntf.title, body: ntf.body, icon: ntf.icon,
                    priority: ntf.priority
                }).then(() => {

                }, err => {

                })
            }

            if (ntf.channel.indexOf('mail') !== -1) {
                Mail.pushMessage({
                    user,
                    title: ntf.title, body: ntf.body, icon: ntf.icon,
                    priority: ntf.priority, template: ntf.fullContent
                }).then(() => {

                }, err => {

                })
            }
        });

        resolve();
    })
}


let flatFields = (data, fullKey, key, nested) => {
    fullKey = fullKey ? (fullKey + '.' + key) : key;
    if ((data !== nested && typeof nested !== "object") || !nested) {
        if (!data[fullKey]) data[fullKey] = nested;
        return;
    }

    Object.keys(nested).forEach(key => {
        flatFields(data, fullKey, key, nested[key]);
    })
}



let handleImportComplete = function (msg, data) {
    console.log('complete Import')
}
let handleCustomerCreated = function (msg, data) {
    let customer = (data.user) ? data.user : data.customer
    let dataBody = {
        name: customer.name,
        phone: customer.phone,
        password: data.password,
        code: customer.code
    }
    let user = {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        client: constant.CLIENT.CUSTOMER
    }
    if (Config.data.NOTIFICATION && Config.data.NOTIFICATION.subConfigs.REGISTER_CUSTOMER) {
        Notification.findOne({
            where: {
                code: Config.data.NOTIFICATION.subConfigs.REGISTER_CUSTOMER.value
            }
        }).then(notif => {
            if (notif) {
                Notification.pushTemplateToSingleUser({ templateId: notif.id, user: user, data: dataBody })
            }
        })
    }
}
let handleAgentCreated = function (msg, data) {
    let agent = (data.user) ? data.user : data.agent
    let dataBody = {
        name: agent.name,
        phone: agent.phone,
        password: data.password,
        username: agent.username,
        surname: agent.surname,
        code: agent.code
    }
    let user = {
        id: agent.id,
        name: agent.name,
        phone: agent.phone,
        client: constant.CLIENT.AGENT,
        email: agent.email,
        code: agent.code
    }
    if (Config.data.NOTIFICATION && Config.data.NOTIFICATION.subConfigs.REGISTER_AGENT) {
        Notification.findOne({
            where: {
                code: Config.data.NOTIFICATION.subConfigs.REGISTER_AGENT.value
            }
        }).then(notif => {
            if (notif) {
                Notification.pushTemplateToSingleUser({ templateId: notif.id, user: user, data: dataBody })
            }
        })
    }
}

let handleMerchantCreated = function (msg, data) {
    let merchant = (data.user) ? data.user : data.merchant
    let dataBody = {
        name: merchant.name,
        phone: merchant.phone,
        password: data.password,
        code: merchant.code

    }
    let user = {
        id: merchant.id,
        name: merchant.name,
        phone: merchant.phone,
        client: constant.CLIENT.MERCHANT
    }
    if (Config.data.NOTIFICATION && Config.data.NOTIFICATION.subConfigs.REGISTER_MERCHANT) {
        Notification.findOne({
            where: {
                code: Config.data.NOTIFICATION.subConfigs.REGISTER_MERCHANT.value
            }
        }).then(notif => {
            if (notif) {
                Notification.pushTemplateToSingleUser({ templateId: notif.id, user: user, data: dataBody })
            }
        })
    }

}
let handleSubMerchantCreated = function (msg, data) {
    let merchant = (data.user) ? data.user : data.merchant
    let dataBody = {
        name: merchant.name,
        phone: merchant.phone,
        password: data.password,
        code: merchant.owner ? merchant.owner.code : code,
        owner: merchant.owner

    }
    let user = {
        id: merchant.id,
        name: merchant.name,
        phone: merchant.phone,
        client: constant.CLIENT.MERCHANT
    }
    if (Config.data.NOTIFICATION && Config.data.NOTIFICATION.subConfigs.REGISTER_SUB_MERCHANT) {
        Notification.findOne({
            where: {
                code: Config.data.NOTIFICATION.subConfigs.REGISTER_SUB_MERCHANT.value
            }
        }).then(notif => {
            if (notif) {
                Notification.pushTemplateToSingleUser({ templateId: notif.id, user: user, data: dataBody })
            }
        })
    }

}

let handleApproveKYC = function (msg, data) {
    let user = data.user
    user.client = constant.CLIENT.CUSTOMER
    let dataBody = {
        name: user.name,
        phone: user.phone,
        remark: user.remark

    }
    Notification.findOne({
        where: {
            code: Config.data.NOTIFICATION.subConfigs.APPROVE_KYC.value
        }
    }).then(notif => {
        if (notif) {
            Notification.pushTemplateToSingleUser({ templateId: notif.id, user: user, data: dataBody })
        }
    })
}

let handleRefuseKYC = function (msg, data) {
    let user = data.user
    user.client = constant.CLIENT.CUSTOMER
    let dataBody = {
        name: user.name,
        phone: user.phone,
        remark: user.remark

    }
    try {

        Notification.findOne({
            where: {
                code: Config.data.NOTIFICATION.subConfigs.REFUSE_KYC.value
            }
        }).then(notif => {
            if (notif) {
                Notification.pushTemplateToSingleUser({ templateId: notif.id, user: user, data: dataBody })
            }
        })
    } catch (err) {
        return ({ message: err.message })
    }

}

let handleResetKYC = function (msg, data) {
    let user = data.user
    user.client = constant.CLIENT.CUSTOMER
    let dataBody = {
        name: user.name,
        phone: user.phone,
        remark: user.remark

    }
    Notification.findOne({
        where: {
            code: Config.data.NOTIFICATION.subConfigs.RESET_KYC.value
        }
    }).then(notif => {
        if (notif) {
            Notification.pushTemplateToSingleUser({ templateId: notif.id, user: user, data: dataBody })
        }
    })
}
let handleCorporateCreated = async function (msg, data) {
    let customer = (data.user) ? data.user : data.customer
    let dataBody = {
        name: customer.name,
        phone: customer.phone,
        password: data.password,
        code: customer.code,
        longpassword: data.longpassword,
        data: data.info,
        email : customer.email
    }
    let user = {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        client: constant.CLIENT.CUSTOMER,
        email : customer.email
    }
    let notif;

    if (Config.data.NOTIFICATION && Config.data.NOTIFICATION.subConfigs.REGISTER_CORPORATE) {
        notif = await Notification.findOne({ where: { code: Config.data.NOTIFICATION.subConfigs.REGISTER_CORPORATE.value } });
    }
    if (notif) {
        Notification.pushTemplateToSingleUser({ templateId: notif.id, user: user, data: dataBody });
    }

}
let handleUpdateSqSuccess = async function (msg, data) {
    try {
        let { user } = data;
        if (!user) return;

        let ntfCode = (Config.data.NOTIFICATION.subConfigs.UPDASTE_SECURITY_QUESTION_SUCCESS || {}).value;
        if (!ntfCode) return;

        let ntf = await Notification.findOne({ code: ntfCode });
        if (!ntf) return;

        Notification.pushTemplateToSingleUser({ templateId: ntf.id, user: user, data: {} }).then(rs => { })
    } catch (e) { }
}
let handleForgotPinSuccess = async function (msg, { user, data = {} }) {
    try {
        // let { user, data = {} } = data;
        if (!user) return;

        let ntfCode = (Config.data.NOTIFICATION.subConfigs.FORGOT_PIN_SUCCESS || {}).value;
        if (!ntfCode) return;

        let ntf = await Notification.findOne({ code: ntfCode });
        if (!ntf) return;

        Notification.pushTemplateToSingleUser({ templateId: ntf.id, user: user, data }).then(rs => { })
    } catch (e) { }
}
const loadUserFromFile = async (opts) => {
    try {
        let file = await common.getObjectFromStorage({Bucket: opts.Bucket, Key:opts.Key});

        let buffers = [];
        await new Promise((resolve, reject) => {
            file.on('data', (data) => {
                buffers.push(data);
            });

            file.on('end', () => {
                resolve();
            });

            file.on('error', (err) => {
                reject(err);
            });
        });

        // Concatenating buffers and parsing workbook
        let buffer = Buffer.concat(buffers);
        let workbook = xlsx.parse(buffer);
        let worksheet = workbook[0];
        let data = worksheet.data, dataArray = [];

        // Extracting data from worksheet
        for (let i = 1; i < data.length; i++) {
            let jobParam = {
                id: data[i][1] || '',
                phone: data[i][2] || '',
                email: data[i][3] || '',
                client: data[i][4] || '',
                userType: data[i][5] || ''
            };
            dataArray.push(jobParam);
        }

        return dataArray;
    } catch (err) {
        throw err;
    }
}
let needSecured = (raw) => {
    let data = _.cloneDeep(raw)
    if (data === null || data === undefined) return data;
    
    if (typeof data === 'string' || typeof data === 'number') {
        return crypto.encrypt(data);
    } 
    else if (Array.isArray(data)) {
        return data.map(needSecured);
    } 
    else if (typeof data === 'object') {
        Object.keys(data).forEach(key => {
            data[key] = needSecured(data[key]);
        });
        return data;
    }
    return data;
};




