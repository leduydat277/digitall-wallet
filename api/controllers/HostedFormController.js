/**
 * ThirdPartyChannelController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */
const moment = require('moment');
const Request = require('../models/Request');
const RequestController = require('./RequestController');

let self = (module.exports = {
    checkPhone: async (req, res) => {
        try {
            return await RequestController.checkPhone(req, res);
        } catch (error) {
            console.log("checkPhone", error.stack);
            return res.serverError();
        }
    },

    getRequest: async (req, res) => {
        try {
            let { err, data, message } = await Request.checkRequest(req.body);
            let { user } = req.info;
            if (err === 200) {
                if (moment().diff(moment(data.expiredAt), "seconds") >= 0) {
                    return res.error(respCode.ERR_EXPIRED_CODE)
                }
                if (data.status !== Request.STATUS.AUTHRIZED) {
                    return res.error(respCode.STATUS_REQUEST_INVALID)
                }
                console.log("getRequest", data)
                let dataEncrypt = {
                    AMOUNT: data.requestBody.AMOUNT,
                    MERCHANTID: data.user.id,
                    CURRENCY: data.requestBody.CURRENCY,
                    TIMEEXPIRED: data.expiredAt,
                    EXTERNALTRANSID: data.extTransId,
                    ORIGINTRANSREFID: data.originTransRefId,
                };
                dataEncrypt.SIGNATURE = common.encryptedByBodyA2Z(
                    dataEncrypt,
                    user.encryptionKey
                );
                console.log("dataEncrypt.SIGNATURE= " + dataEncrypt.SIGNATURE)

                return res.ok({
                    data: {
                        ...dataEncrypt,
                        RECEIVERNAME: data.user.name,
                    },
                });
            } else {
                return res.error({
                    err,
                    message: message || "Error when check request",
                });
            }
        } catch (error) {
            console.log("getRequest", error.stack);
            return res.serverError();
        }
    },
});

