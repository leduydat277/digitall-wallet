/**
 * RequestController
 *
 * @description :: Server-side logic for managing requests
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const moment = require('moment');

module.exports = {

    /**** 
       * @author  Dev02
    * @function: checkRequestTransaction
    * @creator  : Dev02: init function (04/06/2020)
    * @editor1: Dev02: add check currency, check sender, check reciver, amount(14/8/2020)

    */
    checkRequestTransaction: async (req, res) => {
        try {
            let { SERVICEID, AMOUNT, MESSAGE, SENDERPHONE, SENDERCLIENT, RECEIVERPHONE, RECEIVERCLIENT, CURRENCY, SHOPID, SUBUSERPHONE, SUBUSERCLIENT, RECEIVERUSERID, SENDERUSERID, LOGO, REQUESTID } = req.body;
            let { user, client } = req.info;
            if (AMOUNT && (isNaN(AMOUNT) || AMOUNT < 0)) {
                return res.error(respCode.get(res, respCode.ERR_WRONG_AMOUNT));
            }
            if (!SERVICEID || !AMOUNT || !SENDERPHONE || !SENDERCLIENT || !RECEIVERPHONE || !RECEIVERCLIENT)
                return res.invalidParams();
            req.body.AMOUNT = Number(AMOUNT);
            AMOUNT = Number(AMOUNT);
            let currency = CURRENCY || Config.data.LOCAL_CURRENCY.value;
            let service = Object.keys(Service.cache).map(g => Service.cache[g]).find(s => s.id == SERVICEID);
            service = !service ? await Service.findOne({ id: SERVICEID }) : service;
            if (!service)
                return res.error(respCode.get(res, respCode.ERR_SERVICE_UNAVAILABLE));
            let checkCurrency = await Currency.findOne({ code: CURRENCY });
            if (!checkCurrency || checkCurrency.status == 0) {
                return res.error(respCode.get(res, respCode.ERR_WRONG_CURRENCY));
            }
            let sender = null, receiver = null, objectShop = null;
            if (SENDERPHONE) {
                sender = await sails.models[SENDERCLIENT].findOne({ phone: SENDERPHONE, status: constant.STATUS.ACTIVE });
                if (!sender) {
                    return res.error(respCode.get(res, respCode.ERR_INVALID_SENDER));
                }
                sender.avatar = sender.avatar ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + sender.avatar : '';

                SENDERUSERID = sender.id;
                req.body.SENDERUSERID = sender.id;
            }
            if (RECEIVERPHONE) {
                receiver = await sails.models[RECEIVERCLIENT].findOne({ phone: RECEIVERPHONE, status: constant.STATUS.ACTIVE });
                if (!receiver) {
                    return res.error(respCode.get(res, respCode.ERR_INVALID_RECEIVER));
                }
                RECEIVERUSERID = receiver.id;
                req.body.RECEIVERUSERID = receiver.id;
                receiver.avatar = receiver.avatar ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + receiver.avatar : '';
            }
            if (SHOPID) {
                objectShop = await Shop.findOne({ id: SHOPID });
                if (!objectShop || (objectShop.owner && objectShop.owner.id != receiver.id)) {
                    return res.error(respCode.get(res, respCode.ERR_ACCESS_SHOP));
                }
                objectShop.shopImage = objectShop.shopImages && objectShop.shopImages[0] ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + objectShop.shopImages[0] : '';
            }
            if (REQUESTID) {
                let request = await Request.findOne({ id: REQUESTID });
                if (!request || !request.target || request.target.phone !== SENDERPHONE || request.target.client !== SENDERCLIENT || request.user.phone !== RECEIVERPHONE || request.user.client !== RECEIVERCLIENT || !request.service || request.service.id != SERVICEID || request.amount != AMOUNT || request.currency != currency) {
                    return res.error(respCode.get(res, respCode.ERR_REQUEST_INVALID));
                }
                if (request.status == constant.STATUS.DONE) {
                    return res.error(respCode.get(res, respCode.ERR_REQUEST_PAID));
                }
                if (request.status == constant.STATUS.EXPIRED || moment().diff(moment(request.expiredAt)) >= 0) {
                    return res.error(respCode.get(res, respCode.ERR_REQUEST_EXPIRED));
                }
                if (request.status == constant.STATUS.CANCELLED) {
                    return res.error(respCode.get(res, respCode.ERR_REQUEST_CANCELED));

                }

            }
            let rs = await ServiceConfig.findOne({ service: SERVICEID, offer: user.offer });
            if (rs) {
                let data = Object.assign({ amount: AMOUNT, currency: CURRENCY, sender: sender, receiver: receiver, shop: objectShop }, req.body);
                let fee = await Fee.calculateWithAmount(rs.fees, rs.distributions, data);
                let discount = await Discount.calculateWithAmount(rs.discounts, data);
                if (fee && fee.status == 0) {
                    data.DEBITFEE = fee.totalDebitFee;
                    data.CREDITFEE = fee.totalCreditFee;
                }
                if (discount && discount.status == 0) {
                    data.DEBITDISCOUNT = discount.totalDebitDiscount;
                    data.CREDITDISCOUNT = discount.totalCreditDiscount;
                }


                let setPublicFields = JSON.parse(JSON.stringify(Config.data.CONFIG_CHECK_REQUEST && Config.data.CONFIG_CHECK_REQUEST.subConfigs.RESPONSE_FIELD ? Config.data.CONFIG_CHECK_REQUEST.subConfigs.RESPONSE_FIELD.value[service.code].FIELD : {}));
                if (!setPublicFields) {
                    return res.error(respCode.get(res, respCode.BAD_SYSTEM_CONFIG_INFO));
                }

                let display = common.mappingDataFromObject(data, setPublicFields)
                return res.ok({ data: display })
            }
            else {
                return res.error(respCode.get(res, respCode.ERR_SERVICE_CONFIG));

            }
        } catch (err) {
            log.logFile('RequestController', 'checkRequestTransaction', err.stack);
            return res.serverError();

        }
    },

    /****
    * @author  Dev02
    * @function: mappingDataTransaction
    * @creator  : Dev02: init function 
    * @editor1 : Dev02 : add check currency, check sender, check reciver, amount(14/8/2020)
    * @editor2 : Dev02 : Check Voucher(27/08/2020)
    */
    mappingDataTransaction: async (req, res) => {
        try {
            let { SERVICEID, AMOUNT, MESSAGE, SENDERPHONE, SENDERCLIENT, RECEIVERPHONE, RECEIVERCLIENT, CURRENCY, SHOPID, SUBUSERPHONE, SUBUSERCLIENT, VOUCHER, RECEIVERUSERID, SENDERUSERID, LOGO } = req.body;
            let { user, client } = req.info;

            if (!SERVICEID || !AMOUNT || !SENDERPHONE || !SENDERCLIENT || isNaN(AMOUNT) || !RECEIVERPHONE || !RECEIVERCLIENT)
                return res.invalidParams();
            req.body.AMOUNT = Number(AMOUNT);
            AMOUNT = Number(AMOUNT);
            let currency = CURRENCY || Config.data.LOCAL_CURRENCY.value;
            let service = Object.keys(Service.cache).map(g => Service.cache[g]).find(s => s.id == SERVICEID);
            if (!service)
                return res.error(respCode.get(res, respCode.ERR_SERVICE_UNAVAILABLE));

            let checkCurrency = await Currency.findOne({ code: CURRENCY });
            if (!checkCurrency || checkCurrency.status == 0) {
                return res.error(respCode.get(res, respCode.ERR_WRONG_CURRENCY));
            }

            if (AMOUNT < 0) {
                return res.error(respCode.get(res, respCode.ERR_WRONG_AMOUNT));
            }
            if (SENDERPHONE) {
                let sender = await sails.models[SENDERCLIENT].findOne({ phone: SENDERPHONE, status: constant.STATUS.ACTIVE });
                if (!sender) {
                    return res.error(respCode.get(res, respCode.ERR_INVALID_SENDER));
                }
                SENDERUSERID = sender.id;
                req.body.SENDERUSERID = sender.id;

            }
            if (RECEIVERPHONE) {
                let receiver = await sails.models[RECEIVERCLIENT].findOne({ phone: RECEIVERPHONE, status: constant.STATUS.ACTIVE });
                if (!receiver) {
                    return res.error(respCode.get(res, respCode.ERR_INVALID_RECEIVER));
                }
                RECEIVERUSERID = receiver.id;
                req.body.RECEIVERUSERID = receiver.id;

            }


            if (RECEIVERCLIENT && VOUCHER && SHOPID && RECEIVERUSERID && SENDERUSERID) {
                let result = await Loyalty.doRequest('POST', { voucherId: VOUCHER, partnerCustomerId: SENDERUSERID, partnerTransactionAmount: AMOUNT, partnerMerchantId: RECEIVERUSERID, partnerShopId: SHOPID, partnerServiceId: SERVICEID }, Config.data.LOYALTY_CONFIG.subConfigs.URL_VERIFY_VOUCHER.value)
                if (result.err != respCode.CODESUCCESS) {
                    // return res.error(respCode.get(res, respCode.ERR_VOUCHER));
                    return res.json(result);
                }
            }
            if (VOUCHER && (!RECEIVERCLIENT || !SHOPID || !RECEIVERUSERID || !RECEIVERUSERID || !SENDERUSERID)) {
                return res.error(respCode.get(res, respCode.ERR_VOUCHER));
            }
            let rs = await ServiceConfig.findOne({ service: SERVICEID, offer: user.offer });
            if (rs) {
                let data = Object.assign({ amount: AMOUNT, currency: CURRENCY }, req.body);
                let fee = await Fee.calculateWithAmount(rs.fees, rs.distributions, data);
                let discount = await Discount.calculateWithAmount(rs.discounts, data);
                if (fee && fee.status == 0) {
                    data.DEBITFEE = fee.totalDebitFee;
                    data.CREDITFEE = fee.totalCreditFee;
                }
                if (discount && discount.status == 0) {
                    data.DEBITDISCOUNT = discount.totalDebitDiscount;
                    data.CREDITDISCOUNT = discount.totalCreditDiscount;
                }
                let setPublicFields = JSON.parse(JSON.stringify(Config.data.CONFIG_CHECK_REQUEST && Config.data.CONFIG_CHECK_REQUEST.subConfigs.MAPPING_FIELD ? Config.data.CONFIG_CHECK_REQUEST.subConfigs.MAPPING_FIELD.value[service.code].FIELD : {}));
                if (!setPublicFields) {
                    return res.error(respCode.get(res, respCode.BAD_SYSTEM_CONFIG_INFO));
                }
            
                let display = common.mappingDataFromObject(data, setPublicFields)
                return res.ok({ data: display })
            }
            else {
                return res.serverError();
            }
        } catch (err) {
            log.logFile('RequestController', 'mappingDataTransaction', err.stack);
            return res.serverError();

        }
    },

    // Dev01 changed in 6/9/2019
    customerRequestTransfer: async (req, res) => {
        let dt = await Request.customerRequestTransfer(req, res);
        if (dt && dt.err == respCode.OK.err) {
            return res.json(dt);
        }
        else {
            return res.error(dt);

        }
    },

    customerConfirmRequestTransfer: async (req, res) => {
        try {
            let dt = await Request.customerRequestTransfer(req, res);
            if (dt && dt.err == respCode.OK.err) {
                let request = await Request.createRequest(dt.data);
                if (request) {
                    request.phone = dt.data.user.phone;
                    request.date = moment(request.createdAt).format('HH:mm DD/MM/YYYY');

                    pubsub.publish('TRANSFERRING_REQUESTED', {
                        user: dt.data.target,
                        request: request
                    });

                    return res.ok({ data: request });
                }
                else {
                    log.logFile('RequestController', 'customerConfirmRequestTransfer', 'Request.createRequest')
                    return res.serverError();
                }
            }
            else {
                return res.error(dt);
            }

        } catch (err) {
            log.logFile('RequestController', 'customerConfirmRequestTransfer', err.message)
            return res.serverError();

        }

    },

  



    merchantRequestPayment: async (req, res) => {
        let dt = await Request.merchantRequestPayment(req, res);
        if (dt && dt.err == respCode.OK.err) {
            return res.ok(dt);
        } else {
            return res.error(dt);
        }
    },

    merchantConfirmRequestPayment: async (req, res) => {
        try {
            let dt = await Request.merchantRequestPayment(req, res);
            if (dt && dt.err == respCode.OK.err) {
                let request = await Request.createRequest(dt.data);
                if (request) {
                    request.merchant = dt.data.user.name;
                    request.date = moment(request.createdAt).format('HH:mm DD/MM/YYYY');
                    pubsub.publish('PAYING_MERCHANT_REQUESTED', {
                        user: dt.data.target,
                        request: request
                    });
                    res.ok({ data: request });
                }
                else {
                    log.logFile('RequestController', 'merchantConfirmRequestPayment', 'Request.createRequest')

                    return res.serverError();

                }
            }
            else {
                return res.error(dt);

            }
        } catch (err) {
            log.logFile('RequestController', 'merchantConfirmRequestPayment', err.stack)

            return res.serverError();

        }

    },
    cancelRequest: (req, res) => {
        let { rid } = req.body;
        let { user } = req.info;

        if (!rid) return res.invalidParams();

        Request.findOne({ id: rid, 'target.id': user.id }).then(request => {
            if (!request) return res.invalidParams();
            if (request.status !== constant.STATUS.PENDING)
                return res.error(respCode.get(res, respCode.ERR_ACTION_CANNOT_CANCEL));

            request.status = constant.STATUS.CANCELLED;
            request.statusChangedAt = new Date();
            request.save().then(() => {
                res.ok();
            })
        })
    },


    findRequests: (req, res) => {
        let { skip, limit, createdAt, userCli } = req.body;

        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;

        if (createdAt) {
            if (createdAt['<=']) createdAt['<='] = new Date(createdAt['<=']);
            if (createdAt['>=']) createdAt['>='] = new Date(createdAt['>=']);
        }

        let query = {
            skip, limit, sort: 'createdAt DESC',
            createdAt,
            client: userCli,
        }

        Object.keys(query).forEach(key => { query[key] === null && delete query[key] });

        Request.find(query).then(requests => {
            Request.count(query).then(count => {
                res.ok({ data: requests, count })
            })
        }, err => {
            res.serverError({ message: err.message });
        })
    },


    userFindRequest: async (req, res) => {
        let { start, number, startDate, endDate, serviceId, status, shopId } = req.body;
        try {
            if (!startDate || !endDate) {
                return res.invalidParams()
            }
            let { user } = req.info;
            let skip = start || 0;
            let limit = number || constant.NUM_LIST_ITEM;

            let query = {

                where: {
                    'processedBy.id': user.id,
                    'service.id': serviceId ? serviceId : null,
                }

            }
            if (startDate && endDate) {
                query.where.createdAt = {
                    ">=": new Date(moment(startDate).startOf('day').format()),
                    "<=": new Date(moment(endDate).endOf('day').format())
                };
            }
            if (status && status == constant.STATUS.EXPIRED) {
                query.where.status = constant.STATUS.PENDING;
                query.where.expiredAt = { "<=": new Date() }
            } else if (status && status == constant.STATUS.PENDING) {
                query.where.status = status ? status : null;
                query.where.expiredAt = { ">": new Date() }
            } else {
                query.where.status = status ? status : null;
            }

            if (shopId) {
                query.where["meta.shopId"] = shopId;
            }

            Object.keys(query.where).forEach(key => { query.where[key] === null && delete query.where[key] });

            let requests = await Request.find(query).meta({ enableExperimentalDeepTargets: true }).skip(skip).limit(limit).sort('createdAt DESC');
            requests.map(function (x, index) {
                if (x.status == 'pending' && moment().diff(moment(x.expiredAt), 'seconds') >= 0) {
                    requests[index].status = 'expired';

                }
            })

            let count = await Request.count(query.where).meta({ enableExperimentalDeepTargets: true });
            res.ok({ count, data: requests })
        } catch (err) {
            log.logFile('RequestController', 'userFindRequest', err.stack)
            res.serverError({ message: err.message });

        }

    },

    /**** 
             * @author  Dev02
             * @function: checkPhone
             * @creator  :Dev02: init function
             * @editor1 : Dev02: change search by phone or name (29.11.2019)
             * @editor2 : Dev02: add client for search by client (25.2.2021)
          */

    // Dev01 edit in 29.11.2019 - function get information of customer spend  for search in app AGENT, MERCHANT, CUSTOMER

    checkPhone: async (req, res) => {
        let { phone, client, type } = req.body;
        if (!phone)
            return res.invalidParams();
        client = client ? client : "customer";
        let query = { where: { or: [{ phone: phone.trim() }, { code: phone.trim() }], status: constant.STATUS.ACTIVE } };
        if (type) query.where.type = type;
        let select = ['id', 'code', 'name', 'phone', 'type'];
        if (client == 'merchant') select.push('merchantId');
        let user = await sails.models[client].findOne(query).select(select);
        if (!user) {
            return res.error(respCode.ERR_INVALID_ACCOUNT_USER);
        } else {
            return res.ok({ data: user });
        }

    },


    requestCashOut: async (req, res) => {
        try {
            let dt = await Request.requestCashOut(req, res);
            if (dt && dt.err == respCode.OK.err) {
                return res.ok(dt);
            } else {
                return res.error(dt);
            }
        } catch (err) {
            log.logFile('RequestController', 'requestCashOut', err.stack)
            return res.serverError();
        }
    },

    confirmRequestCashOut: async (req, res) => {
        try {
            let dt = await Request.requestCashOut(req, res);
            if (dt && dt.err == respCode.OK.err) {
                let request = await Request.createRequest(dt.data);
                if (request) {
                    request.merchant = dt.data.user.name;
                    request.Date = moment(request.createdAt).format('HH:mm DD/MM/YYYY');
                    pubsub.publish('CASH_OUT_REQUESTED', {
                        user: dt.data.target,
                        request: request
                    });
                    return res.ok({ data: request });
                }
                else {
                    log.logFile('RequestController', 'confirmRequestCashOut', 'confirmRequestCashOut')
                    return res.serverError();

                }
            } else {
                return res.error(dt);
            }

        } catch (err) {
            log.logFile('RequestController', 'confirmRequestCashOut', err.stack)
            return res.serverError();

        }
    }
};

