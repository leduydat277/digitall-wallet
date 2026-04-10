/**
 * Core/SMSController
 *
 * @description :: Server-side logic for managing core/sms
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

const moment = require('moment')

let self = module.exports = {

    reportSMS: async (req, res) => {
        try {
            let obj = await self.lsReportSMS(req, res);
            return res.ok({ data: obj.data, total: obj.total })
        } catch (err) {
            log.logFile('SMSController', 'reportSMS', err.stack);
            return res.serverError()
        }
    },

    resendSMS: async (req, res) => {
        try {
            let { id, note } = req.body;
            let { user, client } = req.info;
            if (!id || !note) return res.invalidParams()

            let sms = await SMS.findOne({ where: { id: id } })
            if (note.charAt() == 0 && constant.DEFAULT_PHONE) note = note.replace('0', constant.DEFAULT_PHONE)

            if (!sms || (sms.typeSMS && sms.typeSMS == 'resend')) {
                return res.invalidParams();
            }
            else if (sms.phone != note) {
                return res.error(respCode.get(res, respCode.ERR_PHONE_SMS));
            }
            else {
                if (Config.data.SMS_CONFIG && Config.data.SMS_CONFIG.subConfigs && Config.data.SMS_CONFIG.subConfigs.MAX_RESEND && sms.totalResend < Config.data.SMS_CONFIG.subConfigs.MAX_RESEND.value) {
                    let crt = await SMS.create({
                        phone: sms.user.phone,
                        type: sms.type,
                        content: sms.content,
                        status: SMS.STATUS.PENDING,
                        user: sms.user, isGlobal: sms.isGlobal, expiredAt: sms.expiredAt,
                        // parentId: sms.parentId,
                        typeSMS: 'resend',
                        createdBy: {
                            id: user.id, name: user.name, phone: user.phone, client: client.code
                        },
                        parentId: sms.id
                    })

                    let send = await SMS.resendSMS({ data: crt })
                    log.logFile("SMSController", 'send', 'Response !!!', { send });

                    if (send && (send.status != null || send.status != undefined || send.status == 0)) {
                        let upt = await SMS.updateOne({ id: crt.id }).set({
                            status: SMS.STATUS.SUCCESS,
                            result: send.data && send.data.data ? JSON.stringify(send.data.data) : '',
                            extMessageId: send.data ? send.data.extMessageId : "",
                            messageLog: send.data ? send.data.message : "",
                            errLog: send.data ? send.data.err : "",

                        });
                        return res.ok()
                    } else {
                        let upt = await SMS.updateOne({ id: crt.id }).set({
                            status: SMS.STATUS.FAILED,
                            errLog: send && send.data ? send.data.err : "",
                            messageLog: send && send.data ? send.data.message : "",
                            result: send && send.data && send.data.data ? JSON.stringify(send.data.data) : "",

                        });
                        return res.error(respCode.get(res, respCode.ERR_SEND_SMS));
                    }

                } else {
                    return res.error(respCode.get(res, respCode.AMOUNT_RESEND_EXCEEDED_LIMIT));
                }
            }
        } catch (err) {
            log.logFile('SMSController', 'resendSMS', err.stack)
            return res.serverError()
        }
    },

    /**
    * @author  Dev02
    * @function: init code
    * @editor1: Dev02 edit code (1/10/2020)
    */
    lsReportSMS: async (req, res) => {
        try {
            let dataReq = validateData.validateFilterRequest("SMS_REPORT", req);
            let { skip, limit, typeSMS, fromDate, toDate, fromExpiredAt, toExpiredAt, fromLastSend, toLastSend, type, status, phone, client, isGlobal, messageLog, errLog } = dataReq;
            skip = skip || 0;
            let db = SMS.getDatastore().manager;
            let collection = db.collection(SMS.tableName);
            let query = {}
            if (typeSMS) {
                query.typeSMS = typeSMS;
            }

            if (fromDate) {
                query.createdAt = {
                    "$gte": new Date(moment(fromDate).startOf('day').format()),
                    "$lte": toDate ? new Date(moment(toDate).endOf('day').format()) : new Date(moment(new Date()).endOf('day').format())
                }
            }
            if (fromExpiredAt && toExpiredAt) {
                query.expiredAt = { '$gte': common.getDateTimeFormat(fromExpiredAt, 'start'), '$lte': common.getDateTimeFormat(toExpiredAt, 'end') }
            }

            if (fromLastSend && toLastSend) {
                query.updatedAt = { '$gte': common.getDateTimeFormat(fromLastSend, 'start'), '$lte': common.getDateTimeFormat(toLastSend, 'end') }
            }

            if (type) {
                query.type = { '$regex': new RegExp(type, 'i') }
            }
            if (messageLog) {
                query.messageLog = { '$regex': new RegExp(messageLog, 'i') }
            }

            if (errLog) {
                query.errLog = errLog
            }

            if (status) {
                query.status = status
            }

            if (phone) {
                if (phone.charAt() == 0 && constant.DEFAULT_PHONE) phone = phone.replace('0', constant.DEFAULT_PHONE)
                query.phone = { '$regex': new RegExp(phone, 'i') }
            }

            if (client) {
                query['user.client'] = { '$regex': new RegExp(client, 'i') }
            }
            if (isGlobal == true || isGlobal == false) {
                query.isGlobal = isGlobal;
            }

            let total = await collection.countDocuments(query)
            let selected = {}
            for (let item of SMS.PUBLIC_FIELDS) {
                selected[item] = 1
            }
            let data = [];
            if (limit === -1) {
                data = await collection.find(query).project(selected).skip(skip).sort({ createdAt: -1 }).toArray()
            }
            else data = await collection.find(query).project(selected).skip(skip).limit(limit).sort({ createdAt: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }
            return ({ data, total })
        } catch (err) {
            log.logFile('SMSController', 'lsReportSMS', err.stack);
            return res.serverError()
        }
    },
    /**
    * @author  Dev02
    * @function: init code(12/10/2020)
    */
    historyResendSMS: async (req, res) => {
        try {
            let { skip, limit, fromDate, toDate, fromExpiredAt, toExpiredAt, type, status, phone, client, isGlobal, messageLog, errLog, id, ip } = req.body;
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            if (!id) {
                return res.invalidParams()
            }
            let query = { where: { typeSMS: "resend", parentId: id } }

            if (fromDate) {
                query.where.createdAt = {
                    ">=": new Date(moment(fromDate).startOf('day').format()),
                    "<=": toDate ? new Date(moment(toDate).endOf('day').format()) : new Date(moment(new Date()).endOf('day').format())
                }
            }
            if (fromExpiredAt && toExpiredAt) {
                query.where.expiredAt = { '>=': common.getDateTimeFormat(fromExpiredAt, 'start'), '<=': common.getDateTimeFormat(toExpiredAt, 'end') }
            }
            if (type) {
                query.where.type = { 'contains': type }
            }
            if (messageLog) {
                query.where.messageLog = { 'contains': messageLog }
            }
            if (errLog) {
                query.where.errLog = errLog
            }
            if (status) {
                query.where.status = status
            }
            if (ip) {
                query.where.ip = ip
            }

            if (phone) {
                if (phone.charAt() == 0) phone = phone.replace('0', '95')
                query.where.phone = { 'contains': phone }
            }

            if (client) {
                query.where['user.client'] = { 'contains': client }
            }
            if (isGlobal != null || isGlobal != undefined) {
                query.where.isGlobal = isGlobal;
            }

            let total = await SMS.count(query).meta({ enableExperimentalDeepTargets: true })
            query.skip = skip
            query.limit = limit
            let data = await SMS.find(query).select(SMS.PUBLIC_FIELDS).meta({ enableExperimentalDeepTargets: true }).sort('createdAt DESC')
            return res.ok({ data, total })
        } catch (err) {
            log.logFile('SMSController', 'lsReportSMS', err.stack);
            return res.serverError()
        }
    },

    exportReportSMS: async (req, res) => {
        try {
            req.body.limit = -1;
            let obj = await self.lsReportSMS(req, res)
            let data = obj.data
            data.forEach(item => item.createdAt = new Date(item.createdAt).toLocaleString())
            let link = await exportFile.genFile({ data: data }, constant.EXPORT_TEMP.REPORT_SMS, constant.EXPORT_NAME.REPORT_SMS);
            return res.ok(link);
        } catch (err) {
            log.logFile('SMSController', 'exportReportSMS', err.stack);
            return res.serverError()
        }
    },

    detailSMS: async (req, res) => {
        try {
            let { id } = req.body;
            if (!id) {
                return res.invalidParams();
            }
            let objResult = await SMS.findOne({ id: id });
            if (objResult) {
                objResult.content = objResult.content ? crypto.decrypt(objResult.content) : objResult.content;
            }
            return res.ok({ data: objResult });
        } catch (err) {
            log.logFile('SMSController', 'detailSms', err.stack);
            return res.serverError()
        }
    },

    /**
    * @author  Dev02
    * @function: init code(12/10/2020)
    */
    historyViewSMS: async (req, res) => {
        try {
            let { skip, limit, fromDate, toDate, id, createdByPhone, createdByName, ip } = req.body;
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            if (!id) {
                return res.invalidParams();
            }
            let query = { where: { 'meta.id': id } };
            if (fromDate) {
                query.where.createdAt = {
                    ">=": new Date(moment(fromDate).startOf('day').format()),
                    "<=": toDate ? new Date(moment(toDate).endOf('day').format()) : new Date(moment(new Date()).endOf('day').format())
                }
            }
            if (createdByPhone) {
                query.where['createdBy.phone'] = createdByPhone
            }
            if (createdByName) {
                query.where['createdBy.name'] = { 'contains': createdByName }
            }
            if (ip) {
                query.where.ip = ip
            }

            let total = await Activity.count(query).meta({ enableExperimentalDeepTargets: true })
            query.skip = skip
            query.limit = limit
            let data = await Activity.find(query).meta({ enableExperimentalDeepTargets: true }).sort('createdAt DESC')
            return res.ok({ data, total })
        } catch (err) {
            log.logFile('SMSController', 'historyViewSMS', err.stack);
            return res.serverError()
        }
    },

};

