/**
 * ThirdPartyChannelController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */
const moment = require('moment');
const qrcode = require('qrcode');
const ObjectId = require('mongodb').ObjectId;

let self = module.exports = {
    createChannel: async (req, res) => {
        let { code, name, phone, permissions, password } = req.body;
        let { user, client } = req.info;
        if (!code || !name || !password)
            return res.invalidParams();
        phone = phone || code;

        //check existed
        let existed = await ThirdPartyChannel.findOne({ or: [{ code }, { phone }] });
        if (existed)
            return res.error(respCode.get(res, respCode.ERR_EXISTED_DATA));

        let created = await ThirdPartyChannel.create({
            code, phone, name, permissions: permissions || [], apiKey: auth.createTokenString(),
            createdBy: { id: user.id, name: user.name, roles: user.roles, client: client.code }
        });

        let opts = {
            password: auth.hashPassword(password),
            user: created.id,
            code: created.code,
            phone: created.phone,
            client: '3rd'
        }
        opts.checksum = crypto.GenerateSignature({ input: Auth.getChecksumData(opts), key: configEnv.RSA_CHECKSUM_KEY })
        let auth = await Auth.create(opts);
        pubsub.publish('USER_CREATED', { user: Object.assign({ client: '3rd' }, created) });

        res.ok({ data: created });
    },

    /**
       * @author  Dev01
       * @function: getPaymentCode
       * @creator  : Dev01: init function
    */
    getPaymentCode: async (req, res) => {
        let { merchantId, amount, externalTransactionId, transactionId, externalAdditionalData, thirdPartyData } = req.body;
        let merchant = req.info.user;

        //to backward compatible with old version
        transactionId = externalTransactionId || transactionId;
        thirdPartyData = externalAdditionalData || thirdPartyData;

        if (!amount || !transactionId || isNaN(amount))
            return res.invalidParams();

        if (merchant.status != Merchant.STATUS.ACTIVE)
            return res.error(respCode.get(res, respCode.FORBIDDEN));
        //gen qrcode

        try {
            amount = Number(amount);
            let code = common.createDigitsCode('QRCode', 12);

            let sub_merchant = '';
            if (merchant.owner) {
                merchant = merchant.owner;
                sub_merchant = merchant
            }
            // let sub_merchant = sub_user
            // let merchant = user
            let qrdata = `000201`; // Payload Format  Indicator
            qrdata = qrdata + `010212`; // Point of Initiation Method  QR Dynamic QRC (New QR code is shown for each transaction)
            let sub_merchant_code = "";
            if (sub_merchant) {
                sub_merchant_code = sub_merchant.code;
                let acquirerId = `00${pad(merchant.acquirer.id.length)}${merchant.acquirer.id}01${pad(merchant.acquirer.code.length)}${merchant.acquirer.code}`;
                qrdata += `50${pad(acquirerId.length)}${acquirerId}`; // accquirer Id
            }

            let merchantAndSubMerchantId = `${merchant.code}${sub_merchant_code}`; // merchant and submerchant
            let merchantAccountInfo = `00${merchant.id.length}${merchant.id}01${pad(merchantAndSubMerchantId.length)}${merchantAndSubMerchantId}`;
            qrdata += `51${merchantAccountInfo.length}${merchantAccountInfo}`;

            qrdata += `52${pad(merchant.mcc.code.length)}${merchant.mcc.code}`;

            qrdata += `54${pad(String(amount).length)}${amount}`;

            // qrdata += `5303${merchant.currency}`;

            qrdata += `58${pad(merchant.country.code.length)}${merchant.country.code}`;

            qrdata += `59${pad(merchant.regName.length)}${merchant.regName}`;

            qrdata += `60${pad(merchant.province.name.length)}${merchant.province.name}`;

            let temp = `01${pad(transactionId.length)}${transactionId}03${pad(merchantId.length)}${merchantId}05${pad(code.length)}${code}`;
            qrdata += `62${pad(temp.length)}${temp}`;


            let merchantInfo = `0002${merchant.lang}01${pad(merchant.regName.length)}${merchant.regName}`;
            qrdata += `64${pad(merchantInfo.length)}${merchantInfo}`;

            let crc = crypto.CRC16CCITT(qrdata);
            qrdata += `63${pad(crc.length)}${crc}`;
            let redeemByOffer = Config.data.CONFIG_QRCODE && Config.data.CONFIG_QRCODE.subConfigs.REDEEM_FOR_QR && Config.data.CONFIG_QRCODE.subConfigs.REDEEM_FOR_QR.value[`${QRCode.TYPE.ONLINE_MERCHANT.toUpperCase()}`] ? Config.data.CONFIG_QRCODE.subConfigs.REDEEM_FOR_QR.value[`${QRCode.TYPE.ONLINE_MERCHANT.toUpperCase()}`] : '';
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
            let value = {
                code: code,
                user: { id: merchant.id, name: merchant.name, code: merchant.code, owner: merchant.owner },
                type: QRCode.TYPE.ONLINE_MERCHANT,
                qrdata: qrdata,
                expiredAt: moment().add(Config.data.CONFIG_QRCODE.subConfigs[`${QRCode.TYPE.ONLINE_MERCHANT.toUpperCase()}`].value, 'minutes').toDate(),
                thirdPartyData: '',
                status: QRCode.STATUS.INIT,
                extMachId: merchantId,
                extTransId: transactionId,
                amount: amount, redeemByOffer: redeemByOffer
            };

            let created = await QRCode.create(value);
            created = common.filterPublicFields('qrcode', created);
            return res.ok({ data: created })
        } catch (err) {
            log.logFile('ThirdPartyChannelController', 'getPaymentCode', err.stack);
            sails.log(err);
            return res.serverError({ message: err.message });
        }

    },
    /**
          * @author  Dev01
          * @function: requestQRPayment
          * @creator  : Dev01: init function
          * @editor1 : requestQRPayment: add common.mapExternalFields (25/2/2020)
         * @editor2 : Dev02: Change ip req[x-forwarded-for] change to req.ipSource

       */

    requestQRPayment: async (req, res) => {
        let { merchantId, amount, externalTransactionId, transactionId, currency, externalAdditionalData, thirdPartyData } = req.body;
        let { user, client } = req.info;

        //to backward compatible with old version
        transactionId = externalTransactionId || transactionId;
        thirdPartyData = externalAdditionalData || thirdPartyData;

        try {
            let service = await Service.findOne({ code: Config.data.SERVICE.subConfigs.OM_REQUEST_PAYMENTCODE.value });
            if (!service)
                return res.error(respCode.get(res, respCode.BAD_SYSTEM_CONFIG_INFO));
            let parameters = { SERVICEID: service.id, SENDERPHONE: user.phone, SENDERCLIENT: client.code, MACHID: merchantId, AMOUNT: amount, CURRENCY: currency, TRANSACTIONID: transactionId, THIRDPARTYDATA: thirdPartyData, DEVICEID: req.ipSource, MessageType: 'FO' };
            let { SENDERPHONE, SENDERCLIENT, SENDERID, BENEFICIARYNRIC, BENEFICIARYPHONE, RECEIVERPHONE, RECEIVERCLIENT, RECEIVERID, SERVICEID, AMOUNT, CURRENCY, BANKACCOUNTID, MESSAGE, DEVICEID } = parameters;
            //how to verify sender phone or receiver phone, how to know user is sender or receiver
            //e.g... in cashin agent, user is sender, but in cashout agent, user is receiver

            let transInput = { ...parameters, dataObject: { parameters: req.body, service: service } };

            if (SENDERPHONE && SENDERCLIENT && CURRENCY) {
                let options = { phone: SENDERPHONE, client: SENDERCLIENT, status: Pocket.STATUS.ACTIVE };
                options = Object.assign(options, SENDERID ? { id: SENDERID } : { currency: CURRENCY, isDefault: true });
                // SENDERID ? (options.id = SENDERID) :  (options.currency = CURRENCY, options.isDefault = true);
                let senderPocket = await Pocket.findOne(options);
                SENDERID = senderPocket ? senderPocket.id : null;

                transInput.SENDERUSERID = senderPocket ? senderPocket.user : null;

                if (SENDERCLIENT == 'customer' && sails.models[`${SENDERCLIENT}statistic`] && senderPocket) {
                    transInput.dataObject.userStatistic = await sails.models[`${SENDERCLIENT}statistic`].getStatistic(senderPocket.user, SERVICEID);
                }
            }

            // let RECEIVERID = null;
            if (RECEIVERPHONE && RECEIVERCLIENT && CURRENCY) {
                let options = { phone: RECEIVERPHONE, client: RECEIVERCLIENT, status: Pocket.STATUS.ACTIVE };
                options = Object.assign(options, RECEIVERID ? { id: RECEIVERID } : { currency: CURRENCY, isDefault: true });
                let receiverPocket = await Pocket.findOne(options);
                RECEIVERID = receiverPocket ? receiverPocket.id : null;

                transInput.RECEIVERUSERID = receiverPocket ? receiverPocket.user : null;

                if (RECEIVERCLIENT == 'customer' && SENDERCLIENT !== 'customer' && sails.models[`${RECEIVERCLIENT}statistic`] && receiverPocket) {
                    transInput.dataObject.userStatistic = await sails.models[`${RECEIVERCLIENT}statistic`].getStatistic(receiverPocket.user, SERVICEID);
                }
            }


            // let transInput = parameters;
            transInput.USERID = user.id;
            transInput.CLIENT = client.code;
            transInput.OFFERID = user.offer;
            transInput.PAYMENTCODETYPE = QRCode.TYPE.ONLINE_MERCHANT;
            if (client.code == 'bank') {
                let userDoCashout = (await sails.models[SENDERCLIENT].findOne({ phone: SENDERPHONE, status: constant.STATUS.ACTIVE })) || {};
                transInput.USERID = userDoCashout.id;
                transInput.CLIENT = SENDERCLIENT;
                transInput.OFFERID = userDoCashout.offer;
            }
            transInput.SENDERID = SENDERID;
            transInput.RECEIVERID = RECEIVERID;
            transInput.AMOUNT = Number(AMOUNT);
            transInput.TRANSTEP = 1;
            transInput.dataObject.user = {
                id: req.info.user.id, name: req.info.user.name, phone: req.info.user.phone, client: req.info.client.code,
                owner: req.info.user.owner
            };
            let result = await NeonMessage.routeProcess(transInput);

            if (result && result.errorCode && result.errorCode != 0)
                return res.error({ err: result.errorCode, message: result.errorMsg });

            transInput = { MessageType: 'FO', TRANSREFID: result.transRefId, dataObject: {}, DEVICEID: req.ipSource };

            transInput.TRANSTEP = 3;
            transInput.USERID = req.info.user.id;
            transInput.dataObject.user = {
                id: req.info.user.id, name: req.info.user.name, phone: req.info.user.phone, client: req.info.client.code,
                owner: req.info.user.owner, glCode: req.info.client.code == 'bank' ? req.info.user.swiftCode : null
            };

            result = await NeonMessage.routeProcess(transInput);

            if (result.errorCode != 0)
                return res.error({ err: result.errorCode, message: result.errorMsg });
            let resultData =  common.getByExternalFields(result.transaction.paymentCode, QRCode.EXTERNAL_FIELDS);

            let qrDataBase64 = await qrcode.toDataURL(resultData.qrdata, { type: 'image/png' });
            resultData.qrBase64 = qrDataBase64
            resultData.deeplink = encodeURI(`${(Config.data.CONTACT_US.subConfigs.DEEPLINK || {}).value}?qrcode=${resultData.qrdata}`);
            res.ok({ data: resultData });
        } catch (err) {
            log.logFile('ThirdPartyChannelController', 'getPaymentCode', err.stack);
            sails.log(err);
            return res.serverError();
        }
    },

    /**
           * @author  Dev01
           * @function: refundPayment
           * @creator  : Dev01: init function
           * @editor1 : refundPayment: add common.mapExternalFields (25/2/2020)
           * @editor2 : Dev02: Change flow check transaction

        */
    refundPayment_live: async (req, res) => {
        try {
            let { merchantId, externalTransactionId, transactionId, referenceNumber } = req.body;
            let { user, client } = req.info;

            //to backward compatible with old version
            transactionId = externalTransactionId || transactionId;
            if (!transactionId || !referenceNumber)
                return res.invalidParams();

            let transactions = await Transaction.find({
                extTransId: transactionId,
                or: [{ extRefNumber: referenceNumber }, { requestId: referenceNumber }], status: constant.STATUS.DONE, isRefund: false
            }).limit(1);
            if (transactions.length == 0) {
                return res.error(respCode.get(res, respCode.ERR_TRANS_CANNOT_REVERSED));
            }
            let trans = transactions[0];
            let service = await Service.findOne({ serviceToRefund: trans.service, status: constant.STATUS_INT.ACTIVE });
            // let service = await Service.findOne({ code: Config.data.SERVICE.subConfigs.OM_REFUND && Config.data.SERVICE.subConfigs.OM_REFUND.value ? Config.data.SERVICE.subConfigs.OM_REFUND.value : '' });
            if (!service) return res.ok(respCode.get(res, respCode.ERR_SERVICE_CONFIG));
            let parameters = {
                SERVICEID: service.id,
                SENDERPHONE: trans.receiver.phone,
                SENDERCLIENT: trans.receiver.client,
                AMOUNT: trans.origAmount,
                CURRENCY: trans.currency,
                MESSAGE: 'Online Merchant refund a payment',
                DEVICEID: req.ipSource,
                RECEIVERPHONE: trans.sender.phone,
                RECEIVERCLIENT: trans.sender.client,
                ORIGINTRANSREFID: trans.transRefId,
                TRANSACTIONID: transactionId,
                REFERENCENUMBER: referenceNumber,
                MACHID: merchantId,
                MessageType: 'FO',
            };
            try {
                let { SENDERPHONE, SENDERCLIENT, SENDERID, BENEFICIARYNRIC, BENEFICIARYPHONE, RECEIVERPHONE, RECEIVERCLIENT, RECEIVERID, SERVICEID, AMOUNT, CURRENCY, BANKACCOUNTID, MESSAGE, DEVICEID, ORIGINTRANSREFID } = parameters;
                //how to verify sender phone or receiver phone, how to know user is sender or receiver
                //e.g... in cashin agent, user is sender, but in cashout agent, user is receiver

                if (SENDERPHONE && SENDERCLIENT && CURRENCY) {
                    let options = { phone: SENDERPHONE, client: SENDERCLIENT, status: Pocket.STATUS.ACTIVE };
                    options = Object.assign(options, SENDERID ? { id: SENDERID } : { currency: CURRENCY, isDefault: true });
                    let senderPocket = await Pocket.findOne(options);
                    SENDERID = senderPocket ? senderPocket.id : null;
                }

                // let RECEIVERID = null;
                if (RECEIVERPHONE && RECEIVERCLIENT && CURRENCY) {
                    let options = { phone: RECEIVERPHONE, client: RECEIVERCLIENT, status: Pocket.STATUS.ACTIVE };
                    options = Object.assign(options, RECEIVERID ? { id: RECEIVERID } : { currency: CURRENCY, isDefault: true });
                    let receiverPocket = await Pocket.findOne(options);
                    RECEIVERID = receiverPocket ? receiverPocket.id : null;
                }


                let transInput = { ...parameters, dataObject: { parameters: req.body } };
                transInput.USERID = user.id;
                transInput.CLIENT = client.code;
                transInput.OFFERID = user.offer;

                transInput.SENDERID = SENDERID;
                transInput.RECEIVERID = RECEIVERID;
                transInput.AMOUNT = Number(AMOUNT);
                transInput.TRANSTEP = 1;
                transInput.dataObject.user = {
                    id: req.info.user.id, name: req.info.user.name, phone: req.info.user.phone, client: req.info.client.code,
                    owner: req.info.user.owner
                };
                let result = await NeonMessage.routeProcess(transInput);

                if (result && result.errorCode && result.errorCode != 0)
                    return res.error({ err: result.errorCode, message: result.errorMsg });

                transInput = { MessageType: 'FO', TRANSREFID: result.TRANSREFID, dataObject: {} };

                transInput.TRANSTEP = 3;
                transInput.USERID = req.info.user.id;
                transInput.dataObject.user = {
                    id: req.info.user.id, name: req.info.user.name, phone: req.info.user.phone, client: req.info.client.code,
                    owner: req.info.user.owner, glCode: req.info.client.code == 'bank' ? req.info.user.swiftCode : null
                };
                // transInput.deviceId = req.info.user.deviceId;
                // transInput.url = req.url;
                // transInput.ip = req.ipSource;
                result = await NeonMessage.routeProcess(transInput);

                if (result.errorCode != 0)
                    return res.error({ err: result.errorCode, message: result.errorMsg });

                const extPublicFields = ['name', 'desc', 'origAmount', 'amount', 'transType',
                    'sender.name', 'sender.phone',
                    'currency',
                    'receiver.name', 'receiver.phone',
                    'fees.debitFee', 'fees.creditFee',
                    'transRefId', 'originTransRefId', 'extTransId', 'extRefNumber', 'extMachId', 'status', 'createdAt'];
                let transResult = common.filterDataPublicFields(result.transaction, false, extPublicFields);
                let mappingFields = Object.assign({}, Transaction.EXTERNAL_FIELDS, { 'sender': 'merchant', 'receiver': 'customer' });
                transResult = common.mapExternalFields(transResult, mappingFields);

                res.ok({ data: transResult });

                //update payment code to refunded
                if (referenceNumber) {
                    QRCode.updateOne({
                        extTransId: transactionId,
                        code: referenceNumber,
                        extMachId: merchantId
                    }, { status: QRCode.STATUS.REFUNDED }).then(rs => { })
                }
            } catch (err) {
                log.logFile('ThirdPartyChannelController', 'refundPayment', err.stack);
                sails.log(err);
                return res.serverError();
            }
        } catch (err) {
            log.logFile('ThirdPartyChannelController', 'refundPayment', err.stack);
            sails.log(err);
            return res.serverError();
        }
    },

    /**
     * 
     * @param {*} req 
     * @param {*} res 
     * @date 30 Oct: add query by transRefId to serve for refund with payment qr code
     * @returns 
     */
    refundPayment: async (req, res) => {
        try {
            let { merchantId, externalTransactionId, transactionId, referenceNumber } = req.body;
            let { user, client } = req.info;

            transactionId = externalTransactionId || transactionId;
            if (!transactionId || !referenceNumber)
                return res.invalidParams();

            let transactions = await Transaction.find({
                extTransId: transactionId,
                or: [{ extRefNumber: referenceNumber }, { requestId: referenceNumber }, { transRefId: referenceNumber }], status: constant.STATUS.DONE, isRefund: false
            }).limit(1);
            if (transactions.length == 0) {
                return res.error(respCode.get(res, respCode.ERR_TRANS_CANNOT_REVERSED));
            }
            let trans = transactions[0];
            let service = await Service.findOne({ serviceToRefund: trans.service, status: constant.STATUS_INT.ACTIVE });
             if (!service) return res.ok(respCode.get(res, respCode.ERR_SERVICE_CONFIG));
            let parameters = {
                SERVICEID: service.id,
                SENDERPHONE: trans.receiver.phone,
                SENDERCLIENT: trans.receiver.client,
                AMOUNT: trans.origAmount,
                CURRENCY: trans.currency,
                MESSAGE: 'Online Merchant refund a payment',
                DEVICEID: req.ipSource,
                RECEIVERPHONE: trans.sender.phone,
                RECEIVERCLIENT: trans.sender.client,
                ORIGINTRANSREFID: trans.transRefId,
                TRANSACTIONID: transactionId,
                REFERENCENUMBER: referenceNumber,
                MACHID: merchantId,
                MessageType: 'FO',
            };
            try {
                //how to verify sender phone or receiver phone, how to know user is sender or receiver
                //e.g... in cashin agent, user is sender, but in cashout agent, user is receiver

                let requestResult = await Transaction.engineRequestTransaction(req.headers, parameters, user, client);

                if (requestResult.err != 200)
                    return res.error(requestResult);

                parameters = {
                    MessageType: 'FO', TRANSREFID: requestResult.data.transRefId,
                    DEVICEID: req.ipSource

                };
                let result = await Transaction.engineVerifyTransaction(req.headers, parameters, user, client);
                if (result.err == 200) {
                    const extPublicFields = ['name', 'desc', 'origAmount', 'amount', 'transType',
                        'sender.name', 'sender.phone',
                        'currency',
                        'receiver.name', 'receiver.phone',
                        'fees.debitFee', 'fees.creditFee',
                        'transRefId', 'originTransRefId', 'extTransId', 'extRefNumber', 'extMachId', 'status', 'createdAt'];
                    let transResult = common.filterDataPublicFields(result.data.transaction, false, extPublicFields);
                    let mappingFields = Object.assign({}, Transaction.EXTERNAL_FIELDS, { 'sender': 'merchant', 'receiver': 'customer' });
                    transResult = common.mapExternalFields(transResult, mappingFields);

                    res.ok({ data: transResult });

                    //update payment code to refunded
                    if (referenceNumber) {
                        QRCode.updateOne({
                            extTransId: transactionId,
                            code: referenceNumber,
                            extMachId: merchantId
                        }, { status: QRCode.STATUS.REFUNDED }).then(rs => { })
                    }

                    return;
                }
                return res.error(result);
            } catch (err) {
                log.logFile('ThirdPartyChannelController', 'refundPayment', err.stack);
                sails.log(err);
                return res.serverError();
            }
        } catch (err) {
            log.logFile('ThirdPartyChannelController', 'refundPayment', err.stack);
            sails.log(err);
            return res.serverError();
        }
    },
    /**
             * @author  Dev01
             * @function: requestPushPayment
             * @creator  : Dev01: init function
             * @editor2 : Dev02: Filter data to response to client

          */
    requestPushPayment: async (req, res) => {
        let { merchantId, amount, externalTransactionId, transactionId, currency, customerPhone, message, externalAdditionalData, thirdPartyData } = req.body;
        let { user, client } = req.info;

        //to backward compatible with old version
        transactionId = externalTransactionId || transactionId;
        thirdPartyData = externalAdditionalData || thirdPartyData;

        try {
            let service = await Service.findOne({ code: Config.data.SERVICE.subConfigs.OM_REQUEST_PAYMENTPUSH.value });
            if (!service)
                return res.error(respCode.get(res, respCode.BAD_SYSTEM_CONFIG_INFO));
            let parameters = { SERVICEID: service.id, SENDERPHONE: user.phone, SENDERCLIENT: client.code, RECEIVERPHONE: customerPhone, RECEIVERCLIENT: 'customer', MACHID: merchantId, AMOUNT: amount, CURRENCY: currency, TRANSACTIONID: transactionId, THIRDPARTYDATA: thirdPartyData, MESSAGE: message, DEVICEID: req.ipSource, MessageType: 'FO' };
            let { SENDERPHONE, SENDERCLIENT, SENDERID, BENEFICIARYNRIC, BENEFICIARYPHONE, RECEIVERPHONE, RECEIVERCLIENT = 'customer', RECEIVERID, SERVICEID, AMOUNT, CURRENCY, BANKACCOUNTID, MESSAGE, DEVICEID } = parameters;
            //how to verify sender phone or receiver phone, how to know user is sender or receiver
            //e.g... in cashin agent, user is sender, but in cashout agent, user is receiver
            let transInput = { ...parameters, dataObject: { parameters: req.body, service: service } };

            if (SENDERPHONE && SENDERCLIENT && CURRENCY) {
                let options = { phone: SENDERPHONE, client: SENDERCLIENT, status: Pocket.STATUS.ACTIVE };
                options = Object.assign(options, SENDERID ? { id: SENDERID } : { currency: CURRENCY, isDefault: true });
                // SENDERID ? (options.id = SENDERID) :  (options.currency = CURRENCY, options.isDefault = true);
                let senderPocket = await Pocket.findOne(options);
                SENDERID = senderPocket ? senderPocket.id : null;

                transInput.SENDERUSERID = senderPocket ? senderPocket.user : null;

                if (SENDERCLIENT == 'customer' && sails.models[`${SENDERCLIENT}statistic`] && senderPocket) {
                    transInput.dataObject.userStatistic = await sails.models[`${SENDERCLIENT}statistic`].getStatistic(senderPocket.user, SERVICEID);
                }
            }

            // let transInput = parameters;
            transInput.USERID = user.id;
            transInput.CLIENT = client.code;
            transInput.OFFERID = user.offer;
            transInput.PAYMENTPUSHTYPE = Request.TYPE.PAY_ONLINE_MERCHANT;
            // if (client.code == 'bank') {
            //     let userDoCashout = await sails.models[SENDERCLIENT].findOne({ phone: SENDERPHONE });
            //     transInput.USERID = userDoCashout.id;
            //     transInput.CLIENT = SENDERCLIENT;
            //     transInput.OFFERID = userDoCashout.offer;
            // }
            transInput.SENDERID = SENDERID;
            // transInput.RECEIVERID = RECEIVERID;
            transInput.AMOUNT = Number(AMOUNT);
            transInput.TRANSTEP = 1;
            transInput.dataObject.user = {
                id: req.info.user.id, name: req.info.user.name, phone: req.info.user.phone, client: req.info.client.code,
                owner: req.info.user.owner
            };
            let result = await NeonMessage.routeProcess(transInput);

            if (result && result.errorCode && result.errorCode != 0)
                return res.error({ err: result.errorCode, message: result.errorMsg });

            transInput = { MessageType: 'FO', TRANSREFID: result.transRefId, dataObject: {}, DEVICEID: req.ipSource };

            transInput.TRANSTEP = 3;
            transInput.USERID = req.info.user.id;
            transInput.dataObject.user = {
                id: req.info.user.id, name: req.info.user.name, phone: req.info.user.phone, client: req.info.client.code,
                owner: req.info.user.owner, glCode: req.info.client.code == 'bank' ? req.info.user.swiftCode : null
            };
            // transInput.deviceId = req.info.user.deviceId;
            // transInput.url = req.url;
            // transInput.ip = req.ipSource;
            result = await NeonMessage.routeProcess(transInput);

            if (result.errorCode != 0)
                return res.error({ err: result.errorCode, message: result.errorMsg });
            let resultData = common.getByExternalFields(result.transaction, Request.EXTERNAL_FIELDS);
            res.ok({ data: resultData });
        } catch (err) {
            log.logFile('ThirdPartyChannelController', 'requestPushPayment', err.stack);
            sails.log(err);
            return res.serverError();
        }
    },


    /**
           * @author  Dev02
           * @function: confirmTransaction( user for thirdparty agent do transaction)
           * @creator  : Dev02: init function

        */

    confirmTransaction: async (req, res) => {
        return Transaction.confirmTransaction(req, res);
    },

    /**
         * @author  Dev02
         * @function: enquiryTransaction(api for thirdparty agent, pos do transaction)
         * @creator  : Dev02: init function (27/07/2020)

      */

    enquiryTransaction: async (req, res) => {
        return Transaction.enquiryTransaction(req, res);
    },

    /****
       * @author  Dev02
       * @function: enquiryQR
       * @creator  :Dev02: init function(17/07/2020)


    */

    enquiryQR: async (req, res) => {
        try {
            let { qrcode, deviceId } = req.body;
            let { user, client } = req.info;
            if (!qrcode || !deviceId || typeof (qrcode) != "string") {
                return res.invalidParams();
            }
            let result = {};
            let info = await QRCode.checkMethodQR({ qrcode, deviceId, user, client });
            if (info && info.err) {
                return res.error(info);
            }
            else {
                if (info.method == constant.METHOD_QR.STATIC) {
                    if (info.data.typeQR == 'merchant') {
                        result = {
                            type: info.data.typeQR,
                            merchant: {
                                name: info.data.name,
                                phone: info.data.phone
                            },
                            subMerchant: info.data.subUer,
                            shop: info.data.shop ? { name: info.data.shop.name, shopImage: info.data.shop.shopImage, address: info.data.shop.address } : ""
                        }
                    }
                    else if (info.data.typeQR == 'agent') {
                        result = {
                            type: info.data.typeQR,
                            agent: {
                                name: data.name,
                                phone: data.phone

                            },

                        }
                    }
                    else if (info.data.typeQR == 'customer') {
                        result = {
                            type: info.data.typeQR,
                            customer: {
                                name: data.name,
                                phone: data.phone
                            },

                        }
                    }



                } else {
                    let result = {
                        type: info.data.typeQR,
                        shop: info.data.shop ? { name: info.data.shop.name, shopImage: info.data.shop.shopImage } : "",
                        amount: info.data.amount,
                        currency: info.data.currency,
                        fee: info.data.fees ? info.data.fees.debitFee : 0,
                        discount: info.data.discounts ? info.data.discounts.debitDiscount : 0,
                        bill: {
                            billNumber: info.data.extTransId ? info.data.extTransId : "",
                            description: info.data.meta.remarks ? info.data.meta.remarks : ""
                        },
                        expiredAt: info.data.expiredAt

                    };
                    if (info.data.user && info.data.user.client == 'merchant') {
                        result.merchant = { name: info.data.user.name, phone: info.data.user.phone }
                    }
                    if (info.data.user && info.data.user.client == 'customer') {
                        result.customer = { name: info.data.user.name, phone: info.data.user.phone }
                    }
                    if (info.data.user && info.data.user.client == 'agent') {
                        result.agent = { name: info.data.user.name, phone: info.data.user.phone }
                    }
                    if (info.data.processedBy && info.data.processedBy.client == 'merchant') {
                        result.subMerchant = { name: info.data.processedBy.name, phone: info.data.processedBy.phone }
                    }


                }
                return res.ok({ data: result });
            }

        } catch (err) {
            log.logFile('QRCodeController', 'checkQrDynamic', err.stack);
            return res.serverError();
        }
    },

    merchantScanSubsQR: async (req, res) => {
        try {
            let { qrcode, deviceId } = req.body;
            let { user, client } = req.info;
            if (!qrcode || !deviceId || typeof (qrcode) != "string") {
                return res.invalidParams();
            }
            let info = await QRCode.checkMethodQR({ qrcode, deviceId, user, client });
            if (info && info.err) {
                return res.error(info);
            }
            else {
                if (info.method !== constant.METHOD_QR.STATIC || info.data.typeQR !== 'customer') {
                    return res.error(respCode.get(res, respCode.ERR_INVALID_QR));
                }

                return res.ok({
                    data: {
                        name: info.data.name,
                        phone: info.data.phone
                    }
                });
            }
        } catch (error) {
            log.logFile('ThirdPartyChannelController', 'merchantScanSubsQR', 'error', error.stack);
            return res.serverError();
        }
    },
    requestHostedForm: async (req, res) => {

        let requestLog, resultReq, resultCf
        try {
            const { user, client } = req.info
            requestLog = await Request.merchantRequestHostedForm(req)
            if (requestLog.err) {
                return res.error(requestLog)
            }
            requestLog = requestLog.data
            let parameters =
            {
                ...req.body, REQUESTID: requestLog.id, DEVICEID: "request-hosted-form-" + requestLog.id,
                SERVICEID: Config.data.SERVICE.subConfigs.HOSTEDFORM.value.REQUESTHOSTEDFORM,
                MessageType: 'FO', SENDERPHONE: user.phone, SENDERCLIENT: client.code, TIMEEXPIRED: requestLog.expiredAt
            }

            resultReq = await Transaction.engineRequestTransaction(req.headers, parameters, user, client);
            if (resultReq.err != 200) {
                throw resultReq
            }
            pubsub.publish("UPDATE_REQUEST", { id: requestLog.id, message: "accept request", originTransRefId: resultReq.data.transRefId })

            const parametersCf = {
                TRANSREFID: resultReq.data.transRefId, MessageType: 'FO', DEVICEID: parameters.DEVICEID || parameters.deviceId
            }
            resultCf = await Transaction.engineVerifyTransaction({}, parametersCf, user, client);
            console.log("resultCf", resultCf)
            if (resultCf.err === 200 && resultCf.webVariable) {
                let tokenInfo = await User.createTokenV2({ user: user.id, client: client.code, deviceId: parameters.DEVICEID, ip: "hostedFormIp" });
                if (tokenInfo && tokenInfo.token && tokenInfo.token.token) {
                    resultCf.webVariable += "&tk=" + tokenInfo.token.token
                    resultCf = {
                        data:
                        {
                            webVariable: resultCf.webVariable,
                            sourceWeb: resultCf.sourceWeb,
                            type: resultCf.type,
                            transaction: {
                                transRefId: resultCf.data.transaction.transRefId,
                                currency: resultCf.data.transaction.currency,
                                sender: resultCf.data.transaction.sender
                            }
                        }
                    }
                } else {

                    throw { message: "Create token field!!!" }
                }
            }
            else {
                console.log(resultCf)
                throw { message: resultCf.err && resultCf.err.message || "Error when Verify Transaction" }
            }
            return res.ok(resultCf);
        } catch (error) {
            log.logFile('ThirdPartyChannelController', 'requestHostedForm', error.message || error.stack);
            console.log('ThirdPartyChannelController', 'requestHostedForm', error.message || error.stack);
            pubsub.publish("UPDATE_REQUEST", { id: requestLog.id, status: Request.STATUS.FAILED, message: error.message || error.stack || "Error when request transaction" })
            return res.error({ message: error.message || error.stack });
        }

    },


    requestExecuteHostedForm: async (req, res) => {

        const { user, client } = req.info
        let { AMOUNT, CURRENCY, ORIGINTRANSREFID, SENDERUSERID, SENDERNAME,
            EXTERNALTRANSID, SIGNATURE, REQUESTID, TIMEEXPIRED, SENDERPHONE, RECEIVERUSERID, DEVICEID } = req.body

        try {

            let parameters = {
                AMOUNT, CURRENCY, ORIGINTRANSREFID, RECEIVERUSERID,
                EXTERNALTRANSID, SIGNATURE, REQUESTID, TIMEEXPIRED, SENDERPHONE,
                SENDERCLIENT: "customer", RECEIVERPHONE: user.phone, RECEIVERCLIENT: client.code, DEVICEID: DEVICEID || user.deviceId,
                SERVICEID: Config.data.SERVICE.subConfigs.HOSTEDFORM.value.EXECUTEHOSTEDFORM,
            }
            pubsub.publish("UPDATE_REQUEST", {
                id: REQUESTID, target: {
                    id: SENDERUSERID,
                    name: SENDERNAME,
                    phone: SENDERPHONE,
                    client: parameters.SENDERCLIENT,
                }
            })
            let result = await Transaction.engineRequestTransaction(req.headers, parameters, user, client);
            if (result.err != 200) {
                console.log('ThirdPartyChannelController', 'requestHostedForm', result.err)
                return res.error(result);
            }
            return res.ok(result)

        } catch (error) {
            log.logFile('ThirdPartyChannelController', 'requestHostedForm', error.stack);
            console.log('ThirdPartyChannelController', 'requestHostedForm', error.stack);
            return res.serverError();
        }

    },

    confirmExecuteHostedForm: async (req, res) => {

        let { TRANSREFID, DEVICEID } = req.body

        try {
            let parameters = {
                MessageType: "FO",
                TRANSREFID,
                DEVICEID
            }
            let confirm = await Transaction.engineConfirmTransaction(req.headers, parameters, req.info.user, req.info.client);
            if (confirm.err != 200) {
                console.log('ThirdPartyChannelController', 'confirmExecuteHostedForm', confirm);
                return res.error(confirm)
            }
            return res.ok(confirm)

        } catch (error) {
            console.log('ThirdPartyChannelController', 'confirmExecuteHostedForm', error.stack);

            log.logFile('ThirdPartyChannelController', 'requestHostedForm', error.stack);
            return res.serverError();
        }

    },


    verifyExecuteHostedForm: async (req, res) => {

    
        try {
            const { user, client } = req.info
            const { REQUESTID, TRANSREFID, PIN, OTP, DEVICEID } = req.body
            if (!REQUESTID || !TRANSREFID || !(!PIN && OTP)) {
                return res.invalidParams()
            }
            let result = await Transaction.engineVerifyTransaction(
                {},
                { TRANSREFID, MessageType: 'FO', DEVICEID, PIN, OTP, },
                user,
                client);
            if (result.err != 200) {
                return res.error(result)
            }
            if (result && result.data)
                result.data.redirectUrl = user.redirectUrl
            return res.ok(result);


        } catch (error) {
            log.logFile('ThirdPartyChannelController', 'verifyTHostedForm', error.stack);
            return res.serverError();
        }

    },
    getInfoMerchant: async (req, res) => {
        try {
            let { mid, tid } = req.body;
            if (!mid || !tid) return res.invalidParams();
            let merchant = await Merchant.findOne({ code: mid });
            if (!merchant) return res.error(respCode.get(res, respCode.MID_INVALID));
            let shops = await Shop.find({
                "owner.id": merchant.id
            }).meta({ enableExperimentalDeepTargets: true });
            shops = shops.filter(s => s.terminals.find(t => t.tid == tid)) || [];
            if (!shops.length) return res.error(respCode.get(res, respCode.TID_INVALID));
            let shop = shops[0];
            let result = {
                mid,
                tid,
                wallet_id: merchant.walletId,
                wallet_type: constant.CLIENT.MERCHANT,
                merchant_full_name: merchant.name,
                merchant_name: merchant.regName,
                merchant_name_en: merchant.regName,
                shop_name: shop.name,
                shop_name_en: shop.name,
                merchant_status: merchant.status,
                terminal_status: shop.terminals.find(u => u.tid === tid)?.status,
                wallet_status: shop.status
            }
            return res.ok({ data: result });
        } catch (error) {
            console.error(error);
        }
    }
};

function pad(d) {
    return (d < 10) ? '0' + d.toString() : d.toString();
}