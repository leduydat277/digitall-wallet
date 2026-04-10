/**
 * OTPController
 *
 * @description :: Server-side logic for managing OTPS
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

let moment = require('moment')
module.exports = {
    // add by Dev03 at 18/09/2019 : for transaction Subscriber cash-out at ATM 
    renewOTP: async function (req, res) {
        let { transRefId } = req.body
        if (!transRefId) {
            return res.invalidParams();
        }
        let transaction = await Transaction.findOne({ where: { transRefId: transRefId } })
        if (!transaction) {
            return res.invalidParams();
        }
        let service = await Service.findOne({ where: { id: transaction.service } })
        let cashcode = await cashcode.findOne({ where: { id: transaction.cashcode.cashcode.id } })
        if (cashcode.status !== CashCode.STATUS.PENDING) {
            return res.invalidParams();
        }
        let oldOTP = await OTP.findOne({ where: { phone: transaction.sender.phone, meta: transaction.cashcode.cashcode.id } })
        let updateOTP = await OTP.update({ where: { id: oldOTP.id } }, { status: OTP.STATUS.EXPIRED })
        let otp = auth.generateOTPatATM(service.actionParams.formatOTP.length)
        let expiredOTP = moment().add(service.actionParams.expiredOTP, 'minutes').toDate()
        let createdOTP = await OTP.createOtpAsync({ otp: otp, type: OTP.TYPE.CASH_OUT_ATM, phone: transaction.sender.phone, client: transaction.sender.client, expired: expiredOTP, deviceId: transaction.sender.deviceId, meta: transaction.cashcode.cashcode.id })
        if (createdOTP) {
            if (createdOTP && Config.data.NOTIFICATION && Config.data.NOTIFICATION.subConfigs && Config.data.NOTIFICATION.subConfigs.OTP_CASH_OUT_ATM) {
                let notif = await Notification.findOne({
                    where: {
                        code: Config.data.NOTIFICATION.subConfigs.OTP_CASH_OUT_ATM.value
                    }
                })
                if (notif) {
                    Notification.pushTemplateToSingleUser({ templateId: notif.id, user: transaction.sender, data: { otp: otp } })
                }
            }
            return res.error(respCode.get(res, respCode.RENEW_OTP_SUCCESS));

        }

    }
};

