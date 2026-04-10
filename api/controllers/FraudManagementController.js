/**
 * FraudManagementController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */
const moment = require('moment')
const _ = require('lodash');

module.exports = {

    findFrauds: async (req, res) => {
        try {
            let rs = await FraudManagement.getListFrauds(req.body)
            if (rs.err !== respCode.OK.err) return res.error(rs)
            return res.ok(rs)
        } catch (error) {
            log.logFile('FraudManagement', 'findFrauds', error.stack);
            res.serverError()
        }
    },
    getTransactions: async (req, res) => {
        try {
            let rs = await FraudManagement.getTransactionWithFraudId(req.body)
            if (rs.err == respCode.OK.err) {
                return res.ok(rs)
            }
            return res.error(rs)

        } catch (error) {
            log.logFile('FraudManagement', 'getTransactions', error.stack);
            return res.serverError()
        }
    },

    updateStatusFraud: async (req, res) => {
        try {
            let { id, note, client, status, timeLockExpires, attachFiles = [], isTempTimeLock } = req.body;
            let { user } = req.info;
            const FORMAT_DATE = 'YYYY-MM-DD HH:mm:00';
            let _STATUS = [
                Customer.STATUS.CFR6,
                Customer.STATUS.CFR7,
                Customer.STATUS.GENERAL_FRAUD,
                Customer.STATUS.ACTIVE,
            ];
            if (!id || !note || !client || !status || !_STATUS.some(x => x === status) || !_.isArray(attachFiles) || String(note).length > 500) return res.invalidParams()

            let record = await FraudManagement.findOne({ id: id })
            if (!record) return res.notFound();
            let checkTimeLock = isTempTimeLock && status != Customer.STATUS.ACTIVE && moment(record.timeLockExpires).format(FORMAT_DATE) !== moment(timeLockExpires).format(FORMAT_DATE)
            if (checkTimeLock) {
                if (!timeLockExpires || moment(timeLockExpires).isBefore())
                    return res.invalidParams({ err: 1, message: "End date can not in the past or invalid, please try again" })

                timeLockExpires = moment(timeLockExpires).format(FORMAT_DATE)
            }

            let modifyUser = common.getUserUpdatedBy(user)

            let valueToSetFraud = {
                status: status, note: note, updatedAt: new Date(), updatedBy: modifyUser,
                attachFiles: attachFiles.filter(x => x),
                timeLockExpires: null,
                isScan: FraudManagement.SCAN_STATUS.NOT_SCAN
            }

            if (checkTimeLock) {
                valueToSetFraud.timeLockExpires = new Date(timeLockExpires)
                valueToSetFraud.isScan = FraudManagement.SCAN_STATUS.IS_SCAN
            }

            let result = await Customer.changeStatusCustomerACID(record.user, status, modifyUser)
            if (result.err !== respCode.OK.err) {
                return res.error(result)
            }
            await FraudManagement.updateOne({ id: record.id }, valueToSetFraud)
            if (checkTimeLock) await FraudManagement.update({ id: { '!=': record.id }, user: record.user, isScan: FraudManagement.SCAN_STATUS.IS_SCAN, timeLockExpires: { '!=': null } }, { isScan: FraudManagement.SCAN_STATUS.NOT_SCAN, updatedBy: modifyUser })



            return res.ok()

        } catch (error) {
            log.logFile('FraudManagement', 'updateStatusFraud', error.stack);
            return res.systemError()
        }
    },
    exportListFrauds: async (req, res) => {
        try {
            let { method = 'xlsx', selectFields = '', selectedItems = [] } = req.body
            let { user, client } = req.info;



            let objReportSummary = await ReportSummary.create({
                name: constant.EXPORT_NAME.FRAUD_RULE_EXPORT,
                user: {
                    id: user.id,
                    phone: user.phone,
                    name: user.name,
                    client: client.code
                },
                status: constant.STATUS.PROCESSING
            });
            /*
            item  source info trans.
            item.userInfo={} /source info customer,
            item.fraud={}  source info fraud
            */
            let exportFields = [
                { name: "WalletId", value: "userInfo.code", field: "walletId" },
                // { name: "Firstname", value: "userInfo.firstName", field: "firstName" },
                // { name: "LastName", value: "userInfo.lastName", field: "lastName" },
                { name: "Name", value: "userInfo.name", field: "nameCustomer" },
                { name: "Phone", value: "userInfo.phone", field: "phone" },
                { name: "Email", value: "userInfo.email", field: "email" },
                { name: "EKYC level", value: "userInfo.kycLevel", field: "kycLevel" },
                { name: "Scan from", value: "fraud.startDate", field: "startDate", format: 'datetime' },
                { name: "Scan to", value: "fraud.endDate", field: "endDate", format: 'datetime' },
                { name: "Trans code", value: "code", field: "code" },
                // { name: "Trans refId", value: "transRefId", field: "transRefId" },
                { name: "Trans start", value: "requestedAt", field: "requestedAt", format: 'datetime' },
                { name: "Trans end", value: "updatedAt", field: "updatedAt", format: 'datetime' },
                { name: "Trans name", value: "name", field: "name" },
                { name: "Trans type", value: "refFields.TRANSACTIONTYPE", field: "transType" },
                { name: "Payment channel", value: "refFields.PAYMENTCHANNEL", field: "client" },
                { name: "Payment type", value: "refFields.PAYMENTTYPE", field: "paymentType" },
                { name: "Amount", value: "amountRealM", field: "amountRealM" },
                { name: "From account", value: "sender.walletId", field: "senderWalletId" },
                { name: "From account name", value: "sender.name", field: "senderName" },
                { name: "To account", value: "receiver.walletId", field: "receiverWalletId" },
                { name: "To account name", value: "receiver.name", field: "receiverName" },
                { name: "DeviceName", value: "deviceName", field: "deviceIdName" },
                { name: "DeviceId", value: "refFields.DEVICEID", field: "DEVICEID" },
                { name: "IP", value: "refFields.IP", field: "IP" },
                { name: "Latitude", value: "refFields.LAT", field: "LAT" },
                { name: "Longitude", value: "refFields.LONG", field: "LONG" },
                { name: "Risk rule no", value: "fraud.riskCode", field: "riskCode" },
                { name: "Risk rule desc", value: "fraud.riskDesc", field: "riskDesc" },
            ];

            selectFields = exportFields.map(x => x.value)
            let checkFields = await exportFile.buildFields(method, exportFields, selectFields);

            if (!checkFields || checkFields.err) {
                return res.error(checkFields);
            }
            let { headers } = checkFields;
            let checkMethod = exportFile.buildMethod(method, constant.EXPORT_NAME.FRAUD_RULE_EXPORT, headers, '')
            if (!checkMethod || checkMethod.err) {
                return res.error(checkMethod)
            }
            let { workbook, worksheet, dir, filename } = checkMethod;

            res.ok();

            async function recordToFile() {
                try {
                    let skip = 0;
                    let limit = (selectedItems.length || constant.EXPORT_LIMIT);
                    let DESC_RULE = Config.data.RISKCODE?.subConfigs || {}
                    while (true) {

                        let rs = await FraudManagement.getListFrauds({ ...req.body, skip, limit })
                        if (rs.err !== respCode.OK.err) {
                            throw new Error(rs.message)
                        }
                        if (rs.total < limit || !rs.data.length) break
                        let LIST = rs.data
                        for (let item of LIST) {
                            item.riskDesc = DESC_RULE[item.riskCode]?.value || ''
                            let transList = await FraudManagement.getTransactionWithFraudId({ id: item.id, skip: 0, limit: (constant.MAX_ROWS_EXPORT || 5000) })
                            let userInfo = (transList.userInfo || {})
                            transList.data = (transList.data || [])
                            for (let i = 0, len = transList.data.length; i < len; i++) {
                                let trans = transList.data[i]
                                trans.fraud = item

                                trans.userInfo = i == 0 ? userInfo : {}
                                if (worksheet) {
                                    let objectData = {};
                                    selectFields.forEach(field => {
                                        objectData[field] = _.get(trans, field, '');
                                        let f = exportFields.find(x => x.value == field)
                                        if (f && f.format == 'datetime') {
                                            objectData[field] = moment(objectData[field]).format('YYYY-MM-DD HH:mm:ss')
                                        }
                                    })
                                    worksheet.addRow(objectData).commit();
                                }
                            }
                        }
                        skip += LIST.length;
                    }
                    if (worksheet && workbook) {
                        await workbook.xlsx.writeFile(dir)
                    }
                    await exportFile.moveFile(method, user, dir, constant.EXPORT_NAME.FRAUD_RULE_EXPORT, filename, objReportSummary, `EXPORT_FRAUD`);
                    return;

                } catch (err) {
                    pubsub.publish('EXPORT_FILE', {
                        report: objReportSummary, status: constant.STATUS.FAILED, user, link: "", template: `EXPORT_FRAUD_FAILED`, desc: err.message
                    });
                    log.logFile('FraudManagementController', ' exportFrauds1::', err.stack);
                }

            }
            recordToFile()

        } catch (error) {
            log.logFile('FraudManagementController', 'exportFrauds', error.stack);
            return;
        }
    }
};

