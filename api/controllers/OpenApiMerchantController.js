/*
 * OpenApiMerchantController
 *
 * @description :: Server-side logic for managing accounts
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */


let moment = require('moment');

let self = module.exports = {

    /**** For Merchant Portal
      * @author  Dev02
      * @function: login
      * @creator  : Dev02: init function(15/07/2020)
      **/

    login: async function (req, res) {
        let { phone, firebaseToken, deviceId, os, osVersion, deviceName, ip, lat, long, browser, browserVersion } = req.body;
        let user = req.info.user;
        let client = req.info.client;

        if (!deviceId)
            return res.invalidParams();

        try {
            let dt = await Device.updateOrCreateDeviceForAdmin(user, firebaseToken, client.code, deviceId, Device.STATUS.PENDING, os, osVersion, deviceName, ip || req.ipSource, browser, browserVersion, lat, long, client.channel);
            if (dt && dt.status == constant.STATUS.PENDING) {
                let otps = auth.generateOtpMerchantPortal();
                let valueToCreate = {
                    user: user.id,
                    deviceId,
                    value: crypto.encrypt(otps),
                    type: OTP.TYPE.LOGIN, phone,
                    client: client.code,
                    expired: moment().add(Config.data.OTP_EXPIRY.subConfigs.OTP_LOGIN_EXPIRY.value, 'minutes').toDate(),
                    channel: client.channel,
                    status: 0
                }
                valueToCreate.checksum = crypto.GenerateSignature({ input: OTP.getChecksumData(valueToCreate), key: configEnv.RSA_CHECKSUM_KEY })
                let otp = await OTP.create(valueToCreate);
                SMS.sendSmsToPhone({ tmpCode: constant.TEMPLATE_IDS.OTP_VERIFY_LOGIN, data: { value: otps, expiredAt: otp?.expired }, cliTags: [client.code], usrTags: { user: { phone: phone, client: client.code } } });
                return res.ok({ data: { otp: true, otpId: otp.id } });


            }
            else {
                await Token.update({ user: user.id, client: client.code, deviceId }, { expiredAt: new Date() });
                let tokenInfo = await User.createToken({
                    user: user.id, client: client.code, deviceId, channel: client.channel, ip
                });
                if (tokenInfo.token) {
                    tokenInfo.token.expiresIn = Config.data.TOKEN_EXPIRY.subConfigs.TOKEN_EXPIRY.value;
                }
                let data = Object.assign({ user: common.filterPublicFields(client.code, user) }, tokenInfo);
                data.user.accountNoShowed = bank.simplifyBankAccountNo(crypto.decrypt(data.user.accountNumber));
                return res.ok({ data: data });
            }

        } catch (err) {
            log.logFile('OpenApiMerchantController', 'login', err.stack);
            return res.serverError();
        }
    },

    /**** For Merchant Portal
    * @author  Dev02
    * @function: verifyLogin
    * @creator  : Dev02: init function(15/07/2020)


    **/
    verifyLogin: async (req, res) => {
        try {
            let { otp, deviceId, otpId, ip } = req.body;
            let { client } = req.info;
            if (!otp || !deviceId || !otpId)
                return res.invalidParams();

            let max = Config.data.OTP_SETTING && Config.data.OTP_SETTING.subConfigs.TRY_COUNT_MAX ? Config.data.OTP_SETTING.subConfigs.TRY_COUNT_MAX.value : constant.OTP.TRY_COUNT_MAX;
            let checkOtpAttemp = await OTP.findOne({ id: otpId }).select(["id", "tryCount"]);
            if (checkOtpAttemp && checkOtpAttemp.tryCount >= max) {
                return res.error(respCode.get(res, respCode.ERR_MAX_ATTEMPT_OTP));
            }

            let checkOtp = await OTP.checkOTPWithId({ otpId, client: client.code, otp, type: OTP.TYPE.LOGIN, deviceId, channel: client.channel, url: req.url, ip: req.ipSource });
            if (checkOtp && checkOtp.user) {
                let expiredAt = Config.data.TOKEN_EXPIRY && Config.data.TOKEN_EXPIRY.subConfigs[`${client.channelCode.toUpperCase()}`] ? moment().add(Config.data.TOKEN_EXPIRY.subConfigs[`${client.channelCode.toUpperCase()}`].value, Config.data.TOKEN_EXPIRY.subConfigs.UNIT.value).toDate() : moment().add(30, 'minutes').toDate();
                await User.destroyToken({ user: checkOtp.user, client: client.code, channel: client.channel, deviceId });
                let userDevice = await Device.find({ deviceId: deviceId, client: client.code, channel: client.channel }).limit(1).sort('id desc');
                if (userDevice && !userDevice.length) return res.error(respCode.get(res, respCode.ERR_NOT_EXITS_DEVICE));
                let tokenInfo = await User.createToken({ user: checkOtp.user, client: client.code, status: Token.STATUS.ACCESS, channel: client.channel, deviceId, expiredAt, ip });
                let checksumDevice = crypto.GenerateSignature({ input: Device.getChecksumData({ ...userDevice[0], status: Device.STATUS.ACTIVE }), key: configEnv.RSA_CHECKSUM_KEY });
                await Device.update({ deviceId: deviceId, client: client.code, channel: client.channel }, {
                    ip: req.ipSource,
                    status: Device.STATUS.ACTIVE,
                    lastOnlineAt: new Date(),
                    checksum: checksumDevice
                });
                if (tokenInfo.token) {
                    tokenInfo.token.expiresIn = Config.data.TOKEN_EXPIRY.subConfigs.TOKEN_EXPIRY.value;
                }
                let user = await Merchant.findOne({ where: { id: checkOtp.user } });
                if (user && user.offer) {
                    user.objOffer = await OfferFactory.findOne({ id: user.offer }).select(['name', 'code']) || {};
                }
                let data = Object.assign({ user: user }, tokenInfo);

                data.user.accountNoShowed = bank.simplifyBankAccountNo(crypto.decrypt(data.user.accountNumber));


                return res.ok({ data: data });
            } else {
                return res.error(respCode.get(res, respCode.ERR_INVALID_OTP));
            }
        } catch (err) {
            log.logFile('UserCtrl', 'pinVerifyOTP', err.stack);
            return res.serverError();
        }

    },

    merchantBalance: async (req, res) => {
        try {
            let { user, client } = req.info;
            let merchantId = user.ownerId;
            if (!merchantId)
                return res.badRequest();
            let checkOwnerBranch = await Merchant.findOne({ id: merchantId }).select(['id', "owner", "isSubMerchant"]);

            if (checkOwnerBranch && checkOwnerBranch.isSubMerchant === true) {
                merchantId = checkOwnerBranch.owner.id;
            }
            let objPocket = await Pocket.getBalance({
                isDefault: true,
                client: client.code,
                user: merchantId,
                category: "wallet"
            }, Pocket.PUBLIC_FIELDS);
            objPocket = common.filterPublicFields('Pocket', objPocket, false, 'BALANCE_FIELDS');
            if (!objPocket) {
                return res.error(respCode.get(res, respCode.ERR_INVALID_MERCHANTID));
            }
            return res.ok({ data: objPocket });
        } catch (err) {
            log.logFile('OpenApiMerchantController', 'merchantBalance', err.stack);
            return res.serverError();
        }
    },

    getPipelineDynParam: async (startDate, endDate) => {
        try {
            let diffDays = 0;
            if (startDate && endDate) {
                let sd = moment(startDate).format();
                let ed = moment(endDate).endOf('day').format();
                diffDays = moment(ed).diff(moment(sd), 'days');
            }
            let today = new Date(),
                oneDay = (1000 * 60 * 60 * 24),
                sevenDays = new Date(today.valueOf() - (7 * oneDay));

            let dateRangeCondition = { "$gte": sevenDays };

            if (!startDate || !endDate) {
                dateRangeCondition = { "$gte": sevenDays };
            } else {
                dateRangeCondition = { "$gte": new Date(startDate), "$lte": new Date(moment(endDate).endOf('day')) };
            }


            let groupByFormat = "%Y-%m-%d";
            let groupByExpression = {};
            if (diffDays <= 7) {
                groupByExpression = { $dateToString: { format: groupByFormat, date: "$createdAt" } };
            }

            if (diffDays > 7 && diffDays <= 31) {
                groupByExpression = { $week: '$createdAt' };
            }

            if (diffDays > 31 && diffDays <= 365) {
                groupByFormat = "%Y-%m";
                groupByExpression = { $dateToString: { format: groupByFormat, date: "$createdAt" } };
            }

            if (diffDays > 365) {
                groupByFormat = "%Y";
                groupByExpression = { $dateToString: { format: groupByFormat, date: "$createdAt" } };
            }

            return { diffDays, groupByExpression, dateRangeCondition };
        } catch (err) {
            log.logFile('OpenApiMerchantController', 'getPipelineDynParam', err.stack);
            return res.serverError();
        }
    },

    merchantSaleReport: async (req, res) => {
        try {
            let { startDate, endDate } = req.body;
            let { user } = req.info;
            let merchantId = user.ownerId;

            if (!merchantId)
                return res.badRequest();

            let checkOjbMerchant = await Merchant.findOne({ id: merchantId }).select(["id", "owner"]);
            let orWhereOwnerId = [];
            if (checkOjbMerchant && checkOjbMerchant.owner) {
                orWhereOwnerId = [
                    { "processedBy.id": merchantId },
                    { "processedBy.id": merchantId }
                ];
            } else {
                orWhereOwnerId = [
                    { "sender.id": merchantId },
                    { "receiver.id": merchantId }
                ];
            }

            let { diffDays, groupByExpression, dateRangeCondition } = await self.getPipelineDynParam(startDate, endDate);
            const outcomeServices = Config.data.MERCHANT_CONFIG && Config.data.MERCHANT_CONFIG.subConfigs.OUT_GOING_SERVICES ? Config.data.MERCHANT_CONFIG.subConfigs.OUT_GOING_SERVICES.value : [];
            let pipeline = [
                {
                    "$match": {
                        "$or": orWhereOwnerId,
                        "status": "done",
                        transType: { $in: [constant.STATUS.NORMAL, constant.STATUS.REFUND] },
                        "createdAt": dateRangeCondition,
                        "service": { $nin: outcomeServices },
                        "origAmount": { $gt: 0 }
                    }
                },
                {
                    $group:
                    {
                        _id: groupByExpression,
                        origAmount: { $sum: "$origAmount" },
                        fees: { $sum: "$fees.creditFee" },
                        discount: { $sum: "$discounts.debitDiscount" },
                        txnCount: { $sum: 1 }
                    }
                },
                {
                    $sort: { _id: 1 }
                }
            ];

            let db = await Transaction.getDatastore().manager;
            let collection = await db.collection(Transaction.tableName);
            await collection.aggregate(pipeline).toArray(async (err, results) => {
                if (err) return res.json(err);

                let totalAmount = 0;
                let totalFees = 0;
                let totalDiscount = 0;
                let totalTxnQty = 0;
                let promises = results.map(async obj => {
                    if (diffDays > 7 && diffDays <= 31) {
                        obj._id = "Week_" + obj._id;
                    }
                    totalAmount += obj.origAmount;
                    totalFees += obj.fees;
                    totalDiscount += obj.discount;
                    totalTxnQty += obj.txnCount;
                    return obj;
                });
                let result = await Promise.all(promises);

                return res.ok({ data: result, total: { totalAmount, totalFees, totalDiscount, totalTxnQty } })
            });
        } catch (err) {
            log.logFile('OpenApiMerchantController', 'merchantSaleReport', err.stack);
            return res.serverError();
        }
    },

    shopSaleReport: async (req, res) => {
        try {
            let { startDate, endDate, shopId } = req.body;
            let { user } = req.info;
            let merchantId = user.ownerId;
            if (!merchantId)
                return res.badRequest();

            let checkOjbMerchant = await Merchant.findOne({ id: merchantId }).select(["id", "owner", "name", "isSubMerchant", "phone"]);
            let orWhereOwnerId = [];
            if (checkOjbMerchant && checkOjbMerchant.isSubMerchant) {
                // for submerchant
                orWhereOwnerId = [
                    { "processedBy.id": merchantId },
                    { "processedBy.id": merchantId }
                ];
            } else {
                // for owner self
                orWhereOwnerId = [
                    { "sender.id": merchantId },
                    { "receiver.id": merchantId }
                ];
            }

            let { dateRangeCondition } = await self.getPipelineDynParam(startDate, endDate);
            
            const outcomeServices = (Config.data.MERCHANT_CONFIG && Config.data.MERCHANT_CONFIG.subConfigs.OUT_GOING_SERVICES) ? Config.data.MERCHANT_CONFIG.subConfigs.OUT_GOING_SERVICES.value : [];
            let pipeline = [
                {
                    "$match": {
                        "$or": orWhereOwnerId,
                        "status": "done",
                        transType: { $in: [constant.STATUS.NORMAL, constant.STATUS.REFUND] },
                        "createdAt": dateRangeCondition,
                        "service": { $nin: outcomeServices },
                        "origAmount": { $gt: 0 }
                    }
                },
                {
                    $group:
                    {
                        _id: "$shop.id",
                        origAmount: { $sum: "$origAmount" },
                        fees: { $sum: "$fees.creditFee" },
                        discount: { $sum: "$discounts.debitDiscount" },
                        txnCount: { $sum: 1 }
                    }
                },
                {
                    $sort: { origAmount: -1 }
                }
            ];
            if (shopId && shopId.length) {
                pipeline[0]['$match']['shop.id'] = { $in: shopId }
            }

            let db = await Transaction.getDatastore().manager;
            let collection = await db.collection(Transaction.tableName);

            let defaultShop = { id: checkOjbMerchant.id, name: checkOjbMerchant.name, phone: checkOjbMerchant.phone };
            
            let totalAmount = 0;
            let totalFees = 0;
            let totalDiscount = 0;
            let totalTxnQty = 0;      

            let result = await collection.aggregate(pipeline).toArray();
            let shopIds = result.map(r => r._id);
            let shops = await Shop.find({ id: shopIds }).select(["id", "name", "phone"]);
            for (let obj of result) {
                obj.shop = obj._id && shops.find(s => s.id == obj._id) || defaultShop;
                totalAmount += obj.origAmount;
                totalFees += obj.fees;
                totalDiscount += obj.discount;
                totalTxnQty += obj.txnCount;
            }

            return res.ok({ data: result, total: { totalAmount, totalFees, totalDiscount, totalTxnQty } })
        } catch (err) {
            log.logFile('OpenApiMerchantController', 'merchantSaleReport', err.stack);
            return res.serverError();
        }
    },

    topSellingSubmerchant: async (req, res) => {
        let { startDate, endDate } = req.body;
        let { user } = req.info;
        let merchantId = user.ownerId;
        if (!merchantId) {
            return res.badRequest();

        }

        let checkOjbMerchant = await Merchant.findOne({ id: merchantId }).select(["id", "owner", "name", "isSubMerchant", "phone"]);
        let orWhereOwnerId = [];
        if (checkOjbMerchant && checkOjbMerchant.isSubMerchant) {
            // for submerchant
            orWhereOwnerId = [
                { "processedBy.id": merchantId },
                { "processedBy.id": merchantId }
            ];
        } else {
            // for owner self
            orWhereOwnerId = [
                { "sender.id": merchantId },
                { "receiver.id": merchantId }
            ];
        }

        let { dateRangeCondition } = await self.getPipelineDynParam(startDate, endDate);
        // return res.json(dateRangeCondition);
        const outcomeServices = Config.data.MERCHANT_CONFIG.subConfigs.OUT_GOING_SERVICES.value || [];
        let pipeline = [
            {
                "$match": {
                    "$or": orWhereOwnerId,
                    "status": "done",
                    transType: { $in: [constant.STATUS.NORMAL, constant.STATUS.REFUND] },
                    "createdAt": dateRangeCondition,
                    "service": { $nin: outcomeServices },
                    "origAmount": { $gt: 0 }
                }
            },
            {
                $group:
                {
                    _id: "$processedBy.id",
                    origAmount: { $sum: "$origAmount" },
                    fees: { $sum: "$fees.creditFee" },
                    discount: { $sum: "$discounts.debitDiscount" },
                    txnCount: { $sum: 1 }
                }
            },
            {
                $sort: { origAmount: -1 }
            }
        ];

        let db = await Transaction.getDatastore().manager;
        let collection = await db.collection(Transaction.tableName);

        let defaultSubmerchant = { id: checkOjbMerchant.id, name: checkOjbMerchant.name, phone: checkOjbMerchant.phone };
        await collection.aggregate(pipeline).toArray(async (err, results) => {
            if (err) return res.json(err);

            let data = [];
            let totalAmount = 0;
            let totalFees = 0;
            let totalDiscount = 0;
            let totalTxnQty = 0;
            let promises = results.map(async obj => {
                let objSubmerchant = await Merchant.findOne({ id: obj._id }).select(["id", "name", "phone"]);
                obj.submerchant = obj._id ? objSubmerchant || defaultSubmerchant : defaultSubmerchant;
                totalAmount += obj.origAmount;
                totalFees += obj.fees;
                totalDiscount += obj.discount;
                totalTxnQty += obj.txnCount;
                return obj;
            });
            let result = await Promise.all(promises);

            return res.ok({ data: result, total: { totalAmount, totalFees, totalDiscount, totalTxnQty } })
        });
    },

    transactionByService: async (req, res) => {
        let { startDate, endDate, skip, limit } = req.body;
        let { user } = req.info;
        let merchantId = user.ownerId;
        if (!merchantId) {
            return res.badRequest();

        }
        skip = skip || 0;
        limit = limit || 10;

        let checkOjbMerchant = await Merchant.findOne({ id: merchantId }).select(["id", "owner", "name", "isSubMerchant", "phone"]);
        let orWhereOwnerId = [];
        if (checkOjbMerchant && checkOjbMerchant.isSubMerchant) {
            // for submerchant
            orWhereOwnerId = [
                { "processedBy.id": merchantId },
                { "processedBy.id": merchantId }
            ];
        } else {
            // for owner self
            orWhereOwnerId = [
                { "sender.id": merchantId },
                { "receiver.id": merchantId }
            ];
        }

        let { dateRangeCondition } = await self.getPipelineDynParam(startDate, endDate);
        // return res.json(dateRangeCondition);
        let pipeline = [
            {
                "$match": {
                    "$or": orWhereOwnerId,
                    // "status": "done",
                    status: { $in: [constant.STATUS.DONE, constant.STATUS.REFUNDED, constant.STATUS.REVERSED] },
                    transType: { $in: [constant.STATUS.NORMAL, constant.STATUS.REFUND] },
                    "createdAt": dateRangeCondition,
                }
            },
            {
                $group:
                {
                    _id: { "service": "$service", "status": "$status" },
                    origAmount: { $sum: "$origAmount" },
                    fees: { $sum: "$fees.creditFee" },
                    discount: { $sum: "$discounts.debitDiscount" },
                    txnCount: { $sum: 1 }
                }
            },
            {
                $sort: { origAmount: -1 }
            }
        ];

        let db = await Transaction.getDatastore().manager;
        let collection = await db.collection(Transaction.tableName);

        let defaultService = { id: "", name: "" };

        let totalCount = await collection.aggregate(pipeline).toArray();

        let outcomeServices = Config.data.MERCHANT_CONFIG.subConfigs.OUT_GOING_SERVICES.value || [];
        await collection.aggregate(pipeline).skip(skip).limit(limit).toArray(async (err, results) => {
            if (err) return res.json(err);

            let data = [];
            let totalAmount = 0;
            let totalFees = 0;
            let totalDiscount = 0;
            let totalTxnQty = 0;
            let promises = results.map(async obj => {
                let objService = await Service.findOne({ id: obj._id.service }).select(["id", "name"]);
                obj.service = obj._id ? objService || { id: null, name: "***" } : defaultService;
                totalAmount += obj.origAmount;
                totalFees += obj.fees;
                totalDiscount += obj.discount;
                totalTxnQty += obj.txnCount;
                obj.netAmount = obj.origAmount - (obj.fees + obj.discount);
                obj.netIn = obj._id.status === 'done' && !outcomeServices.includes(obj.service.id) ? obj.netAmount : 0;
                obj.netOut = obj._id.status === 'done' && outcomeServices.includes(obj.service.id) ? obj.netAmount : 0;
                obj.netRefunded = obj._id.status === 'refunded' ? obj.netAmount : 0;
                return obj;
            });
            let result = await Promise.all(promises);

            return res.ok({ data: result, total: { totalAmount, totalFees, totalDiscount, totalTxnQty, resultCount: totalCount.length } })
        });
    },


    checkAndGetOwnerId: async (id, userOwnerId) => {
        // let ownerId = id;
        let checkOwnerBranch = await Merchant.findOne({ id: id }).select(['id', 'owner', 'isSubMerchant', 'roles', 'listShop', 'limitShop']);

        if (checkOwnerBranch && checkOwnerBranch.isSubMerchant) {
            checkOwnerBranch.ownerId = checkOwnerBranch.owner.id;
        }
        if (userOwnerId && checkOwnerBranch.id != userOwnerId && checkOwnerBranch.ownerId != userOwnerId) {
            return null;
        }

        return checkOwnerBranch;
    },

    findTransactions: async (req, res) => {
        let { id, skip, limit, startDate, endDate, serviceId, shop, submerchantId, status, code, senderPhone, exportStatus } = req.body;
        let { user } = req.info;
        if (!id) {
            return res.badRequest();
        }
        let objMerchantInfo = await self.checkAndGetOwnerId(id, user.ownerId);
        if (objMerchantInfo && objMerchantInfo.isSubMerchant) {
            if (self.checkOwnerAndAdmin(objMerchantInfo.roles)) {
                submerchantId = submerchantId ? submerchantId : "";

                // if user is admin and shop is empty can view
                if (!shop) {
                    shop = objMerchantInfo.listShop;
                }
            } else {
                submerchantId = submerchantId ? submerchantId : id;
            }
            id = objMerchantInfo.owner.id;
        }

        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;
        try {
            let processedAt = null;
            if (startDate && endDate) {
                processedAt = { '>=': common.getDateTimeFormat(startDate, 'start'), '<=': common.getDateTimeFormat(endDate, 'end') }
            }
            let checkOjbMerchant = await Merchant.findOne({ id: id }).select(["id", "owner"]);
            let orWhereOwnerId = [];
            if (checkOjbMerchant && checkOjbMerchant.owner) {
                orWhereOwnerId = [
                    { "processedBy.id": id }
                ];
            } else {
                orWhereOwnerId = [
                    { "sender.id": id },
                    { "receiver.id": id }
                ];
            }
            let options = {
                where: {
                    or: orWhereOwnerId,
                    'sender.phone': senderPhone,
                    code: code,
                    status: status,
                    transType: [constant.STATUS.NORMAL, constant.STATUS.REFUND],
                    service: serviceId || null,
                    processedAt
                }
            };

            if (shop && shop !== "ownerOnly") {
                options.where["refFields.SHOPID"] = shop;
            }



            if (submerchantId) {
                options.where['processedBy.id'] = submerchantId;
            }

            let selectFields = ['id', 'code', 'createdAt', 'name', 'transRefId', 'desc', 'origAmount', 'amount', 'sender', 'receiver', 'service', 'message', 'status', 'processedBy', 'processedAt', 'fees', 'discounts', 'shop', 'extTransId'];
            Object.keys(options.where).forEach(key => { (options.where[key] == null || options.where[key] == "") && delete options.where[key] });

            if (shop && shop === "ownerOnly") {
                options.where["refFields.SHOPID"] = null;
            }
            let count = await Transaction.count(options).meta({ enableExperimentalDeepTargets: true })
            options.skip = skip;
            options.limit = limit;
            let result = await Transaction.find(options).select(selectFields).sort('id DESC').meta({ enableExperimentalDeepTargets: true });

            let outcomeServices = Config.data.MERCHANT_CONFIG.subConfigs.OUT_GOING_SERVICES.value || [];

            if (result && result.length > 0) {
                result.map(obj => {
                    let discount = (obj.discounts && obj.discounts.debitDiscount) ? obj.discounts.debitDiscount : 0;
                    obj.discount = discount;
                    let netAmount = obj.origAmount - (obj.fees.creditFee + discount);

                    obj.netIn = obj.status === 'done' && !outcomeServices.includes(obj.service) ? netAmount : 0;
                    obj.netOut = obj.status === 'done' && outcomeServices.includes(obj.service) ? netAmount : 0;
                    obj.netRefunded = obj.status === 'refunded' ? netAmount : 0;
                });
            }

            return res.ok({ data: result, total: count });
        } catch (err) {
            log.logFile('OpenApiMerchantController', 'findTransactions', err.message);
            return res.serverError({ message: err.message });
        }
    },

    detailTransaction: async (req, res) => {
        let { id } = req.body;
        let { client, user } = req.info;

        if (!id)
            return res.badRequest();

        let selectFields = ['id', 'code', 'createdAt', 'name', 'transRefId', 'desc', 'origAmount', 'amount', 'sender', 'receiver', 'service', 'message', 'status', 'processedBy', 'processedAt', 'fees', 'discounts', 'shop', 'extTransId'];
        let result = await Transaction.findOne({
            where: {
                id: id,
                or: [{
                    "sender.id": user.ownerId,
                    "sender.client": client.code
                }, {
                    "receiver.id": user.ownerId,
                    "receiver.client": client.code
                }]
            }
        }).select(selectFields).meta({ enableExperimentalDeepTargets: true });

        if (!result) {
            return res.error(respCode.get(res, respCode.ERR_INVALID_TXNID));
        }

        result.discount = result.discounts && result.discounts.debitDiscount ? result.discounts.debitDiscount : 0;

        return res.ok({ data: result });
    },

    findShops: async (req, res) => {
        let { name, phone, startDate, endDate, status, skip, limit } = req.body;
        let { user } = req.info;
        let merchantId = user.ownerId;

        if (!merchantId)
            return res.badRequest();

        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;
        try {
           
            let options = {
                where: {
                    'owner.id': merchantId,

                }

            };
            if (name) {
                options.where = { or: [{ name: { 'contains': name } }, { code: { 'contains': name } }] };
            }
            if (phone) {
                options.where.phone = { 'contains': phone };
            }
            if (startDate && endDate) {
                options.where.createdAt = { '>=': common.getDateTimeFormat(startDate, 'start'), '<=': common.getDateTimeFormat(endDate, 'end') }
            }

            if (status) {
                options.where.status = status;
            }

            let selectFields = ['id', 'code', 'createdAt', 'name', 'shortName', 'phone', 'email', 'address', 'township', 'shopImages', 'status', 'isDefault'];
            let count = await Shop.count(options).meta({ enableExperimentalDeepTargets: true })
            options.skip = skip
            options.limit = limit
            let result = await Shop.find(options).select(selectFields).sort('id DESC').meta({ enableExperimentalDeepTargets: true });


            return res.ok({ data: result, total: count });
        } catch (err) {
            log.logFile('OpenApiMerchantController', 'findShops', err.message);
            return res.serverError({ message: err.message });
        }
    },

    shopDetail: async (req, res) => {
        let { shopId } = req.body;
        let { user } = req.info;

        if (!shopId)
            return res.badRequest();

        let objResult = await Shop.findOne({ id: shopId, "owner.id": user.ownerId }).meta({ enableExperimentalDeepTargets: true });
        if (!objResult) {
            return res.error(respCode.get(res, respCode.ERR_NOT_FOUND_SHOP));
        }

        return res.ok({ data: objResult });
    },

    createShop: async (req, res) => {
        try {
            // console.log(req.body);
            let { owner, name, shortName, email, phone, shopImages, country, province, district, township, address, lat, long, openHoursType, openHours, desc } = req.body;
            let { user, client } = req.info;
            let officer = user;
            if (!name || !shortName || !country || !province || !district || !township || !address) {
                return res.invalidParams();
            }
            if (lat && (lat < -90 || lat > 90)) {
                return res.error(respCode.get(res, respCode.INVALID_LAT));

            }
            if (long && (long < -180 || long > 180)) {
                return res.error(respCode.get(res, respCode.INVALID_LONG));

            }
            if (email && !common.validateEmail(email)) {
                return res.error(respCode.get(res, respCode.INVALID_EMAIL));
            }


            let modifyUser = { id: officer.id, name: officer.name, roles: officer.roles, client: client.code };

            //Sub Objects
            let objCountry = await Country.findOne({ id: country }).select(['id', 'code', 'name']);
            if (!objCountry) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_COUNTRY));
            }
            let objProvince = await Province.findOne({ id: province }).select(['id', 'code', 'name', 'country']);
            if (!objProvince || objProvince.country != objCountry.code) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_PROVINCE));

            }
            let objDistrict = await District.findOne({ id: district }).select(['id', 'code', 'name', 'province']);
            if (!objDistrict || objDistrict.province != objProvince.code) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_DISTRICT));

            }
            let objTownship = await Township.findOne({ id: township }).select(['id', 'code', 'name', 'district']);
            if (!objTownship || objTownship.district != objDistrict.code) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_TOWNSHIP));

            }
            if (!openHoursType || !['customHour', '247'].includes(openHoursType)) {
                return res.error(respCode.get(res, respCode.WRONG_OPEN_HOUR_TYPE));

            }
            let checkOpenHours = await validateData.validateHoursManual(req.body, 'openHours');
            if (checkOpenHours && checkOpenHours.status) {
                return res.error(respCode.get(res, respCode.WRONG_OPEN_HOUR));
            }
            openHours = checkOpenHours.data || openHours;

            owner = await Merchant.findOne({ id: user.ownerId });
            if (!owner || owner.isSubMerchant) {
                return res.invalidParams();
            }
            let valueToSet = {
                name: name.toUpperCase(),
                shortName: shortName,
                phone: phone,
                email: email,
                country: objCountry,
                province: {
                    id: objProvince.id,
                    code: objProvince.code,
                    name: objProvince.name
                },
                district: {
                    id: objDistrict.id,
                    code: objDistrict.code,
                    name: objDistrict.name
                },
                township: {
                    id: objTownship.id,
                    code: objTownship.code,
                    name: objTownship.name
                },
                address: address,
                shopImages: shopImages,
                desc,
                updatedBy: modifyUser,
                lat: lat || 0.0,//default
                long: long || 0.0,//default
                openHoursType: openHoursType,
                openHours: openHours,
                createdBy: modifyUser,
                owner: { id: owner.id, name: owner.name, code: owner.code, phone: owner.phone }
            }
            Object.keys(valueToSet).forEach(key => { (valueToSet[key] == null || valueToSet[key] == "") && delete valueToSet[key] });

            let shop = await Shop.createShop(valueToSet);
            if (shop && !shop.err) {
                let qr = await QRCode.createQRCode({ user: owner, subUser: owner, method: constant.METHOD_QR.STATIC, client: constant.CLIENT.MERCHANT, shopId: shop.id })
                if (qr) {
                    let updated = await Shop.updateOne({
                        id: shop.id
                    }, { qrcode: qr });
                    updated.objectType = constant.CLIENT.MERCHANT;

                    pubsub.publish('SHOP_CREATED', { user: updated });

                }

            }
            return res.ok(shop);

        } catch (err) {
            log.logFile('MerchantController', ' updateMerchant', err.stack);
            return res.serverError();
        }

    },



    updateShop: async (req, res) => {
        try {
            let { shopId, name, shortName, email, phone, shopImages, country, province, district, township, address, lat, long, openHoursType, openHours, desc, owner } = req.body;
            let { user, client } = req.info;
            let officer = user;
            if (!shopId || !shortName || !name || !country || !province || !township || !address) {
                return res.invalidParams();
            }
            if (lat && (Number(lat) < -90 || Number(lat) > 90)) {
                return res.error(respCode.get(res, respCode.INVALID_LAT));

            }
            if (long && (Number(long) < -180 || Number(long) > 180)) {
                return res.error(respCode.get(res, respCode.INVALID_LONG));

            }
            if (email && !common.validateEmail(email)) {
                return res.error(respCode.get(res, respCode.INVALID_EMAIL));
            }


            let modifyUser = { id: officer.id, name: officer.name, roles: officer.roles, client: client.code };

            //Sub Objects
            let objCountry = await Country.findOne({ id: country }).select(['id', 'code', 'name']);
            if (!objCountry) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_COUNTRY));
            }
            let objProvince = await Province.findOne({ id: province }).select(['id', 'code', 'name', 'country']);
            if (!objProvince || objProvince.country != objCountry.code) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_PROVINCE));

            }
            let objDistrict = await District.findOne({ id: district }).select(['id', 'code', 'name', 'province']);
            if (!objDistrict || objDistrict.province != objProvince.code) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_DISTRICT));

            }
            let objTownship = await Township.findOne({ id: township }).select(['id', 'code', 'name', 'district']);
            if (!objTownship || objTownship.district != objDistrict.code) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_TOWNSHIP));

            }
            if (!openHoursType || !['customHour', '247'].includes(openHoursType)) {
                return res.error(respCode.get(res, respCode.WRONG_OPEN_HOUR_TYPE));

            }
            let checkOpenHours = await validateData.validateHoursManual(req.body, 'openHours');
            if (checkOpenHours && checkOpenHours.status) {
                return res.error(respCode.get(res, respCode.WRONG_OPEN_HOUR));
            }
            openHours = checkOpenHours.data || openHours;
            owner = await Merchant.findOne({ id: user.ownerId });
            if (!owner) {
                return res.invalidParams();
            }
            let valueToSet = {
                name: name.toUpperCase(),
                shortName,
                phone: phone,
                email: email,
                country: objCountry,
                province: {
                    id: objProvince.id,
                    code: objProvince.code,
                    name: objProvince.name
                },
                district: {
                    id: objDistrict.id,
                    code: objDistrict.code,
                    name: objDistrict.name
                },
                township: {
                    id: objTownship.id,
                    code: objTownship.code,
                    name: objTownship.name
                },
                address: address,
                shopImages: shopImages,
                desc: desc,
                updatedBy: modifyUser,
                lat: lat || 0.0,//default
                long: long || 0.0,//default
                openHoursType: openHoursType,
                openHours: openHours,
                owner: { id: owner.id, name: owner.name, code: owner.code, phone: owner.phone }
            }
            Object.keys(valueToSet).forEach(key => { (valueToSet[key] == null || valueToSet[key] == "") && delete valueToSet[key] });
            let shop = await Shop.updateOne({ id: shopId, 'owner.id': user.ownerId }).set(valueToSet).meta({ enableExperimentalDeepTargets: true });
            if (!shop) {
                return res.error(respCode.get(res, respCode.ERR_UPDATE_SHOP));
            }
            let qr = await QRCode.createQRCode({ user: owner, subUser: owner, method: constant.METHOD_QR.STATIC, client: constant.CLIENT.MERCHANT, shopId: shop.id })
            if (qr) {
                let updated = await Shop.updateOne({
                    id: shop.id
                }).set({ qrcode: qr });
                updated.objectType = constant.CLIENT.MERCHANT;
                pubsub.publish('SHOP_UPDATED', { user: updated });

            }

            await self.recordShopHistory(shop, modifyUser, constant.ACTION_HISTORY.UPDATE, '');
            return res.ok();

        } catch (err) {
            log.logFile('MerchantController', ' updateMerchant', err.message);
            return res.serverError({ message: err.message });
        }

    },

    lockShop: async (req, res) => {
        let { shopId } = req.body;
        let { user, client } = req.info;
        let modifyUser = { id: user.id, name: user.name, roles: user.roles, client: client.code };
        let note = "";
        try {
            let checkShop = await Shop.findOne({ id: shopId });
            if (!checkShop || !checkShop.owner || checkShop.owner.id != user.ownerId) {
                return res.badRequest();
            }
            let shop = await Shop.updateOne({ id: checkShop.id }).set({
                status: Shop.STATUS.LOCKED,
                updatedBy: modifyUser,
                statusChangedAt: new Date()
            });
            await self.recordShopHistory(shop, modifyUser, constant.ACTION_HISTORY.UPDATE, note);
            return res.ok({ data: shop });
        } catch (err) {
            log.logFile('OpenApiMerchantController', ' lockShop', err.stack);
            return res.serverError({ message: "Something went wrong." });
        }
    },

    activeShop: async (req, res) => {
        let { shopId } = req.body;
        let { user, client } = req.info;
        let modifyUser = { id: user.id, name: user.name, roles: user.roles, client: client.code };
        let note = "";

        try {
        
            let checkShop = await Shop.findOne({ id: shopId });
            if (!checkShop || !checkShop.owner || checkShop.owner.id != user.ownerId) {
                return res.badRequest();
            }

            let shop = await Shop.updateOne({ id: shopId }, {
                status: Shop.STATUS.ACTIVE,
                updatedBy: modifyUser,
                statusChangedAt: new Date()
            });
            await self.recordShopHistory(shop, modifyUser, constant.ACTION_HISTORY.UPDATE, note);

            return res.ok({ data: shop });
        } catch (err) {
            log.logFile('OpenApiMerchantController', ' activeShop', err.stack);
            return res.serverError({ message: "Something went wrong." });
        }


    },

    findSubmerchants: async (req, res) => {
        let { name, phone, shop, roles, status, startDate, endDate, skip, limit, exportStatus } = req.body;

        let { user } = req.info;

        if (!user.ownerId) {
            return res.badRequest();
        }

        skip = skip || 0;
        limit = limit || 10;

        let queryFilter = { "owner.id": user.ownerId };

        if (name) {
            queryFilter.or = [{ code: { contains: name } }, { ownerName: { contains: name } }, { regName: { contains: name } }];
        }
        if (phone) {
            queryFilter.phone = { contains: phone };
        }
        if (shop && shop != 'all') {
            queryFilter.listShop = shop;
        }
        else queryFilter.limitShop = false

        if (roles) {
            queryFilter.roles = roles;
        }

        if (status) {
            queryFilter.status = status;
        }

        if (startDate && endDate) {
            queryFilter.createdAt = { '>=': common.getDateTimeFormat(startDate, 'start'), '<=': common.getDateTimeFormat(endDate, 'end') };
        }

        let total = await Merchant.count(queryFilter).meta({ enableExperimentalDeepTargets: true });
        let result = await Merchant.find(queryFilter).skip(skip).limit(limit).select(['id', 'code', 'ownerName', 'name', 'regName', 'owner', 'phone', 'roles', 'status', 'listShop', 'isSubMerchant', 'kycType', 'nric', 'oldNric', 'passportInfo', 'createdAt']).meta({ enableExperimentalDeepTargets: true, makeLikeModifierCaseInsensitiveInMongo: true }).sort("id DESC");

        if (result && result.length > 0) {
            let promise = result.map(async (obj) => {
                obj.listShops = [];
                try {
                    if (obj.listShop.length > 0)
                        obj.listShops = await Shop.find({ id: obj.listShop }).select(["id", "name", "shortName"]);
                } catch (e) { }
                return obj;
            });
            result = await Promise.all(promise);
        }

        return res.ok({ data: result, total });
    },

    submerchantDetail: async (req, res) => {
        let { id } = req.body;
        let { user } = req.info;
        if (!id)
            return res.badRequest();

        let objResult = await Merchant.findOne({ id: id, "owner.id": user.ownerId }).meta({ enableExperimentalDeepTargets: true });
        if (!objResult) {

            return res.error(respCode.get(res, respCode.ERR_NOT_FOUND_SUBMERCHANT));
        }
        objResult.shopList = [];
        objResult.link = Config.data.AMAZONE_S3 ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value : "";
        try {
            if (objResult.limitShop) {
                objResult.shopList = await Shop.find({ id: objResult.listShop }).select(['id', 'name', 'shortName']);
            } else {
                objResult.shopList = await Shop.find({ status: Shop.STATUS.ACTIVE, "owner.id": user.ownerId }).select(['id', 'name', 'shortName']).meta({ enableExperimentalDeepTargets: true });
            }
            let merchant = await Merchant.findOne({ id: user.ownerId }).select(Merchant.PUBLIC_FIELDS);
            if (!!objResult.shopList) {
                let promise = objResult.shopList.map(async (obj) => {
                    let qrcode = await QRCode.createQRCode({
                        method: constant.METHOD_QR.STATIC,
                        client: "merchant",
                        user: merchant, //merchant
                        subUser: objResult,
                        shopId: obj.id,
                        shop: obj
                    });
                    obj.qrcode = qrcode;
                    return obj;
                })
                objResult.shopList = await Promise.all(promise);
            }
        } catch (e) {
            log.logFile('OpenApiMerchantController', 'submerchantDetail', err.stack);

        }


        return res.ok({ data: objResult });
    },

    findSubmerchantList: async (req, res) => {
        let { id, name } = req.body;
        let { user } = req.info;
        if (!id) {
            return res.badRequest();
        }

        let objSmc = await self.checkAndGetOwnerId(id, user.ownerId);
        if (!objSmc) {
            return res.badRequest();
        }
        let queryFilter = {};

        if (objSmc.isSubMerchant) {
            if (objSmc.roles.includes('owner') || objSmc.roles.includes('admin')) {
                queryFilter = { "owner.id": objSmc.owner.id }
            } else {
                queryFilter = { "id": id };
            }
        } else {
            queryFilter = { "owner.id": id }
        }

        if (name) {
            queryFilter.or = [{ name: { contains: name } }, { regName: { contains: name } }];
        }

        let result = await Merchant.find(queryFilter).select(['id', 'ownerName', 'name', 'phone']).meta({ enableExperimentalDeepTargets: true });


        return res.ok({ data: result });
    },

    lockSubmerchant: async (req, res) => {
        let { submerchantId } = req.body;
        let { user, client } = req.info;
        let modifyUser = { id: user.id, name: user.name, roles: user.roles, client: client.code };

        let checkSub = await Merchant.findOne({ id: submerchantId });
        if (!checkSub || !checkSub.owner || checkSub.owner.id != user.ownerId) {
            return res.badRequest();
        }
        let updated = await Merchant.update({ id: submerchantId }, {
            status: Merchant.STATUS.LOCKED,
            updatedBy: modifyUser,
            statusChangedAt: new Date(),
        });

        await Auth.update({ user: submerchantId, client: "merchant" }, { status: Merchant.STATUS.LOCKED });

        return res.ok({ data: updated });

    },

    activeSubmerchant: async (req, res) => {
        let { submerchantId } = req.body;
        let { user, client } = req.info;
        let modifyUser = { id: user.id, name: user.name, roles: user.roles, client: client.code };

        let checkSub = await Merchant.findOne({ id: submerchantId });
        if (!checkSub || !checkSub.owner || checkSub.owner.id != user.ownerId) {
            return res.badRequest();
        }
        let updated = await Merchant.update({ id: submerchantId }, {
            status: Merchant.STATUS.ACTIVE,
            updatedBy: modifyUser,
            statusChangedAt: new Date(),
        });

        await Auth.update({ user: submerchantId, client: "merchant" }, { status: Merchant.STATUS.ACTIVE });

        return res.ok({ data: updated });

    },

    createSubMerchant: async (req, res) => {
        let { user, client } = req.info;
        req.body.owner = user.ownerId;
        let result = await Merchant.createSubMerchantGeneral(
            req.body, {
            id: user.id,
            name: user.name,
            phone: user.phone,
            client: client.code,
            roles: user.roles
        }, Merchant.validateSubFieldsMerchantPortal)
        if (result && result.err) {
            return res.error(result)
        }
        return res.ok(result)

    },


    updateSubMerchant: async (req, res) => {
        try {
            let { submerchantId } = req.body;
            let { user, client } = req.info;
            req.body.owner = user.ownerId;

            if (!submerchantId) {
                return res.invalidParams();
            }
            let checkExist = await Merchant.findOne({ id: submerchantId, isSubMerchant: 1 });
            if (!checkExist || !checkExist.owner || checkExist.owner.id != user.ownerId) {
                return res.invalidParams();
            }
            let check = await validateData.validateInput(Merchant.validateUpdateSubFieldsMerchantPortal, req.body);
            if (check.status) {
                return res.error({
                    err: respCode.INVALID_PARAMS.err, message: check.message
                })
            }

            let valueToSet = common.mappingDataIntoObject(check.fields);
            valueToSet = Object.assign({
                updatedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code }, modifiedAt: new Date()
            }, valueToSet)
            let rs = await Merchant.updateOne({ id: checkExist.id }).set(valueToSet);
            if (!rs) {
                return res.json(respCode.ERR_MERCHANT_NOT_EXITS);

            }
            let QRcode = await common.createQRCode(rs.owner, rs, 'merchant')
            await Merchant.updateOne({ id: rs.id }).set({ qrcode: QRcode.data });

            if (!checkExist.owner || checkExist.owner.id != rs.owner.id) {
                await Auth.updateOne({ user: rs.id, code: rs.code }).set({ owner: rs.owner });
            }
            await MerchantStatistic.handleMerchantUpdated(rs);

            await Merchant.recordMerchantHistory(rs, valueToSet.updatedBy, MerchantHistory.ACTION.UPDATE, null);
            return res.ok();
        } catch (err) {
            log.logFile('MerchantController', ' updateMerchant', err.message);
            return res.serverError({ message: err.message });
        }

    },


    recordShopHistory: async (objData, modifyUser, action, note = '') => {
        let statusData = {
            status: objData.status,
            name: objData.name,
            phone: objData.phone,
            createdAt: objData.createdAt
        };
        let historyData = {
            action: action,
            refId: objData.id,
            data: action == constant.ACTION_HISTORY.UPDATE ? objData : statusData,
            note,
            createdBy: modifyUser,
            createdAt: new Date()
        }

        //To Record MerchantHistory
        pubsub.publish('SHOP_UPDATED_HISTORY', { data: historyData });
        pubsub.publish('SHOP_UPDATED', { user: objData });

    },

    uploadImage: (req, res) => {
        if (req.files && req.files.file) {
            if (Config.data.FILE_UPLOAD_SETTING && Config.data.FILE_UPLOAD_SETTING.subConfigs.FORMAT_FILE_ADMIN) {
                let check = common.validateFormatFileAdmin(req.files.file.mimetype, Config.data.FILE_UPLOAD_SETTING.subConfigs.FORMAT_FILE_ADMIN.value);
                if (!check) {
                    return res.invalidParams()
                }
            }
            common.uploadImage(req.files.file).then(dt => {
                return res.ok({ data: dt });
            })
        } else {
            return res.badRequest()
        }
    },

    findConfig: (req, res) => {
        let configfor = { 'nrc': "NRIC_MOBILE" };
        let { code } = req.body;
        let codeVal = '';
        if (code && typeof configfor[code] != "undefined") {
            codeVal = configfor[code];
        } else {
            return res.badRequest();
        }

        let query = { code: codeVal };
        Config.find(query).then(configs => {
            let result = configs[0];

            try {
                //NRIC API to Use Only standard api.
                //NRIC_MOBILE to convert NRIC_WEB standard.
                if (code === 'nrc') {
                    let objResult = {};
                    let configData = configs[0];
                    let keys = Object.keys(configData.subConfigs.nric.value.township);
                    let objTspData = [];
                    keys.map(key => {
                        let tspArr = [];
                        configData.subConfigs.nric.value.township[key].map(tsp => {
                            tspArr.push(tsp.value);
                        })
                        objTspData.push({ stateDiviNo: Number(key), townships: tspArr });
                    });

                    let objTypes = [];
                    configData.subConfigs.nric.value.type.map(obj => {
                        objTypes.push(obj.value);
                    });

                    let objCodes = [];
                    configData.subConfigs.nric.value.state.map(obj => {
                        objCodes.push(obj.value);
                    })

                    objResult.id = configData.id;
                    objResult.code = configData.code;
                    objResult.name = configData.name;
                    objResult.subConfigs = {
                        CODE_TOWNSHIP: { value: JSON.stringify(objTspData) },
                        NRC_TYPES: { value: JSON.stringify(objTypes) },
                        NRC_CODES: { value: JSON.stringify(objCodes) }
                    }
                    result = objResult;
                }
            } catch (err) {
                return res.json(err.message);
            }

            res.ok({ data: result });
        })
    },

    findServiceList: async (req, res) => {
        let result = await Service.find({ related: ['merchant'] }).select(['id', 'name']);
        return res.ok({ data: result });
    },

    findShopList: async (req, res) => {
        let { user } = req.info;
        if (!user.ownerId) {
            return res.badRequest();
        }

        let objMerchantInfo = await self.checkAndGetOwnerId(user.ownerId);
        let result = [];
        if (objMerchantInfo && objMerchantInfo.isSubMerchant && objMerchantInfo.limitShop) {
            result = [];

            try {
                if (objMerchantInfo.listShop.length > 0)
                    result = await Shop.find({ id: objMerchantInfo.listShop }).select(["id", "name", "shortName", 'phone', 'qrcode']);
            } catch (e) { }
        } else {
            user.ownerId = objMerchantInfo.isSubMerchant ? objMerchantInfo.owner.id : user.ownerId;
            result = await Shop.find({ 'owner.id': user.ownerId }).select(['id', 'name', 'phone', 'qrcode']).meta({ enableExperimentalDeepTargets: true });
        }

        return res.ok({ data: result });
    },

    shopList: async (req, res) => {
        let { user } = req.info;

        if (!user.ownerId)
            return res.badRequest();

        try {
            let options = {
                where: {
                    'owner.id': user.ownerId,
                    'status': 'active'
                }
            };

            let selectFields = ['id', 'name', 'shortName', 'phone'];
            let result = await Shop.find(options).select(selectFields).sort('name ASC').meta({ enableExperimentalDeepTargets: true });
            return res.ok({ data: result });
        } catch (err) {
            log.logFile('OpenApiMerchantController', 'shopList', err.message);
            return res.serverError({ message: err.message });
        }
    },

    checkOwnerAndAdmin: async (roles) => {
        return roles.includes('owner') || roles.includes('admin');
    },

    checkPermission: async (user, permission) => {
        let { roles } = user;
        let objClientPermission = await ClientPermission.find({ ctrl: "openapi", action: permission }).select(['id', 'name', 'ctrl']);
        let permissionIds = [];
        if (objClientPermission.length > 0) {
            permissionIds = objClientPermission.map(obj => obj.id);
        }
        let objClientRole = await ClientRole.find({ code: roles, 'webPermissions.permissions': permissionIds }).meta({ enableExperimentalDeepTargets: true }).select(['id', 'webPermissions']);
        return objClientRole.length > 0;
    },

    getPoint: async (req, res) => {
        if (!req.info || !req.info.user || !req.info.user.id) {
            return res.invalidParams()
        }

        let id = req.info.user.id;
        let objMerchantInfo = await self.checkAndGetOwnerId(id);

        if (objMerchantInfo && objMerchantInfo.isSubMerchant) {
            if (await self.checkOwnerAndAdmin(objMerchantInfo.roles) || await self.checkPermission(req.info.user, "getpoint")) {
                id = objMerchantInfo.owner.id;
            }
        }

        try {
            let result = await Loyalty.doRequest('GET', { partnerMerchantId: id }, Config.data.LOYALTY_CONFIG.subConfigs.URL_MERCHANT_INFO.value)
            return res.json(result)
        } catch (err) {
            log.logFile('LoyaltyController', 'listBanner', err.stack);
            return res.serverError();
        }

    },

    earnPointHistory: async (req, res) => {
        let { startDate, endDate, number, skip } = req.body
        if (!req.info || !req.info.user || !req.info.user.id) {
            return res.invalidParams()
        }

        let id = req.info.user.id;
        let objMerchantInfo = await self.checkAndGetOwnerId(id);

        if (objMerchantInfo && objMerchantInfo.isSubMerchant) {
            if (await self.checkOwnerAndAdmin(objMerchantInfo.roles) || await self.checkPermission(req.info.user, "earnpointhistory")) {
                id = objMerchantInfo.owner.id;
            }
        }

        try {
            let result = await Loyalty.doRequest('GET', { partnerMerchantId: id, skip, limit: number, startDate: startDate, endDate: endDate }, Config.data.LOYALTY_CONFIG.subConfigs.URL_MERCHANT_EARNPOINT_HISTORY.value)
            return res.json(result)
        } catch (err) {
            log.logFile('LoyaltyController', 'listBanner', err.stack);
            return res.serverError();
        }

    },
    settlementPoint: async (req, res) => {
        let { point, pin } = req.body
        if (!req.info || !req.info.user || !req.info.user.id || !point) {
            return res.invalidParams()
        }

        let id = req.info.user.id;
        let objMerchantInfo = await self.checkAndGetOwnerId(id);

        if (objMerchantInfo && objMerchantInfo.isSubMerchant) {
            if (await self.checkOwnerAndAdmin(objMerchantInfo.roles) || await self.checkPermission(req.info.user, "settlementpoint")) {
                id = objMerchantInfo.owner.id;
            }
        }

        try {
            let result = await Loyalty.doRequest('POST', { partnerMerchantId: id, point: point }, Config.data.LOYALTY_CONFIG.subConfigs.URL_MERCHANT_SETTLEMENT.value)
            return res.json(result)
        } catch (err) {
            log.logFile('LoyaltyController', 'listBanner', err.stack);
            return res.serverError();
        }
    },

    settlementPointHistory: async (req, res) => {
        let { start, number, startDate, endDate } = req.body
        if (!req.info || !req.info.user || !req.info.user.id || !number || start == null) {
            return res.invalidParams()
        }

        let id = req.info.user.id;
        let objMerchantInfo = await self.checkAndGetOwnerId(id);

        if (objMerchantInfo && objMerchantInfo.isSubMerchant) {
            if (await self.checkOwnerAndAdmin(objMerchantInfo.roles) || await self.checkPermission(req.info.user, "settlementpointhistory")) {
                id = objMerchantInfo.owner.id;
            }
        }

        try {
            let result = await Loyalty.doRequest('GET', { partnerMerchantId: id, startDate: startDate, endDate: endDate, skip: start, limit: number }, Config.data.LOYALTY_CONFIG.subConfigs.URL_MERCHANT_SETTLEMENT_HISTORY.value)
            return res.json(result)
        } catch (err) {
            log.logFile('LoyaltyController', 'listBanner', err.stack);
            return res.serverError();
        }
    },

    findApiKeys: async (req, res) => {
        let { skip, limit, name, key, status } = req.body;
        let { user } = req.info;
        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;
        if (status && ![0, 1].includes(Number(status))) {
            return res.invalidParams()
        }
        try {
            let options = {
                where: {
                    user: user.ownerId,
                }
            };

            if (name) {
                options.where.name = { 'contains': name };
            }
            if (key) {
                options.where.key = crypto.encrypt(key);
            }

            if (status || status === 0) {
                options.where.status = status;
            }

            let count = await ApiKey.count(options);
            options.skip = skip
            options.limit = limit
            let result = await ApiKey.find(options).sort('id DESC');
            if (result && result.length > 0) {
                result.map(obj => {
                    obj.key = crypto.decrypt(obj.key);
                })
            }

            return res.ok({ data: result, total: count });
        } catch (err) {
            log.logFile('OpenApiMerchantController', 'findApiKeys', err.message);
            return res.serverError();
        }
    },

    onlineMerchantApis: async (req, res) => {
        let result = await ClientPermission.find({ "ctg": "apiKey" }).select(['id', 'name']).meta({ enableExperimentalDeepTargets: true });
        return res.ok({ data: result });
    },

    createApiKey: async (req, res) => {
        let { name, key, client, restrictType, ip, restrictApi, permissions } = req.body;
        let { user } = req.info;
        name = validateData.validateStringName(name);
        key = validateData.validateAPIKeys(key);
        if (!req.info || !req.info.user || !req.info.user.id || !name || !key || !validateData.validateRegex(key, 'APIKEY')) {
            return res.invalidParams()
        }
        let createdBy = { id: user.id, name: user.name, roles: user.roles, client: 'merchant' };

        try {
            let createParams = {
                name,
                key: crypto.encrypt(key),
                client: "merchant",
                user: user.ownerId,
                restrictType: restrictType || "none",
                restrictApi: restrictApi || false,
                ip: ip || [],
                permissions: permissions || [],
                createdBy: createdBy || {},
            };
            let result = await ApiKey.create(createParams);
            res.ok({ data: result });
        } catch (err) {
            log.logFile('OpenApiMerchantController', 'createApiKey', err.stack);
            return res.serverError();
        }
    },

    detailApiKey: async (req, res) => {
        let { id } = req.body;
        let { user } = req.info;

        if (!id)
            return res.badRequest();

        let objResult = await ApiKey.findOne({ id: id, user: user.ownerId });
        if (!objResult) {
            res.status(400);
            return res.error({ message: "Not found." });
        }

        objResult.key = crypto.decrypt(objResult.key);

        return res.ok({ data: objResult });
    },

    updateApiKey: async (req, res) => {
        let { id, name, key, restrictType, ip, restrictApi, permissions } = req.body;
        let { user, client } = req.info;
        name = validateData.validateStringName(name);
        key = validateData.validateAPIKeys(key);
        if (!id || !req.info || !req.info.user || !req.info.user.id || !name || !key || !validateData.validateAPIKeys(key)) {
            return res.invalidParams()
        }
        let updatedBy = { id: user.id, phone: user.phone, name: user.name, roles: user.roles || [], client: client.code };

        ip = restrictType === 'none' ? [] : ip;
        permissions = restrictApi === false ? [] : permissions;
        try {
            let checkExist = await ApiKey.findOne({ id: id, user: user.ownerId });
            if (!checkExist) {
                res.status(400);
                return res.error({ message: "Invalid API Key info." });
            }

            let valueToSet = {
                name,
                key: crypto.encrypt(key),
                client: client.code,
                user: user.ownerId,
                restrictType: restrictType || "none",
                restrictApi: restrictApi || false,
                ip: ip || [],
                permissions: permissions || [],
                updatedBy: updatedBy,
            };
            let result = await ApiKey.updateOne({ id: id, user: user.ownerId }).set(valueToSet);

            await self.recordApiKeyHistory(result, updatedBy, constant.ACTION_HISTORY.UPDATE, '');
            res.ok({ data: result });
        } catch (err) {
            log.logFile('OpenApiMerchantController', 'createApiKey', err.stack);
            return res.serverError();
        }
    },

    recordApiKeyHistory: async (objData, modifyUser, action, note = '') => {
        delete objData.id;
        delete objData.updatedBy;
        let historyData = objData;
        historyData.action = action || "edit";
        historyData.updatedBy = modifyUser;
        await ApiKeyHistory.create(historyData);
    },

    revokeApiKey: async (req, res) => {
        let { id } = req.body;
        let { user, client } = req.info;
        let updatedBy = { id: user.id, phone: user.phone, name: user.name, roles: user.roles || [], client: client.code };
        try {
            let result = await ApiKey.updateOne({ id, user: user.ownerId }).set({
                status: 0,
                updatedBy: updatedBy,

            });
            await self.recordApiKeyHistory(result, updatedBy, constant.ACTION_HISTORY.CHANGE_STATUS, '');

            return res.ok({ data: result });
        } catch (err) {
            log.logFile('OpenApiMerchantController', ' revokeApiKey', err.stack);
            return res.serverError({ message: "Something went wrong." });
        }
    },

    enableApiKey: async (req, res) => {
        let { id } = req.body;
        let { user, client } = req.info;
        let updatedBy = { id: user.id, name: user.name, roles: user.roles || [], client: client.code };
        try {
            let result = await ApiKey.updateOne({ id, user: user.ownerId }, {
                status: 1,
                updatedBy
            });
            await self.recordApiKeyHistory(result, updatedBy, constant.ACTION_HISTORY.CHANGE_STATUS, '');

            return res.ok({ data: result });
        } catch (err) {
            log.logFile('OpenApiMerchantController', 'enableApiKey', err.stack);
            return res.serverError({ message: "Something went wrong." });
        }
    },

    deviceList: async (req, res) => {
        let { submerchantId, skip, limit, ip, startDate, endDate } = req.body;
        let id = submerchantId;
        let { user } = req.info;
        skip = skip || 0;
        limit = limit || 10;
        // let merchantSubMcId = id || user.id;
        let query = {
            where: {
                "user.id": id || user.id
            }
        }
        if (ip) query.where.ip = ip
        if (startDate) {
            query.where.lastLoginAt = {
                '>=': common.getDateTimeFormat(startDate, 'start'),
                '<=': common.getDateTimeFormat(endDate || new Date(), 'end')
            }
        }
        try {
            let total = await Device.count(query)
                .meta({ enableExperimentalDeepTargets: true });
            let result = await Device.find(query)
                .skip(skip)
                .limit(limit)
                .sort("id DESC")
                .meta({ enableExperimentalDeepTargets: true });
            return res.ok({ data: result, total: total });
        } catch (err) {
            log.logFile('OpenApiMerchantController', 'deviceList', err.stack);
            return res.serverError({ message: "Something went wrong." });
        }
    },

    checkDeviceByUser: async (userId, userObj) => {
        let submerchants = await Merchant.find({ "owner.id": userObj.ownerId }).select(["id", "name"]).meta({ enableExperimentalDeepTargets: true });
        submerchants.push({ id: userObj.ownerId, name: userObj.name });
        let filterRes = submerchants.filter(x => x.id === userId);
        if (filterRes.length < 1) {
            return false;
        }

        return true;
    },

    removeDevice: async (req, res) => {
        try {
            let { id, deviceObjId, remark } = req.body;
            let { user, client } = req.info;
            let updatedBy = { id: user.id, name: user.name, roles: user.roles || [], client: client.code };

            if (!id || !deviceObjId || ! await self.validateMerchant(id, user.ownerId)) {
                return res.badRequest();
            }


            let checkDevice = await Device.findOne({ id: deviceObjId, "user.id": id }).meta({ enableExperimentalDeepTargets: true });
            if (!checkDevice) {
                return res.error(respCode.get(res, respCode.ERR_INVALID_DEVICEID));
            }

            if (!await self.checkDeviceByUser(id, user)) {
                return res.error(respCode.get(res, respCode.ERR_INVALID_DEVICEID));
            }

            let rs = await Device.update({ id: deviceObjId, 'user.id': id, 'user.client': client.code }, {
                user: {},
                firebaseToken: '',
                status: constant.STATUS.PENDING,
                updatedBy: updatedBy

            }).meta({ enableExperimentalDeepTargets: true });

            if (rs && rs.length > 0) {
                await Token.delete({ user: id, client: client.code, deviceId: rs[0].deviceId });
                await RefreshToken.delete({ user: id, client: client.code, deviceId: rs[0].deviceId });
                let userInfo = {
                    deviceId: rs[0].deviceId,
                    id: id,
                    client: client.code
                };
                pubsub.publish('DEL_FINGER_PRINT_ON_DEVICE', { user: userInfo ? userInfo : "" });
            }

            let deviceHisParams = {
                action: "removed",
                refId: id,
                data: checkDevice,
                note: remark || "",
                createdBy: {
                    id: user.id,
                    name: user.name,
                    phone: user.phone,
                    client: "merchant",
                    role: user.role
                }
            }

            await DeviceHistory.create(deviceHisParams);
            return res.ok();
        } catch (err) {
            log.logFile('OpenApiMerchantController', 'removeDevice', err.stack);
            return res.serverError({ message: "Something went wrong." });
        }

    },

    createDevice: async (req, res) => {
        let { id, deviceId, deviceName, os, osVersion, ip, channel, browser, browserVersion, lat, long, address } = req.body;
        let userId = id;
        let { user } = req.info;

        if (!user || !userId || !deviceId || !deviceName || !os || !osVersion || !channel || ! await self.validateMerchant(id, user.ownerId)) {
            return res.invalidParams()
        }
        try {
            let createdBy = { id: user.id, name: user.name, roles: user.roles || [], client: 'merchant' };
            let userObj = await Merchant.findOne({ id: userId }).select(["id", "code", "phone", "name"]);
            if (!userObj) {
                return res.invalidParams();
            }
            userObj.client = "merchant";

            let createParams = {
                deviceId,
                deviceName,
                os,
                osVersion,
                client: "merchant",
                ip: "",
                channel: channel,
                browser: browser || "",
                browserVersion: browserVersion || "",
                lat: lat || 0,
                long: long || 0,
                address: address || "",
                user: userObj,
                createdBy: createdBy || {},
            };
            let checkDuplicate = await Device.find({ deviceId: deviceId, client: "merchant" });
            if (checkDuplicate.length > 0) {
                return res.error(respCode.get(res, respCode.ERR_DUPLICATE_DEVICEID));
            }
            createParams.checksum = crypto.GenerateSignature({ input: Device.getChecksumData(createParams), key: configEnv.RSA_CHECKSUM_KEY });
            let result = await Device.create(createParams);
            res.ok({ data: result });
        } catch (err) {
            log.logFile('OpenApiMerchantController', 'createDevice', err.stack);
            return res.serverError({ message: err.stack });
        }

    },

    changePassword: async (req, res) => {
        try {
            let { oldPassword, newPassword } = req.body;
            let { user, client } = req.info;
            let numLastPass = Config.data.PASSWORD_SETTING.subConfigs?.[`NUM_LAST_PASS_MERCHANT`]?.value || 0;
            let updatedBy = { id: user.id, name: user.name, roles: user.roles || [], client: client.code };
            if (!req.info || !req.info.user || !req.info.user.id) {
                return res.badRequest()
            }
            if (!oldPassword || !newPassword) {
                return res.badRequest();
            }

            let pwdRegex = new RegExp(`^[0-9]{6}$`);
            if (!pwdRegex.test(newPassword)) {
                res.status(400);
                return res.error(respCode.get(res, respCode.ERR_INVALID_PASSWORD))
            }
            if (auth.commonPassword(newPassword, client)) {
                return res.error(respCode.get(res, respCode.ERR_COMMON_PASSWORD));
            }

            let authQuery = {
                or: [{
                    phone: user.phone
                }, { code: user.phone }], client: "merchant", status: "active"
            }

            let rs = await Auth.findOne(authQuery)
            if (!rs) return res.badRequest()

            if (!sails.services.auth.comparePassword(oldPassword, rs.password)) {
                pubsub.publish('PIN_OTP_FAILED', {
                    phone: user.phone, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.PIN, deviceId: req.body.deviceId, ip: req.body.ip, createdBy: { phone: user.phone, client: client.code }, user: user.id
                });
                return res.error(respCode.get(res, respCode.ERR_WRONG_PASSWORD));
            }
            let valueToSet = { askChangePwd: false, password: auth.hashPassword(newPassword), updatedBy }
            if (numLastPass) {
                let lastPass = rs.lastPass || []
                lastPass = lastPass.slice(0, numLastPass)
                for (const p of lastPass) {
                    if (sails.services.auth.comparePassword(newPassword, p)) {
                        return res.error(respCode.get(res, { message: `PIN has been used in the last ${numLastPass} PIN changes. To secure your account, pls enter the other PIN.` }));
                    }
                }
                valueToSet.lastPass = [rs.password, ...lastPass]
            }
            valueToSet.checksum = crypto.GenerateSignature({ input: Auth.getChecksumData({ ...rs, ...valueToSet }), key: configEnv.RSA_CHECKSUM_KEY })
            await Auth.updateOne({ id: rs.id }, valueToSet)

            await User.destroyToken({ user: user.id, client: "merchant" })
            return res.ok()
        } catch (err) {
            log.logFile('OpenApiMerchantController', 'changePassword', err.stack);
            return res.serverError({ message: "Something went wrong." });
        }

    },
    /**** For Merchant Portal
          * @author  Dev02
          * @function: logout
          * @creator  : Dev02: init function(17/11/2020)
          **/

    logout: async (req, res) => {
        let { deviceId } = req.body;
        let user = req.info.user;
        let client = req.info.client;
        let channel = req.info.channel
        try {
            await User.destroyToken({ user: user.id, client: client.code, channel });
            await Device.update({ deviceId, user: user.id, client: client.code }, { lastLoginAt: new Date() });
            res.ok();
        } catch (err) {
            log.logFile('OpenApiMerchantController', 'logout', err.stack);
            return res.serverError();
        }
    },

    findChannels: async (req, res) => {
        let result = await Client.find().select(['id', 'code', 'name']);
        return res.ok({ data: result });
    },
    validateMerchant: async (id, ownerId) => {
        let checkMerchant = await Merchant.findOne({ id: id });
        if (!checkMerchant || (checkMerchant.owner && checkMerchant.owner.id != ownerId) || (!checkMerchant.isSubMerchant && checkMerchant.id != ownerId)) {
            return false
        }
        return true;
    }
}
