/**
 * Request.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */
const moment = require('moment');

module.exports = {
    PUBLIC_FIELDS: ['id', 'code', 'name', 'amount', 'currency', 'message', 'service', 'type', 'user', 'type', 'target', 'transRefId', 'processedBy', 'serviceTarget', 'processedAt', 'meta', 'expiredAt', 'extTransId', 'extRefNumber', 'shop', 'modifiableAmount'],
    EXTERNAL_FIELDS: { 'extTransId': 'externalTransactionId', 'id': 'referenceNumber', 'thirdPartyData': 'externalAdditionalData' },
    INTERNAL_FIELDS: { 'extTransId': 'transactionId' },
    TRANSACTION_FIELDS: ['id', 'type', 'expiredAt', 'extTransId'],

    TYPE: {
        TRANSFER: 'transfer',
        CASH_OUT: 'cashout',
        PAY_MERCHANT: 'paymerchant',
        PAY_ONLINE_MERCHANT: 'payonlinemerchant',
        RTP_PAYMENT: 'rtppayment'

    },
    STATUS: {
        PENDING: 'pending',// status for pennding
        AUTHRIZED: 'done',// status for auth
        CANCEL: 'cancelled',
        INIT: 'init',


    },

    attributes: {
        code: { type: 'string', required: true },
        name: { type: 'string', required: true },
        amount: { type: 'number', required: true, columnType: 'float' },
        currency: { type: 'string', required: true },

        message: { type: 'string', defaultsTo: '' },

        /**
         * @description service associate with request
         * @format {id, name}
         */
        service: { type: 'json', required: true },

        /**
         * @description type of request
         */
        type: {
            type: 'string',
            isIn: ['transfer', 'cashout', 'paymerchant', 'payonlinemerchant', 'rtppayment'],
            defaultsTo: 'transfer'
        },

        /**
         * @description user make request, maybe subscriber (request transfer), merchant (request pay merchant), agent (request cashout)
         * @format {id, name, phone, client}
         */
        user: { type: 'json', required: true },//customer or agent or merchant {id, name, phone,client}
        /**
         * @description user receiver request, they should be subscriber
         * @format {id, name, phone, client}
         */
        target: { type: 'json', required: true },//{id, name, phone,client}
        transRefId: { type: 'string' }, //refer to transactionTrail, id of transactionTrail

        /**
         * @description user make request, they should be the same with user in case agent or merchant send request cashout or paymerchant
         * @format {id, name, phone, client}
         */
        processedBy: { type: 'json' },//if exist, be subagent

        processedAt: { type: 'ref', columnType: 'datetime' },//if exist, be subagent
        /**
         * @description store some additional info if needed
         */
        meta: { type: 'json', defaultsTo: {} }, //{fee,extMachId,thirdPartyData,shopId}

        status: { type: 'string', isIn: ['pending', 'cancelled', 'done', 'timeout'], defaultsTo: 'pending' },
        lockedBy: { type: 'json', defaultsTo: {} },
        activatedBy: { type: 'json', defaultsTo: {} },
        statusChangedAt: { type: 'ref', columnType: 'datetime' },
        expiredAt: { type: 'ref', columnType: 'datetime' },
        devGrp: { type: 'number', defaultsTo: 0, columnType: 'integer' },//for only dev
        serviceTarget: { type: 'string', defaultsTo: '', allowNull: true },
        extTransId: { type: 'string', defaultsTo: '', allowNull: true },
        extRefNumber: { type: 'string', defaultsTo: '', allowNull: true },
        // extMachId: { type: 'string', defaultsTo: '', allowNull: true }
        shop: { type: 'json' },
        fees: { type: 'json', defaultsTo: { debitFee: 0, creditFee: 0 } },
        discounts: { type: 'json', defaultsTo: { debitDiscount: 0, creditDiscount: 0 } },
        requestBody: { type: "json", defaultsTo: {} }, // body for request
        originTransRefId: { type: "string", defaultsTo: "", allowNull: true },
        modifiableAmount: { type: 'number', isIn: [0, 1], defaultsTo: 0 } // is 1 if amount is allowed when accepting and 0 when not allowed
    },


    createRequest: (opts) => {
        return new Promise((resolve, reject) => {
            let { service, amount, currency, user, target, processedBy, meta, expiredAt, message, modifiableAmount } = opts;
            console.log('check input: ' + service + ', ' + amount + ', ' + currency + ', ' + user + ', ' + target)
            if (!service || !amount || !currency || !user || !target)// || (agent && !meta))
                reject(respCode.BAD_REQUEST);

            Request.create({
                code: moment().format(Config.data.REGEX_RULE.subConfigs.REQUESTID_FORMAT.value) + common.createDigitsCode('request', 6),
                name: service.name, amount, currency, message,
                service: {
                    id: service.id, code: service.code, name: service.name
                },
                user: {
                    id: user.id, name: user.name, phone: user.phone, client: user.client
                },
                target: {
                    id: target.id, name: target.name, phone: target.phone, client: target.client,
                },
                processedBy: processedBy,
                expiredAt: expiredAt || null,
                meta,
                modifiableAmount: modifiableAmount || 0,
            }).then(request => {
                resolve(request);
            }, err => {
                reject(Object.assign(respCode.INTERNAL_SERVER_ERROR, { message: err.message }));
            })
        })
    },
    /**
          * @author  Dev01
          * @function: createPaymentPush
          * @creator  : Dev01: init function
          * @editor1 : Dev02: add serviceTarget to  createPaymentPush (26/2/2020)
        * @editor2  : Dev02: add log file and validate target  (06/06/202)
 
          
       
       */
    createPaymentPush: async opts => {
        opts = common.convertToNestedFromFlat(opts);
        let { MACHID, AMOUNT, CURRENCY, TRANSACTIONID, THIRDPARTYDATA, PAYMENTPUSHTYPE, RECEIVERPHONE, RECEIVERCLIENT, MESSAGE, merchant, fees, serviceTarget } = opts;

        try {

            let service = PAYMENTPUSHTYPE == Request.TYPE.PAY_ONLINE_MERCHANT ?
                Service.cache[Service.id.PAY_ONLINE_MERCHANT] : Service.cache[Service.id.PAY_MERCHANT];
            let shop
            if (merchant && merchant.id) {
                shops = await Shop.find({ 'owner.id': merchant.id, isDefault: true }).select(['id', 'name', 'shopImages']).meta({ enableExperimentalDeepTargets: true }).limit(1).sort('id asc');
            }
            shop = shops && shops.length > 0 ? shops[0] : ""

            let target = await sails.models['customer'].findOne({ phone: RECEIVERPHONE, status: constant.STATUS.ACTIVE });
            if (!target) {
                return { status: 1, err: 1, message: 'Not found target' }
            }
            let code = common.createCode('request', 12);
            let data = {
                code,
                name: service.name,
                amount: AMOUNT,
                currency: CURRENCY,
                service: {
                    id: service.id, code: service.code, name: service.name
                },
                user: {
                    id: merchant.id,
                    name: merchant.name,
                    phone: merchant.phone,
                    owner: merchant.owner,
                    client: 'merchant'
                },
                target: {
                    id: target.id, name: target.name, phone: target.phone, client: 'customer',
                },
                type: PAYMENTPUSHTYPE,
                message: MESSAGE,
                meta: {
                    fee: fees,
                    extMachId: MACHID,
                    thirdPartyData: THIRDPARTYDATA ? THIRDPARTYDATA : '',
                    discount: {
                        debitDiscount: 0, creditDiscount: 0
                    }
                },

                processedBy: {
                    id: merchant.id,
                    name: merchant.name,
                    phone: merchant.phone,
                    owner: merchant.owner,
                    client: 'merchant'
                },
                processedAt: new Date(),
                expiredAt: moment().add(Config.data.CONFIG_REQUEST.subConfigs.EXPIRED_TIME_PAY_MERCHANT.value, 'minutes').toDate(),
                extTransId: TRANSACTIONID,
                extRefNumber: code,
                serviceTarget,
                fees,
                discounts: {
                    debitDiscount: 0, creditDiscount: 0
                }, shop
            }

            let request = await Request.create(data);
            pubsub.publish('PAYING_MERCHANT_REQUESTED', {
                user: request.target,
                request: request
            });
            request = common.filterPublicFields('Request', request, false, 'TRANSACTION_FIELDS')
            return { ...request, status: 0, err: 0, message: '' };
        } catch (e) {
            sails.log(e);
            log.logFile('Request', 'createPaymentPush', err.stack);
            return { status: 1, err: 1, message: e.message }
        }
    },

    bootstrap: () => {
        pubsub.subscribe('REQUEST_CREATED', handleRequestCreated);
        pubsub.subscribe('TRANSFERRING_REQUESTED', handleTransferringRequested);
        pubsub.subscribe('PAYING_MERCHANT_REQUESTED', handlePayingMerchantRequested);
        pubsub.subscribe('CASH_OUT_REQUESTED', handleCashOutRequested);
        pubsub.subscribe('TRANSACTION_SUCCESS', handleAcceptRequest);
        pubsub.subscribe('UPDATE_REQUEST', handleUpdateRequest)
    },

    checkRequest: async function (opts) {
        try {
            let { requestId, targetPhone, service, REQUESTID } = opts, query = { id: requestId || REQUESTID };

            if (targetPhone && service) {
                query = {
                    id: requestId || REQUESTID,
                    "target.phone": targetPhone,
                    "service.id": service,
                }
            }
            let result = await Request.findOne(query).meta({ enableExperimentalDeepTargets: true });
            if (result) {
                return { err: 200, data: result };
            } else {
                return respCode.ERR_REQUEST_NOT_EXISTED;
            }
        } catch (e) {
            log.logFile('Request', 'checkRequest', 'error', e.stack)
            return respCode.INTERNAL_SERVER_ERROR
        }
    },

    checkRequestExpired: async function (otps) {
        let { requestId, targetPhone, service } = otps;
        let result = await Request.findOne({
            id: requestId,
            'target.phone': targetPhone,
            'service.id': service,

        }).meta({ enableExperimentalDeepTargets: true });
        if (result) {
            if (result.status == 'expired' || moment().diff(moment(result.expiredAt), 'seconds') >= 0) {
                return (respCode.ERR_EXPIRED_CODE);

            }
            else {
                return ({ err: 200, data: result });

            }
        }
        else {
            return (respCode.ERR_REQUEST_EXPIRED)
        }


    },

    checkRequestUsed: async function (otps) {
        let { requestId, targetPhone, service } = otps;
        let result = await Request.findOne({
            id: requestId,
            'target.phone': targetPhone,
            'service.id': service,
            status: Request.STATUS.PENDING
        }).meta({ enableExperimentalDeepTargets: true });
        if (result) {
            return ({ err: 200, data: result });
        }
        else {
            return (respCode.ERR_REQUEST_EXPIRED)
        }

    },

    /****
    * @author  Dev02
    * @function: customerRequestTransfer 
    * @creator  :Dev02: init function 
    * @editor1  :Dev02: Edit errorcode  (17/6/2020)
 
    
    */

    customerRequestTransfer: async (req, res) => {
        let { phone, amount, currency, message, modifiableAmount, expiredAt } = req.body;
        let { user, client } = req.info;

        if (!phone || !amount || !currency || isNaN(amount) || amount < 0)
        // return res.invalidParams();
        {
            return respCode.INVALID_PARAMS

        }


        if (phone == user.phone) {
            return respCode.ERR_REQUEST_WRONG_PHONE;
        }

        let service = Service.cache[Service.id.TRANSFER];
        if (!service)
        {
            return respCode.ERR_SERVICE_UNAVAILABLE

        }
        if (!Currency.cache[currency])
        {
            return respCode.ERR_CURRENCY_UNAVAILABLE
        }
        try {
            let target = await Customer.findOne({ phone: phone, status: constant.STATUS.ACTIVE });
            if (!target) {
                return respCode.ERR_INVALID_ACCOUNT_USER;
            }
            let rs = await ServiceConfig.findOne({ service: service.id, offer: target.offer })
            if (rs) {
                target.client = 'customer';
                let data = {
                    name: service.name,
                    amount: amount,
                    currency: currency,
                    service: {
                        id: service.id, code: service.code, name: service.name
                    },
                    user: {
                        id: user.id, name: user.name, phone: user.phone, client: client.code
                    },
                    target: {
                        id: target.id, name: target.name, phone: target.phone, client: target.client,
                    },
                    type: Request.TYPE.TRANSFER,
                    message: message,
                    meta: {
                        fee: {
                            debitFee: 0,
                            creditFee: 0
                        },
                        discount: {
                            debitDiscount: 0, creditDiscount: 0
                        }
                    },
                    fees: {
                        debitFee: 0,
                        creditFee: 0
                    },
                    discounts: {
                        debitDiscount: 0, creditDiscount: 0
                    },
                    processedBy: { id: user.id, name: user.name, phone: user.phone, owner: user.owner },
                    processedAt: new Date(),
                    expiredAt: expiredAt ? moment(expiredAt).toDate() : moment().add(Config.data.CONFIG_REQUEST.subConfigs.EXPIRED_TIME_REQUEST_TRANSFER.value, 'minutes').toDate(),
                    modifiableAmount: modifiableAmount || 0
                }
                let inputs = {
                    amount: amount,
                    currency: currency,
                    RECEIVERPHONE: user.phone,
                    RECEIVERCLIENT: client.code,
                    SENDERPHONE: phone,
                    SENDERCLIENT: 'customer'

                }
                let fee = await Fee.calculateWithAmount(rs.fees, rs.distributions, inputs);
                let discount = await Discount.calculateWithAmount(rs.discounts, inputs);
                if (fee.status || discount.status) {
                    return respCode.BAD_SYSTEM_CONFIG_INFO;
                }
                if (fee && fee.status == 0) {
                    fee.feeCalculating.forEach(el => {
                        data.meta.fee.debitFee += el.feeValue && el.feeValue.debit ? el.feeValue.debit : 0;
                        data.meta.fee.creditFee += el.feeValue && el.feeValue.credit ? el.feeValue.credit : 0;
                        data.fees.debitFee += el.feeValue && el.feeValue.debit ? el.feeValue.debit : 0;
                        data.fees.creditFee += el.feeValue && el.feeValue.credit ? el.feeValue.credit : 0;
                    })
                }
                if (discount && discount.status == 0) {
                    data.meta.discount.debitDiscount = discount.totalDebitDiscount;
                    data.meta.discount.creditDiscount = discount.totalCreditDiscount;
                    data.discounts.debitDiscount = discount.totalDebitDiscount;
                    data.discounts.creditDiscount = discount.totalCreditDiscount;
                }
                return ({ err: respCode.OK.err, data: data });

            }
            else {
                return respCode.BAD_SYSTEM_CONFIG_INFO


            }
        } catch (err) {
            log.logFile('customerRequestTransfer', err.message);
            return respCode.INTERNAL_SERVER_ERROR;

        }

    },


    /****
    * @author  Dev02
    * @function: merchantRequestPayment
    * @creator  :Dev02: init function 
    * @editor1  :Dev02: Edit errorcode  (17/6/2020)
    
     
    */
    merchantRequestPayment: async (req, res) => {
        try {
            let { phone, amount, currency, message, shopId } = req.body;
            let { user, client } = req.info;

            if (!phone || !amount || !currency || isNaN(amount) || amount <= 0)
            {
                return respCode.INVALID_PARAMS

            }

            if (shopId && !await auth.validateAccessShop(user, shopId)) {
                return respCode.ERR_ACCESS_SHOP;

            }
            if (!shopId) {
                let owner = user.owner && user.owner.id ? user.owner : user;
                let shops = await Shop.findOne({ "owner.id": owner.id, isDefault: true }).select(['id', 'name', 'shopImages']).meta({ enableExperimentalDeepTargets: true });
                shopId = shops ? shops.id : ""

            }

            let service = Service.cache[Service.id.PAY_MERCHANT];
            if (!service) {
                return respCode.ERR_SERVICE_UNAVAILABLE;
            }

            let checkCurrency = await Currency.findOne({ code: currency });
            if (!checkCurrency || checkCurrency.status == 0) {
                return respCode.ERR_WRONG_CURRENCY;

            }
            let target = await Customer.findOne({ phone: phone, status: constant.STATUS.ACTIVE });
            if (!target)
            {
                return respCode.ERR_INVALID_ACCOUNT_USER;
            }
            else {
                blacklistQuery = { or: [{ 'blockBy.phone': target.phone }], 'blockLevel.type': { '!=': Blacklist.LEVEL.UPGRADE_KYM } };
                let devicesReceiver = await Device.find({ 'user.id': target.id, client: 'customer' }).meta({ enableExperimentalDeepTargets: true });
                if (devicesReceiver && devicesReceiver.length) {
                    blacklistQuery.or.push({ 'blockBy.deviceId': devicesReceiver.map(el => el.deviceId) });
                }
                let blacklists = await Blacklist.find(blacklistQuery).meta({ enableExperimentalDeepTargets: true });
                for (let bl of blacklists) {
                    let templateId = bl.blockLevel.notification;
                    let blacklisttarget = bl.blockLevel.target;
                    Notification.pushTemplateToGroupUser({ templateId: templateId, groups: blacklisttarget, data: { ...bl, receiverPhone: target.phone, transRefId: '' } }).then(rs => {
                      log.logFile('validateReceiverBlacklist', 'checkBlacklist', 'noti SUCCESS', rs);
                    }, err => {
                      log.logFile('validateReceiverBlacklist', 'checkBlacklist', 'noti FAILED', { err: err.stack || err.message });
                    });
                    if (bl.blockLevel.level !== Blacklist.LEVEL.WARNING) {
                      return respCode.CUSTOMER_IS_BLACKLIST;
                    }
                  }
            }
            let rs = await ServiceConfig.findOne({ service: service.id, offer: target.offer });
            if (rs) {
                target.client = 'customer';
                let processedBy = {
                    id: user.id, name: user.name, phone: user.phone, client: client.code
                }
                if (user.owner) {
                    processedBy.owner = user.owner && user.owner.id ? { id: user.owner.id, name: user.owner.name, phone: user.owner.phone, client: client.code } : '';
                }

                let data = {
                    name: service.name,
                    amount: amount,
                    currency: currency,
                    service: {
                        id: service.id, code: service.code, name: service.name
                    },
                    serviceTarget: service.id,

                    user: user.owner && user.owner.id ? { id: user.owner.id, name: user.owner.name, phone: user.owner.phone, client: client.code } : { id: user.id, name: user.name, phone: user.phone, client: client.code },
                    target: {
                        id: target.id, name: target.name, phone: target.phone, client: target.client,
                    },
                    type: Request.TYPE.PAY_MERCHANT,
                    message: message,
                    meta: {
                        fee: {
                            debitFee: 0,
                            creditFee: 0
                        },
                        discount: {
                            debitDiscount: 0,
                            creditDiscount: 0
                        },
                        shopId: shopId ? shopId : '',
                    },
                    fees: {
                        debitFee: 0,
                        creditFee: 0
                    },
                    discounts: {
                        debitDiscount: 0, creditDiscount: 0
                    },

                    processedBy,
                    processedAt: new Date(),
                    expiredAt: moment().add(Config.data.CONFIG_REQUEST.subConfigs.EXPIRED_TIME_PAY_MERCHANT.value, 'minutes').toDate()

                }
                let inputs = {
                    amount: amount,
                    currency: currency,
                    RECEIVERPHONE: user.owner ? user.owner.phone : user.phone,
                    RECEIVERCLIENT: client.code,
                    SENDERPHONE: phone,
                    SENDERCLIENT: 'customer',
                    SHOPID: shopId ? shopId : ""

                }
                let fee = await Fee.calculateWithAmount(rs.fees, rs.distributions, inputs);
                let discount = await Discount.calculateWithAmount(rs.discounts, inputs);
                if ((fee && fee.status) || (discount && discount.status)) {
                    return respCode.BAD_SYSTEM_CONFIG_INFO;

                }
                if (fee && fee.status == 0) {
                    fee.feeCalculating.forEach(el => {
                        data.meta.fee.debitFee += el.feeValue && el.feeValue.debit ? el.feeValue.debit : 0;
                        data.meta.fee.creditFee += el.feeValue && el.feeValue.credit ? el.feeValue.credit : 0;
                        data.fees.debitFee += el.feeValue && el.feeValue.debit ? el.feeValue.debit : 0;
                        data.fees.creditFee += el.feeValue && el.feeValue.credit ? el.feeValue.credit : 0;
                    })
                }
                if (discount && discount.status == 0) {
                    data.meta.discount.debitDiscount = discount.totalDebitDiscount;
                    data.meta.discount.creditDiscount = discount.totalCreditDiscount;
                    data.discounts.debitDiscount = discount.totalDebitDiscount;
                    data.discounts.creditDiscount = discount.totalCreditDiscount;
                }

                return ({ err: respCode.OK.err, data: data });
            }

            else {
                return respCode.BAD_SYSTEM_CONFIG_INFO;

            }


        } catch (err) {
            log.logFile("Request", "merchantRequestPayment", err.stack)
            return respCode.INTERNAL_SERVER_ERROR;


        }
    },

    // edit by Dev03 25/10/2019 remove cache service and currency
    /**** 
         * @author  Dev02
         * @function: requestCashOut
         * @creator  :Dev02: init function
         * @editor1 : Dev03:  remove cache service and currency ( 25/10/2019 )
        * @editor2 : Dev02:  Add log and change message ( 21/1/2021 )
 
    
      */
    requestCashOut: async (req, res) => {
        try {
            let { phone, amount, currency, message, userType } = req.body;
            let clientTarget = req.body.client || 'customer'
            let { user, client } = req.info;
            user.client = client.code;

            if (!phone || !amount || !currency || isNaN(amount) || amount < 0)
            {
                return respCode.INVALID_PARAMS

            }
            let serviceCode = clientTarget == 'merchant' ? Service.id.MERCHANT_CASHOUT_MA : Service.id.CASHOUT_AGENT
            if (userType && userType === 'corporate') {
                if (user.offer == Config.data.AGENT_CONFIG.subConfigs.MASTER_AGENT_OFFER.value)
                    serviceCode = Service.id.CORPORATE_CASHOUT_MASTERAGENT
                else
                    serviceCode = Service.id.CORPORATE_CASHOUT_AGENT
            }
            let service = await Service.findOne({ where: { code: serviceCode } })
            let checkCurrency = await Currency.findOne({ where: { code: currency } })
            if (!service)
            {
                return respCode.ERR_SERVICE_UNAVAILABLE;
            }
            if (!checkCurrency) {
                return respCode.ERR_CURRENCY_UNAVAILABLE
            }
            let target = await sails.models[clientTarget.toLowerCase()].findOne({ phone: phone, status: constant.STATUS.ACTIVE });
            if (!target) {
                return respCode.ERR_INVALID_ACCOUNT_USER;
            }
            let userStatistic = sails.models[`${clientTarget.toLowerCase()}statistic`] &&
                sails.models[`${clientTarget.toLowerCase()}statistic`].getStatistic ?
                await sails.models[`${clientTarget.toLowerCase()}statistic`].getStatistic(target.id, service.id) : null;
            userStatistic = userStatistic ? userStatistic.transParams : { totalDateAmount: 0, totalDateTransaction: 0, totalWeekAmount: 0, totalWeekTransaction: 0, totalMonthAmount: 0, totalMonthTransaction: 0, totalQuarterAmount: 0, totalQuarterTransaction: 0, totalYearAmount: 0, totalYearTransaction: 0 }
            let rs = await ServiceConfig.findOne({ service: service.id, offer: target.offer });
            if (rs) {
                target.client = clientTarget;
                let processedBy = {
                    id: user.id, name: user.name, phone: user.phone, client: client.code
                }
                if (user.owner) {
                    processedBy.owner = user.owner && user.owner.id ? { id: user.owner.id, name: user.owner.name, phone: user.owner.phone, client: client.code } : '';
                }
                let data = {
                    name: service.name,
                    amount: amount,
                    currency: currency,
                    service: {
                        id: service.id, code: service.code, name: service.name
                    },
                    user: {
                        id: user.id, name: user.name, phone: user.phone, client: user.client
                    },
                    target: {
                        id: target.id, name: target.name, phone: target.phone, client: target.client,
                    },
                    type: Request.TYPE.CASH_OUT,
                    message: message,
                    meta: {
                        fee: {
                            debitFee: 0,
                            creditFee: 0
                        },
                        discount: {
                            debitDiscount: 0, creditDiscount: 0
                        }
                    },
                    fees: {
                        debitFee: 0,
                        creditFee: 0
                    },
                    discounts: {
                        debitDiscount: 0, creditDiscount: 0
                    },
                    processedBy,
                    processedAt: new Date(),
                    expiredAt: moment().add(Config.data.CONFIG_REQUEST.subConfigs.EXPIRED_TIME_CASH_OUT.value, 'minutes').toDate()

                }
                let inputs = {
                    amount: amount,
                    currency: currency,
                    RECEIVERPHONE: user.owner ? user.owner.phone : user.phone,
                    RECEIVERCLIENT: client.code,
                    SENDERPHONE: phone,
                    SENDERCLIENT: clientTarget,
                    RECEIVEROFFER: user.offer

                }
                let fee = await Fee.calculateWithAmount(rs.fees, rs.distributions, { ...inputs, ...userStatistic });
                let discount = await Discount.calculateWithAmount(rs.discounts, { ...inputs, ...userStatistic });
                if ((fee && fee.status) || (discount && discount.status)) {
                    return respCode.BAD_SYSTEM_CONFIG_INFO;
                }
                if (fee && fee.status == 0) {
                    fee.feeCalculating.forEach(el => {
                        data.meta.fee.debitFee += el.feeValue && el.feeValue.debit ? el.feeValue.debit : 0;
                        data.meta.fee.creditFee += el.feeValue && el.feeValue.credit ? el.feeValue.credit : 0;
                        data.fees.debitFee += el.feeValue && el.feeValue.debit ? el.feeValue.debit : 0;
                        data.fees.creditFee += el.feeValue && el.feeValue.credit ? el.feeValue.credit : 0;
                    })
                }
                if (discount && discount.status == 0) {
                    data.meta.discount.debitDiscount = discount.totalDebitDiscount;
                    data.meta.discount.creditDiscount = discount.totalCreditDiscount;
                    data.discounts.debitDiscount = discount.totalDebitDiscount;
                    data.discounts.creditDiscount = discount.totalCreditDiscount;
                }

                return ({ err: respCode.OK.err, data: data });
            }
            else {
                return respCode.BAD_SYSTEM_CONFIG_INFO;
            }
        } catch (err) {
            log.logFile('Request', 'requestCashOut', err.stack)
            return respCode.INTERNAL_SERVER_ERROR;


        }
    },


    /**
     * @author  Dev06
     * @function: merchantRequestHostedForm
     * @creator  : Dev01: init function, log request when merchant request hosted form
     */
    merchantRequestHostedForm: async (req) => {
        try {
            const {
                user,
                client
            } = req.info;
            target = user;
            const {
                AMOUNT,
                EXTERNALTRANSID,
                SIGNATURE,
                CURRENCY
            } = req.body;
            if (!SIGNATURE || !EXTERNALTRANSID || !CURRENCY || isNaN(AMOUNT) || AMOUNT <= 0) {
                return respCode.INVALID_PARAMS;
            }

            let service = Config.data.SERVICE.subConfigs.HOSTEDFORM.value.REQUESTHOSTEDFORM;
            if (!service) {
                return respCode.ERR_SERVICE_UNAVAILABLE;
            }

            service = await Object.keys(Service.cache).map(g => Service.cache[g]).find(s => s.id == service);

            if (!service) {
                return respCode.ERR_SERVICE_UNAVAILABLE;
            }
            let data = {
                code: moment().format(Config.data.REGEX_RULE.subConfigs.REQUESTID_FORMAT.value) + common.createDigitsCode('request', 6),
                name: service.name,
                amount: AMOUNT,
                currency: CURRENCY,
                service: {
                    id: service.id,
                    code: service.code,
                    name: service.name,
                },
                requestBody: req.body,
                serviceTarget: service.serviceTarget,
                user: {
                    id: user.id,
                    name: user.name,
                    phone: user.phone,
                    client: client.code,
                },
                target: {
                },
                type: Request.TYPE.PAY_ONLINE_MERCHANT,
                message: "",
                meta: {},
                fees: {},
                discounts: {},
                processedBy: {
                    id: user.id,
                    name: user.name,
                    phone: user.phone,
                    client: client.code,
                },
                expiredAt: moment()
                    .add(
                        Config.data.CONFIG_REQUEST.subConfigs.EXPIRED_TIME_PAY_MERCHANT
                            .value,
                        "minutes"
                    )
                    .toDate(),
                extTransId: EXTERNALTRANSID,
                status: Request.STATUS.PENDING,
            };
            let createdRequest = await Request.create(data);
            if (createdRequest && createdRequest.id) {
                return {
                    err: 0,
                    data: createdRequest
                };
            }
            return respCode.INTERNAL_SERVER_ERROR;
        } catch (err) {
            log.logFile("Request", "merchantRequestPayment", err.stack);
            console.log("Request", "merchantRequestPayment", err.stack);
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },
    createRequestTransferPush: async opts => {
        opts = common.convertToNestedFromFlat(opts);
        let { AMOUNT, CURRENCY, RECEIVERPHONE, MESSAGE, customer, fees, serviceTarget, EXPIREDAT, MODIFIABLEAMOUNT } = opts;

        try {
            let service = Service.cache[Service.id.TRANSFER];
            if (!service)
            {
                return { status: 1, err: 1, message: 'Not found service' }

            }
            let target = await sails.models['customer'].findOne({ phone: RECEIVERPHONE, status: constant.STATUS.ACTIVE });
            if (!target) {
                return { status: 1, err: 1, message: 'Not found target' }
            }
            let code = moment().format(Config.data.REGEX_RULE.subConfigs.REQUESTID_FORMAT.value) + common.createDigitsCode('request', 6);
            let data = {
                code,
                name: service.name,
                amount: AMOUNT,
                currency: CURRENCY,
                service: {
                    id: service.id, code: service.code, name: service.name
                },
                user: {
                    id: customer.id, name: customer.name, phone: customer.phone, client: customer.client
                },
                target: {
                    id: target.id, name: target.name, phone: target.phone, client: 'customer'
                },
                type: Request.TYPE.TRANSFER,
                message: MESSAGE,
                meta: {
                    fee: fees,
                    discount: {
                        debitDiscount: 0, creditDiscount: 0
                    }
                },
                fees,
                discounts: {
                    debitDiscount: 0, creditDiscount: 0
                },
                processedBy: { id: customer.id, name: customer.name, phone: customer.phone, owner: customer.owner },
                processedAt: new Date(),
                expiredAt: EXPIREDAT ? moment(EXPIREDAT).toDate() : moment().add(Config.data.CONFIG_REQUEST.subConfigs.EXPIRED_TIME_REQUEST_TRANSFER.value, 'minutes').toDate(),
                modifiableAmount: MODIFIABLEAMOUNT || 0
            }

            let request = await Request.create(data);
            pubsub.publish('TRANSFERRING_REQUESTED', {
                user: request.target,
                request: request
            });
            request = common.filterPublicFields('Request', request, false, 'TRANSACTION_FIELDS')
            return { ...request, status: 0, err: 0, message: '' };
        } catch (e) {
            sails.log(e);
            log.logFile('Request', 'createPaymentPush', err.stack);
            return { status: 1, err: 1, message: e.message }
        }
    },
    payerGetListRequest: async opts => {
        opts = common.convertToNestedFromFlat(opts);
        let { userId, status, start, number, startDate, endDate, serviceId } = opts;
        try {
            let skip = start || 0;
            let limit = number || constant.NUM_LIST_ITEM;

            let query = {
                where: {
                    'target.id': userId,
                    'service.id': serviceId ? serviceId : null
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
            }
            else {
                query.where.status = status ? status : null;
            }


            Object.keys(query.where).forEach(key => { query.where[key] === null && delete query.where[key] });

            let requests = await Request.find(query).meta({ enableExperimentalDeepTargets: true }).skip(skip).limit(limit).sort('createdAt DESC');
            requests.map(function (x, index) {
                if (x.status == 'pending' && moment().diff(moment(x.expiredAt), 'seconds') >= 0) {
                    requests[index].status = 'expired';

                }
            })

            let count = await Request.count(query.where).meta({ enableExperimentalDeepTargets: true });
            return { err: 0, count, data: requests }
        } catch (err) {
            log.logFile('Request', 'payerGetListRequest', err.stack)
            res.serverError({ message: err.message });

        }
    },
    payerGetDetailRequest: async opts => {
        let { requestId } = opts;
        try {
            let request = await Request.findOne({ where: { id: requestId }, select: Request.PUBLIC_FIELDS });
            if (!request) return respCode.ERR_REQUEST_INVALID;
            let setPublicFields = JSON.parse(JSON.stringify(Config.data.CONFIG_REQUEST && Config.data.CONFIG_REQUEST.subConfigs.RESPONSE_FIELD ? Config.data.CONFIG_REQUEST.subConfigs.RESPONSE_FIELD.value[request.service.code].FIELD : {}));
            if (!setPublicFields) {
                return respCode.BAD_SYSTEM_CONFIG_INFO;
            }

            let fields = common.mappingDataFromObject(request, setPublicFields, 'currency')

            return { err: 0, fields: fields }
        } catch (error) {
            log.logFile('Request', 'payerGetDetailRequest', err.stack)
            res.serverError({ message: err.message });
        }
    },
    payerCountRequest: async opts => {
        opts = common.convertToNestedFromFlat(opts);
        let { userId } = opts;
        try {
            let query = {
                where: {
                    'user': userId,
                    'cmd.action': 'request',
                    'isRead': false
                }
            }

            let count = await NotificationHistory.count(query.where).meta({ enableExperimentalDeepTargets: true });
            return { err: 0, total: count }
        } catch (err) {
            log.logFile('Request', 'payerCountRequest', err.stack)
            res.serverError({ message: err.message });
        }
    },
    userReadRequest: async opts => {
        try {
            opts = common.convertToNestedFromFlat(opts);
            let { userId, requests } = opts;
            let query = {
                user: userId,
                'cmd.action': 'request',
                'isRead': false
            }
            if (requests != 'all') {
                requests = typeof requests === 'string' ? JSON.parse(requests) : requests;
                query['cmd.requestId'] = requests || [];
            }
            let result = await NotificationHistory.update(query, { isRead: true }).meta({ enableExperimentalDeepTargets: true });
            return { err: 0, data: result };
        } catch (error) {
            log.logFile('Request', 'userReadRequest', err.stack)
            res.serverError({ message: err.message });
        }
    }
};




let handleRequestCreated = (msg, data) => {
    let request = data.request;
    Notification.pushNtfTemplate({
        tmpCode: constant.TEMPLATE_IDS.REQUEST_CREATED,
        cliTags: [request.target.client],
        usrTags: [request.target.id]
    }).then(rs => { })
}


let handleTransferringRequested = (msg, data) => {
    let request = data.request;
    Notification.findOne({
        code: constant.TEMPLATE_IDS.TRANSFERRING_REQUESTED
    }).then(noti => {
        if (noti) {
            Notification.pushTemplateToSingleUser({
                templateId: noti.id,
                user: data.user,
                data: request
            }).then(rs => {

            })
        }
    })
}

let handlePayingMerchantRequested = (msg, data) => {
    let request = data.request;
    let template = (Config.data.NOTIFICATION.subConfigs.PAYING_MERCHANT_REQUESTED || {}).value || constant.TEMPLATE_IDS.PAYING_MERCHANT_REQUESTED;
    Notification.findOne({
        code: template
    }).then(noti => {
        if (noti) {
            Notification.pushTemplateToSingleUser({
                templateId: noti.id,
                user: data.user,
                data: request
            }).then(rs => { })

        }
    })


}

let handleCashOutRequested = (msg, data) => {
    let request = data.request;
    let template = (Config.data.NOTIFICATION.subConfigs.CASHOUT_AGENT || {}).value || constant.TEMPLATE_IDS.CASHOUT_AGENT;
    Notification.findOne({
        code: template
    }).then(noti => {
        if (noti) {
            Notification.pushTemplateToSingleUser({
                templateId: noti.id,
                user: data.user,
                data: request
            }).then(rs => { })
        }
    })
}

let handleAcceptRequest = async function (msg, data) {
    let transaction = data.transaction
    if (transaction.requestId) {

        let request = await Request.findOne({
            where: {
                id: transaction.requestId
            }
        })
        if (request) {
            let updated = await Request.updateOne({
                where: {
                    id: transaction.requestId
                }
            }, {
                status: Request.STATUS.AUTHRIZED,
                processedAt: transaction.processedAt
            })

            console.log(updated)
        }
    }


}

let handleUpdateRequest = async function (msg, data) {

    if (data.id) {
        let request = await Request.findOne({
            where: {
                id: data.id
            }
        })
        delete data.id
        if (request) {
            await Request.updateOne({
                where: { id: request.id }
            }, {
                ...data,
                processedAt: data.processedAt || new Date()
            })
            console.log("Success: handleUpdateRequest - Updated")
        } else {
            console.log("Error: handleUpdateRequest - Request not found  ")
        }
    } else {
        console.log("Error: handleUpdateRequest - No request id ")
    }

}