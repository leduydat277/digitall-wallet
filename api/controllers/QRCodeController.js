/**
 * QRCodeController
 *
 * @description :: Server-side logic for managing qrcodes
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

const moment = require('moment');
const CorpProductController = require('./CorpProductController');
let self = module.exports = {
    getProfile: async (req, res) => {
        let { qrcode } = req.body;

        if (!qrcode) return req.badRequest();

        QRCode.findOne({ code: qrcode, type: QRCode.TYPE.PROFILE }).then(code => {
            if (!code) {
                return res.notFound();
            }
            return res.ok({ data: code.user });
        })
    },
    // Edit by Dev03 16/10/2019 
    /**** 
         * @author  Dev03
         * @function: getInfo
         * @creator  :Dev03: init function
         * @editor1 : Dev03 16/10/2019 
         * @editor2 : Dev02: check qrInfo (08/05/2020)
    
    
      */
    getInfo: async (req, res) => {
        let { qrcode, scanFor } = req.body
        let key = ''
        let Model = {}
        let method = ''
        let amount = 0
        let orderId = ''
        let machid = ''
        let referenceNumber = ''
        let length = 0
        let client = 'merchant';
        let subUser = '';
        let qrInfo = '';
        let merchantAndSubCode = '';
        let merchantId = '', payloadFormat = '', initiationMethod = '';
        //  let serviceTarget = '';
        if (!qrcode) {
            return res.invalidParams();
        }
        try {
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
                                // case '00':

                                //     qrcode=qrcode.substr(6)
                                //     break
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
                                            case "03":
                                                length = Number(billInfo.substr(2, 2))
                                                machid = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            case "05":
                                                length = Number(billInfo.substr(2, 2))

                                                referenceNumber = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            case "06":
                                                length = Number(billInfo.substr(2, 2))
                                                serviceTarget = billInfo.substr(4, length)
                                                billInfo = billInfo.substr(length + 4)
                                                break;
                                            default:
                                                billInfo = ""
                                                break;

                                        }

                                    }
                                    break;
                                case '63':
                                    length = Number(qrcode.substr(2, 2))
                                    crc = qrcode.substr(4, length)
                                    qrcode = qrcode.substr(length + 4)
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
                        length = Number(qrcode.substr(2, 2))
                        qrInfo = qrcode.substr(4, length);
                        client = 'agent'
                        break
                    case '03':
                        Model = Customer
                        length = Number(qrcode.substr(2, 2))
                        qrInfo = qrcode.substr(4, length)
                        client = 'customer'
                        break
                    default:
                        break
                }
                if (!qrInfo)
                    return res.notFound();
                let data = await Model.findOne({ where: { id: qrInfo }, select: Model.PUBLIC_LOCATION });
                if (!data) {
                    return res.notFound();
                }
                if (scanFor && scanFor == 'cashCollection') {
                    if (data.type !== 'corporate') {
                        return res.error(respCode.get(res, respCode.ERR_INVALID_QR));
                    }
                    req.body.userIds = [data.id]
                    return CorpProductController.getCorpProd(req, res);
                }

                if (data.shopImages && data.shopImages.length > 0) {
                    data.shopImage = data.shopImages[0] ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + data.shopImages[0] : data.shopImages[0];
                }
                if (merchantAndSubCode) {
                    let subCode = merchantAndSubCode.substring(data.code.length, merchantAndSubCode.length);
                    subUser = await Model.findOne({ where: { code: subCode, 'owner.id': qrInfo }, select: ['id', 'name', 'phone'] }).meta({ enableExperimentalDeepTargets: true });

                }



                if (method == 12) {

                    let info = await QRCode.findOne({ qrdata: req.body.qrcode });
                    data.fees = info ? info.fees : '';
                    data.expiredAt = info ? info.expiredAt : '';
                    data.amount = info ? info.amount : 0
                    data.transactionId = info ? info.extTransId : 0
                    data.machid = info ? info.machid : '';
                    data.referenceNumber = info ? info.code : '';
                    data.currency = info ? info.currency : '';
                    data.serviceTarget = info ? info.serviceTarget : '';
                    data.thirdPartyData = info ? info.thirdPartyData : '';
                }
                data.serviceTarget = data.serviceTarget ? data.serviceTarget : Config.data.SERVICE.subConfigs.PAY_MERCHANT_ID.value;

                return res.ok({ data: data, client: client, subUser: subUser ? subUser : { id: data.id, phone: data.phone, name: data.name } })

            }
            else {
                return res.notFound();

            }
        } catch (err) {
            log.logFile('QRCodeController', 'getInfo', err.stack)
            return res.serverError();
        }


    },

    /**** 
         * @author  Dev02
         * @function: getInfoV2
         * @creator  :Dev02: init function
         * @editor1 : Dev02: check qrInfo (08/05/2020)
    
    
      */

    getInfoV2: async (req, res) => {
        let { qrcode } = req.body
        let key = ''
        let Model = {}
        let method = ''
        let length = 0
        let client = 'merchant';
        let subUser = '';
        let qrInfo = '';
        let merchantAndSubCode = '';
        let merchantId = '';

        //  let serviceTarget = '';
        if (!qrcode) {
            return res.invalidParams();
        }
        try {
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
                                // case '00':

                                //     qrcode=qrcode.substr(6)
                                //     break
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
                                // case '62':
                                //     length = Number(qrcode.substr(2, 2))
                                //     billInfo = qrcode.substr(4, length)
                                //     qrcode = qrcode.substr(length + 4)
                                //     while (billInfo.length > 0) {
                                //         value = billInfo.substr(0, 2)
                                //         switch (value) {
                                //             case "01":
                                //                 length = Number(billInfo.substr(2, 2))

                                //                 orderId = billInfo.substr(4, length)
                                //                 billInfo = billInfo.substr(length + 4)
                                //             case "03":
                                //                 length = Number(billInfo.substr(2, 2))
                                //                 machid = billInfo.substr(4, length)
                                //                 billInfo = billInfo.substr(length + 4)
                                //             case "05":
                                //                 length = Number(billInfo.substr(2, 2))

                                //                 referenceNumber = billInfo.substr(4, length)
                                //                 billInfo = billInfo.substr(length + 4)
                                //             case "06":
                                //                 length = Number(billInfo.substr(2, 2))
                                //                 serviceTarget = billInfo.substr(4, length)
                                //                 billInfo = billInfo.substr(length + 4)

                                //         }

                                //     }
                                case '63':
                                    length = Number(qrcode.substr(2, 2))
                                    crc = qrcode.substr(4, length)
                                    qrcode = qrcode.substr(length + 4)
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
                        length = Number(qrcode.substr(2, 2))
                        qrInfo = qrcode.substr(4, length);
                        client = 'agent'
                        break
                    case '03':
                        Model = Customer
                        length = Number(qrcode.substr(2, 2))
                        qrInfo = qrcode.substr(4, length)
                        client = 'customer'
                        break
                    default:
                        break
                }
                log.logFile('QRCodeController', 'getInfoV2-qrInfo', qrInfo)
                if (!qrInfo)
                    return res.notFound();
                let data = await Model.findOne({ where: { id: qrInfo }, select: Model.PUBLIC_LOCATION });
                log.logFile('QRCodeController', 'getInfoV2-data', data)

                if (!data) {
                    return res.notFound();
                }
                if (data.shopImages && data.shopImages.length > 0) {
                    data.shopImage = data.shopImages[0] ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + data.shopImages[0] : data.shopImages[0];
                }
                if (merchantAndSubCode) {
                    let subCode = merchantAndSubCode.substr(data.code.length, merchantAndSubCode.length);
                    subUser = await Model.findOne({ where: { code: subCode, 'owner.id': qrInfo }, select: ['id', 'name', 'phone'] }).meta({ enableExperimentalDeepTargets: true });

                }

                if (method == 12) {
                    let info = await QRCode.findOne({ qrdata: req.body.qrcode });
                    data.fees = info ? info.fees : '';
                    data.expiredAt = info ? info.expiredAt : '';
                    data.amount = info ? info.amount : 0
                    data.extTransId = info ? info.extTransId : 0
                    data.machid = info ? info.machid : '';
                    data.referenceNumber = info ? info.code : '';;
                    data.serviceTarget = info ? info.serviceTarget : '';

                }
                data.serviceTarget = data.serviceTarget ? data.serviceTarget : Config.data.SERVICE.subConfigs.PAY_MERCHANT_ID.value;

                return res.ok({ data: data, client: client, subUser: subUser ? subUser : { id: data.id, phone: data.phone, name: data.name } })

            }
            else {
                return res.notFound();

            }
        } catch (err) {
            log.logFile('QRCodeController', 'getInfoV2', err.stack)
            return res.serverError();
        }


    },

    /**
     * Merchant action
     * create qrcode for pay merchant
     * @param req - bill code, amount
     * @param res
     */

    /**** 
       * @author  Dev01
       * @function: createPaymentCode (use for vending merchant)
       * @creator  :Dev01: init function
       * @editor1 : Dev02: add meta (use for dynamic)(08/08/2020)
        * @editor2 : Dev02: fix accquire (19/08/2020)
     * @editor3 : Dev02: add find service (07/12/2020)


  
    */
    createPaymentCode: async (req, res) => {
        let { extTransactionId, machid, type, amount, thirdPartyData } = req.body;
        let { user, client } = req.info;
        let code = common.createDigitsCode('QRCode', 12)
        // if (!amount || Number(amount) === NaN)
        if (!amount || isNaN(amount))
            return res.badRequest();
        try {
            amount = Number(amount)
            let merchant = await Merchant.findOne({ where: { id: user.id } });
            if (merchant && merchant.owner && merchant.owner.id) {
                merchant = await Merchant.findOne({ id: merchant.owner.id });
            }
            let shops = await Shop.find({ 'owner.id': merchant.id, isDefault: true }).select(['id', 'name', 'shopImages']).meta({ enableExperimentalDeepTargets: true }).limit(1).sort('id asc');
            let shop = shops && shops.length > 0 ? shops[0] : ""
            let sub_merchant = merchant;
            if (merchant.owner && merchant.owner.id) {
                merchant = await Merchant.findOne({ id: merchant.owner.id });
            }
            let qrdata = `000201`; // Payload Format  Indicator
            qrdata = qrdata + `010212` // Point of Initiation Method  QR Dynamic QRC (New QR code is shown for each transaction)
            let sub_merchant_code = "";
            if (sub_merchant) {
                sub_merchant_code = sub_merchant.code;
                // let acquirerId = `00${pad(merchant.acquirer.id.length)}${merchant.acquirer.id}01${pad(merchant.acquirer.code.length)}${merchant.acquirer.code}`;
                // qrdata += `50${pad(acquirerId.length)}${acquirerId}`; // accquirer Id
            }
            if (merchant.acquirer && merchant.acquirer.id) {
                let acquirerId = `00${pad(merchant.acquirer.id.length)}${merchant.acquirer.id}01${pad(merchant.acquirer.code.length)}${merchant.acquirer.code}`;
                qrdata += `50${pad(acquirerId.length)}${acquirerId}`; // accquirer Id
            }

            let merchantAndSubMerchantId = `${merchant.code}${sub_merchant_code}` // merchant and submerchant
            let merchantAccountInfo = `00${merchant.id.length}${merchant.id}01${pad(merchantAndSubMerchantId.length)}${merchantAndSubMerchantId}`;
            qrdata += `51${merchantAccountInfo.length}${merchantAccountInfo}`;

            qrdata += `52${pad(merchant.mcc.code.length)}${merchant.mcc.code}`

            qrdata += `54${pad(String(amount).length)}${amount}`

            // qrdata += `5303${merchant.currency}`;

            qrdata += `58${pad(merchant.country.code.length)}${merchant.country.code}`;

            qrdata += `59${pad(merchant.regName.length)}${merchant.regName}`

            qrdata += `60${pad(merchant.province.name.length)}${merchant.province.name}`

            let temp = `01${pad(extTransactionId.length)}${extTransactionId}03${pad(machid.length)}${machid}05${pad(code.length)}${code}`;
            qrdata += `62${pad(temp.length)}${temp}`;


            let merchantInfo = `0002${merchant.lang}01${pad(merchant.regName.length)}${merchant.regName}`;
            qrdata += `64${pad(merchantInfo.length)}${merchantInfo}`

            let crc = crypto.CRC16CCITT(qrdata);
            qrdata += `63${pad(crc.length)}${crc}`;
            let redeemByOffer = Config.data.CONFIG_QRCODE && Config.data.CONFIG_QRCODE.subConfigs.REDEEM_FOR_QR && Config.data.CONFIG_QRCODE.subConfigs.REDEEM_FOR_QR.value[`${type.toUpperCase()}`] ? Config.data.CONFIG_QRCODE.subConfigs.REDEEM_FOR_QR.value[`${type.toUpperCase()}`] : '';
            if (redeemByOffer) {
                redeemByOffer = JSON.parse(JSON.stringify(redeemByOffer));
                let arr = [];
                Object.keys(redeemByOffer).forEach(async (key) => {
                    arr.push(redeemByOffer[key]);
                    // if (!Service.cache[redeemByOffer[key]]) {
                    //     services = JSON.parse(JSON.stringify(Service.cache[redeemByOffer[key]]));
                    //     redeemByOffer[key] = {
                    //         id: services.id, name: services.name, code: services.code
                    //     }

                    // }
                    // else {
                    //     services = await Service.findOne({ code: redeemByOffer[key] }).select(['id', 'code', 'name']);
                    //     redeemByOffer[key] = services ? {
                    //         id: services.id, name: services.name, code: services.code
                    //     } : ""
                    // }

                })
                let services = await Service.find({ code: arr }).select(['id', 'code', 'name']);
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
                user: { id: merchant.id, name: merchant.name, code: merchant.code, owner: merchant.owner, phone: merchant.phone, client: 'merchant' },
                type: type,
                qrdata: qrdata,
                expiredAt: moment().add(Config.data.CONFIG_QRCODE.subConfigs[`${type.toUpperCase()}`].value, 'minutes').toDate(),
                thirdPartyData: JSON.parse(thirdPartyData),
                meta: JSON.parse(thirdPartyData),
                status: QRCode.STATUS.INIT,
                extMachId: machid,
                extTransId: extTransactionId,
                amount: amount, redeemByOffer: redeemByOffer,
                processedBy: { id: merchant.id, name: merchant.name, code: merchant.code, owner: merchant.owner, phone: merchant.phone, client: 'merchant' },
                shop: shop
            }

            let created = await QRCode.create(value)
            return res.ok({ data: created })

        } catch (err) {
            log.logFile('QRCodeController', 'createPaymentCode', err.stack)
            return res.serverError();
        }


    },

    getBillInfo: (req, res) => {
        let { qrcode } = req.body;
        let { user, client } = req.info;

        if (!qrcode) return req.badRequest();

        QRCode.findOne({ code: qrcode, type: QRCode.TYPE.MERCHANT_BILL }).then(code => {
            if (!code) {
                return res.notFound();
            }

            res.ok({ data: { agent: code.user.agtCode, amount: code.meta.amount, billCode: code.meta.billCode } });
        })
    },

    readQRCode: (req, res) => {
        let { qrInfo } = req.body
        let value = ''
        let merchant = {}
        let sub_merchant = {
            acquirer: {}
        }
        let payloadFormat = ''
        let initiationMethod = ''
        let type = ''
        let length = 0
        while (qrInfo.length > 0) {
            value = qrInfo.substr(0, 2)
            switch (value) {
                case '00':
                    payloadFormat = qrInfo.substr(0, 6);
                    qrInfo = qrInfo.substr(6);
                    break;
                case "01":
                    initiationMethod = qrInfo.substr(0, 6);
                    qrInfo = qrInfo.substr(6);
                    break;
                case "50":
                    qrInfo = qrInfo.substr(2); // bo 50
                    length = Number(qrInfo.substr(0, 2)) // lấy độ dài
                    qrInfo = qrInfo.substr(2); // bỏ độ dài
                    acquirerId = qrInfo.substr(0, length)
                    qrInfo = qrInfo.substr(length);
                    type = acquirerId.substr(0, 2);
                    if (type == "00") {
                        acquirerId = acquirerId.substr(2); // bỏ độ dài
                        length = Number(acquirerId.substr(0, 2))
                        acquirerId = acquirerId.substr(2);
                        sub_merchant.acquirer.id = acquirerId.substr(0, length)
                        acquirerId = acquirerId.substr(length);


                    }
                    acquirerId = acquirerId.substr(2);
                    length = Number(acquirerId.substr(0, 1))
                    acquirerId = acquirerId.substr(2);
                    sub_merchant.acquirer.code = acquirerId.substr(0, length)
                    break;
                case "51":
                    qrInfo = qrInfo.substr(2); // bo 51
                    length = Number(qrInfo.substr(0, 2)) // lấy độ dài
                    qrInfo = qrInfo.substr(2); // bỏ độ dài
                    merchant = qrInfo.substr(0, length)
                    qrInfo = qrInfo.substr(length);
                    type = merchant.substr(0, 2);
                    if (type == "00") {
                        merchant = merchant.substr(2); // bỏ độ dài
                        length = Number(merchant.substr(0, 2))
                        merchant = merchant.substr(2);
                        sub_merchant.id = merchant.substr(0, length)
                        merchant = merchant.substr(length);


                    }
                    merchant = merchant.substr(2);
                    length = Number(merchant.substr(0, 1))
                    merchant = merchant.substr(2);
                    sub_merchant.code = merchant.substr(0, length);
                    break;
                case "52":
                    qrInfo = qrInfo.substr(4); // bo 52 and 04
                    sub_merchant.mmc = qrInfo.substr(0, 4)
                    qrInfo = qrInfo.substr(4);
                    break;
                case "58":
                    qrInfo = qrInfo.substr(4);
                    sub_merchant.country = qrInfo.substr(0, 2)
                    qrInfo = qrInfo.substr(2);
                    break;
                case "59":
                    qrInfo = qrInfo.substr(2);
                    length = Number(qrInfo.substr(0, 2))
                    qrInfo = qrInfo.substr(2);
                    sub_merchant.name = qrInfo.substr(0, length)
                    qrInfo = qrInfo.substr(length);
                    break;
                case "60":
                    qrInfo = qrInfo.substr(2);
                    length = Number(qrInfo.substr(0, 2))
                    qrInfo = qrInfo.substr(2);
                    sub_merchant.city = qrInfo.substr(0, length)
                    qrInfo = qrInfo.substr(length);
                    break;
                case "63":
                    qrInfo = qrInfo.substr(2);
                    length = Number(qrInfo.substr(0, 2))
                    checksum = qrInfo.substr(0, length)
                    qrInfo = qrInfo.substr(2);
                    break;
                case "64":
                    qrInfo = qrInfo.substr(2);
                    length = Number(qrInfo.substr(0, 2))
                    qrInfo = qrInfo.substr(2);
                    sub_merchant.language = qrInfo.substr(0, length)
                    qrInfo = qrInfo.substr(length);
                    console.log(qrInfo)
                    break;
                default:
                    break;
            }


        }
        let result = {
            merchant,
            sub_merchant,
        }
        return result



    },

    generateQR: async (req, res) => {
        try {
            let { amount, serviceCode, remarks, voucherCode, currentQR, currency } = req.body;
            let { user, client } = req.info;
            let invalid = 0;
            if (amount && (isNaN(amount) || amount < 0)) {
                return res.error(respCode.get(res, respCode.ERR_WRONG_AMOUNT));
            }
            let required = Config.data.CONFIG_QRCODE && Config.data.CONFIG_QRCODE.subConfigs.REQUIRED_FIELD ? Config.data.CONFIG_QRCODE.subConfigs.REQUIRED_FIELD.value : {};
            if (required[serviceCode]) {
                Object.keys(required[serviceCode]).forEach(key => {
                    if (required[serviceCode][key] && !req.body[key]) {
                        invalid = 1;
                    }
                })
            }
            if (invalid) return res.invalidParams();
            let typeService = await Service.findOne({
                where: { code: serviceCode, status: constant.STATUS_INT.ACTIVE }, select: ['id', 'code', 'name']
            });
            if (!typeService) {
                return res.error(respCode.get(res, respCode.SERVICE_UNAVAILABLE));
            }
            if (voucherCode) {
                let checkVoucher = await Loyalty.checkVoucher({ voucherId: voucherCode, user });
                if (checkVoucher.err != respCode.CODESUCCESS) {
                    // return res.error(respCode.get(res, respCode.ERR_VOUCHER));
                    return res.json(checkVoucher);
                }
            }
            if (amount) {
                currency = currency || Config.data.LOCAL_CURRENCY.value;
            }
            // let redeemChannel = Config.data.CONFIG_QRCODE && Config.data.CONFIG_QRCODE.subConfigs.REDEEM_CHANNEL && Config.data.CONFIG_QRCODE.subConfigs.REDEEM_CHANNEL.value[serviceCode] ? Config.data.CONFIG_QRCODE.subConfigs.REDEEM_CHANNEL.value[serviceCode] : '';
            let redeemByOffer = Config.data.CONFIG_QRCODE && Config.data.CONFIG_QRCODE.subConfigs.REDEEM_FOR_QR && Config.data.CONFIG_QRCODE.subConfigs.REDEEM_FOR_QR.value[`${QRCode.TYPE.SERVICE.toUpperCase()}`] ? Config.data.CONFIG_QRCODE.subConfigs.REDEEM_FOR_QR.value[`${QRCode.TYPE.SERVICE.toUpperCase()}`][serviceCode] : '';
            let services = {};
            if (redeemByOffer) {
                redeemByOffer = JSON.parse(JSON.stringify(redeemByOffer));
                Object.keys(redeemByOffer).forEach(key => {
                    if (Service.cache[redeemByOffer[key]]) {
                        services = JSON.parse(JSON.stringify(Service.cache[redeemByOffer[key]]));
                        redeemByOffer[key] = {
                            id: services.id, name: services.name, code: services.code
                        }

                    }

                })
            }
            let valueToSet = {
                user: {
                    id: user.id,
                    name: user.name,
                    phone: user.phone,
                    regName: user.regName,
                    owner: user.owner,
                    client: client.code
                },
                voucher: voucherCode,
                client: client.code,
                type: QRCode.TYPE.SERVICE,
                method: constant.METHOD_QR.DYNAMIC,
                redeemByOffer: redeemByOffer,
                // redeemChannel: redeemChannel,
                serviceTarget: services.id,
                service: typeService,
                amount,
                currency,
                remarks,
                voucherCode,
                expiredAt: getExpireTime(serviceCode, Config.data.CONFIG_QRCODE && Config.data.CONFIG_QRCODE.subConfigs.EXPIRY_TIME_BY_SERVICE ? Config.data.CONFIG_QRCODE.subConfigs.EXPIRY_TIME_BY_SERVICE.value : "")
            }
            let qr = await QRCode.createQRCode(valueToSet);
            if (currentQR) {
                let expiry = await QRCode.update({ qrdata: currentQR }).set({ status: constant.STATUS.EXPIRED });
            }
            if (qr) {

                log.logFile(req.info.client?.code, 'generateQR', 'SUCCESS', {
                    "reqId": req.id,
                    "type": req.info.client?.code,
                    "category": "operation",
                    "action": 'Gen QR with amount',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": `${req.info.client?.code}: Gen QR with amount`,
                    "input": {
                        "headers": common.getHeadersLog(req),
                        "body": { ...req.body }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': {
                            qr: qr.qrdata,
                            expiredAt: qr.expiredAt
                        }
                    }
                });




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

    /**** 
       * @author  Dev02
       * @function: generateQRByMerchant (Use for merchant generate qr)
       * @creator  :Dev02: init function (27/07/2020)
  
    */

    generateQRByMerchant: async (req, res) => {
        return QRCode.generateQRByMerchant(req, res);
    },


    /**** 
         * @author  Dev02
         * @function: checkQrByMerchant (Use for merchant check QR of customer)
         * @creator  :Dev02: init function
         * @editor1 : Dev02: check qrInfo (23/07/2020)
    
      */


    checkQrByMerchant: async (req, res) => {
        // return self.checkQrDynamic(req, res);
        try {
            let { qrcode, deviceId, shopId, amount, currency } = req.body;
            let { user, client } = req.info;
            let merchantId = user && user.owner && user.owner.id ? user.owner.id : user.id;
            if (!qrcode || !deviceId || !shopId)
                return res.invalidParams();
            let qr = await QRCode.findOne({ qrdata: qrcode });
            if (!qr || [QRCode.STATUS.INIT, QRCode.STATUS.ACTIVE].indexOf(qr.status) == -1 ||
                (qr.deviceId && qr.deviceId != deviceId)) {
                return res.error(respCode.get(res, respCode.ERR_INVALID_QR));
            }
            if (qr.expiredAt && moment().diff(moment(qr.expiredAt), 'seconds') >= 0) {
                return res.error(respCode.get(res, respCode.ERR_EXPIRED_QR));
            }
            if (amount && (isNaN(amount) || amount < 0)) {
                return res.error(respCode.get(res, respCode.ERR_WRONG_AMOUNT));
            }
            let shop = await auth.validateAccessShop(user, shopId);
            if (shopId && !shop) {
                return res.error(respCode.get(res, respCode.ERR_ACCESS_SHOP));
            }
            if (currency) {
                let checkCurrency = await Currency.findOne({ code: currency });
                if (!checkCurrency || checkCurrency.status == 0) {
                    return res.error(respCode.get(res, respCode.ERR_WRONG_CURRENCY));
                }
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
            if (!checkOffer || !serviceCode) {
                return res.error(respCode.get(res, respCode.ERR_INVALID_QR));
            }

            let serviceTarget = await Service.findOne({
                where: { code: serviceCode, status: constant.STATUS_INT.ACTIVE }, select: ['id', 'code', 'name']
            });
            if (!serviceTarget) {
                return res.error(respCode.get(res, respCode.SERVICE_UNAVAILABLE));
            }
            if (!user.owner || !user.owner.phone) {
                user.owner = {
                    id: user.id, name: user.name, code: user.code, phone: user.phone, client: client.code
                }
            }
            else {
                user.owner.client = client.code;
            }
            if (qr.meta && qr.meta.voucher && shopId && qr.service) {
                let checkVoucher = await Loyalty.verifyVoucher({ voucherCode: qr.meta.voucher, amount: amount, merchantId, shopId, serviceId: qr.service.id, customerId: qr.user.id });
                if (checkVoucher.err != respCode.CODESUCCESS) {
                    return res.error(checkVoucher);
                }

            }
            qr.service = serviceTarget;
            user.client = client.code;
            qr.shop = shop;
            qr = Object.assign({ account: user, params: req.body }, qr);
            let setPublicFields = Config.data.CONFIG_QRCODE && Config.data.CONFIG_QRCODE.subConfigs.RESPONSE_FIELD ? Config.data.CONFIG_QRCODE.subConfigs.RESPONSE_FIELD.value[qr.service.code].FIELD : [];
            if (!setPublicFields || setPublicFields.length == 0) {
                // return res.error(respCode.get(res, respCode.BAD_SYSTEM_CONFIG_INFO));
                return res.error(respCode.get(res, respCode.ERR_INVALID_QR));

            }

            let display = common.mappingDataFromObject(qr, JSON.parse(JSON.stringify(setPublicFields)));
            return res.ok({ data: display })

        } catch (err) {
            log.logFile('QRCodeController', 'checkQrDynamic', err.stack);
            return res.serverError();
        }


    },

    checkQrByCustomer: async (req, res) => {
        try {
            let { qrcode, deviceId, scanFor } = req.body;
            let { user, client } = req.info;
            user.client = client.code;
            let info = await QRCode.checkMethodQR({ qrcode, deviceId, user });
            if (info && info.err) {
                if (scanFor && scanFor === 'deeplink') {
                    return res.error(respCode.ERR_INVALID_DEEPLINK);
                }
                return res.error(info);
            }
            else {
                if(info.data?.status === constant.STATUS.CLOSED) return res.error(respCode.ERR_INVALID_RECEIVER);
                if (scanFor && scanFor == 'cashCollection') {
                    if (info.data.typeQR !== 'customer' || info.data.type !== 'corporate') {
                        return res.error(respCode.get(res, respCode.ERR_INVALID_QR));
                    }
                    req.body.userIds = [info.data.id]
                    CorpProductController.getCorpProd(req, res);
                } else {
                    info.data.params = req.body;
                    let setPublicFields = null;
                    if (info.method == constant.METHOD_QR.STATIC) {
                        let QR = info.data && info.data.typeQR ? info.data.typeQR.toUpperCase() : "";
                        if (info.data.type === 'corporate') QR = 'CORPORATE'
                        setPublicFields = JSON.parse(JSON.stringify(Config.data.CONFIG_QRCODE && Config.data.CONFIG_QRCODE.subConfigs.RESPONSE_FIELD && Config.data.CONFIG_QRCODE.subConfigs.RESPONSE_FIELD.value[QR] ? Config.data.CONFIG_QRCODE.subConfigs.RESPONSE_FIELD.value[QR].FIELD : ""));
                        if (!setPublicFields) {
                            // return res.error(respCode.get(res, respCode.BAD_SYSTEM_CONFIG_INFO));
                            // log.logFile('QRCodeController', 'checkQrByCustomer', respCode.BAD_SYSTEM_CONFIG_INFO);
                            return res.error(respCode.get(res, respCode.ERR_INVALID_QR));
                        }

                    } else {
                        let serviceCode = info.data.service ? info.data.service.code : ""
                        setPublicFields = serviceCode && Config.data.CONFIG_QRCODE && Config.data.CONFIG_QRCODE.subConfigs.RESPONSE_FIELD && Config.data.CONFIG_QRCODE.subConfigs.RESPONSE_FIELD.value[serviceCode] ? Config.data.CONFIG_QRCODE.subConfigs.RESPONSE_FIELD.value[serviceCode].FIELD : "";
                        if (!setPublicFields) {
                            // return res.error(respCode.get(res, respCode.BAD_SYSTEM_CONFIG_INFO));
                            return res.error(respCode.get(res, respCode.ERR_INVALID_QR));

                        }

                    }
                    info.data.status = info.data.status === 'init' ? 'processing' : info.data.status
                    let display = common.mappingDataFromObject(info.data, JSON.parse(JSON.stringify(setPublicFields)));

                    log.logFile(req.info.client?.code, 'checkQrByCustomer', 'SUCCESS', {
                        "reqId": req.id,
                        "type": req.info.client?.code,
                        "category": "operation",
                        "action": 'Check QR code',
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": `${req.info.client?.code}: Check QR code`,
                        "input": {
                            "headers": common.getHeadersLog(req),
                            "body": { ...req.body }
                        },
                        "output": {
                            'statusCode': 200,
                            'data': { ...display }
                        }
                    });


                    return res.ok({ data: display })
                }

            }

        } catch (err) {
            log.logFile('QRCodeController', 'checkQrDynamic', err.stack);
            return res.serverError();
        }
    },
    checkQrByPhone: async (req, res) => {
        try {
            let { client, phone, deviceId } = req.body;
            if (!client || !phone)
                return res.invalidParams();
            let userInfo = await sails.models[client].find({ phone: phone, status: "active" }).limit(1);
            if (!userInfo || !userInfo.length) {
                return res.error(respCode.get(res, respCode.RECEIVER_DOSE_NOT_EXIST));
            }
            req.body = { qrcode: userInfo[0].qrcode, deviceId };
            return self.checkQrByCustomer(req, res);
        } catch (error) {
            return res.serverError();
        }
    },

};

function pad(d) {
    return (d < 10) ? '0' + d.toString() : d.toString();
}
let getExpireTime = (serviceCode, config) => {
    let amount = config && config[serviceCode] ? config[serviceCode] : constant.QR_EXPIRY_TIME;
    let expiredAt = moment().add(amount, 'minutes').toDate();
    return expiredAt;


}
