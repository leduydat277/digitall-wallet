/**
 * OTP.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

const moment = require('moment');
const ObjectId = require('mongodb').ObjectId;

module.exports = {
    // triggerAction: ['history'],//history', => dont use anymore
    TYPE: {
        LOGIN: 'login',
        TRANSACTION: 'trans',
       


        //deprecated
        PAY: 'pay',//pay merchant
        CASH_IN_AGENT: 'cin_agent',
        CASH_OUT_AGENT: 'cout_agent',
        TRANSFER_BALANCE: 'transfer',
        TOPUP: 'topup',
        RESET_MPIN: 'reset_mpin',
        RESET_TPIN: 'reset_tpin',
        REGISTER: 'register',
        FORGOT_PASSWORD: 'forgot_pwd',
        BANK_CONFIGURATION: 'link_bank',
        UPDATE_KYC: 'update_kyc',
        CASH_OUT_ATM: 'cash_out_atm',
        WORKFLOW: 'workflow',
        SECURITY_QUESTION: 'security_question'

    },

    STATUS: {
        PENDING: 0,
        EXPIRED: -1,
        AUTHRIZED: 1
    },

    attributes: {
        value: { type: 'string', required: true },
        type: { type: 'string', isIn: ['login', 'trans', 'reset_mpin', 'reset_tpin', 'register', 'forgot_pwd', 'link_bank', 'update_kyc', 'cash_out_atm', 'workflow', 'security_question'], required: true },// change pass, create/change trans pass || transaction code, tpin/mpin
        phone: { type: 'string', required: true },
        citizenId: { type: 'string', required: false, defaultsTo: '' },
        client: { type: 'string', defaultsTo: '' },
        expired: { type: 'ref', required: true, columnType: 'datetime' },
        status: { type: 'number', defaultsTo: 0, columnType: 'integer' },//-1 expired, 0 pending, 1 authrized
        meta: { type: 'string', defaultsTo: '' },//login: phone, transaction: trsId, reset_pin: resetRefKey, linkbank: accountNo
        deviceId: { type: 'string', defaultsTo: '' },
        tryCount: { type: 'number', defaultsTo: 0 },
        user: { type: 'string', defaultsTo: '' },  // id of agent, merchant, customer, officer
        channel: { type: 'string', defaultsTo: 'mobile' }, // mobile, web , admin,intergation
        checksum: { type: 'string', required: true },
    },

    bootstrap: () => {

    },

    /**
     * @description using in usercontroler.register, usercontroler.loginWithPhone, usercontroler.requestUpdateFullKYC, usercontroler.login
     * @param opts
     * @returns {Promise<any>}
     */
    createOtp: (opts) => {
        return new Promise((resolve, reject) => {
            let { otp, type, phone, client, expired, meta, deviceId } = opts;
            if (!otp || !type || !phone || !client)
                return reject();

            let valueToCreate = {
                value: otp, type, deviceId,
                phone: phone, client: client.code, meta,
                expired: expired, channel: 'mobile', status: 0
            }
            valueToCreate.checksum = crypto.GenerateSignature({ input: OTP.getChecksumData(valueToCreate), key: configEnv.RSA_CHECKSUM_KEY })
            OTP.create(valueToCreate).then(otp => {
                resolve(otp);
            }, err => {
                reject(err);
            })
        })
    },

    /**
     * @description using in transaction
     * @param opts
     * @returns {Promise<null|*>}
     */
    createOtpAsync: async function (opts) {
        let { otp, type, phone, client, expired, meta, deviceId } = opts;
        console.log('otp', otp)
        if (!otp || !type || !phone)
            return null;

        let valueToCreate = {
            value: crypto.encrypt(otp), type, deviceId,
            phone: phone, client: client, meta,
            expired: expired || moment().add(Config.data.OTP_EXPIRY.value, 'minutes').add(Config.data.OTP_EXPIRY_DELAY.value || 30, 'seconds').toDate(),
            channel: 'mobile', status: 0
        }
        valueToCreate.checksum = crypto.GenerateSignature({ input: OTP.getChecksumData(valueToCreate), key: configEnv.RSA_CHECKSUM_KEY })
        let otpObj = await OTP.create(valueToCreate)

        return otpObj;
    },

    /**
     * @description using in user.verifyAction, usercontroler.pinVerifyOTP
     * @param opts
     * @returns {Promise<any>}
     */
    checkOTP: async (opts) => {
        let { phone, client, type, status, otp } = opts;
        try {
            otp = crypto.encrypt(otp);
            let rs = (await OTP.find({
                where: {
                    phone: phone,
                    client: client,
                    type: type,
                    status: status,
                    value: otp,
                },
                sort: 'id DESC'
            }).limit(1))[0]//.sort('id DESC');console.log('check OTP: ', rs)

            if (rs && OTP.isValidOTP(rs)) {
                if (moment().diff(moment(rs.expired), 'seconds') >= 0) {
                    rs.status = -1;
                    let upt = await OTP.updateOne({ id: rs.id }, { status: -1 });// await rs.save();
                    return false;
                } else {
                    rs.status = 1;
                    let upt = await OTP.updateOne({ id: rs.id }, { status: 1 }); //await rs.save();
                    return true;
                }
            }
            else {
                return false;
            }
        } catch (err) {
            log.logFile('OTP', 'checkOTP', err.message);
            return false;

        }
    },


    checkOTPV2: async (opts) => {
        let { phone, client, type, status, otp, deviceId, url, ip, user } = opts;
        try {
            otp = crypto.encrypt(otp);
            let rs = (await OTP.find({
                where: {
                    phone: phone,
                    client: client,
                    type: type,
                    status: status,
                    value: otp,
                    deviceId
                },
                sort: 'id DESC'
            }).limit(1))[0]//.sort('id DESC');console.log('check OTP: ', rs)
            if (rs && rs.id && OTP.isValidOTP(rs)) {
                if (moment().diff(moment(rs.expired), 'seconds') >= 0) {
                    rs.status = -1;
                    let upt = await OTP.updateOne({ id: rs.id }, { status: -1 });// await rs.save();

                    let authenFailureLogs = await AuthHistory.handleAuthorizationFailure({
                        phone, client: client, lockEvent: url, type: constant.AUTH_METHOD.OTP, deviceId, ip, createdBy: { phone, client }, user: user ? user.id : rs.user
                    })
                    return { ...respCode.ERR_EXPIRED_OTP, status: 1, authenFailureLogs: authenFailureLogs };
                } else {
                    rs.status = 1;
                    let upt = await OTP.updateOne({ id: rs.id }, { status: 1 }); //await rs.save();
                    pubsub.publish('RESET_PIN_OTP_FAILED', {
                        phone, client: client, lockEvent: url, type: constant.AUTH_METHOD.OTP, deviceId, ip, createdBy: { phone, client }, user: user ? user.id : rs.user
                    });
                    return { status: 0 };
                }
            }
            else {

                let authenFailureLogs = await AuthHistory.handleAuthorizationFailure({
                    phone, client: client, lockEvent: url, type: constant.AUTH_METHOD.OTP, deviceId, ip, createdBy: user ? user : { phone, client }, user: user ? user.id : ""
                })
                return { ...respCode.ERR_INVALID_OTP, status: 1, authenFailureLogs: authenFailureLogs };

            }
        } catch (err) {
            log.logFile('OTP', 'checkOTP', err.stack);
            return false;

        }
    },

    /**** For Merchant Portal
      * @author  Dev02
      * @function: checkOTPWithId (use check OTP with id )
      * @creator  : Dev02: init function (15/07/2020)
    
      **/
    checkOTPWithId: async (opts) => {
        let { client, type, otp, deviceId, otpId, channel, url, ip } = opts;
        try {
            otp = crypto.encryptAdvance(otp, configEnv.ENCRYPT_KEY);
            let rs = await OTP.findOne({ id: otpId });
            if (rs && rs.status == OTP.STATUS.PENDING && rs.type == type && rs.channel == channel && OTP.isValidOTP(rs)) {
                let tryCount = rs.tryCount + 1;
                if (rs.value == otp && rs.deviceId == deviceId) {
                    if (moment().diff(moment(rs.expired), 'seconds') >= 0) {
                        rs.status = OTP.STATUS.EXPIRED;
                        let upt = await OTP.updateOne({ id: rs.id }, { status: OTP.STATUS.EXPIRED, tryCount: tryCount });
                        return false;
                    } else {
                        let upt = await OTP.updateOne({ id: rs.id }, { status: OTP.STATUS.AUTHRIZED, tryCount: tryCount });
                        return upt;
                    }
                } else {
                    let max = Config.data.OTP_SETTING && Config.data.OTP_SETTING.subConfigs.TRY_COUNT_MAX ? Config.data.OTP_SETTING.subConfigs.TRY_COUNT_MAX.value : constant.OTP.TRY_COUNT_MAX
                    if (tryCount >= max) {
                        rs.status = OTP.STATUS.EXPIRED;
                    }
                    let upt = await OTP.updateOne({ id: rs.id }, { status: rs.status, tryCount: tryCount });
                    pubsub.publish('PIN_OTP_FAILED', {
                        phone: rs.phone, client: client, lockEvent: url, type: constant.AUTH_METHOD.OTP, deviceId, ip, createdBy: { id: rs.user, phone: rs.phone, client: rs.client }, user: rs.user
                    });
                    return false;
                }
            }
            else {
                return false;
            }
        } catch (err) {
            log.logFile('OTP', 'checkOTP', err.message);
            return false;

        }
    },

    /**
     * @description verify transaction otp
     * @param otp
     * @param transTrail
     * @returns {Promise<void>}
     * @constructor
     */

    // Dev01 edit 28/10 with input add variable for PIN, OTP securiy
    VerifyOTPAsync: async function (opts) {
        let { user, otp, transRefId, url, deviceId, ip } = opts;
        let otpObj = await OTP.find({ 'meta': transRefId, status: 0 }).limit(1).sort('id desc');
        otpObj = otpObj[0]
        if (!otp || !otpObj || crypto.decrypt(otpObj.value) !== otp || !OTP.isValidOTP(otpObj)) {

            let authenFailureLogs = await AuthHistory.handleAuthorizationFailure({
                user: user.id, phone: user.phone, client: user.client, lockEvent: url, type: constant.AUTH_METHOD.OTP, deviceId, ip, createdBy: { user, client: user.client }, transRefId
            })
            return { otp: otpObj, otpValue: otp, errorCode: 9073, errorMsg: 'Transaction OTP not match', status: 1, authenFailureLogs: authenFailureLogs };
        } else if (moment().diff(moment(otpObj.expired), 'seconds') > 0) {
            await OTP.update({ 'meta': transRefId, status: 0 }, { status: -1 });
            return { otp: otpObj, otpValue: otp, errorCode: 9076, errorMsg: 'Transaction OTP expired', status: 1 };
        } else {
            await OTP.update({ 'meta': transRefId, status: 0 }, { status: 1 });
            return { otp: otpObj, otpValue: otp, errorCode: 0, errorMsg: '', status: 0 };
        }
    },


    createOtpV2: (opts) => {
        return new Promise((resolve, reject) => {
            let { otp, type, phone, client, expired, meta, deviceId, ip, user, url, citizenId } = opts;
            // console.log('create otp: ' + JSON.stringify(opts));
            if (!otp || !type || !phone || !client)
                return reject("InValid Param");

            let valueToCreate = {
                value: otp, type, deviceId,
                phone: phone, client: client.code, meta,
                expired: expired, channel: 'mobile', status: 0,
                citizenId
            }
            valueToCreate.checksum = crypto.GenerateSignature({ input: OTP.getChecksumData(valueToCreate), key: configEnv.RSA_CHECKSUM_KEY })
            OTP.create(valueToCreate).then(otp => {
                // pubsub.publish('PIN_OTP_FAILED', {
                //     user, phone, client: client.code, lockEvent: url, type: constant.AUTH_METHOD.OTP, deviceId, ip, createdBy: { user, phone, client: client.code }
                // });
                resolve(otp);
            }, err => {
                reject(err);
            })
        })
    },

    RequestSOTP: async (opts) => {
        try {
            let { accountRefId, transRefId, transDate, transRefCode } = opts;
            if (!accountRefId || !transRefCode || !transRefId || !transDate)
                return respCode.INVALID_PARAMS;

            let result = await restApi.request(
                Config.data.BANK_CONFIGURATION.value +
                Config.data.BANK_CONFIGURATION.subConfigs.REQUEST_OTP_ENDPOINT.value,
                {},
                { accountRefId, transRefCode, transRefId, transDate: moment(transDate).format('YYYY-MM-DDTHH:MM:SS+UTC+7') }
            )
            result = result && result.data ? {
                errorCode: 0,
                status: 0,
                phone: result.data.mobileNo,
                pacCode: result.data.pacCode,
                expireDateTime: result.data.expireDateTime,
                errorMsg: result.errorMsg,
                detailMessage: result.message
            } : { errorCode: -1, errorMsg: 'Bad request' }
            return result;
        } catch (e) {
            log.logFile('OTP', 'requestSOTP', 'error', { stack: e.stack, message: e.message })
            return { errorCode: 500, errorMsg: 'Internal Server Error' };
        }
    },
    VerifySOTP: async (opts) => {
        try {
            let { accountRefId, transRefId, transDate, transRefCode, otp, pacCode, user, url, ip, deviceId } = opts;
            if (!accountRefId || !transRefCode || !transRefId || !transDate || !otp || !pacCode)
                return respCode.INVALID_PARAMS;

            let result = await restApi.request(
                Config.data.BANK_CONFIGURATION.value +
                Config.data.BANK_CONFIGURATION.subConfigs.VERIFY_OTP_ENDPOINT.value,
                {},
                { accountRefId, transRefCode, transRefId, transDate: moment(transDate).format('YYYY-MM-DDTHH:MM:SS+UTC+7'), otp, pacCode }
            )
            result = result && result.data ? {
                errorCode: 0,
                status: 0,
                otpToken: result.data.otpToken,
                errorMsg: result.errorMsg,
                detailMessage: result.message
            } : { errorCode: -1, status: 1 }
            if (result.status === 1) {
                let authenFailureLogs = await AuthHistory.handleAuthorizationFailure({
                    user: user.id, phone: user.phone, client: user.client, lockEvent: url, type: constant.AUTH_METHOD.OTP, deviceId, ip, createdBy: { user, client: user.client }, transRefId
                })
                result.authenFailureLogs = authenFailureLogs
            }
            if (result.status === 0) {
                pubsub.publish('RESET_PIN_OTP_FAILED', {
                    user: user.id, phone: user.phone, client: user.client, lockEvent: url, type: constant.AUTH_METHOD.OTP, deviceId, ip, createdBy: { user, client: user.client }, transRefId
                });
            }
            return result;
        } catch (e) {
            log.logFile('OTP', 'verifySOTP', 'error', { stack: e.stack, message: e.message })
            return { errorCode: 500, errorMsg: 'Cannot verify OTP', message: e.message, status: 1 };
        }
    },

    getChecksumData: (otp = {}) => {
        return (otp.user || '') + '-' +
            otp.phone + '-' +
            (otp.citizenId || '') + '-' +
            (otp.client || '') + '-' +
            otp.value + '-' +
            otp.type + '-' +
            otp.status + '-' +
            (otp.deviceId || '') + '-' +
            otp.channel + '-' +
            otp.expired.toISOString();
    },
    isValidOTP: (otp = {}) => {
        let checksum = crypto.GenerateSignature({ input: OTP.getChecksumData(otp), key: configEnv.RSA_CHECKSUM_KEY });
        return checksum == otp.checksum;
    },
    initChecksumForExisted: async () => {
        try {
            const limitRecord = 500;
            let skip = 0;

            while (true) {
                const otps = await OTP.find({ where: { or: [{ checksum: '' }, { checksum: null }] } }).skip(skip).limit(limitRecord);

                otps.forEach(otp => {
                    eventStream.publishEvent(eventStream.EVENT_TYPE.PARALLEL, {
                        className: 'otp',
                        funcName: 'initChecksum',
                        metadata: { otp: otp }
                    });
                })

                skip += otps.length;
                if (otps.length < limitRecord) break;
            }

            console.log('otp-initChecksumForExisted finished')
        } catch (e) { }
    },
    initChecksum: async (meta) => {
        try {
            let { otp } = meta;
            if (!otp) return;

            otp.expired = moment(otp.expired)
            let checksum = crypto.GenerateSignature({ input: OTP.getChecksumData(otp), key: configEnv.RSA_CHECKSUM_KEY });
            return await OTP.getDatastore().manager.collection(OTP.tableName).updateOne({ _id: ObjectId(otp.id) }, { $set: { checksum, updatedAt: new Date() } });
        } catch (e) {
            console.log('otp - initChecksum error ', e.message);
        }
    },
    generateOTP: async (opts) => {
        try {
            let { client, deviceId, expiredConfig, phone, otpType, citizenId } = opts
            if (!client || !deviceId || !expiredConfig || !phone || !otpType) return respCode.INVALID_PARAMS

            let expired = moment().add(Config.data.OTP_EXPIRY?.subConfigs[expiredConfig]?.value || 2, 'minutes').toDate()
            let otps = await auth.generateOtp();
            let otp = await OTP.createOtpV2({
                otp: crypto.encrypt(otps),
                type: OTP.TYPE[otpType] || 'Register', expired,
                deviceId: deviceId,
                phone: phone,
                client: { code: client },
                citizenId: citizenId
            });
            return { ...respCode.OK, data: { ...otp, otp: otps } }
        } catch (error) {
            log.logFile('OTP', 'generateOTP', 'ERROR', error.stack);
            return respCode.INTERNAL_SERVER_ERROR
        }
    }




}
