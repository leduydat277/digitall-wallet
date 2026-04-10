/**
 * Not in use
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

const moment = require('moment');

module.exports = {

    PUBLIC_FIELDS: ['code', 'status', 'qrdata', 'extMachId', 'extTransId', 'amount', 'fees', 'type', 'expiredAt', 'serviceTarget', 'currency'],
    EXTERNAL_FIELDS: { 'qrdata': 'qrdata', 'extMachId': 'merchantId', 'extTransId': 'externalTransactionId', 'code': 'referenceNumber', 'thirdPartyData': 'externalAdditionalData', 'amount': 'amount', 'fees': 'fees', 'currency': 'currency', 'expiredAt': 'expiredAt' },
    TRANSACTION_FIELDS: ['id', 'code', 'serviceTarget', 'currency', 'amount', 'expiredAt', 'qrdata'],

    TYPE: {
        PROFILE: 'prof',
        MERCHANT_BILL: 'm_bill',
        VENDING_MERCHINE: 'vending_merchant',
        ONLINE_MERCHANT: 'online_merchant',
        SERVICE: "service",

    },
    STATUS: {
        ACTIVE: 'active',
        INACTIVE: 'inActive',
        DONE: 'done',
        COMPLETED: 'completed',
        INIT: 'init',
        REFUNDED: 'refunded',
        EXPIRED: 'expired'
    },

    attributes: {
        code: { type: 'string', required: true, unique: true },//use with type, expiredAt for generate qrcode
        user: { type: 'json', required: true }, //user = customer/agent + client
        client: { type: 'string', allowNull: true },// customer/agent/officer
        processedBy: { type: 'json' },//if exist, be subagent
        shop: { type: 'json' }, //user = customer/agent + client
        method: { type: 'number', defaultsTo: 2, columnType: 'integer' }, //1: static, 2 : dynamic
        type: { type: 'string', required: true },//qrcode cho voucher, profile, pay hay cai gi ???
        qrdata: { type: 'string', required: true },//qr value string
        // ref: {type: 'json'},//not in used
        meta: { type: 'json' },//{voucher,thirdPartyData,fee,extMachId,extTransId,remarks,billNumber, phone, name, address, email,remarks }
        expiredAt: { type: 'ref', columnType: 'datetime', required: true },
        thirdPartyData: { type: 'json' }, //remove in new version
        status: { type: 'string', isIn: ['init', 'active', 'done', 'completed', 'refunded', 'failed', 'expired'], defaultsTo: 'active' },
        extResult: { type: 'json', defaultsTo: {} }, // remove in new version
        lockedBy: { type: 'json', defaultsTo: {} },
        activatedBy: { type: 'json', defaultsTo: {} },
        statusChangedAt: { type: 'ref', columnType: 'datetime' },
        extTransId: { type: 'string' }, //external transactionId
        extMachId: { type: 'string' }, // remove in new version
        transRefId: { type: 'string' },// id transactionTrail
        devGrp: { type: 'number', defaultsTo: 0, columnType: 'integer' },//for only dev
        deviceId: { type: 'string' },
        amount: { type: 'number', defaultsTo: 0, columnType: 'float' },
        fees: { type: 'json', defaultsTo: { debitFee: 0, creditFee: 0 } },////remove in new version
        discounts: { type: 'json', defaultsTo: { debitDiscount: 0, creditDiscount: 0 } },////remove in new version
        serviceTarget: { type: 'string', defaultsTo: '', allowNull: true },
        service: { type: 'json', defaultsTo: '' },// {id,name,code}
        currency: { type: 'string', defaultsTo: '', allowNull: true },
        count: { type: 'number', defaultsTo: 0, columnType: 'integer' },// count times to using QR for transaction
        redeemChannel: { type: 'string', allowNull: true },// customer/agent/merchant/officer
        // redeemByChannel: { type: 'string', allowNull: true },// {customer:serviceId, agent:serviceId,merchant:serviceId}
        redeemByOffer: { type: 'json', defaultsTo: {} },// {offerId:{serviceId:abccc, serviceName:paymerchant, serviceCode:'PAYMERCHANT'}}
        message: { type: 'string', defaultsTo: '' }

    },


    /**
       * @author Dev02
       * @function: createQRCode
       * @creator  : Dev02: init function (29/5/2020)
       *
    */

    createQRCode: async (opts) => {
        try {
            let { method, client, user, subUser, voucher, type, extMachId, amount, thirdPartyData, extTransId, expiredAt, fees, discounts, shopId, remarks, currency, serviceTarget, service, extResult, redeemChannel, redeemByOffer, shop, bill, deviceId } = opts;
            let code = common.createDigitsCode('QRCode', 12);
            let qrdata = '';
            let formatAdditional = '';
            let formatAdditionalConsumer = '';
            let accountInfo = "";
            if (client == 'agent') {
                qrdata = constant.FORMAT_QR.FORMAT_AGENT;
                qrdata += `${constant.FORMAT_QR.ACCOUNT_INFO}${user.id.length}${user.id}`;
            } else if (client == 'customer') {
                qrdata = constant.FORMAT_QR.FORMAT_CUSTOMER;
                accountInfo = `${constant.FORMAT_QR.ACCOUNT_INFO}${user.id.length}${user.id}`

            } else if (client == 'merchant') {
                qrdata = constant.FORMAT_QR.FORMAT_MERCHANT;

                let merchantAndSubMerchantId = `${user.code}${subUser.code}` // merchant and submerchant
                let merchantAccountInfo = `${constant.FORMAT_QR.GLOBAL_UUID}${user.id.length}${user.id}${constant.FORMAT_QR.MERCHANT_ID_SUBMERCHANT_ID}${pad(merchantAndSubMerchantId.length)}${merchantAndSubMerchantId}`;
                qrdata += `${constant.FORMAT_QR.ACCOUNT_INFO}${merchantAccountInfo.length}${merchantAccountInfo}`;
            }
            qrdata += method && method == constant.METHOD_QR.DYNAMIC ? constant.FORMAT_QR.POINT_METHOD_DYNAMIC : constant.FORMAT_QR.POINT_METHOD_STATIC;
            if (user.acquirer && user.acquirer.id) {
                let acquirerId = `${constant.FORMAT_QR.GLOBAL_UUID}${pad(user.acquirer.id.length)}${user.acquirer.id}${constant.FORMAT_QR.ACQUIRER_ID}${pad(user.acquirer.code.length)}${user.acquirer.code}`;
                qrdata += `${constant.FORMAT_QR.ACQUIRER_ID_DOMESTIC}${pad(acquirerId.length)}${acquirerId}`;
            }
            if (user.mcc) {
                qrdata += `${constant.FORMAT_QR.MERCHANT_CATEGORY}${pad(user.mcc.code.length)}${user.mcc.code}`
            }
            if (amount) {
                qrdata += `${constant.FORMAT_QR.AMOUNT}${pad(String(amount).length)}${amount}`;
            }
            if (currency) {
                qrdata += `${constant.FORMAT_QR.CURRENCY}${pad(String(currency).length)}${currency}`;
            }
            if (user.country) {
                qrdata += `${constant.FORMAT_QR.COUNTRY_CODE}${pad(user.country.code.length)}${user.country.code}`;
            }
            if (user.regName) {
                qrdata += `${constant.FORMAT_QR.NAME}${pad(user.regName.length)}${user.regName}`
            }
            if (user.province) {
                qrdata += `${constant.FORMAT_QR.PROVINCE}${pad(user.province.name.length)}${user.province.name}`
            }

            if (extTransId) {
                formatAdditional += `${constant.FORMAT_QR.BILL_NUMBER}${pad(extTransId.length)}${extTransId}`;
            }
            if (bill && bill.address) {
                formatAdditionalConsumer += `${constant.FORMAT_QR.ADDRESS}${pad(bill.address.length)}${bill.address}`;
            }
            if (bill && bill.phone) {
                formatAdditional += `${constant.FORMAT_QR.MOBILE_NUMBER}${pad(bill.phone.length)}${bill.phone}`;
                formatAdditionalConsumer += `${constant.FORMAT_QR.MOBILE}${pad(bill.phone.length)}${bill.phone}`;
            }
            if (bill && bill.email) {
                formatAdditionalConsumer += `${constant.FORMAT_QR.EMAIL}${pad(bill.email.length)}${bill.email}`;
            }
            if (bill && bill.name) {
                formatAdditional += `${constant.FORMAT_QR.CUSTOMER_LABEL}${pad(bill.name.length)}${bill.name}`;
            }
            if (shop && shop.name) {
                formatAdditional += `${constant.FORMAT_QR.STORE_LABEL}${pad(shop.name.length)}${shop.name}`;
            }
            if (formatAdditionalConsumer) {
                formatAdditional += `${constant.FORMAT_QR.ADDITIONAL_CONSUMER_DATA}${pad(formatAdditionalConsumer.length)}${formatAdditionalConsumer}`;
            }

            formatAdditional += `${constant.FORMAT_QR.REFERENCE_NUMBER}${pad(code.length)}${code}`;
            if (serviceTarget) {
                formatAdditional += `${constant.FORMAT_QR.SERVICE_TARGET}${pad(serviceTarget.length)}${serviceTarget}`;
            }
            if (voucher) {
                formatAdditional += `${constant.FORMAT_QR.VOUCHER_ID}${pad(voucher.length)}${voucher}`;
            }
            if (shopId) {
                formatAdditional += `${constant.FORMAT_QR.SHOP_ID}${pad(shopId.length)}${shopId}`;
            }
            qrdata += `${constant.FORMAT_QR.ADDITIONAL_DATA}${pad(formatAdditional.length)}${formatAdditional}`;
            if (user.lang) {
                let formatLang = `${constant.FORMAT_QR.LANGUAGE_PREFERENCE}${constant.FORMAT_QR.MERCHANT_NAME_LANG}${pad(user.regName.length)}${user.regName}`;
                qrdata += `${constant.FORMAT_QR.LANGUAGE}${pad(formatLang.length)}${formatLang}`;
            }
            let crc = crypto.CRC16CCITT(qrdata);
            qrdata += `${constant.FORMAT_QR.CRC}${pad(crc.length)}${crc}`;
            if (method == constant.METHOD_QR.STATIC) {
                return qrdata;
            }
            let meta = {
                voucher: voucher ? voucher : '',
                orderid: extTransId ? extTransId : '',
                thirdPartyData: thirdPartyData ? thirdPartyData : '',
                machid: extMachId ? extMachId : '',
                // fees: fees ? fees : { creditFee: 0, debitFee: 0 },
                // discounts: discounts ? discounts : { creditDiscount: 0, debitDiscount: 0 },
                extResult: extResult ? extResult : '',
                shopId: shopId ? shopId : '',
                remarks: remarks ? remarks : ''
            }
            if (bill) {
                meta = Object.assign({}, meta, bill);
            }

            Object.keys(meta).forEach(key => { meta[key] === '' && delete meta[key] });
            let value = {
                code: code,
                user: { id: user.id, name: user.name, code: user.code, owner: user.owner, phone: user.phone, client: user.client },
                processedBy: subUser ? { id: subUser.id, phone: subUser.phone, name: subUser.name, code: subUser.code, owner: subUser.owner, client: user.client } : { id: user.id, name: user.name, code: user.code, owner: user.owner, phone: user.phone, client: user.client },
                type,
                qrdata,
                expiredAt,
                status: QRCode.STATUS.INIT,
                amount,
                serviceTarget,
                service,
                currency,
                meta: meta,
                client, redeemChannel, redeemByOffer, shop,
                fees: fees ? fees : { creditFee: 0, debitFee: 0 },
                discounts: discounts ? discounts : { creditDiscount: 0, debitDiscount: 0 },
                extTransId,
                thirdPartyData, extMachId,
                message: remarks ? remarks : '',
                deviceId: deviceId || ''

            }
            let qrCode = await QRCode.create(value);
            return qrCode;
        } catch (err) {
            log.logFile('QRCode', 'createQRCode', err.stack);
            return false;
        }

    },

    /**
        * @author  Dev01
        * @function: createPaymentCode (Use for online merchant)
        * @creator  : Dev01: init function
        * @editor1 : Dev02: add serviceTarget to  createPaymentCode (26/2/2020)
        * @editor2 : Dev02: fix accquire (19/08/2020)
        * @editor3 : Dev02: add find service (07/12/2020)


     */
    createPaymentCode: async (opts) => {
        opts = common.convertToNestedFromFlat(opts);
        let { MACHID, AMOUNT, CURRENCY, TRANSACTIONID, THIRDPARTYDATA, merchant, fees, discounts, serviceTarget } = opts;

        merchant = await Merchant.findOne({ id: merchant.id });

        try {
            let amount = Number(AMOUNT);
            let code = common.createDigitsCode('QRCode', 12)
            let sub_merchant = merchant;
            if (merchant.owner && merchant.owner.id) {
                merchant = await Merchant.findOne({ id: merchant.owner.id });
            }
            let shops = await Shop.find({ 'owner.id': merchant.id, isDefault: true }).select(['id', 'name', 'shopImages']).meta({ enableExperimentalDeepTargets: true }).limit(1).sort('id asc');
            let shop = shops && shops.length > 0 ? shops[0] : ""
            // let sub_merchant = sub_user
            // let merchant = user
            let qrdata = `000201`; // Payload Format  Indicator
            qrdata = qrdata + `010212` // Point of Initiation Method  QR Dynamic QRC (New QR code is shown for each transaction)
            let sub_merchant_code = "";
            if (sub_merchant) {
                sub_merchant_code = sub_merchant.code;
            }
            if (merchant.acquirer && merchant.acquirer.id) {
                let acquirerId = `00${pad(merchant.acquirer.id.length)}${merchant.acquirer.id}01${pad(merchant.acquirer.code.length)}${merchant.acquirer.code}`;
                qrdata += `50${pad(acquirerId.length)}${acquirerId}`; // accquirer Id
            }
            let merchantAndSubMerchantId = `${merchant.code}${sub_merchant_code}` // merchant and submerchant
            let merchantAccountInfo = `00${merchant.id.length}${merchant.id}01${pad(merchantAndSubMerchantId.length)}${merchantAndSubMerchantId}`;
            qrdata += `51${merchantAccountInfo.length}${merchantAccountInfo}`;

            qrdata += `52${pad(merchant.mcc.code.length)}${merchant.mcc.code}`

            qrdata += `54${pad(String(AMOUNT).length)}${AMOUNT}`

            qrdata += `5303${CURRENCY}`;

            qrdata += `58${pad(merchant.country.code.length)}${merchant.country.code}`;

            qrdata += `59${pad(merchant.regName.length)}${merchant.regName}`

            qrdata += `60${pad(merchant.province.name.length)}${merchant.province.name}`

            // let temp = `01${pad(TRANSACTIONID.length)}${TRANSACTIONID}03${pad(MACHID.length)}${MACHID}05${pad(code.length)}${code}50${pad(serviceTarget.length)}${serviceTarget}`;
            let temp = `01${pad(TRANSACTIONID.length)}${TRANSACTIONID}05${pad(code.length)}${code}50${pad(serviceTarget.length)}${serviceTarget}`;
            if (shop) {
                temp = `01${pad(TRANSACTIONID.length)}${TRANSACTIONID}03${pad(shop.id.length)}${shop.id}05${pad(code.length)}${code}50${pad(serviceTarget.length)}${serviceTarget}`;
            }
            qrdata += `62${pad(temp.length)}${temp}`;


            let merchantInfo = `0002${merchant.lang}01${pad(merchant.regName.length)}${merchant.regName}`;
            qrdata += `64${pad(merchantInfo.length)}${merchantInfo}`

            let crc = crypto.CRC16CCITT(qrdata);
            qrdata += `63${pad(crc.length)}${crc}`;

            let services = Object.keys(Service.cache).map(g => Service.cache[g]).find(s => s.id == serviceTarget);
            services = !services ? await Service.findOne({ id: serviceTarget }) : services;

            if (!services) {
                return respCode.BAD_SYSTEM_CONFIG_INFO;
            }
            let arr = [];
            let redeemByOffer = Config.data.CONFIG_QRCODE && Config.data.CONFIG_QRCODE.subConfigs.REDEEM_FOR_QR && Config.data.CONFIG_QRCODE.subConfigs.REDEEM_FOR_QR.value[`${QRCode.TYPE.ONLINE_MERCHANT.toUpperCase()}`] ? Config.data.CONFIG_QRCODE.subConfigs.REDEEM_FOR_QR.value[`${QRCode.TYPE.ONLINE_MERCHANT.toUpperCase()}`] : '';
            if (redeemByOffer) {
                redeemByOffer = JSON.parse(JSON.stringify(redeemByOffer));
                
                Object.keys(redeemByOffer).forEach(async (key) => {
                    arr.push(redeemByOffer[key]);
                })
                services = await Service.find({ code: arr }).select(['id', 'code', 'name']);
                services.forEach(objetService => {
                    Object.keys(redeemByOffer).forEach(key => {
                        redeemByOffer[key] = objetService ? {
                            id: objetService.id, name: objetService.name, code: objetService.code
                        } : ""
                    })
                })
            }
            let value = {
                code: code,
                user: { id: merchant.id, name: merchant.name, code: merchant.code, client: 'merchant', phone: merchant.phone },
                processedBy: sub_merchant ? { id: sub_merchant.id, name: sub_merchant.name, code: sub_merchant.code, owner: sub_merchant.owner, client: 'merchant', phone: sub_merchant.phone } : { id: merchant.id, name: merchant.name, code: merchant.code, owner: merchant.owner, client: 'merchant', phone: merchant.phone },
                type: QRCode.TYPE.ONLINE_MERCHANT,
                qrdata: qrdata,
                expiredAt: moment().add(Config.data.CONFIG_QRCODE.subConfigs[`${QRCode.TYPE.ONLINE_MERCHANT.toUpperCase()}`].value, 'minutes').toDate(),
                thirdPartyData: THIRDPARTYDATA,
                status: QRCode.STATUS.INIT,
                extMachId: MACHID,
                extTransId: TRANSACTIONID,
                amount: AMOUNT,
                fees: fees,
                discounts: discounts,
                serviceTarget,
                currency: CURRENCY,
                service: { id: services.id, code: services.code, name: services.name },
                redeemChannel: "customer",
                shop: shop,
                redeemByOffer

            }
            if (typeof THIRDPARTYDATA == 'string') {
                value.meta = {
                    remarks: THIRDPARTYDATA
                }
            }
            else if (typeof THIRDPARTYDATA == 'object') {
                value.meta = THIRDPARTYDATA
            }

            let created = await QRCode.create(value);
            created = common.filterPublicFields('qrcode', created, false, 'TRANSACTION_FIELDS');
            return { paymentCode: { ...created, status: 0, err: 0, message: '' }, err: 0 }
        } catch (err) {
            sails.log(err);
            log.logFile('QRcode', 'createPaymentCode', err.stack);
            return { status: 1, err: 1, message: err.message }
        }
    },

    checkQRcode: async (code, extTransId, deviceId) => {
        let qr = await QRCode.findOne({
            where: {
                or: [
                    { code: code, extTransId: extTransId, status: QRCode.STATUS.INIT },
                    { code: code, extTransId: extTransId, status: QRCode.STATUS.ACTIVE, deviceId: deviceId }
                ]
            }, select: ['code', 'extTransId', 'status', 'deviceId']
        })
        if (qr) {
            return { err: 200, qrCode: qr }
        } else {
            return { err: 1 }
        }
    },

    /**
       * @author  Dev02
       * @function: enquiry (Use to enquiry info of QR)
       * @creator  : Dev02: init function
       * @editor1 : Dev02: add check format qr  (29/07/2020)
    */
    enquiry: async (options) => {
        try {
            let { qrcode, deviceId, user, client } = options;
            if (!qrcode || !deviceId || typeof (qrcode) != "string") {
                return respCode.INVALID_PARAMS;
            }
            let len = qrcode.length;
            let key = ''
            let Model = {}
            let method = ''

            let length = 0
            let typeQR = 'merchant';
            let subUser = '';
            let qrInfo = '';
            let merchantAndSubCode = '';
            let merchantId = '';
            let crcOrgin = "";
            let crc = "";
            let phone, loyaltyNumber, referenceNumber, customerName, addComsumer, serviceTarget, methodType, voucherId, shopId
            // let shopId;
            client = client.code;
            let payloadFormat = '';
            key = qrcode.substr(0, 2)
            if (key == '00') {
                payloadFormat = qrcode.substr(0, 6)
                qrcode = qrcode.substr(2);
                length = Number(qrcode.substr(0, 2))
                qrcode = qrcode.substr(2);
                let value = qrcode.substr(0, length)
                qrcode = qrcode.substr(2)
                switch (value) {
                    case '01':
                        while (qrcode.length > 0) {
                            value = qrcode.substr(0, 2)
                            switch (value) {
                                case '01':
                                    initiationMethod = qrcode.substr(0, 4)
                                    method = Number(qrcode.substr(4, 2))
                                    qrcode = qrcode.substr(6)
                                    break
                                case '50':
                                    length = Number(qrcode.substr(2, 2))
                                    acquirerId = qrcode.substr(8, length)
                                    qrcode = qrcode.substr(length + 4)
                                    break


                                case '51':
                                    length = Number(qrcode.substr(2, 2))
                                    merchantAccountInfo = qrcode.substr(4, length)
                                    qrcode = qrcode.substr(length + 4)
                                    length = Number(merchantAccountInfo.substr(2, 2))
                                    merchantId = merchantAccountInfo.substr(4, length)
                                    qrInfo = merchantId
                                    merchantAndSubCode = merchantAccountInfo.substr(8 + length, length)

                                    break;

                                case '54':
                                    length = Number(qrcode.substr(2, 2))
                                    amount = Number(qrcode.substr(4, length))
                                    qrcode = qrcode.substr(length + 4)
                                    break;
                                case '58':
                                    length = Number(qrcode.substr(2, 2))
                                    merchantCountryCode = qrcode.substr(4, length)
                                    qrcode = qrcode.substr(length + 4)
                                    break;
                                case '59':
                                    length = Number(qrcode.substr(2, 2))
                                    merchantRegName = qrcode.substr(4, length + 4)
                                    qrcode = qrcode.substr(4 + length)
                                    break;
                                case '60':
                                    length = Number(qrcode.substr(2, 2))
                                    merchantProvinceName = qrcode.substr(4, length)
                                    qrcode = qrcode.substr(length + 4)
                                    break;
                                case '62':
                                    length = Number(qrcode.substr(2, 2))
                                    billInfo = qrcode.substr(4, length)
                                    qrcode = qrcode.substr(length + 4)
                                    while (billInfo.length > 0) {
                                        value = billInfo.substr(0, 2)
                                        switch (value) {
                                            case "01":
                                                length = Number(billInfo.substr(2, 2))

                                                orderId = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;

                                            case "02":
                                                length = Number(billInfo.substr(2, 2))
                                                phone = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            case "03":
                                                length = Number(billInfo.substr(2, 2))
                                                shopId = billInfo.substr(4, length) //shop
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            case "04":
                                                length = Number(billInfo.substr(2, 2))
                                                loyaltyNumber = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            case "05":
                                                length = Number(billInfo.substr(2, 2))
                                                referenceNumber = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            case "06":
                                                length = Number(billInfo.substr(2, 2))
                                                customerName = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            case "09":
                                                length = Number(billInfo.substr(2, 2))
                                                addComsumer = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            case "50":
                                                length = Number(billInfo.substr(2, 2))
                                                serviceTarget = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            case "51":
                                                length = Number(billInfo.substr(2, 2))
                                                methodType = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            case "52":
                                                length = Number(billInfo.substr(2, 2))
                                                voucherId = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            case "53":
                                                length = Number(billInfo.substr(2, 2))
                                                shopId = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            default:
                                                billInfo = "";
                                                break;

                                        }

                                    }
                                    break;
                                case '63':
                                    length = Number(qrcode.substr(2, 2))
                                    let qrdata = options.qrcode.substr(0, len - qrcode.length);
                                    crc = qrcode.substr(4, length)
                                    qrcode = qrcode.substr(length + 4)
                                    crcOrgin = crypto.CRC16CCITT(qrdata);
                                    break;
                                case '64':
                                    length = Number(qrcode.substr(2, 2))
                                    merchantInfo = qrcode.substr(4, length)
                                    qrcode = qrcode.substr(length + 4)
                                    break
                                case '52':
                                    length = Number(qrcode.substr(2, 2))
                                    qrcode = qrcode.substr(length + 4)
                                    break;
                                // length=Number(merchantInfo.substr(2,4))
                                default:
                                    qrInfo = merchantId
                                    qrcode = ""
                                    break
                            }
                        }
                        Model = Merchant

                        qrcode = ""
                        break
                    case '02':
                        Model = Agent
                        if (len > 32) {
                            value = qrcode.substr(0, 2)
                            switch (value) {
                                case '01':
                                    initiationMethod = qrcode.substr(0, 4)
                                    method = Number(qrcode.substr(4, 2))
                                    qrcode = qrcode.substr(6)
                                    break;
                                case '62':
                                    length = Number(qrcode.substr(2, 2))
                                    billInfo = qrcode.substr(4, length)
                                    qrcode = qrcode.substr(length + 4)
                                    while (billInfo.length > 0) {
                                        value = billInfo.substr(0, 2)
                                        switch (value) {
                                            case "05":
                                                length = Number(billInfo.substr(2, 2))
                                                let referenceNumber = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;

                                            default:
                                                billInfo = "";
                                                break;
                                        }
                                    }
                                    break;
                                case '63':
                                    length = Number(qrcode.substr(2, 2))
                                    crc = qrcode.substr(4, length)
                                    qrcode = qrcode.substr(length + 4)
                                    crcOrgin = crypto.CRC16CCITT(qrcode);
                                    break;
                                default:
                                    qrcode = "";
                                    break;
                            }
                        }
                        length = Number(qrcode.substr(2, 2))
                        qrInfo = qrcode.substr(4, length);
                        typeQR = 'agent'
                        break;
                    case '03':
                        Model = Customer

                        if (len > 32) {
                            while (qrcode.length > 0) {
                                value = qrcode.substr(0, 2)
                                switch (value) {
                                    case '01':
                                        initiationMethod = qrcode.substr(0, 4)
                                        method = Number(qrcode.substr(4, 2))
                                        qrcode = qrcode.substr(6)
                                        break;

                                    case '62':
                                        length = Number(qrcode.substr(2, 2))
                                        billInfo = qrcode.substr(4, length)
                                        qrcode = qrcode.substr(length + 4)
                                        while (billInfo.length > 0) {
                                            value = billInfo.substr(0, 2)
                                            switch (value) {
                                                case "05":
                                                    length = Number(billInfo.substr(2, 2))
                                                    referenceNumber = billInfo.substr(4, length)
                                                    billInfo = billInfo.substr(length + 4)
                                                    break;

                                                default:
                                                    billInfo = "";
                                                    break
                                            }
                                        }
                                        break;
                                    case '63':
                                        length = Number(qrcode.substr(2, 2));
                                        let qrdata = options.qrcode.substr(0, len - qrcode.length);
                                        crc = qrcode.substr(4, length);
                                        qrcode = qrcode.substr(length + 4);
                                        crcOrgin = crypto.CRC16CCITT(qrdata);
                                        break;
                                    default:
                                        qrcode = "";
                                        break;
                                }
                            }
                        }
                        length = Number(qrcode.substr(2, 2))
                        qrInfo = qrcode.substr(4, length)
                        typeQR = 'customer'
                        break;
                    default:
                        break
                }
                //validate check sum;
                if (!crc || crcOrgin != crc) {
                    return respCode.ERR_INVALID_QR
                }
                if (method != 12) {
                    if (!qrInfo)
                        return respCode.ERR_INVALID_QR;
                    let data = await Model.findOne({ where: { id: qrInfo }, select: Model.PUBLIC_LOCATION });

                    if (!data) {
                        return respCode.ERR_INVALID_QR
                    }

                    if (merchantAndSubCode) {
                        let subCode = merchantAndSubCode.substr(data.code.length, merchantAndSubCode.length);
                        data.subUser = await Model.findOne({ where: { code: subCode }, select: ['id', 'name', 'phone'] }).meta({ enableExperimentalDeepTargets: true });
                        data.shop = shopId ? await Shop.findOne({ id: shopId }).select(Shop.SHORT_FIELDS) : "";
                        if (data.shop && data.shop.shopImages && data.shop.shopImages.length > 0) {
                            data.shop.shopImage = data.shop.shopImages[0] ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + data.shop.shopImages[0] : data.shop.shopImages[0];
                        }
                    }
                    data.link = Config.data.AMAZONE_S3.subConfigs.LINK_URL.value;
                    data.client = client;
                    data = Object.assign({ user: user }, data);
                    data.typeQR = typeQR;

                    let QR = typeQR.toUpperCase();
                    let setPublicFields = JSON.parse(JSON.stringify(Config.data.CONFIG_QRCODE && Config.data.CONFIG_QRCODE.subConfigs.MAPPING_FIELD && Config.data.CONFIG_QRCODE.subConfigs.MAPPING_FIELD.value[QR] ? Config.data.CONFIG_QRCODE.subConfigs.MAPPING_FIELD.value[QR] : ""));
                    if (!setPublicFields) {
                        return respCode.BAD_SYSTEM_CONFIG_INFO;
                    }
                    let result = common.mappingDataFields(data, setPublicFields)
                    return result

                } else {
                    options.referenceNumber = referenceNumber ? referenceNumber : "";
                    return QRCode.checkQrDynamic(options);

                }


            }
            else {
                return respCode.ERR_INVALID_QR;
            }
        } catch (err) {
            log.logFile('QRCodeController', 'checkQrByCustomer', err.stack)
            return respCode.INTERNAL_SERVER_ERROR
        }
    },

    /**
       * @author  Dev02
       * @function: checkQrDynamic (use to check dynamic qr )
       * @creator  : Dev02: init function (27/07/2020)
       * @editor1 : Dev02: change find by code (29/07/2020)

    */
    checkQrDynamic: async (options) => {
        try {
            let { qrcode, deviceId, user, client, referenceNumber } = options;
            // let qr = await QRCode.findOne({ qrdata: qrcode, redeemChannel: client.code });
            if (!referenceNumber) {
                return respCode.ERR_INVALID_QR;

            }
            let qr = await QRCode.findOne({ code: referenceNumber })

            if (!qr || [QRCode.STATUS.INIT, QRCode.STATUS.ACTIVE].indexOf(qr.status) == -1 ||
                (qr.deviceId && qr.deviceId != deviceId)) {
                if (qr && qr.status == QRCode.STATUS.DONE) {
                    return respCode.ERR_PAID_QR;
                }

                return respCode.ERR_INVALID_QR;
            }
            if (qr.expiredAt && moment().diff(moment(qr.expiredAt), 'seconds') >= 0) {
                return respCode.ERR_EXPIRED_QR;
            }
            if (!user.owner || !user.owner.phone) {
                user.owner = {
                    id: user.id, name: user.name, code: user.code, phone: user.phone, client: client.code
                }
            }

            user.client = client.code;
            qr = Object.assign({ account: user }, qr);
            let setPublicFields = JSON.parse(JSON.stringify(Config.data.CONFIG_QRCODE && Config.data.CONFIG_QRCODE.subConfigs.MAPPING_FIELD && Config.data.CONFIG_QRCODE.subConfigs.MAPPING_FIELD.value[qr.service.code] ? Config.data.CONFIG_QRCODE.subConfigs.MAPPING_FIELD.value[qr.service.code] : ""));

            if (!setPublicFields) {
                // return respCode.BAD_SYSTEM_CONFIG_INFO;
                return res.error(respCode.get(res, respCode.ERR_INVALID_QR));

            }

            let result = common.mappingDataFields(qr, setPublicFields)
            return result

        } catch (err) {
            log.logFile('QRCodeController', 'checkQrDynamic', err.stack);
            return respCode.INTERNAL_SERVER_ERROR
        }

    },

    /**
      * @author  Dev02
      * @function: enquiryQrDynamic (use to enquiry dynamic qr )
      * @creator  : Dev02: init function (27/07/2020)

   */

    enquiryQrDynamic: async (options) => {
        try {
            let { qrcode, deviceId, user, client } = options;
            let qr = await QRCode.findOne({ qrdata: qrcode, redeemChannel: client.code });
            if (!qr || [QRCode.STATUS.INIT, QRCode.STATUS.ACTIVE].indexOf(qr.status) == -1 ||
                (qr.deviceId && qr.deviceId != DEVICEID)) {
                return respCode.ERR_INVALID_QR;
            }
            if (qr.expiredAt && moment().diff(moment(qr.expiredAt), 'seconds') >= 0) {
                return respCode.ERR_EXPIRED_QR;
            }
            return qr

        } catch (err) {
            log.logFile('QRCodeController', 'checkQrDynamic', err.stack);
            return respCode.INTERNAL_SERVER_ERROR
        }

    },


    checkMethodQR: async (options) => {
        try {
            let { qrcode, deviceId, user, client } = options;
            if (!qrcode || !deviceId || typeof (qrcode) != "string") {
                return respCode.INVALID_PARAMS;
            }
            let len = qrcode.length;
            let key = ''
            let Model = {}
            let method = ''

            let length = 0
            let typeQR = 'merchant';
            let subUser = '';
            let qrInfo = '';
            let merchantAndSubCode = '';
            let merchantId = '';
            let crcOrgin = "";
            let crc = "";
            let category = "";
            let currency = "";
            let payloadFormat = "";
            let phone, loyaltyNumber, referenceNumber, customerName, addComsumer, serviceTarget, methodType, voucherId, shopId;

            // client = client.code;
            key = qrcode.substr(0, 2)
            if (key == '00') {
                payloadFormat = qrcode.substr(0, 6)
                qrcode = qrcode.substr(2);
                length = Number(qrcode.substr(0, 2))
                qrcode = qrcode.substr(2);
                let value = qrcode.substr(0, length)
                qrcode = qrcode.substr(2)
                switch (value) {
                    case '01':
                        while (qrcode.length > 0) {
                            value = qrcode.substr(0, 2);
                            switch (value) {
                                case '01':
                                    initiationMethod = qrcode.substr(0, 4)
                                    method = Number(qrcode.substr(4, 2))
                                    qrcode = qrcode.substr(6)
                                    break;
                                case '50':
                                    length = Number(qrcode.substr(2, 2))
                                    acquirerId = qrcode.substr(8, length)
                                    qrcode = qrcode.substr(length + 4)
                                    break;
                                case '52':
                                    length = Number(qrcode.substr(2, 2))
                                    category = qrcode.substr(8, length)
                                    qrcode = qrcode.substr(length + 4)
                                    break;
                                case "53":
                                    length = Number(qrcode.substr(2, 2))
                                    currency = Number(qrcode.substr(4, 2))
                                    qrcode = qrcode.substr(6)
                                    break;

                                case '51':
                                    length = Number(qrcode.substr(2, 2))
                                    merchantAccountInfo = qrcode.substr(4, length)
                                    qrcode = qrcode.substr(length + 4)
                                    length = Number(merchantAccountInfo.substr(2, 2))
                                    merchantId = merchantAccountInfo.substr(4, length)
                                    qrInfo = merchantId
                                    merchantAndSubCode = merchantAccountInfo.substr(8 + length, length)

                                    break;

                                case '54':
                                    length = Number(qrcode.substr(2, 2))
                                    amount = Number(qrcode.substr(4, length))
                                    qrcode = qrcode.substr(length + 4)
                                    break;
                                case '58':
                                    length = Number(qrcode.substr(2, 2))
                                    merchantCountryCode = qrcode.substr(4, length)
                                    qrcode = qrcode.substr(length + 4)
                                    break;
                                case '59':
                                    length = Number(qrcode.substr(2, 2))
                                    merchantRegName = qrcode.substr(4, length + 4)
                                    qrcode = qrcode.substr(4 + length)
                                    break;
                                case '60':
                                    length = Number(qrcode.substr(2, 2))
                                    merchantProvinceName = qrcode.substr(4, length)
                                    qrcode = qrcode.substr(length + 4)
                                    break;
                                case '62':
                                    length = Number(qrcode.substr(2, 2))
                                    billInfo = qrcode.substr(4, length)
                                    qrcode = qrcode.substr(length + 4)
                                    while (billInfo.length > 0) {
                                        value = billInfo.substr(0, 2)
                                        switch (value) {
                                            case "01":
                                                length = Number(billInfo.substr(2, 2))

                                                orderId = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;

                                            case "02":
                                                length = Number(billInfo.substr(2, 2))
                                                phone = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            case "03":
                                                length = Number(billInfo.substr(2, 2))
                                                shopId = billInfo.substr(4, length) //shop
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            case "04":
                                                length = Number(billInfo.substr(2, 2))
                                                loyaltyNumber = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            case "05":
                                                length = Number(billInfo.substr(2, 2))
                                                referenceNumber = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            case "06":
                                                length = Number(billInfo.substr(2, 2))
                                                customerName = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            case "09":
                                                length = Number(billInfo.substr(2, 2))
                                                addComsumer = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            case "50":
                                                length = Number(billInfo.substr(2, 2))
                                                serviceTarget = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            case "51":
                                                length = Number(billInfo.substr(2, 2))
                                                methodType = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            case "52":
                                                length = Number(billInfo.substr(2, 2))
                                                voucherId = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            case "53":
                                                length = Number(billInfo.substr(2, 2))
                                                shopId = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            default:
                                                billInfo = "";
                                                break;

                                        }

                                    }
                                case '63':
                                    length = Number(qrcode.substr(2, 2))
                                    let qrdata = options.qrcode.substr(0, len - qrcode.length);
                                    crc = qrcode.substr(4, length)
                                    qrcode = qrcode.substr(length + 4)
                                    crcOrgin = crypto.CRC16CCITT(qrdata);
                                    break;
                                case '64':
                                    length = Number(qrcode.substr(2, 2))
                                    merchantInfo = qrcode.substr(4, length)
                                    qrcode = qrcode.substr(length + 4)
                                    break
                                case '52':
                                    length = Number(qrcode.substr(2, 2))
                                    qrcode = qrcode.substr(length + 4)
                                    break;
                                // length=Number(merchantInfo.substr(2,4))
                                default:
                                    qrInfo = merchantId
                                    qrcode = ""
                                    break
                            }
                        }
                        Model = Merchant

                        qrcode = ""
                        break
                    case '02':
                        Model = Agent
                        if (len > 32) {
                            value = qrcode.substr(0, 2)
                            switch (value) {
                                case '01':
                                    initiationMethod = qrcode.substr(0, 4)
                                    method = Number(qrcode.substr(4, 2))
                                    qrcode = qrcode.substr(6)
                                    break;
                                case '51':
                                    length = Number(qrcode.substr(2, 2))
                                    qrInfo = qrcode.substr(4, length);
                                    qrcode = qrcode.substr(length + 4)

                                    break;
                                case "53":
                                    length = Number(qrcode.substr(2, 2))
                                    currency = Number(qrcode.substr(4, length))
                                    qrcode = qrcode.substr(length + 4)
                                    break;
                                case '54':
                                    length = Number(qrcode.substr(2, 2))
                                    amount = Number(qrcode.substr(4, length))
                                    qrcode = qrcode.substr(length + 4)
                                    break;
                                case '62':
                                    length = Number(qrcode.substr(2, 2))
                                    let billInfo = qrcode.substr(4, length)
                                    qrcode = qrcode.substr(length + 4)
                                    while (billInfo.length > 0) {
                                        value = billInfo.substr(0, 2)
                                        switch (value) {
                                            case "05":
                                                length = Number(billInfo.substr(2, 2))
                                                referenceNumber = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;

                                            default:
                                                billInfo = "";
                                                break;
                                        }
                                    }
                                case '63':
                                    length = Number(qrcode.substr(2, 2))
                                    crc = qrcode.substr(4, length)
                                    qrcode = qrcode.substr(length + 4)
                                    crcOrgin = crypto.CRC16CCITT(qrcode);
                                    break;
                                default:
                                    qrcode = "";
                                    break;
                            }
                        }
                        if (!qrInfo) {
                            length = Number(qrcode.substr(2, 2))
                            qrInfo = options.qrcode.substr(4, length)
                        }
                        typeQR = 'agent'
                        break;
                    case '03':
                        Model = Customer

                        if (len > 32) {
                            while (qrcode.length > 0) {
                                value = qrcode.substr(0, 2)
                                switch (value) {
                                    case '01':
                                        initiationMethod = qrcode.substr(0, 4)
                                        method = Number(qrcode.substr(4, 2))
                                        qrcode = qrcode.substr(6)
                                        break;
                                    case '51':
                                        length = Number(qrcode.substr(2, 2))
                                        qrInfo = qrcode.substr(4, length)
                                        qrcode = qrcode.substr(length + 4)
                                        break;
                                    case "53":
                                        length = Number(qrcode.substr(2, 2))
                                        currency = Number(qrcode.substr(4, length))
                                        qrcode = qrcode.substr(length + 4)
                                        break;
                                    case '54':
                                        length = Number(qrcode.substr(2, 2))
                                        amount = Number(qrcode.substr(4, length))
                                        qrcode = qrcode.substr(length + 4)
                                        break;

                                    case '62':
                                        length = Number(qrcode.substr(2, 2))
                                        billInfo = qrcode.substr(4, length)
                                        qrcode = qrcode.substr(length + 4)
                                        while (billInfo.length > 0) {
                                            value = billInfo.substr(0, 2)
                                            switch (value) {
                                                case "05":
                                                    length = Number(billInfo.substr(2, 2))
                                                    referenceNumber = billInfo.substr(4, length)
                                                    billInfo = billInfo.substr(length + 4)
                                                    break;

                                                default:
                                                    billInfo = "";
                                                    break
                                            }
                                        }
                                    case '63':
                                        length = Number(qrcode.substr(2, 2));
                                        let qrdata = options.qrcode.substr(0, len - qrcode.length);
                                        crc = qrcode.substr(4, length);
                                        qrcode = qrcode.substr(length + 4);
                                        crcOrgin = crypto.CRC16CCITT(qrdata);
                                        break;
                                    default:
                                        qrcode = "";
                                        break;
                                }
                            }
                        }
                        if (!qrInfo) {
                            length = Number(qrcode.substr(2, 2))
                            qrInfo = options.qrcode.substr(4, length)
                        }
                        typeQR = 'customer'

                    default:
                        break
                }
                //validate check sum;
                // if (!crc || crcOrgin != crc) {
                //     return respCode.ERR_INVALID_QR
                // }
                if (method != 12 || !method) {
                    if (!qrInfo) {
                        return respCode.ERR_INVALID_QR;
                    }
                    let data = await Model.findOne({ where: { id: qrInfo }, select: Model.PUBLIC_LOCATION });

                    if (!data) {
                        return respCode.ERR_INVALID_QR
                    }

                    if (merchantAndSubCode) {
                        let subCode = merchantAndSubCode.substr(data.code.length, merchantAndSubCode.length);
                        data.subUser = await Model.findOne({ where: { code: subCode }, select: ['id', 'name', 'phone'] }).meta({ enableExperimentalDeepTargets: true });
                        if (data.subUser) {
                            data.subUser.client = typeQR;
                        }
                        data.shop = shopId ? await Shop.findOne({ id: shopId }).select(Shop.SHORT_FIELDS) : await Shop.findOne({ 'owner.id': data.id, isDefault: true }).select(['id', 'name', 'shopImages']).meta({ enableExperimentalDeepTargets: true });
                        if (data.shop && data.shop.shopImages && data.shop.shopImages.length > 0) {
                            data.shop.shopImage = data.shop.shopImages[0] ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + data.shop.shopImages[0] : data.shop.shopImages[0];
                        }
                    }
                    data.link = Config.data.AMAZONE_S3.subConfigs.LINK_URL.value;
                    data.client = client;
                    data = Object.assign({ account: user, user: user }, data);
                    data.typeQR = typeQR;
                    return ({
                        method: constant.METHOD_QR.STATIC,
                        data: data

                    })

                } else {
                    let qr = await QRCode.findOne({ qrdata: options.qrcode });
                    if (!qr || [QRCode.STATUS.INIT, QRCode.STATUS.ACTIVE].indexOf(qr.status) == -1 ||
                        (qr.deviceId && qr.deviceId != deviceId)) {
                        return respCode.ERR_INVALID_QR;
                    }
                    if (qr.expiredAt && moment().diff(moment(qr.expiredAt), 'seconds') >= 0) {
                        return respCode.ERR_EXPIRED_QR;
                    }
                    let checkOffer = 0;
                    let serviceCode = "";
                    if (qr.redeemByOffer) {
                        Object.keys(qr.redeemByOffer).forEach(key => {
                            if (key == user.offer) {
                                checkOffer = 1;
                                serviceCode = qr.redeemByOffer[key] ? qr.redeemByOffer[key].code : "";
                            }
                        })
                    }
                    if (!checkOffer) {
                        return respCode.ERR_INVALID_QR;
                    }
                    let serviceTarget = await Service.findOne({
                        where: { code: serviceCode, status: constant.STATUS_INT.ACTIVE }, select: ['id', 'code', 'name']
                    });
                    if (!serviceTarget) {
                        return respCode.SERVICE_UNAVAILABLE;
                    }
                    if (!user.owner || !user.owner.phone) {
                        user.owner = {
                            id: user.id, name: user.name, code: user.code, phone: user.phone, client: client.code
                        }
                    }

                    if (qr.shop && qr.shop.shopImages.length > 0) {
                        qr.shop.shopImage = Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + qr.shop.shopImages[0];
                    }
                    qr.service = serviceTarget;
                    let data = Object.assign({ account: user }, qr);

                    return ({
                        method: constant.METHOD_QR.DYNAMIC,
                        data: data

                    })
                }


            }
            else {
                return respCode.ERR_INVALID_QR;
            }
        } catch (err) {
            log.logFile('QRCodeController', 'checkQrByCustomer', err.stack)
            return respCode.INTERNAL_SERVER_ERROR
        }
    },






    /****
      * @author  Dev02
      * @function: generateQRByMerchant (Use for merchant generate qr)
      * @creator  :Dev02: init function (27/07/2020)
    
    */

    generateQRByMerchant: async (req, res) => {
        try {
            let { amount, remarks, voucherCode, currentQR, currency, detail, externalTransactionId, shopId, beneficiaryName, beneficiaryPhone, beneficiaryAddress, beneficiaryEmail, deviceId } = req.body;
            let { user, client } = req.info;
            // deviceId = deviceId || req.headers.deviceid
            user.client = client.code;
            if (!amount || !shopId || !externalTransactionId) return res.invalidParams();
            let shop = await auth.validateAccessShop(user, shopId);
            if (shopId && !shop) {
                return res.error(respCode.get(res, respCode.ERR_ACCESS_SHOP));
            }
            if (voucherCode) {
                let checkVoucher = await Loyalty.checkVoucher({ voucherId: voucherCode, user });
                if (checkVoucher.err != respCode.CODESUCCESS) {
                    return res.error(respCode.get(res, respCode.ERR_VOUCHER));
                }
            }
            if (currency) {
                let checkCurrency = await Currency.findOne({ code: currency });
                if (!checkCurrency || checkCurrency.status == 0) {
                    return res.error(respCode.get(res, respCode.ERR_WRONG_CURRENCY));
                }
            }
            if (amount && (isNaN(amount) || amount < 0)) {
                return res.error(respCode.get(res, respCode.ERR_WRONG_AMOUNT));
            }

            if (amount) {
                currency = currency || Config.data.LOCAL_CURRENCY.value;
            }
            // let redeemByOffer = Config.data.CONFIG_QRCODE && Config.data.CONFIG_QRCODE.subConfigs.REDEEM_OFFER && Config.data.CONFIG_QRCODE.subConfigs.REDEEM_OFFER.value ? Config.data.CONFIG_QRCODE.subConfigs.REDEEM_OFFER.value : '';
            let redeemByOffer = Config.data.CONFIG_QRCODE && Config.data.CONFIG_QRCODE.subConfigs.REDEEM_FOR_QR && Config.data.CONFIG_QRCODE.subConfigs.REDEEM_FOR_QR.value[`${QRCode.TYPE.MERCHANT_BILL.toUpperCase()}`] ? Config.data.CONFIG_QRCODE.subConfigs.REDEEM_FOR_QR.value[`${QRCode.TYPE.MERCHANT_BILL.toUpperCase()}`] : '';
            if (redeemByOffer) {
                redeemByOffer = JSON.parse(JSON.stringify(redeemByOffer));
                Object.keys(redeemByOffer).forEach(key => {
                    if (Service.cache[redeemByOffer[key]]) {
                        let services = JSON.parse(JSON.stringify(Service.cache[redeemByOffer[key]]));
                        redeemByOffer[key] = {
                            id: services.id, name: services.name, code: services.code
                        }

                    }

                })
            }
            if (user.owner && user.owner.id) {
                user.owner = await Merchant.findOne({ id: user.owner.id });
                user.owner.client = client.code

            }
            let valueToSet = {
                user: user.owner ? user.owner : user,
                subUser: {
                    id: user.id,
                    code: user.code,
                    name: user.name,
                    phone: user.phone,
                    regName: user.regName,
                    owner: user.owner,
                    client: client.code
                },
                meta: {
                    orderId: externalTransactionId,
                    name: beneficiaryName, phone: beneficiaryPhone, address: beneficiaryAddress, email: beneficiaryEmail
                },
                extTransId: externalTransactionId,
                voucher: voucherCode,
                client: client.code,
                type: QRCode.TYPE.MERCHANT_BILL,
                method: constant.METHOD_QR.DYNAMIC,
                amount,
                currency,
                remarks,
                voucherCode,
                redeemByOffer,
                shop,
                shopId,
                bill: { beneficiaryName, beneficiaryPhone, beneficiaryAddress, beneficiaryEmail },
                expiredAt: moment().add(Config.data.CONFIG_QRCODE.subConfigs[`${QRCode.TYPE.MERCHANT_BILL.toUpperCase()}`].value, 'minutes').toDate(),
                deviceId
            }

            let qr = await QRCode.createQRCode(valueToSet);
            if (currentQR) {
                let expiry = await QRCode.update({ qrdata: currentQR }).set({ status: constant.STATUS.EXPIRED });
            }
            if (qr) {
                return res.ok({
                    data:
                    {
                        qr: qr.qrdata,
                        expiredAt: qr.expiredAt
                    }
                });
            }

            else {
                return res.error(respCode.get(res, respCode.ERR_CREATE_QR));
            }
        } catch (err) {
            log.logFile('QRCodeController', 'generateQR', err.stack);
            return res.serverError();
        }
    },

    generateQRCode: (opts) => {
        try {
            let { method = constant.METHOD_QR.STATIC, user, additionalData, orderId, client, amount, currency = '764' } = opts;
            let qrdata = constant.FORMAT_QR.PAYLOAD_FORMAT_INDICATOR;
            qrdata += method == constant.METHOD_QR.DYNAMIC ? constant.FORMAT_QR.POINT_METHOD_DYNAMIC : constant.FORMAT_QR.POINT_METHOD_STATIC;
            if (client == 'customer') {
                let customerIndentifier = `${constant.FORMAT_QR.AID}${pad(String(constant.FORMAT_QR.AID_CUSTOMER.length))}${constant.FORMAT_QR.AID_CUSTOMER}` +
                    `${constant.FORMAT_QR.WALLET_ID}${pad(String(user.code.length))}${user.code}`
                qrdata += `${constant.FORMAT_QR.QR_FOR_CUSTOMER}${pad(String(customerIndentifier.length))}${customerIndentifier}`
            } else if (client == 'merchant') {
                let merchantIndentifier = `${constant.FORMAT_QR.AID}${pad(String(constant.FORMAT_QR.AID_MERCHANT.length))}${constant.FORMAT_QR.AID_MERCHANT}` +
                    `${constant.FORMAT_QR.BILLER_ID}${pad(String(user.billerId.length))}${user.billerId}${constant.FORMAT_QR.MERCHANT_ID}${pad(String(user.merchantId.length))}${user.merchantId}` +
                    `${constant.FORMAT_QR.REF2}${(pad(String(method == constant.METHOD_QR.DYNAMIC ? orderId : user.terminalId).length))}` +
                    `${method == constant.METHOD_QR.DYNAMIC ? orderId : user.terminalId}`
                qrdata += `${constant.FORMAT_QR.QR_FOR_MERCHANT}${pad(String(merchantIndentifier.length))}${merchantIndentifier}`
                if (additionalData) {
                    let { shopId } = additionalData
                    let data = ''
                    data += shopId ? `${constant.FORMAT_QR.ADDITIONAL_DATA_SHOPID}${pad(String(shopId.length))}${shopId}` : ''
                    data += user.terminalId ? `${constant.FORMAT_QR.ADDITIONAL_DATA_TERMINAL}${pad(String(user.terminalId.length))}${user.terminalId}` : ''
                    qrdata += data ? `${constant.FORMAT_QR.ADDITIONAL_DATA}${pad(String(data.length))}${data}` : ''
                }
            }
            if (user.mcc && user.mcc.code) {
                qrdata += `${constant.FORMAT_QR.MERCHANT_CATEGORY}${pad(user.mcc.code.length)}${user.mcc.code}`
            }
            if (amount) {
                qrdata += `${constant.FORMAT_QR.AMOUNT}${pad(String(amount).length)}${amount}`;
            }
            if (currency) {
                qrdata += `${constant.FORMAT_QR.CURRENCY}${pad(String(currency).length)}${currency}`;
            }
            qrdata += `${constant.FORMAT_QR.COUNTRY_CODE}${constant.FORMAT_QR.COUNTRY_CODE_THAILAND}`;
            if (user.province && user.province.name) {
                qrdata += `${constant.FORMAT_QR.PROVINCE}${pad(user.province.name.length)}${user.province.name}`
            }
            // additionalData
            qrdata += `${constant.FORMAT_QR.CRC}04`;
            let crc = crypto.CRC16CCITT(qrdata).padStart(4, '0').toUpperCase();
            qrdata += crc;

            return { err: 0, qrcode: qrdata }
        } catch (e) {
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },
    readQRCode: (opts) => {
        try {
            let { qrcode } = opts
            if (!qrcode) return respCode.INVALID_PARAMS;
            let mappingId = analyseQRString(qrcode)
            let payloadIndicator, method, tag29, tag30, model = '', QRType = '', walletId, merchantId, billerId, mcc, ref2, amount, currency, province, walletName, mobileNo, citizenId, additionalData, crcOrgin, crc, country, terminalId, shopId
            if (mappingId) {
                payloadIndicator = mappingId.get('00')
                method = mappingId.get('01')
                QRType = mappingId.get('01')
                tag29 = mappingId.get('29')
                tag30 = mappingId.get('30')
                mcc = mappingId.get('52')
                currency = mappingId.get('53')
                amount = mappingId.get('54')
                country = mappingId.get('58')
                walletName = mappingId.get('59')
                province = mappingId.get('60')
                additionalData = mappingId.get('62')
                crc = mappingId.get('63')
            }
            let qrdata = qrcode.slice(0, -4);
            crcOrgin = crypto.CRC16CCITT(qrdata)
            if (tag29) {
                model = 'customer'
                let mappingTag29 = analyseQRString(tag29)
                aid = mappingTag29.get('00')
                mobileNo = mappingTag29.get('01')
                citizenId = mappingTag29.get('02')
                walletId = mappingTag29.get('03')
            }
            if (tag30) {
                model = 'merchant'
                let mappingTag30 = analyseQRString(tag30)
                aid = mappingTag30.get('00')
                billerId = mappingTag30.get('01')
                merchantId = mappingTag30.get('02')
                ref2 = mappingTag30.get('03')
                if (additionalData) {
                    let mappingAdd = analyseQRString(additionalData)
                    shopId = mappingAdd.get('03')
                    terminalId = mappingAdd.get('07')
                }
            }
            if (!QRType || !aid || !country || !currency || !method || !model || (method == '12' && !amount) || crcOrgin.toLowerCase().padStart(4, '0') !== crc.toLowerCase()) return respCode.INVALID_PARAMS;
            return {
                err: 0,
                data: {
                    method: method === '11' ? constant.METHOD_QR.STATIC : constant.METHOD_QR.DYNAMIC, walletId, merchantId,
                    QRType, province, walletName,
                    client: model,
                    billerId, ref2, amount, mobileNo, citizenId,
                    title: 'QR PromptPay',
                    promptpayId: merchantId || walletId || mobileNo || citizenId,
                    channelId: model == 'merchant' ? '17' : '06',
                    proxyType: model == 'merchant' ? 'BILLERID' : (walletId ? 'EWALLETID' : (mobileNo ? 'MSISDN' : (citizenId ? 'NATID' : ''))),
                    proxyValue: billerId || walletId || mobileNo || citizenId,
                    terminalType: Config.data.CONFIG_QRCODE.subConfigs.TERMINALTYPE.value,
                    terminalId: model == 'merchant' ? terminalId : Config.data.CONFIG_QRCODE.subConfigs.TERMINALID.value, shopId
                }
            }
        } catch (e) {
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },

    mapDynamicField: async (params, valueToSet) => {
        try {
            let { channelId } = params
            let { receiverType, bankCode, reference1, reference2 } = valueToSet.verification
            let data = { ...params, ...valueToSet.verification }
            let responsefields
            if (reference2 && reference1 && reference2[0] == 'D') {
                let merchant = await Merchant.findOne({ merchantId: reference1 })
                if (merchant && merchant.offer) {
                    data.merchant = merchant
                    let service = Config.data.CONFIG_QRCODE.subConfigs.REDEEM_FOR_QR.value.PAY_MERCHANT.DYNAMIC[merchant.offer]
                    responsefields = Config.data.CONFIG_QRCODE.subConfigs.RESPONSE_FIELD.value[service].FIELD
                } else {
                    return respCode.INVALID_PARAMS
                }
            } else {
                if (bankCode && bankCode == '071' && receiverType == 'H') {
                    if (channelId == '06') {
                        responsefields = Config.data.CONFIG_QRCODE.subConfigs.RESPONSE_FIELD.value.PROMPTPAYOUTTAG29ONUS.FIELD
                    } else {
                        responsefields = Config.data.CONFIG_QRCODE.subConfigs.RESPONSE_FIELD.value.PROMPTPAYOUTTAG30ONUS.FIELD
                    }
                } else {
                    if (channelId == '06') {
                        responsefields = Config.data.CONFIG_QRCODE.subConfigs.RESPONSE_FIELD.value.PROMPTPAYOUTTAG29.FIELD
                    } else {
                        responsefields = Config.data.CONFIG_QRCODE.subConfigs.RESPONSE_FIELD.value.PROMPTPAYOUTTAG30.FIELD
                    }
                }
            }
            if (!responsefields) return respCode.INVALID_PARAMS
            let display = common.mappingDataFromObject(data, JSON.parse(JSON.stringify(responsefields)));
            return { err: 0, data: display }
        } catch (error) {
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },
    bootstrap: () => {
        pubsub.subscribe('TRANSACTION_INITIATED', updateTransactionInit)
        pubsub.subscribe('TRANSACTION_SUCCESS', updateTransactionSuccess);
    }
};



let updateTransactionInit = (msg, data) => {
    let { transTrail } = data;
    let opts = {};
    if (transTrail.outputMessage.TRANSBODY.REFERENCENUMBER || transTrail.outputMessage.TRANSBODY.QR) {
        if (transTrail.outputMessage.TRANSBODY.REFERENCENUMBER) {
            opts = {
                where: {
                    code: transTrail.outputMessage.TRANSBODY.REFERENCENUMBER,
                    status: QRCode.STATUS.INIT
                }
            }
        }
        else {
            opts = {
                where: {
                    qrdata: transTrail.outputMessage.TRANSBODY.QR,
                    status: QRCode.STATUS.INIT
                }
            }
        }
        QRCode.updateOne(opts, {
            transRefId: transTrail.id,
            status: QRCode.STATUS.ACTIVE,
            deviceId: transTrail.outputMessage.TRANSBODY.DEVICEID,
        }).then(updateQR => {
            console.log(updateQR)
        }, err => {
            sails.log(err.message)
            log.logFile('QRCode', 'updateTransactionInit', err.stack);
        })
    }
}


let updateTransactionSuccess = (msg, data) => {
    let transaction = data.transaction;
    let opts = {};
    if ((transaction.extRefNumber && transaction.transRefId && transaction.extTransId) || (transaction.refFields && transaction.refFields.QR)) {
        if (transaction.extRefNumber && transaction.transRefId && transaction.extTransId) {
            opts = {
                where: {
                    code: transaction.extRefNumber,
                    extTransId: transaction.extTransId
                }
            }
        }
        else {
            opts = {
                where: {
                    qrdata: transaction.refFields.QR
                }
            }
        }
        QRCode.updateOne(opts, {
            status: QRCode.STATUS.DONE,
            transRefId: transaction.transRefId,
        }).then(qr => {
        }, err => {
            sails.log(err.message)
            log.logFile('QRCode', 'updateTransactionSuccess', err.stack);
        })
    }



}

let analyseQRString = (qrString) => {
    let mapping = new Map()
    while (qrString.length > 0) {
        let key = qrString.slice(0, 2)
        let count = Number(qrString.slice(2, 4))
        let value = qrString.slice(4, 4 + count)
        mapping.set(key, value)
        qrString = qrString.slice(4 + count)
    }
    return mapping
}

function pad(d) {
    return (d < 10) ? '0' + d.toString() : d.toString();
}

