/**
 * UserController
 *
 * @description :: Server-side logic for managing users
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

const moment = require('moment');

const apm = require('../../apmHelper');
const mailController = require('./Core/MailController.js');
const lodash = require('lodash');


let self = module.exports = {
    // Dev01 edit 05/11 check with case wrong register
    checkPhone: async (req, res) => {
        try {
            let client = req.info.client.code;
            let { phone } = req.body;
            if (!phone)
                return res.invalidParams();

           
            let checkPhone = await auth.checkPhone(phone, client)
            if (!checkPhone) {
                return res.error(respCode.get(res, respCode.ERR_FORMAT_PHONE));
            }
          
            let authQuery = {
                or: [{
                    phone
                }, { code: phone }],
                client: req.info.client.code,
                status: { "!=": constant.STATUS.CLOSED }

            }

            
            let auths = await Auth.find(authQuery).limit(1);
            if (!auths || auths.length == 0) {
                return res.error(respCode.get(res, respCode.ERR_NOEXISTED_ACCOUNT));

            }
            else {
                let user = await sails.models[client].find({
                    id: auths[0].user,
                    status: [constant.STATUS.ACTIVE, constant.STATUS.INACTIVE, constant.STATUS.LOCKED]
                });
                if (!user) {
                    await Auth.delete({ id: auths[0].id });
                    return res.error(respCode.get(res, respCode.ERR_NOEXISTED_ACCOUNT));

                }
                else
      
                    return res.error(respCode.get(res, respCode.ERR_EXISTED_ACCOUNT));

            }
        } catch (err) {
            log.logFile('UserCtrl', 'checkPhone', err.message);

            return res.serverError();

        }


    },





    /**
     * Dev01
     * @param req
     * @param res
     * @returns {Promise<*>}
     */
    sendDeviceInfo_implementing: async (req, res) => {
        try {
            let { deviceId, deviceName, os, osVersion, appVersion, firebaseToken, lat, long, publicKey, requestKek } = req.body;
            let client = req.info.client.code;
            lat = lat ? Number(lat) : 0;
            long = long ? Number(long) : 0;
            if (!deviceId || !deviceName || !os || !osVersion || !appVersion || !client)
                return res.invalidParams();
            let device = null;
            try {
                device = await Device.updateOne({ where: { deviceId, client } },
                    { deviceName: deviceName, os, osVersion, appVersion, firebaseToken, lat, long, ip: req.ipSource || '' });
            } catch (e) {
                device = await Device.update({ where: { deviceId, client } },
                    { deviceName: deviceName, os, osVersion, appVersion, firebaseToken, lat, long, ip: req.ipSource || '' });
                device = device && device.length ? device[0] : null;
            }

            if (!device) {
                let opts = {
                    deviceId, deviceName,
                    os, osVersion, client,
                    appVersion, firebaseToken,
                    status: Device.STATUS.PENDING,
                    lat, long, ip: req.ipSource || ''
                }
                opts.checksum = crypto.GenerateSignature({ input: Device.getChecksumData(opts), key: configEnv.RSA_CHECKSUM_KEY });
                await Device.create(opts)
            }
            // get public key
            // let mobileEke = null;
            // if (requestKek) {
            //     const key = new NodeRSA({ b: 2048 });
            //     key.importKey(configEnv.RSA_PRIVATE_KEY, 'private');
            //     mobileEke = key.exportKey('public')
            // }

            // let awsKey = {
            //     bucketTemporary: Config.data.AMAZONE_S3.subConfigs.BUCKET_TMP.value,
            //     region: Config.data.AMAZONE_S3.subConfigs.AWS_REGION.value
            // }
            // if (publicKey) {
            //     let keyString = JSON.stringify({
            //         accessKeyTemp: Config.data.AMAZONE_S3.subConfigs.ACCESS_KEY_ID_TMP.value,
            //         secretKeyTemp: Config.data.AMAZONE_S3.subConfigs.SECRET_ACCESS_KEY_TMP.value,
            //     })
            //     awsKey.credentials = crypto.publicEncrypt(keyString, publicKey, 'RSA_PKCS1_PADDING')
            // }

            return res.ok({
                data: req.info.currentVersion,
                // awsKey: publicKey ? awsKey : {},
                // rsaPublicKey: requestKek ? mobileEke : ''
            })
        } catch (err) {
            console.log('err ', err)
            res.serverError()
        }
    },
    sendDeviceInfo_implementing2: async (req, res) => {
        return self.sendDeviceInfo_implementing(req, res);

    },
    // For corporate user login to app
    corporateUserSendDeviceInfo: (req, res) => {
        return self.sendDeviceInfo_implementing(req, res);
    },

    /**** For Mobile
         * @author  Dev02
         * @function: register
         * @creator  : Dev02: init function


      */
    register: async (req, res) => {
        let { phone, deviceId } = req.body;
        let client = req.info.client;

        try {
  

            let user = await sails.models[client.code].findOne({ phone, status: [sails.models[client.code].STATUS.ACTIVE, sails.models[client.code].STATUS.INACTIVE, sails.models[client.code].STATUS.LOCKED] });
            if (!user) {
  
                let otps = await auth.generateOtp();
                let otp = await OTP.createOtpV2({
                    url: req.url,
                    deviceId,
                    ip: req.ipSource,
                    otp: crypto.encrypt(otps),
                    type: OTP.TYPE.REGISTER, phone,
                    client: client,
                    expired: moment().add(Config.data.OTP_EXPIRY.subConfigs.OTP_LOGIN_EXPIRY.value, 'minutes').toDate()
                });
                if (otp) {

                    SMS.sendSmsToPhone({ tmpCode: constant.TEMPLATE_IDS.OTP_VERIFY_LOGIN, data: { value: otps, expiredAt: otp?.expired }, cliTags: [client.code], usrTags: { user: { phone: phone, client: client.code } } });
                    res.ok({ otp: true });
                }
                else {
                    log.logFile('UserCtrl', 'register', '  create OTP null', otp);
                    res.serverError();
                }
   
            }
            else {
                return res.error(respCode.get(res, respCode.ERR_EXISTED_ACCOUNT));
            }

        } catch (err) {
            log.logFile('UserCtrl', 'register', 'error', err.message);
            return res.serverError();

        }

    },


    /**** For Mobile
    * @author  Dev02
    * @function: registerVerifyOTP
    * @creator  : Dev02: init function


 */
    registerVerifyOTP: async (req, res) => {
        let { phone, otp, deviceId } = req.body;
        let client = req.info.client;
        try {
            if (!phone || !otp || !deviceId)
                return res.invalidParams();
            let checkPhone = await auth.checkPhone(phone, client.code)
            if (!checkPhone) {
                return res.error(respCode.get(res, respCode.ERR_FORMAT_PHONE));
            }


            let check = await OTP.checkOTPV2({ phone, client: client.code, otp, type: OTP.TYPE.REGISTER, status: 0, deviceId, url: req.url, ip: req.ipSource });
            if (check.status === 0) {
                let user = await Customer.createCustomer({ phone, code: common.createCodeMixData(phone, constant.CLIENT.CUSTOMER) });

                if (user) {
                    let del = await User.destroyToken({ user: user.id, client: client.code });
                    let tokenInfo = await User.createToken({ user: user.id, client: client.code, status: Token.STATUS.TEMP, deviceId: deviceId, ip: req.ipSource });
                    res.ok(Object.assign(tokenInfo));//client check status to create password or login with password
                    user.client = client.code;

                }
                else {
                    log.logFile('UserController', 'registerVerifyOTP', 'FAIL Create Customer !!!');
                    return res.serverError();
                }
            }
            else {
                return res.error({ message: check.message, err: check.err, authenFailureLogs: check.authenFailureLogs });

            }
        } catch (err) {
            log.logFile('UserController', 'registerVerifyOTP', err.stack);
            return res.serverError();

        }
    },

    registerVerifyOTPV2: async (req, res) => {
        let { phone, otp, deviceId } = req.body;
        let client = req.info.client;
        try {
            if (!phone || !otp || !deviceId)
                return res.invalidParams();
            let checkPhone = await auth.checkPhone(phone, client.code)
            if (!checkPhone) {
                return res.error(respCode.get(res, respCode.ERR_FORMAT_PHONE));
            }

            let check = await OTP.checkOTPV2({ phone, client: client.code, otp, type: OTP.TYPE.REGISTER, status: 0, deviceId, url: req.url, ip: req.ipSource });
            if (check.status === 0) {
                let user = await Customer.createCustomer({ phone, code: common.createCodeMixData(phone, constant.CLIENT.CUSTOMER) });

                if (user) {
                    let del = await User.destroyToken({ user: user.id, client: client.code });
                    let tokenInfo = await User.createToken({ user: user.id, client: client.code, status: Token.STATUS.TEMP, deviceId: deviceId, ip: req.ipSource });

                    let config = loadSecurityQuestionConfig();
                    let sqlist = await SecurityQuestion.find({ where: { status: constant.STATUS.ACTIVE, isDeleted: false }, select: ['question'], limit: config.questionCount }).sort('id desc');

                    res.ok(Object.assign(tokenInfo, { sqlist, sqConfig: config }));//client check status to create password or login with password

                } else {
                    log.logFile('UserController', 'registerVerifyOTP', 'FAIL Create Customer !!!');
                    return res.serverError();
                }
            }
            else {
                return res.error({ message: check.message, err: check.err, authenFailureLogs: check.authenFailureLogs });

            }
        } catch (err) {
            log.logFile('UserController', 'registerVerifyOTP', err.stack);
            return res.serverError();

        }
    },

    /**** For Mobile
    * @author  Dev02
    * @function: registerInfo
    * @creator  : Dev02: init function
    * @editor1 :Dev02 remove required for firebasetoken (19/12/2019)
    * @editor2 :Dev02 add validate common password 06/03/2020)



 */
 

    // 06-04-2023. To remove google mlkit detection, wink
    registerInfoV3: async (req, res) => {
        try {
            let {
                phone, deviceId, firebaseToken, mpin, name, gender, birth, referCode, address, kycType, nric, passportInfo,
            } = req.body;
            let { user, client } = req.info;

            gender = validateData.validateGender(gender);
            name = validateData.validateStringName(name, 'uppercase');
            let checkBirth = await validateData.validateBirth(req.body);
            if (checkBirth.status) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_BIRTH));
            } else {
                birth = checkBirth.data;
            }
            if (!phone || phone != user.phone || !deviceId || !mpin || !gender || !name || !birth || !address || !kycType || !nric) {
                return res.invalidParams();
            }
            let validateUniqueKYC = await validateData.validateUniqueKYC(kycType, constant.CLIENT.CUSTOMER, { nric: nric, oldNric: nric.oldNric, passport: passportInfo }, { id: "", type: 'retail' });
            if (!validateUniqueKYC.status) {
                return res.error(respCode.get(res, respCode.ERR_EXISTED_KYC));
            }
            let checkPhone = await auth.checkPhone(phone, client.code)
            if (!checkPhone) {
                return res.error(respCode.get(res, respCode.ERR_FORMAT_PHONE));
            }
            if (auth.commonPassword(mpin, client)) {
                return res.error(respCode.get(res, respCode.ERR_COMMON_PASSWORD));
            }
            if (!auth.checkPasswordStrength_v1(mpin, client)) {
                return res.error(respCode.get(res, respCode.ERR_FORMAT_PASSWORD));
            }
            let users = await sails.models[client.code].findOne({ id: user.id });
            if (users && users.status == constant.STATUS.INIT) {
                let crt = await User.createPasswordV2({ user: users, client: client.code, password: mpin });
                if (crt.err == respCode.OK.err) {
                    let objectOffer = await OfferFactory.findOfferUser(users, client.code);
                    if (!objectOffer) {
                        log.logFile('UserCtrl', 'registerInfo', 'Not found offer');
                        return res.serverError();
                    }
                    let updated = await sails.models[client.code].updateOne({ phone, status: 'init' }, {
                        regAt: new Date(),
                        deviceId: deviceId,
                        firebaseToken: firebaseToken || user.firebaseToken,
                        name: name,
                        birth: birth,
                        gender: gender,
                        kycType: kycType,
                        address: address,
                        nric: nric,
                        passportInfo: passportInfo,
                        status: sails.models[client.code].STATUS.ACTIVE || 'active',
                        referCode: referCode ? referCode : '',
                        offer: objectOffer.id
                    });
                    let result = await self.automaticallyUpdateKycV2(req.body, updated, client);
                    if (result.err !== 200) {
                        await Auth.destroyOne({ user: users.id })
                        await sails.models[client.code].updateOne({ id: updated.id }).set({ ...users, status: 'init' })
                        return res.error(result);
                    }

                    await Pocket.createPrimaryPocket(updated, 'customer');
                    await CustomerStatistic.handleCustomerCreated(updated);
                    await User.destroyToken({ user: user.id, client: client.code });
                    let tokenInfo = await User.createToken({ user: user.id, client: client.code, deviceId, ip: req.ipSource });
                    let deviceUpdated = await Device.update({ deviceId, client: client.code }, {
                        user: {
                            id: user.id, code: user.code, phone: user.phone, name: user.name, client: client.code
                        },
                        status: Device.STATUS.ACTIVE,
                        state: Device.STATE.AUTHORIZED, stateChangedAt: new Date(),
                        firebaseToken, lastOnlineAt: new Date()
                    });
                    for (const d of deviceUpdated) {
                        let checksum = crypto.GenerateSignature({ input: Device.getChecksumData(d), key: configEnv.RSA_CHECKSUM_KEY });
                        await Device.updateOne({ id: d.id }).set({ checksum })
                    }
                    await Customer.createMarketingContact(updated);
                    pubsub.publish(`${client.code.toUpperCase()}_CREATED`, { user: updated });
                    log.logFile(client.code, 'registerInfo v3', 'SUCCESS', {
                        "reqId": req.id,
                        "type": client.code,
                        "category": "registration",
                        "action": 'registerInfo',
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: { ...updated }, client: client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": client.code + ' Subscriber finish registration v3',
                        "input": {
                            "headers": {
                                'clientip': req.headers.clientip,
                                'ipSource': req.ipSource,
                                'accept-language': req.headers['accept-language'],
                                'content-length': req.headers['content-length'],
                                'country': req.headers['cloudfront-viewer-country'] || undefined,
                                'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                            },
                            "body": { ...req.body, }
                        },
                        "output": {
                            'statusCode': 200,
                            'data': { deviceId, client: client.code }
                        }
                    });
                    res.ok(Object.assign({ profile: common.filterPublicFields(client.code, updated) }, tokenInfo));//client check status to create password or login with password
                }
                else {
                    return res.error(crt);
                }
            }
            else {
                log.logFile('UserCtrl', 'registerInfo', 'sails.models[client.code].find not found user');
                return res.serverError();
            }
        } catch (err) {
            log.logFile('UserCtrl', 'registerInfo', err.stack);
            return res.serverError();

        }
    },

    registerInfoV4: async (req, res) => {
        try {
            let {
                phone, deviceId, firebaseToken, mpin, name, gender, birth, referCode, address, kycType, nric, nricImages, passportInfo, electoral,
                portrait, portraitLeft, portraitRight, securityQuestions, country, province, district, township, isResident, email } = req.body;
            let { user, client } = req.info;
       
            gender = validateData.validateGender(gender);
            name = validateData.validateStringName(name, 'uppercase');
            let checkBirth = await validateData.validateBirth(req.body);
            if (checkBirth.status) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_BIRTH));
            } else {
                birth = checkBirth.data;
            }
            let sqConfig = loadSecurityQuestionConfig()
            try {
                securityQuestions = typeof securityQuestions === 'string' ? JSON.parse(securityQuestions) : securityQuestions
            }
            catch (err) {
                securityQuestions = []
            }
            if (!phone || phone != user.phone || !deviceId || !mpin || !gender || !name || !birth || !address || !kycType || (!nric && !electoral) || securityQuestions.length != sqConfig.mustFill || !country || !province || !district || !township) {
                return res.invalidParams();
            }
            let countryData = await Country.findOne({ where: { code: country }, select: ['code', 'name'] })
            let provinceData = await Province.findOne({ where: { code: province, country }, select: Province.PUBLIC_FIELDS });
            let districtData = await District.findOne({ where: { code: district, province }, select: District.PUBLIC_FIELDS });
            let townshipData = await Township.findOne({ where: { code: township, district }, select: Township.PUBLIC_FIELDS });
            if (!countryData || !provinceData || !districtData || !townshipData) {
                return res.invalidParams();
            }
            let validateUniqueKYC = await validateData.validateUniqueKYC(kycType, constant.CLIENT.CUSTOMER, { nric: nric, oldNric: nric.oldNric, passport: passportInfo, electoral: electoral }, { id: "", type: 'retail' });
            if (!validateUniqueKYC.status) {
                return res.error(respCode.get(res, respCode.ERR_EXISTED_KYC));
            }
            let checkPhone = await auth.checkPhone(phone, client.code)
            if (!checkPhone) {
                return res.error(respCode.get(res, respCode.ERR_FORMAT_PHONE));
            }
            if (auth.commonPassword(mpin, client)) {
                return res.error(respCode.get(res, respCode.ERR_COMMON_PASSWORD));
            }
            // let check = !auth.checkPasswordStrength_v1(mpin, client);
            if (!auth.checkPasswordStrength_v1(mpin, client)) {
                return res.error(respCode.get(res, respCode.ERR_FORMAT_PASSWORD));
            }
            let users = await sails.models[client.code].findOne({ id: user.id });
            if (users && users.status == constant.STATUS.INIT) {
                let crt = await User.createPasswordV2({ user: users, client: client.code, password: mpin });
                if (crt.err == respCode.OK.err) {
                    let objectOffer = await OfferFactory.findOfferUser(users, client.code);
                    if (!objectOffer) {
                        log.logFile('UserCtrl', 'registerInfo', 'Not found offer');
                        return res.serverError();
                    }
                    let updated = await sails.models[client.code].updateOne({ phone, status: 'init' }, {
                        regAt: new Date(),
                        deviceId: deviceId,
                        firebaseToken: firebaseToken || user.firebaseToken,
                        name: name,
                        birth: birth,
                        gender: gender,
                        kycType: kycType,
                        address: address,
                        nric: nric || {},
                        electoral: electoral || {},
                        passportInfo: passportInfo,
                        status: sails.models[client.code].STATUS.ACTIVE || 'active',
                        referCode: referCode ? referCode : '',
                        offer: objectOffer.id,
                        country: countryData,
                        province: provinceData,
                        district: districtData,
                        township: townshipData,
                        isResident: isResident,
                        email: email
                    });
                    let result = await self.automaticallyUpdateKycV2(req.body, updated, client);
                    if (result.err !== 200) {
                        await Auth.destroyOne({ user: users.id })
                        await sails.models[client.code].updateOne({ id: updated.id }).set({ ...users, status: 'init' })
                        return res.error(result);
                    }
                    let valueToSet = { securityQuestion: {}, changedSecurityQuestionAt: new Date() };
                    for (let sq of securityQuestions) {
                        let questionId = sq.id;
                        valueToSet.securityQuestion[questionId] = SecurityQuestion.encryptSecurityQuestion(sq.answer);
                    }
                    //update to auth
                    valueToSet.checksum = crypto.GenerateSignature({ input: Auth.getChecksumData({ ...crt.auth, ...valueToSet }), key: configEnv.RSA_CHECKSUM_KEY })
                    await Auth.updateOne({ user: users.id, client: client.code }, valueToSet);

                    await Pocket.createPrimaryPocket(updated, 'customer');
                    await CustomerStatistic.handleCustomerCreated(updated);
                    await User.destroyToken({ user: user.id, client: client.code });
                    let tokenInfo = await User.createToken({ user: user.id, client: client.code, deviceId, ip: req.ipSource });
                    let authorizedDevice = await Device.update({ deviceId, client: client.code }, {
                        user: {
                            id: user.id, code: user.code, phone: user.phone, name: user.name, client: client.code
                        },
                        status: Device.STATUS.ACTIVE,
                        state: Device.STATE.AUTHORIZED, stateChangedAt: new Date(),
                        firebaseToken, lastOnlineAt: new Date()
                    });
                    let checksum = crypto.GenerateSignature({ input: Device.getChecksumData(authorizedDevice[0]), key: configEnv.RSA_CHECKSUM_KEY });
                    await Device.updateOne({ id: authorizedDevice[0].id }).set({ checksum });

                    pubsub.publish(`${client.code.toUpperCase()}_CREATED`, { user: updated });

                    log.logFile(client.code, 'registerInfov4', 'SUCCESS', {
                        "reqId": req.id,
                        "type": client.code,
                        "category": "registration",
                        "action": 'registerInfo',
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: { ...updated }, client: client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": client.code + ' Subscriber finish registration v4',
                        "input": {
                            "headers": {
                                'clientip': req.headers.clientip,
                                'ipSource': req.ipSource,
                                'accept-language': req.headers['accept-language'],
                                'content-length': req.headers['content-length'],
                                'country': req.headers['cloudfront-viewer-country'] || undefined,
                                'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                            },
                            "body": { ...req.body, }
                        },
                        "output": {
                            'statusCode': 200,
                            'data': { deviceId, client: client.code }
                        }
                    });

                    res.ok(Object.assign({ profile: common.filterPublicFields(client.code, updated) }, tokenInfo));//client check status to create password or login with password
                }
                else {
                    return res.error(crt);
                }
            }
            else {
                log.logFile('UserCtrl', 'registerInfo', 'sails.models[client.code].find not found user');
                return res.serverError();
            }
        } catch (err) {
            log.logFile('UserCtrl', 'registerInfo', err.stack);
            return res.serverError();

        }
    },

    /**
     * Add passcode registration process, remove security question
     * 2023-12-11
     *  Transaction-signing function
     *  2025-03-06
     */
    registerInfoV5: async (req, res) => {
        try {
            let {
                phone, deviceId, firebaseToken, mpin, name, gender, birth, referCode, address, kycType, nric, passportInfo } = req.body;
            let { user, client } = req.info;
          
            gender = validateData.validateGender(gender);
            name = validateData.validateStringName(name, 'uppercase');
            let checkBirth = await validateData.validateBirth(req.body);
            if (checkBirth.status) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_BIRTH));
            } else {
                birth = checkBirth.data;
            }
            
            if (!phone || phone != user.phone || !deviceId || !mpin || !gender || !name || !birth || !address || !kycType || !nric) {
                return res.invalidParams();
            }
            let validateUniqueKYC = await validateData.validateUniqueKYC(kycType, constant.CLIENT.CUSTOMER, { nric: nric, oldNric: nric.oldNric, passport: passportInfo }, { id: "", type: 'retail' });
            if (!validateUniqueKYC) {
                return res.error(respCode.get(res, respCode.ERR_EXISTED_KYC));
            }
            let checkPhone = await auth.checkPhone(phone, client.code)
            if (!checkPhone) {
                return res.error(respCode.get(res, respCode.ERR_FORMAT_PHONE));
            }
            if (auth.commonPassword(mpin, client)) {
                return res.error(respCode.get(res, respCode.ERR_COMMON_PASSWORD));
            }
            
            if (!auth.checkPasswordStrength_v1(mpin, client)) {
                return res.error(respCode.get(res, respCode.ERR_FORMAT_PASSWORD));
            }
            let users = await sails.models[client.code].findOne({ id: user.id });
            if (users && users.status == constant.STATUS.INIT) {
                let crt = await User.createPasswordV2({ user: users, client: client.code, password: mpin });
                if (crt.err == respCode.OK.err) {
                    let objectOffer = await OfferFactory.findOfferUser(users, client.code);
                    if (!objectOffer) {
                        log.logFile('UserCtrl', 'registerInfo', 'Not found offer');
                        return res.serverError();
                    }
                    let updated = await sails.models[client.code].updateOne({ phone, status: 'init' }, {
                        regAt: new Date(),
                        deviceId: deviceId,
                        firebaseToken: firebaseToken || user.firebaseToken,
                        name: name,
                        birth: birth,
                        gender: gender,
                        kycType: kycType,
                        address: address,
                        nric: nric,
                        passportInfo: passportInfo,
                        status: sails.models[client.code].STATUS.ACTIVE || 'active',
                        referCode: referCode ? referCode : '',
                        offer: objectOffer.id
                    });
                    let result = await self.automaticallyUpdateKycV2(req.body, updated, client);
                    if (result.err !== 200) {
                        await Auth.destroyOne({ user: users.id })
                        await sails.models[client.code].updateOne({ id: updated.id }).set({ ...users, status: 'init' })
                        return res.error(result);
                    }
                    let valueToSet = { securityQuestion: {}, changedSecurityQuestionAt: new Date() };
         
                    valueToSet.checksum = crypto.GenerateSignature({ input: Auth.getChecksumData({ ...crt.auth, ...valueToSet }), key: configEnv.RSA_CHECKSUM_KEY })
                    await Auth.updateOne({ user: users.id, client: client.code }, valueToSet);

                    await Pocket.createPrimaryPocket(updated, 'customer');
                    await CustomerStatistic.handleCustomerCreated(updated);
                    await User.destroyToken({ user: user.id, client: client.code });
                    let tokenInfo = await User.createToken({ user: user.id, client: client.code, deviceId, ip: req.ipSource, status: Token.STATUS.TEMP });
                    let authorizedDevice = await Device.update({ deviceId, client: client.code }, {
                        user: {
                            id: user.id, code: user.code, phone: user.phone, name: user.name, client: client.code
                        },
                        status: Device.STATUS.ACTIVE,
                        state: Device.STATE.AUTHORIZED, stateChangedAt: new Date(),
                        firebaseToken, lastOnlineAt: new Date()
                    });
                    let checksum = crypto.GenerateSignature({ input: Device.getChecksumData(authorizedDevice[0]), key: configEnv.RSA_CHECKSUM_KEY });
                    await Device.updateOne({ id: authorizedDevice[0].id }).set({ checksum });

                    pubsub.publish(`${client.code.toUpperCase()}_CREATED`, { user: updated });

                    res.ok(Object.assign({ profile: common.filterPublicFields(client.code, updated) }, tokenInfo));//client check status to create password or login with password
                }
                else {
                    return res.error(crt);
                }
            }
            else {
                log.logFile('UserCtrl', 'registerInfo', 'sails.models[client.code].find not found user');
                return res.serverError();
            }
        } catch (err) {
            log.logFile('UserCtrl', 'registerInfo', err.stack);
            return res.serverError();

        }
    },


    /***
     * For Mobile => for only merchant since 1D1A feature
    */
    loginVerifyOTP: async (req, res) => {
        let { phone, otp, deviceId, firebaseToken } = req.body;
        let { client, user } = req.info;
        if (!phone || !otp)
            return res.invalidParams();
        try {
            let checkPhone = await auth.checkPhone(phone, client.code)
            if (!checkPhone) {
                return res.error(respCode.get(res, respCode.ERR_FORMAT_PHONE));
            }

            let user = await sails.models[client.code].findOne({ phone, status: constant.STATUS.ACTIVE }).select(["id", 'phone', 'name']);
            if (!user) {
                return res.error(respCode.get(res, respCode.ERR_INVALID_ACCOUNT));
            }
            user.client = client.code;
            let check = await OTP.checkOTPV2({ phone, client: client.code, otp, type: OTP.TYPE.LOGIN, status: 0, deviceId, url: req.url, ip: req.ipSource, user });
            if (check.status === 0) {

                await Token.update({ user: user.id, client: client.code, deviceId }, { expiredAt: new Date() })
                let tokenInfo = await User.createToken({ user: user.id, client: client.code, deviceId, ip: req.ipSource });
                let needToChangePassword = await checkChangePassword(user.id, client.code);


                let pendingDevice = await Device.find({ deviceId, 'user.id': user.id, status: 'pending' }).limit(1).sort('id desc').meta({ enableExperimentalDeepTargets: true });
                if (pendingDevice.length == 0)
                    return res.error(respCode.get(res, respCode.ERR_NOT_EXITS_DEVICE));

                pendingDevice = pendingDevice[0]
                let opts = {
                    user: {
                        id: user.id, code: user.code, phone: user.phone, name: user.name, client: client.code
                    },
                    ip: req.ipSource,
                    status: Device.STATUS.ACTIVE,
                    state: Device.STATE.AUTHORIZED, stateChangedAt: new Date(),
                    firebaseToken, lastOnlineAt: new Date(),
                    os: pendingDevice.os
                }
                opts.checksum = crypto.GenerateSignature({ input: Device.getChecksumData({ ...opts, deviceId, client: client.code }), key: configEnv.RSA_CHECKSUM_KEY });
                let uptDevice = await Device.update({ deviceId, client: client.code }, opts);

                //for merchant authorized device dont need to approve, just update
                // await Device.update({ deviceId: { '!=': deviceId }, client: client.code, 'user.id': user.id }, {
                //     state: Device.STATE.UNAUTHORIZED, stateChangedAt: new Date(),
                // });
                user.deviceId = deviceId;
                pubsub.publish('DELETE_OTHER_USER', { user: user ? user : "" });
                pubsub.publish('LOGIN_SUCCESS_NEW_DEVICE', { device: uptDevice[0], action: req.path, user });

                log.logFile(client.code, 'loginVerifyOTP', 'SUCCESS', {
                    "reqId": req.id,
                    "type": client.code,
                    "category": "authentication",
                    "action": 'loginVerifyOTP',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: { ...user }, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": client.code + ' login with OTP',
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': { profile: common.filterPublicFields(client.code, user), ...tokenInfo }
                    }
                });

                res.ok(Object.assign({ profile: common.filterPublicFields(client.code, user) }, tokenInfo, { needToChangePassword }));//client check status to create password or login with password

            }
            else {
                pubsub.publish('LOGIN_FAILED_NEW_DEVICE', { deviceId, action: req.path, user });
                return res.error({ message: check.message, err: check.err, authenFailureLogs: check.authenFailureLogs });

            }
        } catch (err) {
            log.logFile('UserCtrl', 'loginVerifyOTP', err.stack);
            return res.serverError();

        }

        // }, err => {
        //     return res.error(respCode.get(res, respCode.ERR_INVALID_OTP));

        // })
    },

    /***
     * For Mobile => for customer, corporate since 1D1A feature
     */
    loginVerifyOTPV2: async (req, res) => {
        let { phone, otp, deviceId, firebaseToken, device } = req.body;
        let { client } = req.info;
        if (!phone || !otp)
            return res.invalidParams();
        try {
            let checkPhone = await auth.checkPhone(phone, client.code)
            if (!checkPhone) {
                return res.error(respCode.get(res, respCode.ERR_FORMAT_PHONE));
            }
            
            let user = await sails.models[client.code].findOne({ phone, status: constant.STATUS.ACTIVE }).select(["id", 'phone', 'name']);
            if (!user) {
                return res.error(respCode.get(res, respCode.ERR_INVALID_ACCOUNT));
            }

            user.client = client.code;
            let check = await OTP.checkOTPV2({ phone, client: client.code, otp, type: OTP.TYPE.LOGIN, status: 0, deviceId, url: req.url, ip: req.ipSource, user });
            if (check.status === 0) {
                let valueUpdate = {
                    user: {
                        id: user.id, code: user.code, phone: user.phone, name: user.name, client: client.code
                    },
                    ip: req.ipSource,
                    status: Device.STATUS.ACTIVE,
                    firebaseToken, lastOnlineAt: new Date(),
                    os: device?.os,
                    stateChangedAt: device?.stateChangedAt
                }
                valueUpdate.checksum = crypto.GenerateSignature({ input: Device.getChecksumData({ ...valueUpdate, deviceId, client: client.code }), key: configEnv.RSA_CHECKSUM_KEY });
                let uptDevice = await Device.update({ deviceId, client: client.code }, valueUpdate);

                let authorizedDevice = await checkAuthorizedDevice(user.id, client.code, uptDevice[0]);
                if (authorizedDevice) {
                    //case user already have authorized device login to new device
                    //make request login and send to authoried device
                    //return need to wait for approval
                    await loginToNewDeviceAndNeedApproval(req, user, client, uptDevice[0], authorizedDevice);
                    log.logFile(client.code, 'login new device v2', 'Not Authorized Device', {
                        "reqId": req.id,
                        "type": client.code,
                        "category": "authentication",
                        "action": 'Login Verify OTPV2',
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: { ...user }, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": client.code + ' login verify otp and wait for approval',
                        "input": {
                            "headers": {
                                'clientip': req.headers.clientip,
                                'ipSource': req.ipSource,
                                'accept-language': req.headers['accept-language'],
                                'content-length': req.headers['content-length'],
                                'country': req.headers['cloudfront-viewer-country'] || undefined,
                                'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                            },
                            "body": { ...req.body, }
                        },
                        "output": {
                            'statusCode': 200,
                            'data': { waitForApproval: true, authorizedDevice }
                        }
                    });
                    return res.ok({ waitForApproval: true });
                }

                // check if need to change password
                let needToChangePassword = await checkChangePassword(user.id, client.code);
                //case onboarded user, existed user login => authorized device is set in checkAuthorizedDevice
                //generate token and return
                let tokenInfo = await loginSuccessAndReturnToken(req, user, client, uptDevice[0], false, needToChangePassword);

                if (needToChangePassword) {
                    log.logFile(client.code, 'login new device v2', 'SUCCESS', {
                        "reqId": req.id,
                        "type": client.code,
                        "category": "authentication",
                        "action": 'Login Verify OTPV2',
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: { ...user }, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": client.code + ' login verify otp and need to change password',
                        "input": {
                            "headers": {
                                'clientip': req.headers.clientip,
                                'ipSource': req.ipSource,
                                'accept-language': req.headers['accept-language'],
                                'content-length': req.headers['content-length'],
                                'country': req.headers['cloudfront-viewer-country'] || undefined,
                                'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                            },
                            "body": { ...req.body, }
                        },
                        "output": {
                            'statusCode': 200,
                            'data': { needToChangePassword, ...tokenInfo }
                        }
                    });
                    return res.ok({ needToChangePassword, ...tokenInfo })
                }

                //check sq
                let hasUpdatedSQ = await checkSecurityQuestion(user.id, client.code);
                let data = {};
                if (!hasUpdatedSQ) {
                    //find list sq
                    //generate temp token
                    //return list sq + temp token
                    data = await askUserUpdateSecurityQuestion(req, user, client, uptDevice[0]);

                    log.logFile(client.code, 'login new device v2', 'Missing Security Question', {
                        "reqId": req.id,
                        "type": client.code,
                        "category": "authentication",
                        "action": 'Login Verify OTPV2',
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: { ...user }, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": client.code + ' login verify otp v2 and ask user update security question',
                        "input": {
                            "headers": {
                                'clientip': req.headers.clientip,
                                'ipSource': req.ipSource,
                                'accept-language': req.headers['accept-language'],
                                'content-length': req.headers['content-length'],
                                'country': req.headers['cloudfront-viewer-country'] || undefined,
                                'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                            },
                            "body": { ...req.body, }
                        },
                        "output": {
                            'statusCode': 200,
                            'data': { needToUpdateSQ: true, ...data }
                        }
                    });

                    return res.ok({ needToUpdateSQ: true, ...data });
                }

                log.logFile(client.code, 'login new device v2', 'SUCCESS', {
                    "reqId": req.id,
                    "type": client.code,
                    "category": "authentication",
                    "action": 'Login Verify OTPV2',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: { ...user }, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": client.code + ' login verify otp',
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': tokenInfo
                    }
                });

                res.ok(Object.assign({ profile: common.filterPublicFields(client.code, user) }, tokenInfo));
            }
            else {
                pubsub.publish('LOGIN_FAILED_NEW_DEVICE', { deviceId, action: req.path, user });
                return res.error({ message: check.message, err: check.err, authenFailureLogs: check.authenFailureLogs });

            }
        } catch (err) {
            log.logFile('UserCtrl', 'loginVerifyOTP', err.stack);
            return res.serverError();

        }

    },

    /***
     * For Mobile => for customer, corporate since 1D1A feature
     * Add passcode registration process
     * 2023-12-11
     * Transaction-signing function
     *  2025-03-06
     */
    loginVerifyOTPV3: async (req, res) => {
        let { phone, otp, deviceId, firebaseToken } = req.body;
        let { client } = req.info;
        if (!phone || !otp)
            return res.invalidParams();
        try {
            let checkPhone = await auth.checkPhone(phone, client.code)
            if (!checkPhone) {
                return res.error(respCode.get(res, respCode.ERR_FORMAT_PHONE));
            }
          
            let user = await sails.models[client.code].findOne({ phone, status: constant.STATUS.ACTIVE }).select(["id", 'phone', 'name']);
            if (!user) {
                return res.error(respCode.get(res, respCode.ERR_INVALID_ACCOUNT));
            }
            user.client = client.code;
            let check = await OTP.checkOTPV2({ phone, client: client.code, otp, type: OTP.TYPE.LOGIN, status: 0, deviceId, url: req.url, ip: req.ipSource, user });
            if (check.status === 0) {
                let uptDevice = await Device.update({ deviceId, client: client.code }, {
                    user: {
                        id: user.id, code: user.code, phone: user.phone, name: user.name, client: client.code
                    },
                    ip: req.ipSource,
                    status: Device.STATUS.ACTIVE,
                    firebaseToken, lastOnlineAt: new Date(),
                });

                let authorizedDevice = await checkAuthorizedDevice(user.id, client.code, uptDevice[0]);
                if (authorizedDevice) {
                    //case user already have authorized device login to new device
                    //make request login and send to authoried device
                    //return need to wait for approval
                    await loginToNewDeviceAndNeedApproval(req, user, client, uptDevice[0], authorizedDevice);
                    return res.ok({ waitForApproval: true });
                }
                // check if need to change password
                let needToChangePassword = await checkChangePassword(user.id, client.code);
                let needRegisterPasscode = true;
                //case onboarded user, existed user login => authorized device is set in checkAuthorizedDevice
                //generate token and return
                let tokenInfo = await loginSuccessAndReturnToken(req, user, client, uptDevice[0], false, needToChangePassword || needRegisterPasscode);
                if (needToChangePassword || needRegisterPasscode) {
                    return res.ok({ needRegisterPasscode, needToChangePassword, ...tokenInfo })
                }
                res.ok(Object.assign({ profile: common.filterPublicFields(client.code, user), needToChangePassword, needRegisterPasscode }, tokenInfo));//client check status to create password or login with password
            }
            else {
                pubsub.publish('LOGIN_FAILED_NEW_DEVICE', { deviceId, action: req.path, user });
                return res.error(check.message);

            }
        } catch (err) {
            log.logFile('UserCtrl', 'loginVerifyOTP', err.stack);
            return res.serverError();

        }

    },



    /****
    * @author  Dev02
    * @function: loginVerifyOtpWithId
    * @creator  : Dev02: init function (05/05/2020)


 */
    loginVerifyOtpWithId: async (req, res) => {
        let { phone, otp, deviceId, firebaseToken, userId } = req.body;
        let { client } = req.info;
        if (!phone || !otp || !userId)
            return res.invalidParams();
        try {
            let checkPhone = await auth.checkPhone(phone, client.code)
            if (!checkPhone) {
                return res.error(respCode.get(res, respCode.ERR_FORMAT_PHONE));
            }

            let user = await sails.models[client.code].findOne({ phone, status: constant.STATUS.ACTIVE });
            if (!user || (user.code != userId && (!user.owner || !user.owner.code)) || (user.owner && user.owner.code && user.owner.code != userId)) {
                return res.error(respCode.get(res, respCode.ERR_ACCOUNT_RESET_WITH_ID));
            }
            user.client = client.code;
            let check = await OTP.checkOTPV2({ phone, client: client.code, otp, type: OTP.TYPE.LOGIN, status: 0, deviceId, url: req.url, ip: req.ipSource });
            if (check.status === 0) {
                await Token.update({ user: user.id, client: client.code, deviceId }, { expiredAt: new Date() })
                let needToChangePassword = await checkChangePassword(user.id, client.code);
                let tokenInfo = await User.createToken({ user: user.id, client: client.code, deviceId, ip: req.ipSource });
                let pendingDevice = await Device.find({ deviceId, 'user.id': user.id, status: 'pending' }).limit(1).sort('id desc').meta({ enableExperimentalDeepTargets: true });
                if (pendingDevice.length == 0)
                    return res.error(respCode.get(res, respCode.ERR_NOT_EXITS_DEVICE));

                pendingDevice = pendingDevice[0]
                let opts = {
                    user: {
                        id: user.id, code: user.code, phone: user.phone, name: user.name, client: client.code
                    },
                    ip: req.ipSource,
                    status: Device.STATUS.ACTIVE,
                    firebaseToken, lastOnlineAt: new Date(),
                    os: pendingDevice.os,
                    state: Device.STATE.AUTHORIZED,
                    stateChangedAt: new Date()
                }
                opts.checksum = crypto.GenerateSignature({ input: Device.getChecksumData({ ...pendingDevice, ...opts, deviceId, client: client.code }), key: configEnv.RSA_CHECKSUM_KEY });
                let uptDevice = await Device.update({ deviceId, client: client.code }, opts);
                user.deviceId = deviceId;
                pubsub.publish('DELETE_OTHER_USER', { user: user ? user : "" });
                pubsub.publish('LOGIN_SUCCESS_NEW_DEVICE', { device: uptDevice[0], action: req.path, user });

                log.logFile(client.code, 'loginVerifyOtpWithId', 'SUCCESS', {
                    "reqId": req.id,
                    "type": client.code,
                    "category": "authentication",
                    "action": 'Login Verify Otp WithId',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: { ...user }, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": client.code + 'login new device with OTP',
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': { authorizedDevice: { deviceId, client: client.code }, ...tokenInfo }
                    }
                });
                res.ok(Object.assign({ profile: common.filterPublicFields(client.code, user) }, tokenInfo, { needToChangePassword }));//client check status to create password or login with password

            }
            else {

                pubsub.publish('LOGIN_FAILED_NEW_DEVICE', { deviceId, action: req.path, user });

                return res.error({ message: check.message, err: check.err, authenFailureLogs: check.authenFailureLogs });

            }
        } catch (err) {
            log.logFile('UserCtrl', 'loginVerifyOtpWithId', err.stack);
            return res.serverError();

        }


    },

    /**
     * For 1d1a and security question
     * @param {*} req 
     * @param {*} res 
     */
    loginVerifyOtpWithIdV2: async (req, res) => {
        let { phone, otp, deviceId, firebaseToken, userId } = req.body;
        let { client } = req.info;
        if (!phone || !otp || !userId)
            return res.invalidParams();
        try {
            let checkPhone = await auth.checkPhone(phone, client.code)
            if (!checkPhone) {
                return res.error(respCode.get(res, respCode.ERR_FORMAT_PHONE));
            }

            let user = await sails.models[client.code].findOne({ phone, status: constant.STATUS.ACTIVE });
            if (!user || (user.code != userId && (!user.owner || !user.owner.code)) || (user.owner && user.owner.code && user.owner.code != userId)) {
                return res.error(respCode.get(res, respCode.ERR_ACCOUNT_RESET_WITH_ID));
            }
            user.client = client.code;
            let check = await OTP.checkOTPV2({ phone, client: client.code, otp, type: OTP.TYPE.LOGIN, status: 0, deviceId, url: req.url, ip: req.ipSource });
            if (check.status === 0) {
                let uptDevice = await Device.update({ deviceId, client: client.code }, {
                    user: {
                        id: user.id, code: user.code, phone: user.phone, name: user.name, client: client.code
                    },
                    ip: req.ipSource,
                    status: Device.STATUS.ACTIVE,
                    firebaseToken, lastOnlineAt: new Date(),
                }).meta({ enableExperimentalDeepTargets: true });

                let authorizedDevice = await checkAuthorizedDevice(user.id, client.code, uptDevice[0]);
                if (authorizedDevice) {
                    //case user already have authorized device login to new device
                    //make request login and send to authoried device
                    //return need to wait for approval
                    await loginToNewDeviceAndNeedApproval(req, user, client, uptDevice[0], authorizedDevice);
                    log.logFile(client.code, 'loginVerifyOtpWithIdv2', 'Wait For Approval', {
                        "reqId": req.id,
                        "type": client.code,
                        "category": "authentication",
                        "action": 'Login Verify OtpWithId v2',
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: { ...user }, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": client.code + 'login new device v2 without security question and need to wait for authorized device to approve',
                        "input": {
                            "headers": {
                                'clientip': req.headers.clientip,
                                'ipSource': req.ipSource,
                                'accept-language': req.headers['accept-language'],
                                'content-length': req.headers['content-length'],
                                'country': req.headers['cloudfront-viewer-country'] || undefined,
                                'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                            },
                            "body": { ...req.body, }
                        },
                        "output": {
                            'statusCode': 200,
                            'data': { waitForApproval: true }
                        }
                    });
                    return res.ok({ waitForApproval: true });
                }

                // check if need to change password
                let needToChangePassword = await checkChangePassword(user.id, client.code);
                let tokenInfo = await loginSuccessAndReturnToken(req, user, client, uptDevice[0], false, needToChangePassword);
                if (needToChangePassword) {
                    log.logFile(client.code, 'loginVerifyOtpWithIdv2', 'SUCCESS', {
                        "reqId": req.id,
                        "type": client.code,
                        "category": "authentication",
                        "action": 'Login Verify OtpWithId v2',
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: { ...user }, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": client.code + ' login with ID and ask user to change password',
                        "input": {
                            "headers": {
                                'clientip': req.headers.clientip,
                                'ipSource': req.ipSource,
                                'accept-language': req.headers['accept-language'],
                                'content-length': req.headers['content-length'],
                                'country': req.headers['cloudfront-viewer-country'] || undefined,
                                'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                            },
                            "body": { ...req.body, }
                        },
                        "output": {
                            'statusCode': 200,
                            'data': {}
                        }
                    });
                    return res.ok({ needToChangePassword, ...tokenInfo })
                }

                //check sq
                let hasUpdatedSQ = await checkSecurityQuestion(user.id, client.code);
                if (!hasUpdatedSQ) {
                    //find list sq
                    //generate temp token
                    //return list sq + temp token
                    let data = await askUserUpdateSecurityQuestion(req, user, client, uptDevice[0]);
                    log.logFile(client.code, 'loginVerifyOtpWithIdv2', 'Missing Security Question', {
                        "reqId": req.id,
                        "type": client.code,
                        "category": "authentication",
                        "action": 'Login Verify OtpWithId v2',
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: { ...user }, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": client.code + 'login new device v2 without security question',
                        "input": {
                            "headers": {
                                'clientip': req.headers.clientip,
                                'ipSource': req.ipSource,
                                'accept-language': req.headers['accept-language'],
                                'content-length': req.headers['content-length'],
                                'country': req.headers['cloudfront-viewer-country'] || undefined,
                                'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                            },
                            "body": { ...req.body, }
                        },
                        "output": {
                            'statusCode': 200,
                            'data': { authorizedDevice: { deviceId, client: client.code }, needToUpdateSQ: true, ...data }
                        }
                    });
                    return res.ok({ needToUpdateSQ: true, ...data });
                }

                log.logFile(client.code, 'loginVerifyOtpWithIdv2', 'SUCCESS', {
                    "reqId": req.id,
                    "type": client.code,
                    "category": "authentication",
                    "action": 'Login Verify OtpWithId v2',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: { ...user }, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": client.code + ' login verify otp with id v2',
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': tokenInfo
                    }
                });

                res.ok(Object.assign({ profile: common.filterPublicFields(client.code, user) }, tokenInfo));//client check status to create password or login with password
            }
            else {
                pubsub.publish('LOGIN_FAILED_NEW_DEVICE', { deviceId, action: req.path, user });
                return res.error({ message: check.message, err: check.err, authenFailureLogs: check.authenFailureLogs });
            }
        } catch (err) {
            log.logFile('UserCtrl', 'loginVerifyOtpWithId', err.stack);
            return res.serverError();
        }
    },

    loginVerifyOtpWithIdV3_decrepted: async (req, res) => { // NOSONAR
        let { phone, otp, deviceId, firebaseToken, userId } = req.body;
        let { client } = req.info;
        if (!phone || !otp || !userId)
            return res.invalidParams();
        try {
            let checkPhone = await auth.checkPhone(phone, client.code)
            if (!checkPhone) {
                return res.error(respCode.get(res, respCode.ERR_FORMAT_PHONE));
            }

            let user = await sails.models[client.code].findOne({ phone, status: constant.STATUS.ACTIVE });
            if (!user || (user.username != userId)) {
                return res.error(respCode.get(res, respCode.ERR_ACCOUNT_RESET_WITH_ID));
            }
            user.client = client.code;
            let check = await OTP.checkOTPV2({ phone, client: client.code, otp, type: OTP.TYPE.LOGIN, status: 0, deviceId, url: req.url, ip: req.ipSource });
            if (check.status === 0) {
                await Token.update({ user: user.id, client: client.code, deviceId }, { expiredAt: new Date() })
                let tokenInfo = await User.createToken({ user: user.id, client: client.code, deviceId, ip: req.ipSource });
                let needToChangePassword = await checkChangePassword(user.id, client.code);
                let pendingDevice = await Device.find({ deviceId, 'user.id': user.id, status: 'pending' }).limit(1).sort('id desc').meta({ enableExperimentalDeepTargets: true });
                if (pendingDevice.length == 0)
                    return res.error(respCode.get(res, respCode.ERR_NOT_EXITS_DEVICE));

                pendingDevice = pendingDevice[0]
                let opts = {
                    user: {
                        id: user.id, code: user.code, phone: user.phone, name: user.name, client: client.code
                    },
                    ip: req.ipSource,
                    status: Device.STATUS.ACTIVE,
                    firebaseToken, lastOnlineAt: new Date(),
                    os: pendingDevice.os,
                    state: Device.STATE.AUTHORIZED,
                    stateChangedAt: new Date()
                }

                /**
                 * update all device status pending
                */
                const dbSession = mongoConnector.getSession();
                let collection = Device.getDatastore().manager.collection(Device.tableName);

                let rcUpdated = await collection.findOneAndUpdate(
                    { 'user.id': user.id, status: Device.STATUS.ACTIVE },
                    { $set: { status: Device.STATUS.PENDING } },
                    { session: dbSession, returnDocument: 'after' });

                /**
                 * update check sum and status device
                 */
                opts.checksum = crypto.GenerateSignature({ input: Device.getChecksumData({ ...pendingDevice, ...opts, deviceId, client: client.code }), key: configEnv.RSA_CHECKSUM_KEY });
                let uptDevice = await Device.update({ deviceId, client: client.code }, opts);
                user.deviceId = deviceId;
                pubsub.publish('DELETE_OTHER_USER', { user: user ? user : "" });
                pubsub.publish('LOGIN_SUCCESS_NEW_DEVICE', { device: uptDevice[0], action: req.path, user });

                if (rcUpdated?.value && Config.data.NOTIFICATION && Config.data.NOTIFICATION.subConfigs && Config.data.NOTIFICATION.subConfigs.LOGIN_IN_ANOTHER_DEVICE) {
                    let notificationTemplate = await Notification.findOne({
                        where: {
                            code: Config.data.NOTIFICATION.subConfigs.LOGIN_IN_ANOTHER_DEVICE.value
                        }
                    });
                    if (notificationTemplate) {
                        user.client = client.code
                        Notification.pushTemplateToDevice({ templateId: notificationTemplate.id, user: user, device: rcUpdated.value, data: user }).then(rs => { });
                    }
                }

                log.logFile(client.code, 'loginVerifyOtpWithId', 'SUCCESS', {
                    "reqId": req.id,
                    "type": client.code,
                    "category": "authentication",
                    "action": 'Login Verify Otp WithId',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: { ...user }, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": client.code + 'login new device with OTP',
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': { authorizedDevice: { deviceId, client: client.code }, ...tokenInfo }
                    }
                });
                res.ok(Object.assign({ profile: common.filterPublicFields(client.code, user) }, tokenInfo), { needToChangePassword });//client check status to create password or login with password

            }
            else {

                pubsub.publish('LOGIN_FAILED_NEW_DEVICE', { deviceId, action: req.path, user });

                return res.error({ message: check.message, err: check.err, authenFailureLogs: check.authenFailureLogs });

            }
        } catch (err) {
            log.logFile('UserCtrl', 'loginVerifyOtpWithId', err.stack);
            return res.serverError();

        }
    },

    /**** For Mobile => for only merchant since 1A1D
         * @author  Dev02
         * @function: login
         * @creator  : Dev02: init function
         * @editor1 :Dev02 remove required for firebasetoken (19/12/2019)

    */

    login: async function (req, res) {
        let { firebaseToken, deviceId, phone, isTemporaryPass } = req.body;
        let user = req.info.user;
        let client = req.info.client;

        if (!deviceId)
            return res.invalidParams();

        try {
     

            let span = apm.startSpan('Update Device', 'Login');
            let dt = await Device.updateDevice(user, firebaseToken, client.code, deviceId);
            if (dt?.err) return res.error(dt)
            if (span) span.end();
            if (!dt || (dt && dt.status != Device.STATUS.ACTIVE)) {
                let checkDeviceActive = await checkDeviceActiveFollowUser(user.id, client.code);
                if (isTemporaryPass && checkDeviceActive) {
                    return res.ok({ waitForApproval: true, message: "Please contact call center for support trust device!" });
                }

                let otps = auth.generateOtp();
                span = apm.startSpan('Create OTP', 'Login');
                let otp = await OTP.createOtpV2({
                    user: user.id,
                    url: req.url,
                    ip: req.ipSource,
                    deviceId,
                    otp: crypto.encrypt(otps),
                    type: OTP.TYPE.LOGIN, phone,
                    client: client,
                    expired: moment().add(Config.data.OTP_EXPIRY.subConfigs.OTP_LOGIN_EXPIRY.value, 'minutes').toDate()
                });
                if (span) span.end();
                res.ok({ otp: true });
                SMS.sendSmsToPhone({ tmpCode: constant.TEMPLATE_IDS.OTP_VERIFY_LOGIN, data: { value: otps, name: user?.name, surname: user?.surname, expiredAt: otp?.expired }, cliTags: [client.code], usrTags: { user: { phone: phone, client: client.code } } });
          

                log.logFile(client.code, 'login', 'Inactive Device', {
                    "reqId": req.id,
                    "type": client.code,
                    "category": "authentication",
                    "action": 'login',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: { ...user }, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": client.code + ' login new device or device inactive',
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': { otp: true }
                    }
                });
            }
            else {
                span = apm.startSpan('Delete old token', 'Login');
                await Token.update({ user: user.id, client: client.code, deviceId }, { expiredAt: new Date() });
                if (span) span.end();
                span = apm.startSpan('Create new token', 'Login');
                let tokenInfo = await User.createToken({ user: user.id, client: client.code, deviceId, status: Token.STATUS.ACCESS, channel: Token.CHANNEL.MOBILE, ip: req.ipSource });
                if (span) span.end();

                // check if need to change password
                let needToChangePassword = await checkChangePassword(user.id, client.code);

                if (needToChangePassword) {
                    log.logFile(client.code, 'login', 'SUCCESS', {
                        "reqId": req.id,
                        "type": client.code,
                        "category": "authentication",
                        "action": 'login',
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: { ...user }, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": client.code + ' login current device',
                        "input": {
                            "headers": {
                                'clientip': req.headers.clientip,
                                'ipSource': req.ipSource,
                                'accept-language': req.headers['accept-language'],
                                'content-length': req.headers['content-length'],
                                'country': req.headers['cloudfront-viewer-country'] || undefined,
                                'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                            },
                            "body": { ...req.body, }
                        },
                        "output": {
                            'statusCode': 200,
                            'data': { needToChangePassword, ...tokenInfo }
                        }
                    });
                    return res.ok({ needToChangePassword, ...tokenInfo })
                }
                // pubsub.publish('USER_LOGIN', { user: user ? user : "" })

                log.logFile(client.code, 'login', 'SUCCESS', {
                    "reqId": req.id,
                    "type": client.code,
                    "category": "authentication",
                    "action": 'login',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: { ...user }, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": client.code + ' login current device',
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': { ...tokenInfo }
                    }
                });
                return res.ok({ ...tokenInfo })
            }

        } catch (err) {
            // sails.log(err)
            log.logFile('UserController', 'login', err.stack);
            res.serverError();
        }
    },

    /**
     *  For Mobiz, Customer, Agent Mobile since 1A1D
     */

    loginV2: async function (req, res) {
        let { firebaseToken, deviceId, phone } = req.body;
        let user = req.info.user;
        let client = req.info.client;

        if (!deviceId)
            return res.invalidParams();

 
        try {
            let span = apm.startSpan('Update Device', 'Login');
            let dt = await Device.updateDevice(user, firebaseToken, client.code, deviceId);
            if (dt?.err) return res.error(dt)
            if (span) span.end();
            if (!dt || (dt && dt.status != Device.STATUS.ACTIVE)) {
                let otps = auth.generateOtp();
                span = apm.startSpan('Create OTP', 'Login');
                await OTP.createOtpV2({
                    user: user.id,
                    url: req.url,
                    ip: req.ipSource,
                    deviceId,
                    otp: crypto.encrypt(otps),
                    type: OTP.TYPE.LOGIN, phone,
                    client: client,
                    expired: moment().add(Config.data.OTP_EXPIRY.subConfigs.OTP_LOGIN_EXPIRY.value, 'minutes').toDate()
                });
                if (span) span.end();
                res.ok({ otp: true });
                SMS.sendSmsToPhone({ tmpCode: constant.TEMPLATE_IDS.OTP_VERIFY_LOGIN, data: { value: otps }, cliTags: [client.code], usrTags: { user: { phone: phone, client: client.code } } });

                log.logFile(client.code, 'loginv2', 'device inactive', {
                    "reqId": req.id,
                    "type": client.code,
                    "category": "authentication",
                    "action": 'loginv2',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": client.code + ' login new device or device inactive',
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': { otp: true }
                    }
                });

      
            }
            else {
               

                let authorizedDevice = await checkAuthorizedDevice(user.id, client.code, dt);
                if (authorizedDevice) {
                    //case user already have authorized device login to new device
                    //make request login and send to authoried device
                    //return need to wait for approval
                    await loginToNewDeviceAndNeedApproval(req, user, client, dt, authorizedDevice);
                    res.ok({ waitForApproval: true });
                    log.logFile(client.code, 'loginv2', 'Not Authorized Device', {
                        "reqId": req.id,
                        "type": client.code,
                        "category": "authentication",
                        "action": 'loginv2',
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": client.code + ' login v2 current device with security question and need to wait for authorized device to approve',
                        "input": {
                            "headers": {
                                'clientip': req.headers.clientip,
                                'ipSource': req.ipSource,
                                'accept-language': req.headers['accept-language'],
                                'content-length': req.headers['content-length'],
                                'country': req.headers['cloudfront-viewer-country'] || undefined,
                                'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                            },
                            "body": { ...req.body, }
                        },
                        "output": {
                            'statusCode': 200,
                            'data': { waitForApproval: true }
                        }
                    });
                    return;
                }
                // check if need to change password
                let needToChangePassword = await checkChangePassword(user.id, client.code);
                //case onboarded user, existed user login => authorized device is set in checkAuthorizedDevice
                //generate token and return
                let tokenInfo = await loginSuccessAndReturnToken(req, user, client, dt, false, needToChangePassword);
                if (needToChangePassword) {
                    log.logFile(client.code, 'loginv2', 'SUCCESS', {
                        "reqId": req.id,
                        "type": client.code,
                        "category": "authentication",
                        "action": 'loginv2',
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": client.code + ' login v2 to authorized device and need to change password',
                        "input": {
                            "headers": {
                                'clientip': req.headers.clientip,
                                'ipSource': req.ipSource,
                                'accept-language': req.headers['accept-language'],
                                'content-length': req.headers['content-length'],
                                'country': req.headers['cloudfront-viewer-country'] || undefined,
                                'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                            },
                            "body": { ...req.body, }
                        },
                        "output": {
                            'statusCode': 200,
                            'data': { needToChangePassword, ...tokenInfo }
                        }
                    });
                    return res.ok({ needToChangePassword, ...tokenInfo })
                }

                //check sq
                let hasUpdatedSQ = await checkSecurityQuestion(user.id, client.code);
                if (!hasUpdatedSQ) {
                    //find list sq
                    //generate temp token
                    //return list sq + temp token
                    let data = await askUserUpdateSecurityQuestion(req, user, client, dt);
                    res.ok({ needToUpdateSQ: true, ...data, sqConfig: loadSecurityQuestionConfig() });
                    log.logFile(client.code, 'loginv2', 'Missing Security Question', {
                        "reqId": req.id,
                        "type": client.code,
                        "category": "authentication",
                        "action": 'loginv2',
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": client.code + ' login and need to update security question',
                        "input": {
                            "headers": {
                                'clientip': req.headers.clientip,
                                'ipSource': req.ipSource,
                                'accept-language': req.headers['accept-language'],
                                'content-length': req.headers['content-length'],
                                'country': req.headers['cloudfront-viewer-country'] || undefined,
                                'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                            },
                            "body": { ...req.body, }
                        },
                        "output": {
                            'statusCode': 200,
                            'data': { needToUpdateSQ: true }
                        }
                    });
                    return;
                }

                log.logFile(client.code, 'loginv2', 'SUCCESS', {
                    "reqId": req.id,
                    "type": client.code,
                    "category": "authentication",
                    "action": 'loginv2',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": client.code + ' login v2 to authorized device with security question updated',
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': tokenInfo
                    }
                });

                res.ok(Object.assign({ profile: common.filterPublicFields(client.code, user) }, tokenInfo));
            }

        } catch (err) {
            // sails.log(err)
            log.logFile('UserController', 'login', err.stack);
            res.serverError();
        }
    },


    /**
     * Add passcode registration process
     * 2023-12-11
     * Transaction-signing function
     *  2025-03-06
     */
    loginV3: async function (req, res) {
        let { firebaseToken, deviceId, phone } = req.body;
        let user = req.info.user;
        let client = req.info.client;

        if (!deviceId)//force ca ban web cung phai tich hop firebase notification
            return res.invalidParams();

        //delete token of device
        try {
            let span = apm.startSpan('Update Device', 'Login');
            let dt = await Device.updateDeviceV1(user, firebaseToken, client.code, deviceId);
            if (span) span.end();
  
            if (!dt || (dt && dt.status != Device.STATUS.ACTIVE)) {
                let otps = auth.generateOtp();
                span = apm.startSpan('Create OTP', 'Login');
                await OTP.createOtpV2({
                    user: user.id,
                    url: req.url,
                    ip: req.ipSource,
                    deviceId,
                    otp: crypto.encrypt(otps),
                    type: OTP.TYPE.LOGIN, phone,
                    client: client,
                    expired: moment().add(Config.data.OTP_EXPIRY.subConfigs.OTP_LOGIN_EXPIRY.value, 'minutes').toDate()
                });
                if (span) span.end();
                res.ok({ otp: true });
                SMS.sendSmsToPhone({ tmpCode: constant.TEMPLATE_IDS.OTP_VERIFY_LOGIN, data: { value: otps }, cliTags: [client.code], usrTags: { user: { phone: phone, client: client.code } } });
                // Notification.pushTemplateToSingleUser({
                //     tmpCode: Config.data.NOTIFICATION.subConfigs.OTP_VERIFY && Config.data.NOTIFICATION.subConfigs.OTP_VERIFY.value ? Config.data.NOTIFICATION.subConfigs.OTP_VERIFY.value : constant.TEMPLATE_IDS.OTP_VERIFY_LOGIN, data: { value: otps }, cliTags: [client.code], usrTags: { user: { phone: phone } }
                // })
            }
            else {


                let authorizedDevice = await checkAuthorizedDevice(user.id, client.code, dt);
                if (authorizedDevice) {
                    //case user already have authorized device login to new device
                    //make request login and send to authoried device
                    //return need to wait for approval
                    await loginToNewDeviceAndNeedApproval(req, user, client, dt, authorizedDevice);
                    return res.ok({ waitForApproval: true });
                }
                // check if need to change password
                let needToChangePassword = await checkChangePassword(user.id, client.code);

                let needRegisterPasscode = dt.user?.privateKey == null;
                //case onboarded user, existed user login => authorized device is set in checkAuthorizedDevice
                //generate token and return
                let tokenInfo = await loginSuccessAndReturnToken(req, user, client, dt, false, needToChangePassword || needRegisterPasscode);
                if (needToChangePassword || needRegisterPasscode) {
                    return res.ok({ needToChangePassword, needRegisterPasscode, ...tokenInfo })
                }
                res.ok(Object.assign({ profile: common.filterPublicFields(client.code, user), needToChangePassword, needRegisterPasscode }, tokenInfo));//client check status to create password or login with password
            }

        } catch (err) {
            // sails.log(err)
            log.logFile('UserController', 'login', err.stack);
            res.serverError();
        }
    },


    // corporateLoginToApp: async (req, res) => {
    //     return self.login(req, res);
    // },
    // corporateLoginToAppV2: async (req, res) => {
    //     return self.loginV2(req, res);
    // },

    /**** For Agent, Merchant => only for merchant since 1A1D
         * @author  Dev02
         * @function: loginWithId
         * @creator  : Dev02: init function (5/5/2020)
    */
    loginWithId: async function (req, res) {
        return self.loginV2(req, res);
    },

    // /**** For Agent, Merchant
    //  * @author  Dev02
    //  * @function: loginWithId
    //  * @creator  : Dev02: init function (5/5/2020)
    //  */
    // agentLoginWithId: async function (req, res) {
    //     return self.loginV3(req, res);
    // },


    // /**
    //  * withdraw ATM - replace by loginTransparently
    //  * @param req
    //  * @param res
    //  * @returns {Promise<void>}
    //  */
    // loginForBank: async function (req, res) {
    //     let { phone, deviceId } = req.body;//phone maybe username
    //     let user = req.info.user;
    //     let client = req.info.client;

    //     //delete token of device
    //     try {
    //         let desToken = await User.destroyToken({ user: user.id, client: client.code, deviceId });
    //         let tokenInfo = await User.createToken({ user: user.id, client: client.code, deviceId, ip: req.ipSource });

    //         res.ok(Object.assign({}, tokenInfo));
    //     } catch (err) {
    //         res.serverError({ message: err.message });
    //     }
    // },

    // /**
    //  * login for ATM, vending merchine - non user app
    //  * Dev01 add 20-11-2019
    //  * @param req
    //  * @param res
    //  * @returns {Promise<void>}
    //  */
    // loginTransparently: async function (req, res) {
    //     let { phone, deviceId } = req.body;//phone maybe username
    //     let user = req.info.user;
    //     let client = req.info.client;

    //     //delete token of device
    //     try {
    //         let desToken = await User.destroyToken({ user: user.id, client: client.code, deviceId });
    //         let tokenInfo = await User.createTokenV2({ user: user.id, client: client.code, deviceId, ip: req.ipSource });

    //         res.ok(Object.assign({}, tokenInfo));
    //     } catch (err) {
    //         res.serverError({ message: err.message });
    //     }
    // },

    /**
     * login without otp
     * @param req
     * @param res
     * @retns {Promise<void>}
     */
    loginThirdParty: async (req, res) => {
        let { phone, deviceId } = req.body;//phone maybe username
        let user = req.info.user;
        let thirdPartyCode = req.info.client.thirdPartyCode;
        deviceId = deviceId || 'fixed'
        //delete token of device
        try {
            let desToken = await User.destroyToken({ user: user.id, client: thirdPartyCode, deviceId });
            let tokenInfo = await User.createTokenV2({ user: user.id, client: thirdPartyCode, deviceId, ip: req.ipSource });

            res.ok(Object.assign({}, tokenInfo));
        } catch (err) {
            res.serverError({ message: err.message });
        }
    },

    loginWithPwd: async (req, res) => {
        let { firebaseToken, deviceId, os, osVersion, deviceName, ip, lat, long, browser, browserVersion, phone } = req.body;
        let user = req.info.user;
        let client = req.info.client;
        // let auth = req.info.auth;
        if (!deviceId)//force ca ban web cung phai tich hop firebase notification
        {
            return res.invalidParams();
        }
        try {
            let status = Device.STATUS.PENDING;
        
            let deviceInfo = await Device.updateOrCreateDeviceForAdmin(user, firebaseToken, client.code, deviceId, status, os, osVersion, deviceName, ip || req.ipSource, browser, browserVersion, lat, long);
            if (deviceInfo?.status === constant.STATUS.LOCKED) return res.error(respCode.get(res, respCode.ERR_LOCKED_DEVICE));
            try {
                if (deviceInfo && deviceInfo.status == constant.STATUS.PENDING) {
                    let otps = auth.generateOTPatAdmin();
                    let valueToCreate = {
                        user: user.id,
                        deviceId,
                        value: crypto.encryptAdvance(otps, configEnv.ENCRYPT_KEY),
                        type: OTP.TYPE.LOGIN, phone,
                        client: client.code,
                        expired: moment().add(Config.data.OTP_EXPIRY.subConfigs.OTP_LOGIN_EXPIRY.value, 'minutes').toDate(),
                        channel: Token.CHANNEL.ADMIN,
                        status: 0
                    }
                    valueToCreate.checksum = crypto.GenerateSignature({ input: OTP.getChecksumData(valueToCreate), key: configEnv.RSA_CHECKSUM_KEY })
                    let otp = await OTP.create(valueToCreate);
                    let params = {
                        name: user.name,
                        otp: otps,
                        email: user.email,
                        user: user
                    }
                    await mailController.sendOTP(params);

                    log.logFile(client.code, 'loginWithPwd', 'DEVICE INACTIVE', {
                        "reqId": req.id,
                        "type": client.code,
                        "category": "authentication",
                        "action": 'loginWithPwd',
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": client.code + ' login device inactive',
                        "input": {
                            "headers": {
                                'clientip': req.headers.clientip,
                                'ipSource': req.ipSource,
                                'accept-language': req.headers['accept-language'],
                                'content-length': req.headers['content-length'],
                                'country': req.headers['cloudfront-viewer-country'] || undefined,
                                'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                            },
                            "body": { ...req.body, }
                        },
                        "output": {
                            'statusCode': 200,
                            'data': { otp: true, user: user.id }
                        }
                    });

                    return res.ok({ data: { otp: true, otpId: otp.id, user: user.id } });
                }
            } catch (e) {
                log.logFile('UserCtrl', 'loginWithPwd', e.stack);
                return res.serverError();
            }


            if (deviceInfo) {
                let tokenInfo = await User.createToken({ user: user.id, client: client.code, deviceId, status: Token.STATUS.ACCESS, channel: Token.CHANNEL.ADMIN, ip: req.ipSource });
                tokenInfo.auth = await Auth.findOne({ user: user.id }).select(['id', 'askChangePwd', 'user']);
                log.logFile(client.code, 'loginWithPwd', 'SUCCESS', {
                    "reqId": req.id,
                    "type": client.code,
                    "category": "authentication",
                    "action": 'loginWithPwd',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": client.code + ' login With Pwd success',
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': {}
                    }
                });

                return res.ok(Object.assign({}, tokenInfo));
            } else {
                log.logFile('UserCtrl', 'loginWithPwd-nodeviceInfo', deviceInfo);
                return res.serverError();

            }

        } catch (err) {
            log.logFile('UserCtrl', 'loginWithPwd', err.stack);
            return res.serverError();
        }

    },


    officerLoginVerifyOtp: async (req, res) => {
        try {
            let { otp, deviceId, otpId, ip, userId } = req.body;
            let { client, } = req.info;

            if (!otp || !deviceId || !otpId)
                return res.invalidParams();

            let user = await sails.models[client.code].findOne({ id: userId, status: constant.STATUS.ACTIVE }).select(["id", 'phone', 'name']);
            user.client = "officer";
            let checkOtp = await OTP.checkOTPWithId({ otpId, client: client.code, otp, otpId, type: OTP.TYPE.LOGIN, deviceId, channel: Token.CHANNEL.ADMIN, url: req.url, ip: req.ipSource });
            if (checkOtp) {
                let device = await Device.findOne({ deviceId: deviceId, "user.id": userId, status: Device.STATUS.PENDING }).meta({ enableExperimentalDeepTargets: true })
                let checksum = crypto.GenerateSignature({ input: Device.getChecksumData({ ...device, ...{ status: Device.STATUS.ACTIVE, state: Device.STATE.AUTHORIZED } }), key: configEnv.RSA_CHECKSUM_KEY });
                let objDevice = await Device.update({ deviceId: deviceId, "user.id": userId, status: Device.STATUS.PENDING }, { status: Device.STATUS.ACTIVE, state: Device.STATE.AUTHORIZED, checksum }).meta({ enableExperimentalDeepTargets: true });

                let tokenInfo = await User.createToken({ user: checkOtp.user, client: client.code, deviceId, status: Token.STATUS.ACCESS, channel: Token.CHANNEL.ADMIN, ip: req.ipSource });
                tokenInfo.auth = await Auth.findOne({ user: checkOtp.user }).select(['id', 'askChangePwd', 'user']);
                pubsub.publish('LOGIN_SUCCESS_NEW_DEVICE', { device: objDevice[0], action: req.path, user });

                log.logFile(client.code, 'officerLoginVerifyOtp', 'SUCCESS', {
                    "reqId": req.id,
                    "type": client.code,
                    "category": "authentication",
                    "action": 'officerLoginVerifyOtp',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: { ...user }, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": client.code + ' login to new device with OTP',
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': { ...tokenInfo }
                    }
                });

                return res.ok(Object.assign({}, tokenInfo));

            } else {
                pubsub.publish('LOGIN_FAILED_NEW_DEVICE', { deviceId, action: req.path, user });
                return res.error(respCode.get(res, respCode.ERR_INVALID_OTP));
            }
        } catch (err) {
            log.logFile('UserCtrl', 'officerLoginVerifyOtp', err.stack);
            return res.serverError();
        }
    },

    logout: async (req, res) => {
        let { deviceId } = req.body;
        let user = req.info.user;
        let client = req.info.client;
        let channel = req.info.channel
        try {
            await User.destroyToken({ user: user.id, client: client.code, channel, deviceId });
           
            
            let devices = await Device.find({ deviceId: deviceId, 'user.id': user.id, client: client.code }).meta({ enableExperimentalDeepTargets: true }).limit(1);
            if (devices) {
                let objectDevice = devices[0];
                let deviceHisParams = {
                    action: "logout",
                    refId: objectDevice.id,
                    data: objectDevice,
                    createdBy: {
                        id: user.id,
                        name: user.name,
                        phone: user.phone,
                        client: client.code,
                    },
                    valueSet: {
                        user: "",
                        status: Device.STATUS.PENDING
                    }
                }
                await DeviceHistory.create(deviceHisParams);
                let inputCheckSum = Device.getChecksumData({ ...objectDevice, status: Device.STATUS.PENDING, user: {}, state: Device.STATE.UNAUTHORIZED })
                let checkSumNew = crypto.GenerateSignature({ input: inputCheckSum, key: configEnv.RSA_CHECKSUM_KEY })
                await Device.updateOne({ id: objectDevice.id }).set({ user: "", checksum: checkSumNew, status: Device.STATUS.PENDING })
            }
            user.firebaseToken = '';
            user.deviceId = '';
            user.lastOnlineAt = new Date();
            await User.update({ id: user.id }, user);

            log.logFile(req.info.client?.code, 'UserLogout', 'SUCCESS', {
                "reqId": req.id,
                "type": req.info.client?.code,
                "category": "operation",
                "action": 'User logout',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": `${req.info.client?.code}: User logout`,
                "input": {
                    "headers": common.getHeadersLog(req),
                    "body": { ...req.body }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });



            return res.ok();
        } catch (err) {
            log.logFile('UserCtrl', 'logout', err.stack);
            return res.serverError();
        }
    },

    adminLogout: async (req, res) => {
        let { deviceId } = req.body;
        let user = req.info.user;
        let client = req.info.client;
        let channel = req.info.channel
        try {
            await User.destroyToken({ user: user.id, client: client.code, channel, deviceId });
            let devices = await Device.find({ deviceId: deviceId, 'user.id': user.id, client: client.code }).meta({ enableExperimentalDeepTargets: true }).limit(1);
            if (devices) {
                let objectDevice = devices[0];
                let deviceHisParams = {
                    action: "logout",
                    refId: objectDevice.id,
                    data: objectDevice,
                    createdBy: {
                        id: user.id,
                        name: user.name,
                        phone: user.phone,
                        client: client.code,
                    },
                    valueSet: {
                        user: "",
                        status: Device.STATUS.PENDING
                    }
                }
                await DeviceHistory.create(deviceHisParams);
                let inputCheckSum = Device.getChecksumData({ ...objectDevice, status: Device.STATUS.PENDING, state: Device.STATE.UNAUTHORIZED })
                let checkSumNew = crypto.GenerateSignature({ input: inputCheckSum, key: configEnv.RSA_CHECKSUM_KEY })
                await Device.updateOne({ id: objectDevice.id }).set({ checksum: checkSumNew, status: Device.STATUS.PENDING, state: Device.STATE.UNAUTHORIZED })
            }
            user.firebaseToken = '';
            user.deviceId = '';
            user.lastOnlineAt = new Date();
            await User.update({ id: user.id }, user);

            log.logFile(req.info.client?.code, 'AdminLogout', 'SUCCESS', {
                "reqId": req.id,
                "type": req.info.client?.code,
                "category": "operation",
                "action": 'Admin logout',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": `${req.info.client?.code}: Admin logout`,
                "input": {
                    "headers": common.getHeadersLog(req),
                    "body": { ...req.body }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });



            return res.ok();
        } catch (err) {
            log.logFile('UserCtrl', 'Adminlogout', err.stack);
            return res.serverError();
        }
    },


    /**
                 * @author  Dev02
                 * @function: refreshToken
                 * @creator : Dev02 init function
                 * @editor1 : Dev02 check tokend and refreshToken (20/12/2019)

             */
    refreshToken: async (req, res) => {
        let { deviceId, token, refreshToken } = req.body;
        let client = req.info.client;

        if (!deviceId || !token || !refreshToken)
            return res.invalidParams();

        let refrToken = await RefreshToken.findOne({ where: { token, refreshToken, deviceId } })
        if (!refrToken) {
            return res.error(respCode.get(res, respCode.BEARER_AUTH_FAIL));
        }
        if (moment().diff(moment(refrToken.expiredAt), 'seconds') >= 0) {
            return res.error(respCode.get(res, respCode.ERR_REFRESH_TOKEN_EXPIRED));
        }

        let user = await sails.models[refrToken.client].findOne({ id: refrToken.user })
        await User.destroyToken({ user: user.id, client: client.code, deviceId })
        let tokenInfo = await User.createToken({ user: user.id, client: client.code, deviceId, ip: req.ipSource })
        res.ok(tokenInfo);
        log.logFile(client.code, 'refreshToken', 'SUCCESS', {
            "reqId": req.id,
            "type": client.code,
            "category": "operation",
            "action": 'refreshToken',
            "date": new Date().toISOString(),
            "user": common.getInfoUserLog({ user: { ...user }, client: req.info.client, body: req.body, ipSource: req.ipSource }),
            "feature": "audit",
            "message": client.code + ' refresh access token',
            "input": {
                "headers": {
                    'clientip': req.headers.clientip,
                    'ipSource': req.ipSource,
                    'accept-language': req.headers['accept-language'],
                    'content-length': req.headers['content-length'],
                    'country': req.headers['cloudfront-viewer-country'] || undefined,
                    'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                },
                "body": { ...req.body, }
            },
            "output": {
                'statusCode': 200,
                'data': { ...tokenInfo }
            }
        });
        return

    },


    //  Edit by Dev03
    // with client is customer only update address and email. If customer want to update name ... must call api updateFullKYC
    updateProfile: async (req, res) => {
        try {
            let { name, email, gender, birth, address, avatar } = req.body;
            let user = req.info.user;
            let client = req.info.client.code;
            let dataProfile = {};
            if (client !== constant.CLIENT.CUSTOMER && (!name || !email))
                return res.invalidParams();

            // if (name) {
            //     let newName = ''
            //     name.split(' ').forEach(i => i && (newName += ` ${i}`))
            //     name = newName.trim();
            // }
            // if (gender) gender = common.capitalizeFirstLetter(gender);
            if (gender) {
                gender = validateData.validateGender(gender);
            }
            if (name) {
                name = validateData.validateStringName(name, 'uppercase');
            }
            if (client === 'officer') {
                email = email.trim();
                let oldData = await Officer.find({ id: { '!=': user.id }, email: email }).limit(1);
                if (oldData && oldData.length) return res.error(respCode.get(res, respCode.ERR_EMAIL_EXIST));
            }

            if (birth) {
                let checkBirth = await validateData.validateBirth(req.body);
                if (checkBirth.status) {
                    return res.error(respCode.get(res, respCode.WRONG_FORMAT_BIRTH));
                } else {
                    birth = checkBirth.data;
                }
            }
            if (email && !common.validateEmail(email)) {
                return res.error(respCode.get(res, respCode.INVALID_EMAIL));
            }
            let valueToSet = {
                name, email, gender,
                birth: birth || user.birth,
                address, avatar
            }

            if (client === constant.CLIENT.CUSTOMER) {
                dataProfile = await Customer.updateOne({ id: user.id }).set({ address, avatar, email });
            } else {
                Object.keys(valueToSet).forEach(key => !valueToSet[key] && delete valueToSet[key]);
                dataProfile = await sails.models[client].updateOne({ id: user.id }).set(valueToSet);
                let auth = await Auth.findOne({ user: user.id })
                let authSetValue = {
                    code: email
                }
                authSetValue.checksum = crypto.GenerateSignature({ input: Auth.getChecksumData({ ...auth, ...authSetValue }), key: configEnv.RSA_CHECKSUM_KEY })
                await Auth.updateOne({ user: user.id }).set(authSetValue)
            }

            log.logFile(req.info.client?.code, 'updateProfile', 'SUCCESS', {
                "reqId": req.id,
                "type": req.info.client?.code,
                "category": "operation",
                "action": 'Update profile',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": `${req.info.client?.code}: Update profile`,
                "input": {
                    "headers": common.getHeadersLog(req),
                    "body": { ...req.body }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });

            dataProfile.avatar = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + dataProfile.avatar
            return res.ok({ data: dataProfile });
        } catch (error) {
            log.logFile('UserController', 'updateProfile', 'error', error.stack);
            return res.serverError();
        }
    },
    updateProfileOfficer: (req, res) => {
        self.updateProfile(req, res)
    },

    // ** add by Dev03
    // action : customer, agent
    // with this API for get method authen KYC

    requestUpdateFullKYC: async (req, res) => {
        let { user, client } = req.info;
        let { deviceId } = req.body;
        if (!deviceId) {
            return res.invalidParams()
        }
        // let { name, email, gender, birth, address, nric, deviceId } = req.body;
        // if (!name || !email || !nric || !birth || !deviceId) {
        //     return res.invalidParams()
        // }
        // if (!req.files || !req.files.nricBack || !req.files.nricFront) {
        //     return res.invalidParams()
        // }
        // if (!req.files.nricBack.name.match(/.(jpg|jpeg|png|gif)$/i) || !req.files.nricFront.name.match(/.(jpg|jpeg|png|gif)$/i)) {
        //     return res.invalidParams()
        // }

        if (Config.data.CONFIG_KYC.subConfigs.TYPE.value == "OTP" || Config.data.CONFIG_KYC.subConfigs.TYPE.value == "2FA") {
            // OTP.findOne({
            //     phone: user.phone, client: client.code, type: OTP.TYPE.UPDATE_KYC, status: 0, deviceId,

            // }).then(otpObj => {
            //     if (!otpObj) {
            let otps = auth.generateOtp();
            OTP.createOtpV2({
                user: user.id,
                url: req.url,
                deviceId,
                ip: req.ipSource,
                otp: crypto.encrypt(otps),
                type: OTP.TYPE.UPDATE_KYC, phone: user.phone,
                client: client,
                expired: moment().add(Config.data.OTP_EXPIRY.subConfigs.OTP_LOGIN_EXPIRY.value, 'minutes').add(30, 'seconds').toDate()
            }).then(otp => {
                if (otp) {

                    SMS.sendSmsToPhone({ tmpCode: constant.TEMPLATE_IDS.OTP_VERIFY_LOGIN, data: { value: otps, expiredAt: otp?.expired }, cliTags: [client.code], usrTags: { user: { phone: user.phone, client: client?.code } } });
                    // Notification.pushTemplateToSingleUser({
                    //     tmpCode: Config.data.NOTIFICATION.subConfigs.OTP_VERIFY && Config.data.NOTIFICATION.subConfigs.OTP_VERIFY.value ? Config.data.NOTIFICATION.subConfigs.OTP_VERIFY.value : constant.TEMPLATE_IDS.OTP_VERIFY_LOGIN, data: { value: otps }, cliTags: [client.code], usrTags: { user: { phone: phone } }
                    // })
                    res.ok({
                        method: Config.data.CONFIG_KYC.subConfigs.TYPE.value
                    });

                }
                else {
                    log.logFile('UserCtrl', 'register', '  create OTP null', otp);
                    res.serverError();
                }
            }, err => {
                res.serverError({ desc: err.message });
                sails.log(err)
            })

            // }
            // else {
            //     let time = -moment().diff(moment(otpObj.expired), 'seconds')
            //     return res.basicAuthFail({ message: 'You must wait for ' + time + ' seconds to next logging-in' });
            // }
            // }, err => {
            //     log.logFile('UserCtrl', 'register', '  OTP.findOne !!!', err);
            //     res.serverError();

            // })
        } else {
            return res.ok(Config.data.CONFIG_KYC.subConfigs.TYPE.value)
        }

    },

    //verify OTP update KYC
    /**** Mobile
      * @author  Dev03
      * @function: verifyUpdateKYC
      * @creator  : Dev03: init function
      * @editor1 : Dev02 edit async (14/2/2020)
    */
    // verifyUpdateKYC: async (req, res) => {
    //     try {
    //         log.logFile('UserController', 'verifyUpdateKYC', '0000: ' + moment().format('YYYY-MM-DD hh:mm:ss:SSS')
    //         );
    //         console.log('UserController', 'verifyUpdateKYC', '0000: ' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'));

    //         let { user, client } = req.info;
    //         let { name, email, gender, birth, address, nric, deviceId, otp, pin, reason } = req.body;
    //         gender = gender ? common.capitalizeFirstLetter(gender) : '';
    //         log.logFile('UserController', 'verifyUpdateKYC', '1111: ' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'));
    //         if (!name || !nric || !birth || !deviceId || (gender && gender != 'Female' && gender != 'Male')) {
    //             return res.invalidParams()
    //         }
    //         if (!req.files || !req.files.nricBack || !req.files.nricFront || !req.files.photo) {
    //             return res.invalidParams()
    //         }
    //         // if (!req.files.nricBack.name.match(/.(jpg|jpeg|png|gif)$/i) || !req.files.nricFront.name.match(/.(jpg|jpeg|png|gif)$/i)) {
    //         //     return res.invalidParams()
    //         // }
    //         if (!common.validateNameImage(req.files.nricFront.name) || !common.validateNameImage(req.files.nricBack.name) || !common.validateNameImage(req.files.photo.name))
    //             return res.invalidParams();
    //         log.logFile('UserController', 'verifyUpdateKYC', '2222: ' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'));
    //         try {
    //             nric = JSON.parse(nric);
    //         } catch (err) {
    //             return res.invalidParams()
    //         }
    //         log.logFile('UserController', 'verifyUpdateKYC', '3333: ' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'));
    //         birth = new Date(birth)

    //         let infoOld = {
    //             email: user.email,
    //             nric: user.nric,
    //             nricImages: user.nricImages,
    //             address: user.address,
    //             name: user.name,
    //             gender: user.gender,
    //             birth: user.birth,
    //             portrait: user.portrait,
    //             electoral: user.electoral,
    //             electoralImages: user.electoralImages,
    //             portraitRight: user.portraitRight,
    //             portraitLeft: user.portraitLeft,
    //             passportInfo: user.passportInfo ? user.passportInfo : {},
    //             kycType: user.kycType ? user.kycType : "",
    //             country: user.country,
    //             province: user.province,
    //             district: user.district,
    //             township: user.township,
    //             isResident: user.isResident
    //         }

    //         let rs = await User.verifyAction({ otp, pin, user, client, deviceId, url: req.url, ip: req.ipSource });
    //         log.logFile('UserController', 'verifyUpdateKYC', '3333: ' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'));
    //         console.log('UserController', 'verifyUpdateKYC', '3333: ' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'));

    //         if (rs && rs.err == respCode.OK.err) {
    //             let valueToSet = { name, user: user.id, email, gender, birth, address, nric: nric, nricImages: [], client: client.code, infoOld, reason: reason }
    //             // let file = await image.resizeImage(req.files.nricFront, Config.data.IMAGE_LIMIT.subConfigs.NRIC.value.width, Config.data.IMAGE_LIMIT.subConfigs.NRIC.value.height, Config.data.IMAGE_LIMIT.subConfigs.NRIC.value.size, Config.data.IMAGE_LIMIT.subConfigs.NRIC.value.quality);
    //             let s3ImageObj = await common.uploadImage(req.files.nricFront);
    //             log.logFile('UserController', 'verifyUpdateKYC', '4444: ' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'));
    //             console.log('UserController', 'verifyUpdateKYC', '4444: ' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'));

    //             valueToSet.nricImages.push({ type: 'front', url: s3ImageObj.data });
    //             let s3ImageObjBackend = await common.uploadImage(req.files.nricBack)
    //             log.logFile('UserController', 'verifyUpdateKYC', '5555: ' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'));
    //             console.log('UserController', 'verifyUpdateKYC', '5555: ' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'));

    //             valueToSet.nricImages.push({ type: 'back', url: s3ImageObjBackend.data });
    //             let s3ImageObjImage = await common.uploadImage(req.files.photo);
    //             valueToSet.photo = s3ImageObjImage.data;
    //             log.logFile('UserController', 'verifyUpdateKYC', '6666: ' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'));
    //             console.log('UserController', 'verifyUpdateKYC', '6666: ' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'));

    //             // UserDocument.create(valueToSet).then(result => {
    //             // let old = await UserDocument.find({ user: user.id, status: constant.STATUS.PENDING, type: constant.TYPE_DOCUMENT.KYC }).sort('id desc').limit(1);
    //             // log.logFile('UserController', 'verifyUpdateKYC', '7777: ' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'));
    //             // console.log('UserController', 'verifyUpdateKYC', '7777: ' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'));

    //             // if (old && !old.length) {
    //             //     let crt = await UserDocument.create(valueToSet);
    //             //     log.logFile('UserController', 'verifyUpdateKYC', '8888: ' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'));
    //             // }
    //             // else {
    //             //     let upt = await UserDocument.update({ user: user.id, status: constant.STATUS.PENDING, type: constant.TYPE_DOCUMENT.KYC }, valueToSet);
    //             //     log.logFile('UserController', 'verifyUpdateKYC', '9999: ' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'));
    //             // }
    //             // console.log('UserController', 'verifyUpdateKYC', '9999: ' + moment().format('YYYY-MM-DD hh:mm:ss:SSS'));
    //             let upt = await UserDocument.update({ user: user.id, status: constant.STATUS.PENDING, type: constant.TYPE_DOCUMENT.KYC }, { status: constant.STATUS.CANCELLED });
    //             let crt = await UserDocument.create(valueToSet);

    //             log.logFile(client.code, 'verifyUpdateKYC', 'SUCCESS', {
    //                 "reqId": req.id,
    //                 "type": client.code,
    //                 "category": "operation",
    //                 "action": 'verifyUpdateKYC',
    //                 "date": new Date().toISOString(),
    //                 "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
    //                 "feature": "audit",
    //                 "message": client.code + ' verifyUpdateKYC',
    //                 "input": {
    //                     "headers": {
    //                         'clientip': req.headers.clientip,
    //                         'ipSource': req.ipSource,
    //                         'accept-language': req.headers['accept-language'],
    //                         'content-length': req.headers['content-length'],
    //                         'country': req.headers['cloudfront-viewer-country'] || undefined,
    //                         'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
    //                     },
    //                     "body": { ...req.body, }
    //                 },
    //                 "output": {
    //                     'statusCode': 200,
    //                     'data': {}
    //                 }
    //             });
    //             return res.ok(respCode.get(res, respCode.UPDATE_KYC_OK));
    //         }
    //         else {
    //             return res.error(respCode.get(res, rs));

    //         }
    //     } catch (err) {
    //         log.logFile('UserCtrl', 'verifyUpdateKYC', 'User.verifyAction', err.stack);
    //         res.serverError();

    //     }
    // },

    // //verify OTP update KYC
    // /**** Mobile
    //   * @author  Dev02
    //   * @function: verifyUpdateKYCV2
    //   * @creator  : Dev02: init function(15/3/2020),
    //   * @editor1  : Dev02: add old KYC, passport (31/3/2020)
    // */

    // verifyUpdateKYCV2: async (req, res) => {
    //     try {
    //         let { user, client } = req.info;
    //         let { name, email, gender, birth, address, deviceId, otp, pin, nric, oldNric, nricBack, nricFront, photo, passport, passportImage, type, reason, photoRight, photoLeft } = req.body;
    //         type = type ? type : constant.KYC_TYPE.NEW_NRIC;
    //         name = validateData.validateStringName(name, 'uppercase');
    //         gender = validateData.validateGender(gender);
    //         let checkBirth = await validateData.validateBirth(req.body);
    //         if (checkBirth.status) {
    //             return res.error(respCode.get(res, respCode.WRONG_FORMAT_BIRTH));
    //         } else {
    //             birth = checkBirth.data;
    //         }
    //         if (!name || !deviceId || !gender || !photo || !common.validateNameImage(photo) || !common.validateNameImage(photoRight) || !common.validateNameImage(photoLeft)) {
    //             return res.invalidParams()
    //         }
    //         let rs = await User.verifyAction({ otp, pin, user, client, deviceId, url: req.url, ip: req.ipSource });
    //         if (rs && rs.err == respCode.OK.err) {

    //             let infoOld = {
    //                 email: user.email,
    //                 nric: user.nric,
    //                 nricImages: user.nricImages,
    //                 address: user.address,
    //                 name: user.name,
    //                 gender: user.gender,
    //                 birth: user.birth,
    //                 portrait: user.portrait,
    //                 portraitRight: user.portraitRight,
    //                 portraitLeft: user.portraitLeft,
    //                 oldNric: user.oldNric ? user.oldNric : '',
    //                 passportInfo: user.passportInfo ? user.passportInfo : '',
    //                 kycType: user.kycType ? user.kycType : ""

    //             }

    //             let valueToSet = {
    //                 name, user: user.id, email, gender, birth, address,
    //                 client: client.code, infoOld, kycType: type, phone: user.phone, reason: reason, offerOld: user.offer
    //             }
    //             let modelImage = client.code + '/' + user.code + '/' + common.uuid();
    //             // check for new format nric
    //             if (type == constant.KYC_TYPE.NEW_NRIC) {
    //                 if (!nricBack || !nricFront || !nric || !common.validateNameImage(nricFront) || !common.validateNameImage(nricBack) || photo == nricFront || photo == nricBack || nricFront == nricBack) {
    //                     return res.error(respCode.get(res, respCode.INVALID_NEW_NRIC));
    //                 }
    //                 try {
    //                     nric = JSON.parse(nric);
    //                 } catch (err) {
    //                     return res.error(respCode.get(res, respCode.INVALID_NEW_NRIC));
    //                 }
    //                 // if (!nric.code || !nric.name || !nric.type || !nric.number) {
    //                 //     return res.error(respCode.get(res, respCode.INVALID_NEW_NRIC));
    //                 // }
    //                 let checkNewNric = validateData.validateTypeNewNRIC({ nric: nric, nricFront, nricBack });
    //                 if (checkNewNric.status) {
    //                     return res.error(respCode.get(res, respCode.INVALID_NEW_NRIC));
    //                 }
    //                 let validateUniqueKYC = await validateData.validateUniqueKYC(type, client.code, { nric: nric }, user);
    //                 if (!validateUniqueKYC.status) {
    //                     return res.error(respCode.get(res, respCode.ERR_EXISTED_KYC));
    //                 }
    //                 // let linkFront = await common.copyImage(nricFront, '', modelImage, 'nricFront');
    //                 // if (!linkFront)
    //                 //     return res.error(respCode.get(res, respCode.WRONG_FRONT_NRIC_IMAGE));
    //                 // let linkBack = await common.copyImage(nricBack, '', modelImage, 'nricBack');
    //                 // if (!linkBack)
    //                 //     return res.error(respCode.get(res, respCode.WRONG_BACK_NRIC_IMAGE));
    //                 valueToSet.nricImages = {
    //                     front: nricFront,
    //                     back: nricBack
    //                 }
    //                 valueToSet.nric = {
    //                     code: nric.code,
    //                     name: nric.name,
    //                     type: nric.type,
    //                     number: nric.number
    //                 }

    //             }
    //             // check old format
    //             else if (type == constant.KYC_TYPE.OLD_NRIC) {
    //                 if (!nricBack || !nricFront || !oldNric || !common.validateNameImage(nricFront) || !common.validateNameImage(nricBack) || photo == nricFront || photo == nricBack || nricFront == nricBack) {
    //                     return res.error(respCode.get(res, respCode.INVALID_OLD_NRIC));
    //                 }
    //                 let validateUniqueKYC = await validateData.validateUniqueKYC(type, client.code, { oldNric: oldNric }, user);
    //                 if (!validateUniqueKYC.status) {
    //                     return res.error(respCode.get(res, respCode.ERR_EXISTED_KYC));
    //                 }
    //                 // let linkFront = await common.copyImage(nricFront, '', modelImage, 'nricFront');
    //                 // if (!linkFront)
    //                 //     return res.error(respCode.get(res, respCode.WRONG_FRONT_NRIC_IMAGE));
    //                 // let linkBack = await common.copyImage(nricBack, '', modelImage, 'nricBack');
    //                 // if (!linkBack)
    //                 //     return res.error(respCode.get(res, respCode.WRONG_BACK_NRIC_IMAGE));
    //                 valueToSet.nricImages = {
    //                     front: nricFront,
    //                     back: nricBack
    //                 }
    //                 valueToSet.oldNric = oldNric
    //             }

    //             // check passport
    //             else if (type == constant.KYC_TYPE.PASSPORT) {
    //                 if (!passport || !passportImage || !common.validateNameImage(passportImage) || photo == passportImage) {
    //                     return res.error(respCode.get(res, respCode.INVALID_PASSPORT));
    //                 }
    //                 try {
    //                     passport = JSON.parse(passport);
    //                 } catch (err) {
    //                     return res.error(respCode.get(res, respCode.INVALID_PASSPORT));
    //                 }

    //                 if (!passport.countryCode || !passport.passportNo || !passport.expireDate)
    //                     return res.error(respCode.get(res, respCode.INVALID_PASSPORT));
    //                 let checkExpiryDate = validateData.validateExpiryDate('', '', passport.expireDate);
    //                 if (checkExpiryDate.status) {
    //                     return res.error(respCode.get(res, respCode.WRONG_PASSPORT_EXPIRY_DATE));

    //                 }
    //                 let validateUniqueKYC = await validateData.validateUniqueKYC(type, client.code, { passport: passport }, user);
    //                 if (!validateUniqueKYC.status) {
    //                     return res.error(respCode.get(res, respCode.ERR_EXISTED_PASSPORT));
    //                 }
    //                 // let linkPassport = await common.copyImage(passportImage, '', modelImage, 'passportImage');
    //                 // if (!linkPassport) {
    //                 //     return res.error(respCode.get(res, respCode.WRONG_PASSPORT_IMAGE));
    //                 // }
    //                 valueToSet.passportInfo = {
    //                     countryCode: passport.countryCode,
    //                     passportNo: passport.passportNo,
    //                     expireDate: passport.expireDate,
    //                     image: passportImage
    //                 }
    //             }
    //             else {
    //                 return res.invalidParams();
    //             }
    //             // let linkPhoto = await common.copyImage(photo, '', modelImage, 'portrait');
    //             // if (!linkPhoto)
    //             //     return res.error(respCode.get(res, respCode.WRONG_PORTRAIT_PHOTO));
    //             // let linkPhotoRight = await common.copyImage(photoRight, '', modelImage, 'portraitRight');
    //             // if (!linkPhotoRight)
    //             //     return res.error(respCode.get(res, respCode.WRONG_FORMAT_PORTRAIT_RIGHT));
    //             // let linkPhotoLeft = await common.copyImage(photoLeft, '', modelImage, 'portraitLeft');
    //             // if (!linkPhotoLeft)
    //             //     return res.error(respCode.get(res, respCode.WRONG_FORMAT_PORTRAIT_LEFT));

    //             valueToSet.photo = photo;
    //             valueToSet.portraitRight = photoRight;
    //             valueToSet.portraitLeft = photoLeft;


    //             await UserDocument.update({ user: user.id, status: constant.STATUS.PENDING, type: constant.TYPE_DOCUMENT.KYC }, { status: constant.STATUS.CANCELLED });
    //             await UserDocument.create(valueToSet);

    //             log.logFile(client.code, 'verifyUpdateKYC', 'SUCCESS', {
    //                 "reqId": req.id,
    //                 "type": client.code,
    //                 "category": "operation",
    //                 "action": 'verifyUpdateKYC',
    //                 "date": new Date().toISOString(),
    //                 "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
    //                 "feature": "audit",
    //                 "message": client.code + ' verifyUpdateKYC',
    //                 "input": {
    //                     "headers": {
    //                         'clientip': req.headers.clientip,
    //                         'ipSource': req.ipSource,
    //                         'accept-language': req.headers['accept-language'],
    //                         'content-length': req.headers['content-length'],
    //                         'country': req.headers['cloudfront-viewer-country'] || undefined,
    //                         'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
    //                     },
    //                     "body": { ...req.body, }
    //                 },
    //                 "output": {
    //                     'statusCode': 200,
    //                     'data': {}
    //                 }
    //             });

    //             return res.ok(respCode.get(res, respCode.UPDATE_KYC_OK));

    //         } else {
    //             return res.error(respCode.get(res, rs));
    //         }
    //     } catch (err) {
    //         log.logFile('UserCtrl', 'verifyUpdateKYC', 'User.verifyAction', err.stack);
    //         return res.serverError();

    //     }

    // },

    // verifyUpdateKYCV3: async (req, res) => {
    //     try {
    //         let { user, client } = req.info;
    //         let { name, email, gender, birth, address, deviceId, otp, pin, nric, oldNric, nricBack, nricFront, photo, passport, passportImage, type, reason, photoRight, photoLeft, photoMovement } = req.body;
    //         type = type ? type : constant.KYC_TYPE.NEW_NRIC;
    //         name = validateData.validateStringName(name, 'uppercase');
    //         gender = validateData.validateGender(gender);
    //         let checkBirth = await validateData.validateBirth(req.body);
    //         if (checkBirth.status) {
    //             return res.error(respCode.get(res, respCode.WRONG_FORMAT_BIRTH));
    //         } else {
    //             birth = checkBirth.data;
    //         }
    //         if (!name || !deviceId || !gender || !address || !photo || !photoRight || !photoLeft || !photoMovement
    //             || !common.validateNameImage(photo) || !common.validateNameImage(photoRight)
    //             || !common.validateNameImage(photoLeft) || !common.validateNameImage(photoMovement)) {
    //             return res.invalidParams()
    //         }
    //         let rs = await User.verifyAction({ otp, pin, user, client, deviceId, url: req.url, ip: req.ipSource });
    //         if (rs && rs.err == respCode.OK.err) {

    //             let infoOld = {
    //                 email: user.email,
    //                 nric: user.nric,
    //                 nricImages: user.nricImages,
    //                 address: user.address,
    //                 name: user.name,
    //                 gender: user.gender,
    //                 birth: user.birth,
    //                 portrait: user.portrait,
    //                 livePhoto: user.livePhoto,
    //                 oldNric: user.oldNric ? user.oldNric : '',
    //                 passportInfo: user.passportInfo ? user.passportInfo : '',
    //                 kycType: user.kycType ? user.kycType : ""

    //             }

    //             let valueToSet = {
    //                 name, user: user.id, email, gender, birth, address,
    //                 client: client.code, infoOld, kycType: type, phone: user.phone, reason: reason, offerOld: user.offer
    //             }
    //             let modelImage = client.code + '/' + user.code + '/' + common.uuid();
    //             // check for new format nric
    //             if (type == constant.KYC_TYPE.NEW_NRIC) {
    //                 if (!nricBack || !nricFront || !nric || !common.validateNameImage(nricFront) || !common.validateNameImage(nricBack) || photo == nricFront || photo == nricBack || nricFront == nricBack) {
    //                     return res.error(respCode.get(res, respCode.INVALID_NEW_NRIC));
    //                 }
    //                 try {
    //                     nric = JSON.parse(nric);
    //                 } catch (err) {
    //                     return res.error(respCode.get(res, respCode.INVALID_NEW_NRIC));
    //                 }
    //                 // if (!nric.code || !nric.name || !nric.type || !nric.number) {
    //                 //     return res.error(respCode.get(res, respCode.INVALID_NEW_NRIC));
    //                 // }
    //                 let checkNewNric = validateData.validateTypeNewNRIC({ nric: nric, nricFront, nricBack });
    //                 if (checkNewNric.status) {
    //                     return res.error(respCode.get(res, respCode.INVALID_NEW_NRIC));
    //                 }
    //                 let validateUniqueKYC = await validateData.validateUniqueKYC(type, client.code, { nric: nric }, user);
    //                 if (!validateUniqueKYC.status) {
    //                     return res.error(respCode.get(res, respCode.ERR_EXISTED_KYC));
    //                 }
    //                 let linkFront = await common.copyImage(nricFront, '', modelImage, 'nricFront');
    //                 if (!linkFront)
    //                     return res.error(respCode.get(res, respCode.WRONG_FRONT_NRIC_IMAGE));
    //                 let linkBack = await common.copyImage(nricBack, '', modelImage, 'nricBack');
    //                 if (!linkBack)
    //                     return res.error(respCode.get(res, respCode.WRONG_BACK_NRIC_IMAGE));
    //                 valueToSet.nricImages = {
    //                     front: linkFront,
    //                     back: linkBack
    //                 }
    //                 valueToSet.nric = {
    //                     code: nric.code,
    //                     name: nric.name,
    //                     type: nric.type,
    //                     number: nric.number
    //                 }

    //             }
    //             // check old format
    //             else if (type == constant.KYC_TYPE.OLD_NRIC) {
    //                 if (!nricBack || !nricFront || !oldNric || !common.validateNameImage(nricFront) || !common.validateNameImage(nricBack) || photo == nricFront || photo == nricBack || nricFront == nricBack) {
    //                     return res.error(respCode.get(res, respCode.INVALID_OLD_NRIC));
    //                 }
    //                 let validateUniqueKYC = await validateData.validateUniqueKYC(type, client.code, { oldNric: oldNric }, user);
    //                 if (!validateUniqueKYC.status) {
    //                     return res.error(respCode.get(res, respCode.ERR_EXISTED_KYC));
    //                 }
    //                 let linkFront = await common.copyImage(nricFront, '', modelImage, 'nricFront');
    //                 if (!linkFront)
    //                     return res.error(respCode.get(res, respCode.WRONG_FRONT_NRIC_IMAGE));
    //                 let linkBack = await common.copyImage(nricBack, '', modelImage, 'nricBack');
    //                 if (!linkBack)
    //                     return res.error(respCode.get(res, respCode.WRONG_BACK_NRIC_IMAGE));
    //                 valueToSet.nricImages = {
    //                     front: linkFront,
    //                     back: linkBack
    //                 }
    //                 valueToSet.oldNric = oldNric
    //             }

    //             // check passport
    //             else if (type == constant.KYC_TYPE.PASSPORT) {
    //                 if (!passport || !passportImage || !common.validateNameImage(passportImage) || photo == passportImage) {
    //                     return res.error(respCode.get(res, respCode.INVALID_PASSPORT));
    //                 }
    //                 try {
    //                     passport = JSON.parse(passport);
    //                 } catch (err) {
    //                     return res.error(respCode.get(res, respCode.INVALID_PASSPORT));
    //                 }

    //                 if (!passport.countryCode || !passport.passportNo || !passport.expireDate)
    //                     return res.error(respCode.get(res, respCode.INVALID_PASSPORT));
    //                 let checkExpiryDate = validateData.validateExpiryDate('', '', passport.expireDate);
    //                 if (checkExpiryDate.status) {
    //                     return res.error(respCode.get(res, respCode.WRONG_PASSPORT_EXPIRY_DATE));

    //                 }
    //                 let validateUniqueKYC = await validateData.validateUniqueKYC(type, client.code, { passport: passport }, user);
    //                 if (!validateUniqueKYC.status) {
    //                     return res.error(respCode.get(res, respCode.ERR_EXISTED_PASSPORT));
    //                 }
    //                 let linkPassport = await common.copyImage(passportImage, '', modelImage, 'passportImage');
    //                 if (!linkPassport) {
    //                     return res.error(respCode.get(res, respCode.WRONG_PASSPORT_IMAGE));
    //                 }
    //                 valueToSet.passportInfo = {
    //                     countryCode: passport.countryCode,
    //                     passportNo: passport.passportNo,
    //                     expireDate: passport.expireDate,
    //                     image: linkPassport
    //                 }
    //             }
    //             else {
    //                 return res.invalidParams();
    //             }
    //             let linkPhoto = await common.copyImage(photo, '', modelImage, 'portrait');
    //             if (!linkPhoto)
    //                 return res.error(respCode.get(res, respCode.WRONG_PORTRAIT_PHOTO));

    //             // let livePhotoRs = await common.generateVideo(
    //             //     [photo, photoLeft, photoRight, photoMovement],
    //             //     {
    //             //         accessKeyId: Config.data.AMAZONE_S3.subConfigs.ACCESS_KEY_ID_TMP.value,
    //             //         secretAccessKey: Config.data.AMAZONE_S3.subConfigs.SECRET_ACCESS_KEY_TMP.value
    //             //     },
    //             //     Config.data.AMAZONE_S3.subConfigs.BUCKET_TMP.value,
    //             //     Config.data.AMAZONE_S3.subConfigs.S3_BUCKET_NAME_UPLOAD.value,
    //             //     modelImage);
    //             // if (!livePhotoRs || livePhotoRs.err !== 200) {
    //             //     return res.error(respCode.get(res, respCode.WRONG_PORTRAIT_PHOTO));
    //             // }
    //             // let linkPhotoRight = await common.copyImage(photoRight, '', modelImage, 'portraitRight');
    //             // if (!linkPhotoRight)
    //             //     return res.error(respCode.get(res, respCode.WRONG_FORMAT_PORTRAIT_RIGHT));
    //             // let linkPhotoLeft = await common.copyImage(photoLeft, '', modelImage, 'portraitLeft');
    //             // if (!linkPhotoLeft)
    //             //     return res.error(respCode.get(res, respCode.WRONG_FORMAT_PORTRAIT_LEFT));

    //             valueToSet.photo = linkPhoto;
    //             // valueToSet.livePhoto = livePhotoRs.data
    //             // valueToSet.portraitRight = linkPhotoRight;
    //             // valueToSet.portraitLeft = linkPhotoLeft;


    //             await UserDocument.update({ user: user.id, status: constant.STATUS.PENDING, type: constant.TYPE_DOCUMENT.KYC }, { status: constant.STATUS.CANCELLED });
    //             let result = await UserDocument.create(valueToSet);
    //             // self.updateLivePhoto([photo, photoLeft, photoRight, photoMovement], modelImage, result);

    //             log.logFile(client.code, 'verifyUpdateKYCV3', 'SUCCESS', {
    //                 "reqId": req.id,
    //                 "type": client.code,
    //                 "category": "operation",
    //                 "action": 'verifyUpdateKYCV3',
    //                 "date": new Date().toISOString(),
    //                 "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
    //                 "feature": "audit",
    //                 "message": client.code + ' verifyUpdateKYCV3',
    //                 "input": {
    //                     "headers": {
    //                         'clientip': req.headers.clientip,
    //                         'ipSource': req.ipSource,
    //                         'accept-language': req.headers['accept-language'],
    //                         'content-length': req.headers['content-length'],
    //                         'country': req.headers['cloudfront-viewer-country'] || undefined,
    //                         'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
    //                     },
    //                     "body": { ...req.body, }
    //                 },
    //                 "output": {
    //                     'statusCode': 200,
    //                     'data': {}
    //                 }
    //             });

    //             return res.ok(respCode.get(res, respCode.UPDATE_KYC_OK));

    //         } else {
    //             return res.error(respCode.get(res, rs));
    //         }
    //     } catch (err) {
    //         log.logFile('UserCtrl', 'verifyUpdateKYC', 'User.verifyAction', err.stack);
    //         return res.serverError();

    //     }
    // },
    // 06-04-2023. To remove google mlkit detection, wink
    verifyUpdateKYCV4: async (req, res) => {
        try {
            let { user, client } = req.info;
            let { name, email, gender, birth, address, deviceId, otp, pin, nric, oldNric, photo, type, reason, photoRight, photoLeft, electoralImages, isResident, electoral, nricImages, passportInfo, portrait, portraitLeft, portraitRight, kycType, country, province, district, township } = req.body;
            type = kycType ? kycType : constant.KYC_TYPE.ID_CARD;
            name = validateData.validateStringName(name, 'uppercase');
            gender = validateData.validateGender(gender);
            let nricFront = nricImages?.front;
            let nricBack = nricImages?.back;
            let electoralFront = electoralImages?.front;
            let electoralBack = electoralImages?.back;
            let passportImage = passportInfo?.image
            let passport = {}
            try {
                passport = typeof passportInfo == 'string' ? JSON.parse(passportInfo) : passportInfo;
            } catch (err) {
                return res.error(respCode.get(res, respCode.INVALID_PASSPORT));
            }
            let checkBirth = await validateData.validateBirth(req.body);
            if (checkBirth.status) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_BIRTH));
            } else {
                birth = checkBirth.data;
            }
            if (!name || !deviceId || !gender || !portrait || !common.validateNameImage(portrait) || !common.validateNameImage(portraitLeft) || !common.validateNameImage(portraitRight)) {
                return res.error(respCode.get(res, respCode.INVALID_PARAMS));
            }
            let countryData = await Country.findOne({ where: { code: country }, select: ['code', 'name'] })
            let provinceData = await Province.findOne({ where: { code: province, country }, select: Province.PUBLIC_FIELDS });
            let districtData = await District.findOne({ where: { code: district, province }, select: District.PUBLIC_FIELDS });
            let townshipData = await Township.findOne({ where: { code: township, district }, select: Township.PUBLIC_FIELDS });
            if (!countryData || !provinceData || !districtData || !townshipData) {
                return res.invalidParams();
            }
            let rs = await User.verifyAction({ otp, pin, user, client, deviceId, url: req.url, ip: req.ipSource });
            if (rs && rs.err == respCode.OK.err) {
                let infoOld = {};
                let oldKYC = await UserDocument.find({ user: user.id, status: constant.STATUS.REFUSED, type: constant.TYPE_DOCUMENT.KYC }).sort('statusChangedAt DESC').limit(1);
                if (oldKYC && oldKYC.length) {
                    infoOld = {
                        email: oldKYC[0].email,
                        nric: oldKYC[0].nric,
                        electoral: oldKYC[0].electoral,
                        nricImages: oldKYC[0].nricImages,
                        address: oldKYC[0].address,
                        name: oldKYC[0].name,
                        gender: oldKYC[0].gender,
                        birth: oldKYC[0].birth,
                        portrait: oldKYC[0].portrait || oldKYC[0].photo,
                        portraitRight: oldKYC[0].portraitRight,
                        portraitLeft: oldKYC[0].portraitLeft,
                        livePhoto: oldKYC[0].livePhoto,
                        oldNric: oldKYC[0].oldNric ? oldKYC[0].oldNric : '',
                        passportInfo: oldKYC[0].passportInfo ? oldKYC[0].passportInfo : '',
                        kycType: oldKYC[0].kycType ? oldKYC[0].kycType : "",
                        electoralImages: oldKYC[0]?.electoralImages,
                        country: oldKYC[0].country,
                        province: oldKYC[0].province,
                        district: oldKYC[0].district,
                        township: oldKYC[0].township,
                        isResident: oldKYC[0].isResident,
                        remark: oldKYC[0].remark
                    }
                }
                else {
                    infoOld = {
                        email: user.email,
                        nric: user.nric,
                        electoral: user.electoral,
                        nricImages: user.nricImages,
                        address: user.address,
                        name: user.name,
                        gender: user.gender,
                        birth: user.birth,
                        portrait: user.portrait,
                        portraitRight: user.portraitRight,
                        portraitLeft: user.portraitLeft,
                        livePhoto: user.livePhoto,
                        oldNric: user.oldNric ? user.oldNric : '',
                        passportInfo: user.passportInfo ? user.passportInfo : '',
                        kycType: user.kycType ? user.kycType : "",
                        electoralImages: user?.electoralImages,
                        country: user.country,
                        province: user.province,
                        district: user.district,
                        township: user.township,
                        isResident: user.isResident

                    }
                }

                let valueToSet = {
                    name, user: user.id, email, gender, birth, address, portrait, portraitLeft, portraitRight,
                    client: client.code, infoOld, kycType: type, phone: user.phone, reason: reason, offerOld: user.offer, isResident: isResident, country: countryData, province: provinceData, district: districtData, township: townshipData
                }
                let modelImage = client.code + '/' + user.code + '/' + common.uuid();
                // check for new format nric
                if (type == constant.KYC_TYPE.ID_CARD) {
                    if (!nricBack || !nricFront || !nric || !common.validateNameImage(nricFront) || !common.validateNameImage(nricBack) || portrait == nricFront || portrait == nricBack || nricFront == nricBack) {
                        return res.error(respCode.get(res, respCode.INVALID_ID_CARD));
                    }
                    try {
                        nric = typeof nric == 'string' ? JSON.parse(nric) : nric;
                    } catch (err) {
                        return res.error(respCode.get(res, respCode.INVALID_ID_CARD));
                    }
                    let checkNewNric = validateData.validateTypeIdCard({ nric: nric, nricFront, nricBack });
                    if (checkNewNric.status) {
                        return res.error(respCode.get(res, respCode.INVALID_ID_CARD));
                    }
                    let validateUniqueKYC = await validateData.validateUniqueKYC(type, client.code, { nric: nric, passport: passport }, user);
                    if (!validateUniqueKYC.status) {
                        return res.error(respCode.get(res, respCode.ERR_EXISTED_KYC));
                    }
                    // let linkFront = await common.copyImage(nricFront, '', modelImage, 'nricFront');
                    // if (!linkFront)
                    //     return respCode.WRONG_FRONT_NRIC_IMAGE;
                    // let linkBack = await common.copyImage(nricBack, '', modelImage, 'nricBack');
                    // if (!linkBack)
                    //     return respCode.WRONG_BACK_NRIC_IMAGE;
                    valueToSet.nricImages = {
                        front: nricFront,
                        back: nricBack
                    }
                    valueToSet.nric = {
                        idNumber: nric.idNumber,
                        type: kycType,
                        issueDate: nric.issueDate,
                        expireDate: nric.expireDate
                    }
                    if (passport && passport.passportNo) {
                        valueToSet.passportInfo = {
                            countryCode: passport.countryCode,
                            passportNo: passport.passportNo,
                            expireDate: passport.expireDate,
                            image: passportImage
                        }
                    }

                }
                else if (type == constant.KYC_TYPE.ELECTION) {
                    if (!electoralBack || !electoralFront || !electoral || !common.validateNameImage(electoralFront) || !common.validateNameImage(electoralBack) || portrait == electoralFront || portrait == electoralBack || electoralFront == electoralBack) {
                        return res.error(respCode.get(res, respCode.INVALID_NEW_ELECTION));
                    }
                    try {
                        electoral = typeof electoral == 'string' ? JSON.parse(electoral) : electoral;
                    } catch (err) {
                        return res.error(respCode.get(res, respCode.INVALID_NEW_ELECTION));
                    }
                    let checkNewNric = validateData.validateTypeElectoral({ electoral: electoral, electoralFront, electoralBack });
                    if (checkNewNric.status) {
                        return res.error(respCode.get(res, respCode.INVALID_NEW_ELECTION));
                    }
                    let validateUniqueKYC = await validateData.validateUniqueKYC(type, client.code, { electoral: electoral, passport: passport }, user);
                    if (!validateUniqueKYC.status) {
                        return res.error(respCode.get(res, respCode.ERR_EXISTED_KYC));
                    }
                    // let linkFront = await common.copyImage(nricFront, '', modelImage, 'nricFront');
                    // if (!linkFront)
                    //     return respCode.WRONG_FRONT_NRIC_IMAGE;
                    // let linkBack = await common.copyImage(nricBack, '', modelImage, 'nricBack');
                    // if (!linkBack)
                    //     return respCode.WRONG_BACK_NRIC_IMAGE;
                    valueToSet.electoralImages = {
                        front: electoralFront,
                        back: electoralBack
                    }
                    valueToSet.electoral = {
                        idNumber: electoral.idNumber,
                        type: kycType,
                        issueDate: electoral.issueDate,
                        expireDate: electoral.expireDate
                    }
                    if (passport && passport.passportNo) {
                        valueToSet.passportInfo = {
                            countryCode: passport.countryCode,
                            passportNo: passport.passportNo,
                            expireDate: passport.expireDate,
                            image: passportImage
                        }
                    }

                }
                // check passport
                else if (type == constant.KYC_TYPE.PASSPORT) {
                    if (!passport || !passportImage || !common.validateNameImage(passportImage) || portrait == passportImage) {
                        return res.error(respCode.get(res, respCode.INVALID_PASSPORT));
                    }

                    if (!passport.passportNo || !passport.expireDate || !passport.issueDate)
                        return res.error(respCode.get(res, respCode.INVALID_PASSPORT));
                    let checkExpiryDate = validateData.validateExpiryDate('', '', passport.expireDate);
                    if (checkExpiryDate.status) {
                        return res.error(respCode.get(res, respCode.WRONG_PASSPORT_EXPIRY_DATE));
                    }
                    let checkIssueDate = validateData.validateIssueDate('', '', passport.issueDate);
                    if (checkIssueDate.status) {
                        return res.error(respCode.get(res, respCode.WRONG_PASSPORT_ISSUE_DATE));
                    }
                    let validateUniqueKYC = await validateData.validateUniqueKYC(type, client.code, { passport: passport }, user);
                    if (!validateUniqueKYC.status) {
                        return res.error(respCode.get(res, respCode.ERR_EXISTED_PASSPORT));
                    }
                    // let linkPassport = await common.copyImage(passportImage, '', modelImage, 'passportImage');
                    // if (!linkPassport) {
                    //     return respCode.WRONG_PASSPORT_IMAGE;
                    // }
                    valueToSet.passportInfo = {
                        countryCode: passport.countryCode,
                        passportNo: passport.passportNo,
                        expireDate: passport.expireDate,
                        image: passportImage
                    }
                }
                else {
                    return res.error(respCode.get(res, respCode.INVALID_PARAMS));
                }
                // let linkPhoto = await common.copyImage(photo, '', modelImage, 'portrait');
                // if (!linkPhoto)
                //     return res.error(respCode.get(res, respCode.WRONG_PORTRAIT_PHOTO));

                // let livePhotoRs = await common.generateVideo(
                //     [photo, photoLeft, photoRight],
                //     {
                //         accessKeyId: Config.data.AMAZONE_S3.subConfigs.ACCESS_KEY_ID_TMP.value,
                //         secretAccessKey: Config.data.AMAZONE_S3.subConfigs.SECRET_ACCESS_KEY_TMP.value
                //     },
                //     Config.data.AMAZONE_S3.subConfigs.BUCKET_TMP.value,
                //     Config.data.AMAZONE_S3.subConfigs.BUCKET_NAME.value,
                //     modelImage);
                // if (!livePhotoRs || livePhotoRs.err !== 200) {
                //     return res.error(respCode.get(res, respCode.WRONG_PORTRAIT_PHOTO));
                // }
                // let linkPhotoRight = await common.copyImage(photoRight, '', modelImage, 'portraitRight');
                // if (!linkPhotoRight)
                //     return res.error(respCode.get(res, respCode.WRONG_FORMAT_PORTRAIT_RIGHT));
                // let linkPhotoLeft = await common.copyImage(photoLeft, '', modelImage, 'portraitLeft');
                // if (!linkPhotoLeft)
                //     return res.error(respCode.get(res, respCode.WRONG_FORMAT_PORTRAIT_LEFT));

                valueToSet.photo = photo || portrait;
                // valueToSet.livePhoto = livePhotoRs.data
                // valueToSet.portraitRight = linkPhotoRight;
                // valueToSet.portraitLeft = linkPhotoLeft;


                await UserDocument.update({ user: user.id, status: constant.STATUS.PENDING, type: constant.TYPE_DOCUMENT.KYC }, { status: constant.STATUS.CANCELLED });
                let result = await UserDocument.create(valueToSet);
                // self.updateLivePhotoV2([photo, photoLeft, photoRight], modelImage, result);

                log.logFile(client.code, "verifyUpdateKYCV4", "Success", {
                    "reqId": req.id,
                    "type": client.code,
                    "category": "operation",
                    "action": "verifyUpdateKYCV4",
                    "date": new Date().toISOString(),
                    "user": {
                        id: user.id,
                        phone: user.phone, name: user.name,
                        offer: user.offer,
                        ip: req.ipSource,
                        client: client.code,
                        status: user.status
                    },
                    "feature": "audit",
                    "message": client.code + " update KYC v2",
                    "input": {
                        "headers": {
                            // authorization: req.headers.authorization,
                            ipSource: req.ipSource,
                            'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : "",
                            host: req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": {
                            name, email, gender, birth, address, deviceId, nric, oldNric, nricBack, nricFront, photo, passport, passportImage, type, reason, photoRight, photoLeft
                        }
                    },
                    "output": {
                        errorCode: 200,
                        data: {

                        }
                    }
                })

                return res.ok(respCode.get(res, respCode.UPDATE_KYC_OK));

            } else {
                return res.error(respCode.get(res, { message: rs }));
            }
        } catch (err) {
            log.logFile('UserCtrl', 'verifyUpdateKYC', 'User.verifyAction', err.stack);
            return res.serverError();

        }
    },

    // automaticallyUpdateKyc: async (data, user, client) => {
    //     try {
    //         let { name, email, gender, birth, address, deviceId, nric, nricImages, oldNric, passportInfo, kycType, portrait, portraitLeft, portraitRight, portraitMovement } = data;
    //         let nricFront = nricImages.front;
    //         let nricBack = nricImages.back;
    //         let passportImage = passportInfo.image
    //         let type = kycType ? kycType : constant.KYC_TYPE.NEW_NRIC;
    //         name = validateData.validateStringName(name, 'uppercase');
    //         gender = validateData.validateGender(gender);
    //         let passport = passportInfo;
    //         let checkBirth = await validateData.validateBirth(data);
    //         if (checkBirth.status) {
    //             return respCode.WRONG_FORMAT_BIRTH;
    //         } else {
    //             birth = checkBirth.data;
    //         }
    //         if (!name || !deviceId || !gender || !portrait || !common.validateNameImage(portrait) || !common.validateNameImage(portraitLeft) || !common.validateNameImage(portraitRight) || !common.validateNameImage(portraitMovement)) {
    //             return respCode.INVALID_PARAMS;
    //         }
    //         let infoOld = {
    //             email: user.email,
    //             nric: user.nric,
    //             nricImages: user.nricImages,
    //             address: user.address,
    //             name: user.name,
    //             gender: user.gender,
    //             birth: user.birth,
    //             portrait: user.portrait,
    //             portraitRight: user.portraitRight,
    //             portraitLeft: user.portraitLeft,
    //             oldNric: user.oldNric ? user.oldNric : '',
    //             passportInfo: user.passportInfo ? user.passportInfo : '',
    //             kycType: user.kycType ? user.kycType : ""

    //         }

    //         let valueToSet = {
    //             name, user: user.id, email, gender, birth, address,
    //             client: client.code, infoOld, kycType: type, phone: user.phone, offerOld: user.offer
    //         }
    //         let modelImage = client.code + '/' + user.code + '/' + common.uuid();
    //         // check for new format nric
    //         if (type == constant.KYC_TYPE.NEW_NRIC) {
    //             if (!nricBack || !nricFront || !nric || !common.validateNameImage(nricFront) || !common.validateNameImage(nricBack) || portrait == nricFront || portrait == nricBack || nricFront == nricBack) {
    //                 return respCode.INVALID_NEW_NRIC
    //             }
    //             try {
    //                 nric = typeof nric == 'string' ? JSON.parse(nric) : nric;
    //             } catch (err) {
    //                 return respCode.INVALID_NEW_NRIC;
    //             }
    //             let checkNewNric = validateData.validateTypeNewNRIC({ nric: nric, nricFront, nricBack });
    //             if (checkNewNric.status) {
    //                 return respCode.INVALID_NEW_NRIC;
    //             }
    //             let validateUniqueKYC = await validateData.validateUniqueKYC(type, client.code, { nric: nric }, user);
    //             if (!validateUniqueKYC.status) {
    //                 return respCode.ERR_EXISTED_KYC;
    //             }
    //             let linkFront = await common.copyImage(nricFront, '', modelImage, 'nricFront');
    //             if (!linkFront)
    //                 return respCode.WRONG_FRONT_NRIC_IMAGE;
    //             let linkBack = await common.copyImage(nricBack, '', modelImage, 'nricBack');
    //             if (!linkBack)
    //                 return respCode.WRONG_BACK_NRIC_IMAGE;
    //             valueToSet.nricImages = {
    //                 front: linkFront,
    //                 back: linkBack
    //             }
    //             valueToSet.nric = {
    //                 code: nric.code,
    //                 name: nric.name,
    //                 type: nric.type,
    //                 number: nric.number
    //             }

    //         }
    //         // check passport
    //         else if (type == constant.KYC_TYPE.PASSPORT) {
    //             if (!passport || !passportImage || !common.validateNameImage(passportImage) || portrait == passportImage) {
    //                 return respCode.INVALID_PASSPORT;
    //             }
    //             try {
    //                 passport = typeof passport == 'string' ? JSON.parse(passport) : passport;
    //             } catch (err) {
    //                 return respCode.INVALID_PASSPORT;
    //             }

    //             if (!passport.countryCode || !passport.passportNo || !passport.expireDate)
    //                 return respCode.INVALID_PASSPORT;
    //             let checkExpiryDate = validateData.validateExpiryDate('', '', passport.expireDate);
    //             if (checkExpiryDate.status) {
    //                 return respCode.WRONG_PASSPORT_EXPIRY_DATE;

    //             }
    //             let validateUniqueKYC = await validateData.validateUniqueKYC(type, client.code, { passport: passport }, user);
    //             if (!validateUniqueKYC.status) {
    //                 return respCode.ERR_EXISTED_PASSPORT;
    //             }
    //             let linkPassport = await common.copyImage(passportImage, '', modelImage, 'passportImage');
    //             if (!linkPassport) {
    //                 return respCode.WRONG_PASSPORT_IMAGE;
    //             }
    //             valueToSet.passportInfo = {
    //                 countryCode: passport.countryCode,
    //                 passportNo: passport.passportNo,
    //                 expireDate: passport.expireDate,
    //                 image: linkPassport
    //             }
    //         }
    //         else {
    //             return respCode.INVALID_PARAMS;
    //         }
    //         let linkPhoto = await common.copyImage(portrait, '', modelImage, 'portrait');
    //         if (!linkPhoto)
    //             return respCode.WRONG_PORTRAIT_PHOTO;
    //         // let livePhotoRs = await common.generateVideo(
    //         //     [portrait, portraitLeft, portraitRight, portraitMovement],
    //         //     {
    //         //         accessKeyId: Config.data.AMAZONE_S3.subConfigs.ACCESS_KEY_ID_TMP.value,
    //         //         secretAccessKey: Config.data.AMAZONE_S3.subConfigs.SECRET_ACCESS_KEY_TMP.value
    //         //     },
    //         //     Config.data.AMAZONE_S3.subConfigs.BUCKET_TMP.value,
    //         //     Config.data.AMAZONE_S3.subConfigs.S3_BUCKET_NAME_UPLOAD.value,
    //         //     modelImage);
    //         // if (!livePhotoRs || livePhotoRs.err !== 200) {
    //         //     return respCode.WRONG_PORTRAIT_PHOTO;
    //         // }
    //         // let linkPhotoRight = await common.copyImage(photoRight, '', modelImage, 'portraitRight');
    //         // if (!linkPhotoRight)
    //         //     return respCode.WRONG_FORMAT_PORTRAIT_RIGHT;
    //         // let linkPhotoLeft = await common.copyImage(photoLeft, '', modelImage, 'portraitLeft');
    //         // if (!linkPhotoLeft)
    //         //     return respCode.WRONG_FORMAT_PORTRAIT_LEFT;

    //         valueToSet.photo = linkPhoto;
    //         // valueToSet.livePhoto = livePhotoRs.data
    //         // valueToSet.portraitRight = linkPhotoRight;
    //         // valueToSet.portraitLeft = linkPhotoLeft;

    //         let result = await UserDocument.create(valueToSet);
    //         self.updateLivePhoto([portrait, portraitLeft, portraitRight, portraitMovement], modelImage, result);
    //         return respCode.UPDATE_KYC_OK;
    //     } catch (err) {
    //         log.logFile('UserCtrl', 'verifyUpdateKYC', 'User.verifyAction', err.stack);
    //         return respCode.INTERNAL_SERVER_ERROR;

    //     }
    // },
    // 06-04-2023. To remove google mlkit detection, wink
    automaticallyUpdateKycV2: async (data, user, client) => {
        try {
            let { name, email, gender, birth, address, deviceId, nric, electoral, nricImages, oldNric, passportInfo, kycType, portrait, portraitLeft, portraitRight, electoralImages } = data;
            let nricFront = nricImages?.front;
            let nricBack = nricImages?.back;
            let electoralFront = electoralImages?.front;
            let electoralBack = electoralImages?.back;
            let passportImage = passportInfo.image
            let type = kycType ? kycType : constant.KYC_TYPE.ID_CARD;
            name = validateData.validateStringName(name, 'uppercase');
            gender = validateData.validateGender(gender);
            let passport = passportInfo;
            try {
                passport = typeof passport == 'string' ? JSON.parse(passport) : passport;
            } catch (err) {
                return respCode.INVALID_PASSPORT;
            }
            let checkBirth = await validateData.validateBirth(data);
            if (checkBirth.status) {
                return respCode.WRONG_FORMAT_BIRTH;
            } else {
                birth = checkBirth.data;
            }
            if (!name || !deviceId || !gender || !portrait || !common.validateNameImage(portrait) || !common.validateNameImage(portraitLeft) || !common.validateNameImage(portraitRight)) {
                return respCode.INVALID_PARAMS;
            }
            // let infoOld = {
            //     email: user.email,
            //     nric: user.nric,
            //     electoral: user.electoral,
            //     nricImages: user.nricImages,
            //     electoralImages: user.electoralImages,
            //     address: user.address,
            //     name: user.name,
            //     gender: user.gender,
            //     birth: user.birth,
            //     portrait: user.portrait,
            //     portraitRight: user.portraitRight,
            //     portraitLeft: user.portraitLeft,
            //     oldNric: user.oldNric ? user.oldNric : '',
            //     passportInfo: user.passportInfo ? user.passportInfo : '',
            //     kycType: user.kycType ? user.kycType : "",
            //     country: user.country,
            //     province: user.province,
            //     district: user.district,
            //     township: user.township,
            //     isResident: user.isResident

            // }

            let valueToSet = {
                name, user: user.id, email, gender, birth, address,
                client: client.code, infoOld: {}, kycType: type, phone: user.phone, offerOld: '',
                country: user.country, province: user.province, district: user.district, township: user.township,
                portraitRight, portraitLeft
            }
            let modelImage = client.code + '/' + user.code + '/' + common.uuid();
            // check for new format nric
            if (type == constant.KYC_TYPE.ID_CARD) {
                if (!nricBack || !nricFront || !nric || !common.validateNameImage(nricFront) || !common.validateNameImage(nricBack) || portrait == nricFront || portrait == nricBack || nricFront == nricBack) {
                    return respCode.INVALID_ID_CARD;
                }
                try {
                    nric = typeof nric == 'string' ? JSON.parse(nric) : nric;
                } catch (err) {
                    return respCode.INVALID_ID_CARD;
                }
                let checkNewNric = validateData.validateTypeIdCard({ nric: nric, nricFront, nricBack });
                if (checkNewNric.status) {
                    return respCode.INVALID_ID_CARD;
                }
                let validateUniqueKYC = await validateData.validateUniqueKYC(type, client.code, { nric: nric, passport: passport }, user);
                if (!validateUniqueKYC.status) {
                    return respCode.ERR_EXISTED_KYC;
                }
                // let linkFront = await common.copyImage(nricFront, '', modelImage, 'nricFront');
                // if (!linkFront)
                //     return respCode.WRONG_FRONT_NRIC_IMAGE;
                // let linkBack = await common.copyImage(nricBack, '', modelImage, 'nricBack');
                // if (!linkBack)
                //     return respCode.WRONG_BACK_NRIC_IMAGE;
                valueToSet.nricImages = {
                    front: nricFront,
                    back: nricBack
                }
                valueToSet.nric = {
                    idNumber: nric.idNumber,
                    type: kycType,
                    issueDate: nric.issueDate,
                    expireDate: nric.expireDate
                }
                if (passport && passport.passportNo) {
                    valueToSet.passportInfo = {
                        countryCode: passport.countryCode,
                        passportNo: passport.passportNo,
                        expireDate: passport.expireDate,
                        image: passportImage
                    }
                }

            }
            else if (type == constant.KYC_TYPE.ELECTION) {
                if (!electoralBack || !electoralFront || !electoral || !common.validateNameImage(electoralFront) || !common.validateNameImage(electoralBack) || portrait == electoralFront || portrait == electoralBack || electoralFront == electoralBack) {
                    return respCode.INVALID_NEW_ELECTION
                }
                try {
                    electoral = typeof electoral == 'string' ? JSON.parse(electoral) : electoral;
                } catch (err) {
                    return respCode.INVALID_NEW_ELECTION;
                }
                let checkNewNric = validateData.validateTypeElectoral({ electoral: electoral, electoralFront, electoralBack });
                if (checkNewNric.status) {
                    return respCode.INVALID_NEW_ELECTION;
                }
                let validateUniqueKYC = await validateData.validateUniqueKYC(type, client.code, { electoral: electoral, passport: passport }, user);
                if (!validateUniqueKYC.status) {
                    return respCode.ERR_EXISTED_KYC;
                }
                // let linkFront = await common.copyImage(nricFront, '', modelImage, 'nricFront');
                // if (!linkFront)
                //     return respCode.WRONG_FRONT_NRIC_IMAGE;
                // let linkBack = await common.copyImage(nricBack, '', modelImage, 'nricBack');
                // if (!linkBack)
                //     return respCode.WRONG_BACK_NRIC_IMAGE;
                valueToSet.electoralImages = {
                    front: electoralFront,
                    back: electoralBack
                }
                valueToSet.electoral = {
                    idNumber: electoral.idNumber,
                    type: kycType,
                    issueDate: electoral.issueDate,
                    expireDate: electoral.expireDate
                }
                if (passport && passport.passportNo) {
                    valueToSet.passportInfo = {
                        countryCode: passport.countryCode,
                        passportNo: passport.passportNo,
                        expireDate: passport.expireDate,
                        image: passportImage
                    }
                }

            }
            // check passport
            else if (type == constant.KYC_TYPE.PASSPORT) {
                if (!passport || !passportImage || !common.validateNameImage(passportImage) || portrait == passportImage) {
                    return respCode.INVALID_PASSPORT;
                }
                try {
                    passport = typeof passport == 'string' ? JSON.parse(passport) : passport;
                } catch (err) {
                    return respCode.INVALID_PASSPORT;
                }

                if (!passport.passportNo || !passport.expireDate || !passport.issueDate)
                    return respCode.INVALID_PASSPORT;
                let checkExpiryDate = validateData.validateExpiryDate('', '', passport.expireDate);
                if (checkExpiryDate.status) {
                    return respCode.WRONG_PASSPORT_EXPIRY_DATE;
                }
                let checkIssueDate = validateData.validateIssueDate('', '', passport.issueDate);
                if (checkIssueDate.status) {
                    return respCode.WRONG_PASSPORT_ISSUE_DATE;
                }
                let validateUniqueKYC = await validateData.validateUniqueKYC(type, client.code, { passport: passport }, user);
                if (!validateUniqueKYC.status) {
                    return respCode.ERR_EXISTED_PASSPORT;
                }
                // let linkPassport = await common.copyImage(passportImage, '', modelImage, 'passportImage');
                // if (!linkPassport) {
                //     return respCode.WRONG_PASSPORT_IMAGE;
                // }
                valueToSet.passportInfo = {
                    countryCode: passport.countryCode,
                    passportNo: passport.passportNo,
                    expireDate: passport.expireDate,
                    image: passportImage
                }
            }
            else {
                return respCode.INVALID_PARAMS;
            }
            // let linkPhoto = await common.copyImage(portrait, '', modelImage, 'portrait');
            // if (!linkPhoto)
            //     return respCode.WRONG_PORTRAIT_PHOTO;
            // let livePhotoRs = await common.generateVideo(
            //     [portrait, portraitLeft, portraitRight],
            //     {
            //         accessKeyId: Config.data.AMAZONE_S3.subConfigs.ACCESS_KEY_ID_TMP.value,
            //         secretAccessKey: Config.data.AMAZONE_S3.subConfigs.SECRET_ACCESS_KEY_TMP.value
            //     },
            //     Config.data.AMAZONE_S3.subConfigs.BUCKET_TMP.value,
            //     Config.data.AMAZONE_S3.subConfigs.S3_BUCKET_NAME_UPLOAD.value,
            //     modelImage);
            // if (!livePhotoRs || livePhotoRs.err !== 200) {
            //     return respCode.WRONG_PORTRAIT_PHOTO;
            // }
            // let linkPhotoRight = await common.copyImage(photoRight, '', modelImage, 'portraitRight');
            // if (!linkPhotoRight)
            //     return respCode.WRONG_FORMAT_PORTRAIT_RIGHT;
            // let linkPhotoLeft = await common.copyImage(photoLeft, '', modelImage, 'portraitLeft');
            // if (!linkPhotoLeft)
            //     return respCode.WRONG_FORMAT_PORTRAIT_LEFT;

            valueToSet.photo = portrait;
            // valueToSet.livePhoto = livePhotoRs.data
            // valueToSet.portraitRight = linkPhotoRight;
            // valueToSet.portraitLeft = linkPhotoLeft;

            let result = await UserDocument.create(valueToSet);
            // self.updateLivePhotoV2([portrait, portraitLeft, portraitRight], modelImage, result);
            return respCode.UPDATE_KYC_OK;
        } catch (err) {
            log.logFile('UserCtrl', 'verifyUpdateKYC', 'User.verifyAction', err.stack);
            return respCode.INTERNAL_SERVER_ERROR;

        }
    },

    // updateLivePhoto: async (images, modelImage, userDocument) => {
    //     try {
    //         let storageProvider = Config.data.AMAZONE_S3.subConfigs.STORAGE_SERVICE.value;

    //         let accessKeyId = configEnv[`${storageProvider.toUpperCase()}`]?.ACCESS_KEY_ID_TMP?.value || null;
    //         let secretAccessKey = configEnv[`${storageProvider.toUpperCase()}`]?.SECRET_ACCESS_KEY_TMP?.value || null;
            
    //         let credentials = (accessKeyId && secretAccessKey) ? { accessKeyId, secretAccessKey } : null;

    //         let livePhotoRs = await common.generateVideo(
    //             images,
    //             credentials,
    //             Config.data.AMAZONE_S3.subConfigs.BUCKET_TMP.value,
    //             Config.data.AMAZONE_S3.subConfigs.S3_BUCKET_NAME_UPLOAD.value,
    //             modelImage);
    //         if (!livePhotoRs || livePhotoRs.err !== 200) {
    //             log.logFile('UserCtrl', 'verifyUpdateKYC', 'error', JSON.stringify(livePhotoRs));
    //             return;
    //         }

    //         await UserDocument.updateOne({ id: userDocument.id }).set({ livePhoto: livePhotoRs.data });
    //     } catch (error) {
    //         log.logFile('UserCtrl', 'updateLivePhoto', 'error', error.stack);
    //     }
    // },

    // 06-04-2023. To remove google mlkit detection, wink
    updateLivePhotoV2: async (images, modelImage, userDocument) => {
        try {
            // dev 06 remove for code base
            // let livePhotoRs = await common.generateVideoV2(
            //     images,
            //     {
            //         accessKeyId: Config.data.AMAZONE_S3.subConfigs.ACCESS_KEY_ID_TMP.value,
            //         secretAccessKey: Config.data.AMAZONE_S3.subConfigs.SECRET_ACCESS_KEY_TMP.value
            //     },
            //     Config.data.AMAZONE_S3.subConfigs.BUCKET_TMP.value,
            //     Config.data.AMAZONE_S3.subConfigs.S3_BUCKET_NAME_UPLOAD.value,
            //     modelImage);
            // if (!livePhotoRs || livePhotoRs.err !== 200) {
            //     log.logFile('UserCtrl', 'verifyUpdateKYC', 'error', JSON.stringify(livePhotoRs));
            //     return;
            // }

            // await UserDocument.updateOne({ id: userDocument.id }).set({ livePhoto: "" });
        } catch (error) {
            log.logFile('UserCtrl', 'updateLivePhoto', 'error', error.stack);
        }
    },

    // verifyUpdateKYCV2: async (req, res) => {
    //     try {
    //         let { user, client } = req.info;
    //         let { name, email, gender, birth, address, deviceId, otp, pin, nric, oldNric, nricBack, nricFront, photo, passport, passportImage, type, reason } = req.body;
    //         gender = gender ? common.capitalizeFirstLetter(gender) : '';
    //         birth = birth ? new Date(birth) : '';
    //         type = type ? type : constant.KYC_TYPE.NEW_NRIC;
    //         if (!name || !birth || !deviceId || (gender && gender != 'Female' && gender != 'Male') || !photo || !common.validateNameImage(photo)) {
    //             return res.invalidParams()
    //         }
    //         let rs = await User.verifyAction({ otp, pin, user, client, deviceId, url: req.url, ip: req.ipSource });
    //         if (rs && rs.err == respCode.OK.err) {
    //             let infoOld = {
    //                 email: user.email,
    //                 nric: user.nric,
    //                 nricImages: user.nricImages,
    //                 address: user.address,
    //                 name: user.name,
    //                 gender: user.gender,
    //                 birth: user.birth,
    //                 portrait: user.portrait,
    //                 oldNric: user.oldNric ? user.oldNric : '',
    //                 passportInfo: user.passportInfo ? user.passportInfo : '',
    //                 kycType: user.kycType ? user.kycType : constant.KYC_TYPE.NEW_NRIC

    //             }
    //             let valueToSet = {
    //                 name, user: user.id, email, gender, birth, address,
    //                 client: client.code, infoOld, kycType: type, phone: user.phone, reason: reason, offerOld: user.offer
    //             }
    //             // check for new format nric
    //             if (type == constant.KYC_TYPE.NEW_NRIC) {
    //                 if (!nricBack || !nricFront || !nric || !common.validateNameImage(nricFront) || !common.validateNameImage(nricBack) || photo == nricFront || photo == nricBack || nricFront == nricBack) {
    //                     return res.invalidParams();
    //                 }
    //                 try {
    //                     nric = JSON.parse(nric);
    //                 } catch (err) {
    //                     return res.invalidParams();
    //                 }
    //                 if (!nric.code || !nric.name || !nric.type || !nric.number)
    //                     return res.invalidParams();
    //                 let linkFront = await common.copyImage(nricFront, '', client.code);
    //                 if (!linkFront)
    //                     return res.invalidParams();
    //                 let linkBack = await common.copyImage(nricBack, '', client.code);
    //                 if (!linkBack)
    //                     return res.invalidParams();
    //                 // valueToSet.nricImages = [
    //                 //     { type: 'front', url: linkFront },
    //                 //     { type: 'back', url: linkBack }
    //                 // ];
    //                 valueToSet.nricImages = {
    //                     front: linkFront,
    //                     back: linkBack
    //                 }
    //                 valueToSet.nric = {
    //                     code: nric.code,
    //                     name: nric.name,
    //                     type: nric.type,
    //                     number: nric.number
    //                 }

    //             }
    //             // check old format
    //             else if (type == constant.KYC_TYPE.OLD_NRIC) {
    //                 if (!nricBack || !nricFront || !oldNric || !common.validateNameImage(nricFront) || !common.validateNameImage(nricBack) || photo == nricFront || photo == nricBack || nricFront == nricBack) {
    //                     return res.invalidParams();
    //                 }
    //                 let linkFront = await common.copyImage(nricFront, '', client.code);
    //                 if (!linkFront)
    //                     return res.invalidParams();
    //                 let linkBack = await common.copyImage(nricBack, '', client.code);
    //                 if (!linkBack)
    //                     return res.invalidParams();
    //                 // valueToSet.nricImages = [
    //                 //     { type: 'front', url: linkFront },
    //                 //     { type: 'back', url: linkBack }
    //                 // ];
    //                 valueToSet.nricImages = {
    //                     front: linkFront,
    //                     back: linkBack
    //                 }
    //                 valueToSet.oldNric = oldNric
    //             }

    //             // check passport
    //             else if (type == constant.KYC_TYPE.PASSPORT) {
    //                 if (!passport || !passportImage || !common.validateNameImage(passportImage) || photo == passportImage) {
    //                     return res.invalidParams();
    //                 }
    //                 try {
    //                     passport = JSON.parse(passport);
    //                 } catch (err) {
    //                     return res.invalidParams();
    //                 }
    //                 let linkPassport = await common.copyImage(passportImage, '', client.code);
    //                 if (!linkPassport || !passport.countryCode || !passport.passportNo || !passport.expireDate)
    //                     return res.invalidParams();
    //                 valueToSet.passportInfo = {
    //                     countryCode: passport.countryCode,
    //                     passportNo: passport.passportNo,
    //                     expireDate: passport.expireDate,
    //                     image: linkPassport
    //                 }
    //             }
    //             else {
    //                 return res.invalidParams();
    //             }
    //             let linkPhoto = await common.copyImage(photo, '', client.code);
    //             if (!linkPhoto)
    //                 return res.invalidParams();
    //             valueToSet.photo = linkPhoto;

    //             await UserDocument.update({ user: user.id, status: constant.STATUS.PENDING, type: constant.TYPE_DOCUMENT.KYC }, { status: constant.STATUS.CANCELLED });
    //             await UserDocument.create(valueToSet);
    //             return res.ok(respCode.get(res, respCode.UPDATE_KYC_OK));

    //         } else {
    //             return res.error(respCode.get(res, rs));
    //         }
    //     } catch (err) {
    //         log.logFile('UserCtrl', 'verifyUpdateKYC', 'User.verifyAction', err.stack);
    //         res.serverError();

    //     }
    // },

    // verifyUpdateKYC_V2: async (req, res) => {
    //     try {
    //         let { user, client } = req.info;
    //         let { name, email, gender, birth, address, nric, deviceId, otp, pin, nricBack, nricFront, photo } = req.body;
    //         gender = gender ? common.capitalizeFirstLetter(gender) : '';
    //         if (!name || !nric || !birth || !deviceId || (gender && gender != 'Female' && gender != 'Male') || !photo || !nricBack || !nricFront) {
    //             return res.invalidParams()
    //         }
    //         try {
    //             nric = JSON.parse(nric);
    //         } catch (err) {
    //             return res.invalidParams();
    //         }
    //         birth = new Date(birth);
    //         let infoOld = {
    //             email: user.email,
    //             nric: user.nric,
    //             nricImages: user.nricImages,
    //             address: user.address,
    //             name: user.name,
    //             gender: user.gender,
    //             birth: user.birth,
    //             portrait: user.portrait
    //         }
    //         if (!common.validateNameImage(nricFront) || !common.validateNameImage(nricBack) || !common.validateNameImage(photo))
    //             return res.invalidParams();
    //         if (photo == nricFront || photo == nricBack || nricFront == nricBack) {
    //             return res.invalidParams();
    //         }
    //         let rs = await User.verifyAction({ otp, pin, user, client });
    //         if (rs && rs.err == respCode.OK.err) {
    //             let linkFront = await common.copyImage(nricFront);
    //             if (!linkFront)
    //                 return res.invalidParams();
    //             let linkBack = await common.copyImage(nricBack);
    //             if (!linkBack)
    //                 return res.invalidParams();
    //             let linkPhoto = await common.copyImage(photo);
    //             if (!linkPhoto)
    //                 return res.invalidParams();
    //             let valueToSet = {
    //                 name, user: user.id, email, gender, birth, address, nric: nric,
    //                 nricImages: [
    //                     { type: 'front', url: linkFront },
    //                     { type: 'back', url: linkBack }
    //                 ],
    //                 client: client.code, infoOld, photo: linkPhoto
    //             }
    //             let upt = await UserDocument.update({ user: user.id, status: constant.STATUS.PENDING, type: constant.TYPE_DOCUMENT.KYC }, { status: constant.STATUS.CANCELLED });
    //             let crt = await UserDocument.create(valueToSet);
    //             return res.ok(respCode.get(res, respCode.UPDATE_KYC_OK));
    //         }
    //         else {
    //             return res.error(respCode.get(res, rs));
    //         }
    //     } catch (err) {
    //         log.logFile('UserCtrl', 'verifyUpdateKYC', 'User.verifyAction', err.stack);
    //         res.serverError();

    //     }
    // },



    /*
     -Dev01 edit 10/12/2019
    @editor3: Dev04 Fixed Report Data 24-Dec-2019 For GitLab IssueID#692 Approve Documents Search by DateRange and Export Excel
    */
    getDocumentList: async (req, res) => {
        let { user, client } = req.info;
        let { skip, limit, status, search, userId, startDate, endDate, approvedStDate, approvedEdDate, kycType, passport } = req.body;

        skip = skip || 0;
        limit = limit > 0 ? limit : constant.NUM_LIST_ITEM;
        search = search || "";
        let selectFields = ['id', 'name', 'email', 'user', 'gender', 'birth', 'kycType', 'nric', 'oldNric', 'passportInfo', 'client', 'status', 'createdAt', 'updatedAt', 'statusChangedAt', 'statusChangedBy', 'remark', 'electoral'];

        let objCustomer = await Customer.findOne({ phone: search }).select(['id', 'name']);
        let sUserId = objCustomer ? objCustomer.id : null;

        let options = {
            where: {
                or: [
                    {
                        name: { 'contains': search }
                    },
                    {
                        'nric.number': { 'contains': search }
                    },
                    {
                        'nric.name': { 'contains': search }
                    },
                    {
                        'statusChangedBy.name': { 'contains': search }
                    }
                ],
                type: constant.TYPE_DOCUMENT.KYC,
                'passportInfo.passportNo': { 'contains': passport || '' }
            }
        }



        if (startDate && endDate) {
            options.where.createdAt = { '>=': common.getDateTimeFormat(startDate, 'start'), '<=': common.getDateTimeFormat(endDate, 'end') }
        }

        if (approvedStDate && approvedEdDate) {
            options.where.statusChangedAt = { '>=': common.getDateTimeFormat(approvedStDate, 'start'), '<=': common.getDateTimeFormat(approvedEdDate, 'end') }
        }

        if (!userId && sUserId) {
            userId = sUserId;
            options.where.or.push({ user: userId });
        }

        if (userId) {
            options.where.user = userId
        }

        if (status && status.length > 0) {
            options.where.status = status
        }

        if (kycType) {
            options.where.kycType = kycType
        }

        let userInfo = {};
        let count = await UserDocument.count(options).meta({ enableExperimentalDeepTargets: true })

        if (!req.body.exportdata) {
            options.skip = skip
            options.limit = limit
        }
        options.select = selectFields;
        let objDocuments = await UserDocument.find(options).sort('id DESC').meta({ enableExperimentalDeepTargets: true })

        let data = [];
        for (let item of objDocuments) {
            item.link = Config.data.AMAZONE_S3.subConfigs.LINK_URL.value ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value : "";
            item.photo = Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + item.photo
            item.userInfo = await Customer.findOne({ where: { id: item.user }, select: ['id', 'name', 'phone'] })
        }

        //for export data
        if (req.body.exportdata) {
            objDocuments.forEach(obj => {
                obj.birthDate = moment(obj.birth).format('YYYY-MM-DD');
                obj.createdDate = moment(obj.createdAt).format('YYYY-MM-DD HH:mm');
                obj.approvedDate = moment(obj.statusChangedAt).format('YYYY-MM-DD HH:mm');
                obj.nricNo = '';
                obj.kycType = obj.kycType || 'idCard';
                if (obj.kycType != 'passport') {
                    obj.nricNo = obj.nric && obj.nric.code ? obj.nric.code + "/" + obj.nric.name + "(" + obj.nric.type + ")" + obj.nric.number : obj.oldNric;
                }
                obj.passport = obj.passportInfo && obj.passportInfo.countryCode ? obj.passportInfo.countryCode + "-" + obj.passportInfo.passportNo : "-";
                obj.passportExpire = obj.passportInfo && obj.passportInfo.countryCode ? obj.passportInfo.expireDate : "-";
                obj.link = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value;
                obj.nric = obj.nric || {};
                obj.electoral = obj.electoral || {};
            });
            return { data: objDocuments };
        } else {
            return res.ok({ data: objDocuments, count: count });
        }
    },

    /*
    @editor3: Dev04 Fixed Report Data 24-Dec-2019 For GitLab IssueID#692 Approve Documents Search by DateRange and Export Excel
    */
    exportDocuments: async (req, res) => {
        let { startDate, endDate, approvedStDate, approvedEdDate } = req.body;
        req.body.limit = -1;
        req.body.exportdata = true;
        if ((!startDate || !endDate) && (!approvedStDate && !approvedEdDate)) {
            return res.error({
                err: 400,
                message: "Please choose created dates. You can download records for only 31 days."
            });
        }
        if ((!approvedStDate || !approvedEdDate) && (!startDate && !endDate)) {
            return res.error({
                err: 400,
                message: "Please choose Approved dates. You can download records for only 31 days."
            });
        }

        if (startDate && endDate) {
            let duration = moment(endDate).diff(moment(startDate), 'days');
            if (duration > 31) {
                return res.error({
                    err: 400,
                    message: "You can download records for only 31 days."
                });
            }
        }

        if (approvedStDate && approvedEdDate) {
            let appDuration = moment(approvedEdDate).diff(moment(approvedStDate), 'days');
            if (appDuration > 31) {
                return res.error({
                    err: 400,
                    message: "You can download records for only 31 days."
                });
            }
        }

        let objData = await self.getDocumentList(req, res);
        // return res.json(objData);
        let dt = await exportFile.genFile({ data: objData.data }, constant.EXPORT_TEMP.USER_DOCUMENTS, constant.EXPORT_NAME.USER_DOCUMENTS);
        return res.ok(dt);
    },

    getFullKYC: async (req, res) => {
        let { userId } = req.body;
        let { user, client } = req.info;
        try {
            if (client.code == 'customer') {
                userId = user.id;
            }

            let objDocuments = await UserDocument.find({ where: { user: userId } }).limit(1);
            if (objDocuments && objDocuments.length > 0) {
                let userInfo = await Customer.findOne({ where: { id: objDocuments[0].user } });
                let objOffer = await OfferFactory.findOne({ where: { id: userInfo.offer }, select: ['id', 'name', 'level'] }).then();
                userInfo.offerInfo = objOffer;
                objDocuments[0].userInfo = userInfo;
            }
            res.ok({ data: objDocuments[0] ? objDocuments[0] : '' });
        } catch (err) {
            return res.serverError();
        }
    },

    updateOffer: async (userInfo, valueToSet) => {
        let objOffer = await OfferFactory.findOne({ id: userInfo.offer })
        let upgradeLevel = (objOffer.level >= 2) ? objOffer.level : objOffer.level + 1;
        let upgradeOfferInfo = await OfferFactory.findOne({ where: { level: upgradeLevel, role: objOffer.role, status: 1 }, select: ['id', 'name', 'level'] });
        // valueToSet = { offer: upgradeOfferInfo.id };
        valueToSet.offer = upgradeOfferInfo.id;
        if (upgradeOfferInfo) {
            valueToSet.offer = upgradeOfferInfo.id;
            let result = await Customer.updateOne({ id: userInfo.id }).set(valueToSet)
            return result;
        } else {
            return false;
        }


    },

    downGradeOffer: async (userInfo) => {
        OfferFactory.findOne({ id: userInfo.offer }).then(async (objOffer) => {
            let downGradeLevel = objOffer.level > 1 ? objOffer.level - 1 : 1;
            let downGradeOfferInfo = await OfferFactory.findOne({ level: downGradeLevel, 'role': objOffer.role }).select(['id', 'name', 'level']);
            if (downGradeOfferInfo) {
                let valueToSet = { offer: downGradeOfferInfo.id };
                Customer.updateOne({ id: userInfo.id }).set(valueToSet).then(result => {
                    return result;
                });
            }
        })
    },


    /**** For Admin
          * @author  Dev04
          * @function: approveKYC
          * @creator  : Dev04: init function
          * @editor1 : Dev04: Add remark when approveKYC (17/1/2020)
          * @editor2 : Dev02: changed toISOString() => new Date() (18/1/2020)
          * @edited3  : Dev04: 4Apr2020 for KYC New_Old Nric and Passport
          * @edited4  : Dev02: Add offerNew (16/05/2020)
 
       */
    approveKYC: async (req, res) => {
        let { id, remark } = req.body;
        let { user, client } = req.info;
        let statusChangedBy = { id: user.id, name: user.name, roles: user.roles };

        try {
            let valueToSet = {
                status: UserDocument.STATUS.APPROVED,
                statusChangedAt: new Date(),
                statusChangedBy: statusChangedBy,
                remark: remark || ""
            }
            let result = await UserDocument.findOne({ id: id, status: constant.STATUS.PENDING });
            if (!result)
                return res.invalidParams();
            let userInfo = await Customer.findOne({ where: { id: result.user }, select: ['id', 'name', 'offer', 'phone', 'type'] });

            let validateUniqueKYC = await validateData.validateUniqueKYC(result.kycType, result.client, { nric: result.nric, oldNric: result.oldNric, passport: result.passportInfo, electoral: result.electoral }, userInfo);
            if (!validateUniqueKYC.status) {
                return res.error({ message: validateUniqueKYC.errMessage });
            }

            // let updateCus = await Customer.update({
            //     where: {
            //         id: userInfo.id
            //     }
            // }, {
            //         email: result.email,
            //         nric: result.nric,
            //         nricImages: result.nricImages,
            //         kycType: result.kycType || 'newNric',
            //         oldNric: result.oldNric || '',
            //         passportInfo: result.passportInfo || {},
            //         address: result.address,
            //         name: result.name,
            //         gender: result.gender,
            //         birth: result.birth,
            //         portrait: result.portrait ? result.portrait : result.photo,
            //         avatar: result.portrait ? result.portrait : result.photo,
            //     })
            let valueSetUser = {
                email: result.email,
                nric: result.nric,
                nricImages: result.nricImages,
                kycType: result.kycType || 'newNric',
                oldNric: result.oldNric || '',
                passportInfo: result.passportInfo || {},
                address: result.address,
                name: result.name,
                gender: result.gender,
                birth: result.birth,
                portrait: result.portrait ? result.portrait : result.photo,
                livePhoto: result.livePhoto,
                portraitRight: result.portraitRight,
                portraitLeft: result.portraitLeft,
                // avatar: result.portrait ? result.portrait : result.photo
            }
            let upgradeUserInfo = await self.updateOffer(userInfo, valueSetUser);
            if (upgradeUserInfo) {
                valueToSet.offerNew = upgradeUserInfo.offer;
                result = await UserDocument.updateOne({ id: id }, valueToSet)
                userInfo.remark = remark
                pubsub.publish('APPROVE_KYC', { user: userInfo });
                result.userInfo = upgradeUserInfo;


                log.logFile(client.code, 'approveKYC', 'SUCCESS', {
                    "reqId": req.id,
                    "type": client.code,
                    "category": "operation",
                    "action": 'approveKYC',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": client.code + ' approveKYC',
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": {
                            document: { ...req.body, status: constant.STATUS.PENDING },
                            user: { id: userInfo.id, phone: userInfo.phone, name: userInfo.name, offer: userInfo.offer, status: userInfo.status }
                        }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': {
                            document: { ...req.body, status: result.status },
                            user: { id: upgradeUserInfo.id, phone: upgradeUserInfo.phone, name: upgradeUserInfo.name, offer: upgradeUserInfo.offer, status: upgradeUserInfo.status }

                        }
                    }
                });

                return res.ok({ data: result });
            }
            else {
                return res.error(respCode.get(res, respCode.ERR_OFFER_CONFIG));
            }

        } catch (err) {
            return res.serverError({ message: err.message });
        }


    },

    /**** For Admin
         * @author  Dev04
         * @function: resetStatusKYC
         * @creator  : Dev04: init function
         * @editor1 : Tuyen Nt: (07/10/2019)
         * @editor2 : Dev02: changed toISOString() => new Date() (18/1/2020)
         * @edited  : Dev04: 4Apr2020 for KYC New_Old Nric and Passport
      */
    resetStatusKYC: async (req, res) => {
        let { id, remark } = req.body;
        if (!id) {
            return res.badRequest();
        }

        let objCheck = await UserDocument.findOne({ id: id });
        if (!objCheck) {
            return res.badRequest();
        }

        let { user, client } = req.info;
        let statusChangedBy = { id: user.id, name: user.name, roles: user.roles };

        let valueToSet = {
            status: UserDocument.STATUS.PENDING,
            statusChangedAt: new Date(),
            statusChangedBy: statusChangedBy,
            remark: remark || '',
            offerNew: ""
        }

        let result = await UserDocument.updateOne({ id: id }).set(valueToSet);
        let userInfo = await Customer.findOne({ id: result.user }).select(['id', 'name', 'offer', 'phone']);
        // if (result.infoOld) {
        //     let updateCus = await Customer.update({ id: userInfo.id })
        //         .set({
        //             email: result.infoOld.email,
        //             kycType: result.infoOld.kycType || "newNric",
        //             nric: result.infoOld.nric,
        //             nricImages: result.infoOld.nricImages,
        //             oldNric: result.infoOld.oldNric || '',
        //             passportInfo: result.infoOld.passportInfo || {},
        //             address: result.infoOld.address,
        //             name: result.infoOld.name,
        //             gender: result.infoOld.gender,
        //             birth: result.infoOld.birth,
        //             portrait: result.infoOld.portrait
        //         });
        // }
        let valueSetUser = {}, downGradeUserInfo = null;
        if (result.infoOld) {
            valueSetUser = {
                email: result.infoOld.email,
                kycType: result.infoOld.kycType || "",
                nric: result.infoOld.nric,
                nricImages: result.infoOld.nricImages,
                oldNric: result.infoOld.oldNric || '',
                passportInfo: result.infoOld.passportInfo || {},
                address: result.infoOld.address,
                name: result.infoOld.name,
                gender: result.infoOld.gender,
                birth: result.infoOld.birth,
                portrait: result.infoOld.portrait,
                livePhoto: result.infoOld.livePhoto,
                offer: result.offerOld

            }
        }
        if (result.offerOld) {
            downGradeUserInfo = await Customer.update({ id: userInfo.id }).set(valueSetUser);
        }
        else {
            downGradeUserInfo = await self.downGradeOffer(userInfo, valueSetUser);
        }
        userInfo.remark = remark
        pubsub.publish('RESET_KYC', { user: userInfo });
        result.userInfo = downGradeUserInfo;


        log.logFile(client.code, 'resetStatusKYC', 'SUCCESS', {
            "reqId": req.id,
            "type": client.code,
            "category": "operation",
            "action": 'resetStatusKYC',
            "date": new Date().toISOString(),
            "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
            "feature": "audit",
            "message": client.code + ' resetStatusKYC',
            "input": {
                "headers": {
                    'clientip': req.headers.clientip,
                    'ipSource': req.ipSource,
                    'accept-language': req.headers['accept-language'],
                    'content-length': req.headers['content-length'],
                    'country': req.headers['cloudfront-viewer-country'] || undefined,
                    'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                },
                "body": {
                    document: { ...req.body, status: constant.STATUS.PENDING },
                    user: { id: userInfo.id, phone: userInfo.phone, name: userInfo.name, offer: userInfo.offer, status: userInfo.status }
                }
            },
            "output": {
                'statusCode': 200,
                'data': {}
            }
        });

        return res.ok({ data: result });

    },

    // Edit by Dev04 17Jan2020 Add remark when refuseKYC
    /**** For Admin
         * @author  Dev04
         * @function: refuseKYC
         * @creator  : Dev04: init function
          * @editor1 : Dev04: Add remark when approveKYC (17/1/2020)
         * @editor2 : Dev02: changed toISOString() => new Date() (18/1/2020)
      */
    refuseKYC: async (req, res) => {
        let { id, remark } = req.body;
        let { user, client } = req.info;
        let statusChangedBy = { id: user.id, name: user.name, roles: user.roles };
        try {
            let valueToSet = {
                status: "refused",
                remark: remark || "",
                statusChangedAt: new Date(),
                statusChangedBy: statusChangedBy
            }
            let result = await UserDocument.update({ id: id }, valueToSet)
            let userInfo = await Customer.findOne({ where: { id: result[0].user }, select: ['id', 'name', 'phone'] });
            result[0].userInfo = userInfo;
            userInfo.remark = remark
            pubsub.publish('REFUSE_KYC', { user: userInfo })


            log.logFile(client.code, 'refuseKYC', 'SUCCESS', {
                "reqId": req.id,
                "type": client.code,
                "category": "operation",
                "action": 'refuseKYC',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": client.code + ' refuseKYC',
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": {
                        document: { ...req.body, status: constant.STATUS.PENDING },
                        user: { id: userInfo.id, phone: userInfo.phone, name: userInfo.name, offer: userInfo.offer, status: userInfo.status }
                    }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });


            return res.ok({ data: result[0] })

        } catch (err) {
            res.serverError({ message: err.message })
        }
    },

    /**** For Mobile
             * @author  Dev02
             * @function: getProfile
             * @creator  : Dev02: init function
             * @editor1 : Dev02: add attribute isUpgrade (10/3/2020)
             * @editor2 : Dev02: add check nric (12/12/2020)

          */
    getProfile: async (req, res) => {
        try {
            let { user, client } = req.info;
            let profile = user;

            if (profile.avatar) {
                profile.avatar = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + profile.avatar;
            }

            log.logFile(req.info.client?.code, 'getProfile', 'SUCCESS', {
                "reqId": req.id,
                "type": req.info.client?.code,
                "category": "operation",
                "action": 'Get profile',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": `${req.info.client?.code}: Get profile`,
                "input": {
                    "headers": common.getHeadersLog(req),
                    "body": { ...req.body }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });

            if (client.code != 'officer') {
                profile = common.filterPublicFields(req.info.client.code, user);
                if (profile.accountNumber) {
                    profile.accountNumber = crypto.decrypt(profile.accountNumber);
                    profile.bankAccountNo = profile.accountNumber;
                }
                if (profile.nric && profile.nric.code && profile.nric.name && profile.nric.type && profile.nric.number) {
                    profile.nric = profile.nric.code + "/" + profile.nric.name + "(" + profile.nric.type + ")" + profile.nric.number
                }
                else {
                    profile.nric = '';
                }
                // profile.nric = (profile.ownerInfo) ? profile.ownerInfo.nrc : profile.nric
                if (profile.owner && profile.owner.id && (profile.isSub || profile.isSubMerchant)) {
                    let owner = await sails.models[client.code].findOne({ where: { id: user.owner.id } }).select(sails.models[client.code].PUBLIC_FIELDS);
                    profile.owner = owner && owner.id ? owner : user.owner;
                    profile.offer = owner && owner.offer ? owner.offer : user.offer;
                }
                // let poc = await Pocket.findOne({ user: user.id, client: client.code, isDefault: true, type: Pocket.TYPE.PRIMARY });
                let poc;
                if (client == constant.CLIENT.CUSTOMER) {
                    poc = await Pocket.getBalance({ user: user.id, client: client.code, isDefault: true, type: Pocket.TYPE.PRIMARY }, Pocket.PUBLIC_FIELDS);
                }

                // if (poc) {
                //     profile.balance = poc.balance ? poc.balance : 0;
                //     profile.currency = poc.currency;
                // }
                // else {
                //     profile.balance = 0;
                //     profile.currency = Config.data.LOCAL_CURRENCY.value;
                // }
                profile.balance = poc?.balance ? poc.balance : 0;
                profile.currency = poc && poc?.currency ? poc.currency : Config.data.LOCAL_CURRENCY.value;
                profile.birth = profile.birth ? moment(profile.birth).format('YYYY-MM-DD') : '';
                let offers = await OfferFactory.findOne({ where: { id: profile.offer }, select: ['id', 'name', 'level'] });
                if (offers) {
                    let upgrade = await OfferFactory.find({ where: { level: { '>': offers.level }, role: client.code }, select: ['id', 'name'] }).sort('level ASC').limit(1);
                    profile.isUpgrade = upgrade && upgrade.length > 0 ? true : false;
                    // profile.levelUpgrade = upgrade && upgrade.length > 0 ? upgrade[0] : '';
                }
                if (client.code == 'agent' && Object.values(Config.data.FILE_UPLOAD_SETTING.subConfigs.AGENT.value.offerMapping).includes(profile.offer)) {
                    profile.isMasterAgent = true
                }
                profile.offer = offers ? offers.name : '';


                res.ok({ data: profile });

            }
            else {
                res.ok({ data: profile });

            }
        }
        catch (err) {
            log.logFile('UserController', 'getProfile', err.stack)
            return res.serverError()

        }
    },
    getProfileOfficer: (req, res) => {
        try {
            let { user, client } = req.info;
            let profile = user;

            if (profile.avatar) {
                profile.avatar = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + profile.avatar;
            }
            res.ok({ data: profile });

        } catch (err) {
            return res.serverError()

        }
    },

    /****
           * @author  Dev02
           * @function: getProfileWithId
           * @creator  : Dev02: init function (11/05/2020)
        */
    getProfileWithId: async (req, res) => {
        try {
            let { user, client } = req.info;
            let profile = user;

            if (client.code != 'officer') {
                profile = common.filterPublicFields(req.info.client.code, user);
                if (profile.accountNumber) {
                    profile.accountNumber = crypto.decrypt(profile.accountNumber);
                    profile.bankAccountNo = profile.accountNumber;
                }
                profile.birth = profile.birth ? moment(profile.birth).format('YYYY-MM-DD') : '';
                let offers = await OfferFactory.findOne({ where: { id: profile.offer }, select: ['id', 'name', 'level'] });
                profile.offer = offers ? offers.name : '';
                profile.link = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value;
                if (profile.kycType == 'newNric' && profile.nric && (!profile.nric.code || !profile.nric.name || !profile.nric.type || !profile.nric.number)) {
                    profile.nric = '';
                }
                if (profile.ownerInfo) delete profile.ownerInfo;
                let owner = user.owner && user.owner.id ? user.owner : user;
                if (client.code == 'merchant') {
                    let roles = user.isSubMerchant ? user.roles : constant.ROLES.OWNER;
                    let permissions = await ClientRole.getPermissionByUser({ user: owner, code: client.code, channel: constant.CHANNEL_APPLICATION.MOBILE, roles: roles });
                    profile.permissions = permissions ? permissions : [];
                }
                if (client.code == 'agent') {
                    let roles = user.isSub ? user.roles : constant.ROLES.OWNER;
                    let permissions = await ClientRole.getPermissionByUser({ user: owner, code: client.code, channel: constant.CHANNEL_APPLICATION.MOBILE, roles: roles });
                    profile.permissions = permissions ? permissions : [];
                }
                res.ok({ data: profile });

            }
            else {
                res.ok({ data: profile });
            }
        }
        catch (err) {
            log.logFile('UserController', 'getProfile', err.stack)
            return res.serverError()

        }
    },

    /**** For Mobile
                * @author  Dev02
                * @function: getProfileCustomer
                * @creator  : Dev02: init function (05/05/2020)
             */
    getProfileCustomer: async (req, res) => {
        try {
            let { user, client } = req.info;
            let profile = user;
            // profile = common.filterPublicFields(req.info.client.code, user);
            //profile.avatar = profile.avatar && Config.data.AMAZONE_S3 && Config.data.AMAZONE_S3.subConfigs.LINK_STATIC ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + profile.avatar : profile.avatar;
            profile.birth = profile.birth ? moment(profile.birth).format('MM/DD/YYYY') : '';
            profile.kycConfig = user.type == 'retail' ? await self.getKycOptions(profile) : null;
            if (profile.offer) {
                let offers = await OfferFactory.findOne({ where: { id: profile.offer }, select: ['id', 'name', 'level'] });
                profile.offer = offers ? offers.name : '';
                profile.level = offers.level;

            }
            if (profile.kycType == 'newNric' && profile.nric && (!profile.nric.code || !profile.nric.name || !profile.nric.type || !profile.nric.number)) {
                profile.nric = '';
            }
            let doc = await UserDocument.find({ where: { user: user.id, client: client.code } }).limit(1).sort('id desc');
            profile.document = doc[0] ? doc[0] : "";
            profile.link = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value;
            if (profile.document) {
                profile.document.previewURLs = {}
                if (profile.document.documents && Object.values(profile.document.documents).some(i => i)) {
                    Object.keys(profile.document.documents).forEach(k => {
                        if (profile.document.documents[k]) profile.document.previewURLs[k] = awsS3.requestTempLink({ fileName: profile.document.documents[k] })?.url
                    })
                }

                if (profile.document.productImage) profile.document.previewURLs.productImage = awsS3.requestTempLink({ fileName: profile.document.productImage })?.url
                if (profile.document.shopImage) profile.document.previewURLs.shopImage = awsS3.requestTempLink({ fileName: profile.document.shopImage })?.url
                if (profile.document.selfieLocation) profile.document.previewURLs.selfieLocation = awsS3.requestTempLink({ fileName: profile.document.selfieLocation })?.url
                if (profile.document.signatureImage) profile.document.previewURLs.signatureImage = awsS3.requestTempLink({ fileName: profile.document.signatureImage })?.url
            }
            profile.merchantInfo = await Merchant.findOne({ code: profile.code, status: constant.STATUS.ACTIVE }).select(['qrcode', 'merchantId', 'billerId']);
            if (profile.merchantInfo) {
                let shopDefault = await Shop.findOne({ isDefault: true, 'owner.id': profile.merchantInfo.id }).select(['terminals', 'shortName', 'name', 'shopImages']).meta({ enableExperimentalDeepTargets: true })
                profile.merchantInfo.tid = shopDefault && shopDefault.terminals && shopDefault.terminals[0] && shopDefault.terminals[0].tid
                profile.merchantInfo.shopName = shopDefault?.name
                profile.merchantInfo.shopShortName = shopDefault?.shortName
                profile.merchantInfo.shopImage = shopDefault?.shopImages
                delete profile.merchantInfo.id
            }
            if (profile.document.status === 'refused') {
                // check blacklist upgrade KYM
                let blacklists = await Blacklist.find({
                    where: {
                        'blockLevel.type': Blacklist.LEVEL.UPGRADE_KYM,
                        or: [
                            { 'blockBy.citizenId': profile.citizenId },
                            { 'blockBy.phone': profile.phone },
                            { 'blockBy.deviceId': req.body.deviceId },
                        ]
                    }
                })
                    .sort('createdAt DESC')
                    .limit(1)
                    .meta({ enableExperimentalDeepTargets: true });
                if (blacklists.length) {
                    profile.document.allowReUpgrade = false
                    if (blacklists[0].expiredAt && moment().diff(moment(blacklists[0].expiredAt)) >= 0) profile.document.allowReUpgrade = true
                }
            }
            log.logFile(req.info.client?.code, 'getProfileCustomer', 'SUCCESS', {
                "reqId": req.id,
                "type": req.info.client?.code,
                "category": "operation",
                "action": 'getProfileCustomer',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": `${req.info.client?.code}: Get profile customer`,
                "input": {
                    "headers": common.getHeadersLog(req),
                    "body": { ...req.body }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });



            return res.ok({ data: profile });
        } catch (err) {
            log.logFile('UserController', 'getProfileCustomer', err.stack)
            return res.serverError()

        }
    },

    requestDynamicContent: async (req, res) => {
        try {
            let { slotName } = req.body;
            let { user } = req.info;
            if (!slotName) return res.invalidParams();

            let userMarketingInfo = user.marketingInfo || {}

            let result = await restApi.doRequest({
                method: 'GET',
                url: `${Config.data.DIGITAL_MARKETING.value}${Config.data.DIGITAL_MARKETING.subConfigs.DWC_ENDPOINT.value.replace('slotNamePlaceholder', slotName)}`,
                headers: {
                    Cookie: `mautic_device_id=${userMarketingInfo.deviceId}; mtc_id=${userMarketingInfo.contactId}; mtc_sid=${userMarketingInfo.deviceId}`,
                    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36'
                }
            })
            log.logFile(req.info.client?.code, 'requestDynamicContent', 'SUCCESS', {
                "reqId": req.id,
                "type": req.info.client?.code,
                "category": "digitalmarketing",
                "action": 'Request Pop-up banner',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": `${req.info.client?.code}: Request Pop-up banner`,
                "input": {
                    "headers": common.getHeadersLog(req),
                    "body": { ...req.body }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });


            res.ok({ dynamicContent: result.content })
        } catch (e) {
            log.logFile('UserController', 'requestDynamicContent', 'error', (e || {}).message);
            res.ok({ dynamicContent: '' })
        }
    },

    /**
     * officer, agent action
     */
    getUserProfile: (req, res) => {
        let { code, phone, userClient } = req.body;
        let { user, client } = req.info;

        if ((!phone && !code) || !userClient || !_.includes(['agent', 'customer', 'officer'], userClient))
            return res.invalidParams();

        phone = common.standardizedPhone(phone);

        sails.models[userClient].findOne({ or: [{ phone }, { code }] }).then(userProfile => {
            if (!userProfile)
                // return res.notFound({ message: res.i18n('err_account_not_found') });
                return res.notFound();
            if (userProfile.kycType == 'newNric' && userProfile.nric && (!userProfile.nric.code || !userProfile.nric.name || !userProfile.nric.type || !userProfile.nric.number)) {
                userProfile.nric = '';
            }
            Balance.findOne({ user: userProfile.id }).then(balance => {
                userProfile.balance = balance.wallets[Config.data.LOCAL_CURRENCY.value].value;
                res.ok({ data: userProfile });
            })
        })
    },

    // resetPIN: async (req, res) => {
    //     try {
    //         let { client } = req.info;
    //         let { deviceId, phone } = req.body;
    //         let ip = req.ipSource ? req.ipSource : req.ip;

    //         if (!deviceId || !phone)
    //             return res.invalidParams();
    //         let authQuery = {
    //             or: [{
    //                 phone
    //             }, { code: phone }], client: client.code, status: Auth.STATUS.ACTIVE
    //         };
    //         let auths = await Auth.findOne(authQuery);
    //         if (auths) {
    //             let otps = auth.generateOtp();
    //             let opts = {
    //                 user: auths.user,
    //                 url: req.url,
    //                 ip: req.ipSource,
    //                 deviceId: deviceId,
    //                 otp: crypto.encrypt(otps),
    //                 phone: phone,
    //                 client: client,
    //                 expired: moment().add(Config.data.OTP_EXPIRY.subConfigs.OTP_LOGIN_EXPIRY.value, 'minutes').add(30, 'seconds').toDate(),
    //                 type: OTP.TYPE.RESET_MPIN
    //             }
    //             let uptOtp = await OTP.update({ deviceId, phone, client: client.code }, { expired: new Date(), type: OTP.TYPE.RESET_MPIN });
    //             let otp = await OTP.createOtpV2(opts);
    //             SMS.sendSmsToPhone({ tmpCode: constant.TEMPLATE_IDS.OTP_VERIFY_FORGOT_PASSWORD, data: { value: otps, expiredAt: otp?.expired }, cliTags: [client.code], usrTags: { user: { phone: phone, client: client?.code } } });

    //             return res.ok({ otp: true });
    //         }
    //         else {
    //             return res.error(respCode.get(res, respCode.ERR_NOEXISTED_ACCOUNT));
    //         }
    //     } catch (err) {
    //         log.logFile('UserController', 'resetPIN', err.message)
    //         return res.serverError();
    //     }
    // },

    /**** For Mobile
   * @author  Dev02
   * @function: resetPinV2 (use birth to verify)
   * @creator  : Dev02: init function(31/3/2020)
   **/
    resetPinV2: async (req, res) => {
        try {
            let { client } = req.info;
            let { deviceId, phone, birth } = req.body;
            let ip = req.ipSource ? req.ipSource : req.ip;

            if (!deviceId || !phone || !birth || !client)
                return res.invalidParams();
            let authQuery = {
                or: [{
                    phone
                }, { code: phone }], client: client.code, status: Auth.STATUS.ACTIVE
            };
            let user = await sails.models[client.code].findOne({ phone: phone, status: { '!=': constant.STATUS.CLOSED } });
            if (!user) {
                return res.error(respCode.get(res, respCode.ERR_NOEXISTED_ACCOUNT));
            }
            else if (!user.birth || moment(user.birth).format('MM/DD/YYYY') != birth) {
                // pubsub.publish('PIN_OTP_FAILED', {
                //     phone, user: user.id, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.RESET_PIN, deviceId, ip, createdBy: { id: user.id, phone, client: client.code }
                // });
                let authenFailureLogs = await AuthHistory.handleAuthorizationFailure({
                    phone, user: user.id, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.RESET_PIN, deviceId, ip, createdBy: { id: user.id, phone, client: client.code }
                })
                return res.error(respCode.get(res, { ...respCode.INVALID_BIRTH, authenFailureLogs: authenFailureLogs }));
            }
            let auths = await Auth.findOne(authQuery);
            if (auths) {
                let otps = auth.generateOtp();
                let opts = {
                    user: auths.user,
                    url: req.url,
                    ip: req.ipSource,
                    deviceId: deviceId,
                    otp: crypto.encrypt(otps),
                    phone: phone,
                    client: client,
                    expired: moment().add(Config.data.OTP_EXPIRY.subConfigs.OTP_LOGIN_EXPIRY.value, 'minutes').add(30, 'seconds').toDate(),
                    type: OTP.TYPE.RESET_MPIN
                }
                let uptOtp = await OTP.update({ deviceId, phone, client: client.code }, { expired: new Date(), type: OTP.TYPE.RESET_MPIN });
                let otp = await OTP.createOtpV2(opts);
                SMS.sendSmsToPhone({ tmpCode: constant.TEMPLATE_IDS.OTP_VERIFY_FORGOT_PASSWORD, data: { value: otps, expiredAt: otp?.expired }, cliTags: [client.code], usrTags: { user: { phone: phone, client: client?.code } } });
                pubsub.publish('RESET_PIN_OTP_FAILED', {
                    phone, user: user.id, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.RESET_PIN, deviceId, ip, createdBy: { id: user.id, phone, client: client.code }
                });
                return res.ok({ otp: true });
            }
            else {
                return res.error(respCode.get(res, respCode.ERR_NOEXISTED_ACCOUNT));
            }
        } catch (err) {
            log.logFile('UserController', 'resetPIN', err.message)
            return res.serverError();
        }
    },

    /**** For Mobile
  * @author  Dev02
  * @function: resetPinByUserId (use birth to verify)
  * @creator  : Dev02: init function(05/05/2020)
  **/
    resetPinWithId: async (req, res) => {
        try {
            let { client, infoAuth } = req.info;
            let { deviceId, phone, userId, nric, oldNric, passport, type, electoral, birth } = req.body;
            let ip = req.ipSource ? req.ipSource : req.ip;
            if (!deviceId || !phone || typeof phone != 'string' || !client || !userId || !type || !birth || (type != constant.KYC_TYPE.ID_CARD && type != constant.KYC_TYPE.ELECTION && type != constant.KYC_TYPE.PASSPORT) || (type == constant.KYC_TYPE.ID_CARD && !nric) || (type == constant.KYC_TYPE.ELECTION && !electoral) || (type == constant.KYC_TYPE.PASSPORT && !passport)) {
                return res.invalidParams();
            }

            // let authQuery = {
            //     where: {
            //         or: [
            //             { code: userId },
            //             { 'owner.code': userId },
            //         ],
            //         phone: phone,
            //         client: client.code, status: constant.STATUS.ACTIVE
            //     }
            // };
            let user = await sails.models[client.code].findOne({ phone: phone, status: { '!=': constant.STATUS.CLOSED } });
            if (!user || (user.code != userId && (!user.owner || !user.owner.code)) || (user.owner && user.owner.code && user.owner.code != userId)) {
                // return res.error(respCode.get(res, respCode.ERR_NOEXISTED_ACCOUNT));
                return res.error(respCode.get(res, respCode.ERR_ACCOUNT_RESET_WITH_ID));
            }
            // else if (!user.birth || moment(user.birth).format('MM/DD/YYYY') != birth) {
            //     return res.error(respCode.get(res, respCode.INVALID_BIRTH));
            // }

            if (!user.birth || moment(user.birth).format('MM/DD/YYYY') != birth) {
                pubsub.publish('PIN_OTP_FAILED', {
                    phone, user: user.id, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.RESET_PIN, deviceId, ip, createdBy: { id: user.id, phone, client: client.code }
                });
                return res.error(respCode.get(res, respCode.INVALID_BIRTH));
            }

            // if (type != user.kycType) {
            //     pubsub.publish('PIN_OTP_FAILED', {
            //         phone, user: user.id, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.RESET_PIN, deviceId, ip, createdBy: { id: user.id, phone, client: client.code }
            //     });
            //     return res.error(respCode.get(res, respCode.ERR_ACCOUNT_RESET_WITH_ID));
            // }
            if (type == constant.KYC_TYPE.ID_CARD) {
                try {
                    nric = typeof nric === 'string' ? JSON.parse(nric) : nric;
                } catch (err) {
                    return res.error(respCode.get(res, respCode.INVALID_IDCARD));
                }
                if (type != user.kycType || !user.nric || !nric.idNumber || nric.idNumber != user.nric.idNumber) {
                    pubsub.publish('PIN_OTP_FAILED', {
                        phone, user: user.id, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.RESET_PIN, deviceId, ip, createdBy: { id: user.id, phone, client: client.code }
                    });
                    return res.error(respCode.get(res, respCode.INVALID_IDCARD));
                }

            }
            // check old format
            else if (type == constant.KYC_TYPE.ELECTION) {
                try {
                    electoral = typeof electoral === 'string' ? JSON.parse(electoral) : electoral;
                } catch (err) {
                    return res.error(respCode.get(res, respCode.INVALID_ELECTION));
                }
                if (type != user.kycType || !user.electoral || !electoral.idNumber || electoral.idNumber != user.electoral.idNumber) {
                    pubsub.publish('PIN_OTP_FAILED', {
                        phone, user: user.id, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.RESET_PIN, deviceId, ip, createdBy: { id: user.id, phone, client: client.code }
                    });
                    return res.error(respCode.get(res, respCode.INVALID_ELECTION));
                }

            }

            // check passport
            else if (type == constant.KYC_TYPE.PASSPORT) {
                try {
                    passport = typeof passport === 'string' ? JSON.parse(passport) : passport;
                    if (type != user.kycType || !user.passportInfo || !passport.countryCode || !passport.passportNo || passport.countryCode != user.passportInfo.countryCode || passport.passportNo != user.passportInfo.passportNo) {
                        pubsub.publish('PIN_OTP_FAILED', {
                            phone, user: user.id, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.RESET_PIN, deviceId, ip, createdBy: { id: user.id, phone, client }
                        });
                        return res.error(respCode.get(res, respCode.INVALID_PASSPORT));
                    }

                } catch (err) {
                    return res.error(respCode.get(res, respCode.INVALID_PASSPORT));
                }
            }
            let auths = infoAuth ? infoAuth : await Auth.findOne(authQuery);
            if (auths) {
                let otps = auth.generateOtp();
                let opts = {
                    user: auths.user,
                    url: req.url,
                    ip: req.ipSource,
                    deviceId: deviceId,
                    otp: crypto.encrypt(otps),
                    phone: phone,
                    client: client,
                    expired: moment().add(Config.data.OTP_EXPIRY.subConfigs.OTP_LOGIN_EXPIRY.value, 'minutes').add(30, 'seconds').toDate(),
                    type: OTP.TYPE.RESET_MPIN
                }
                let uptOtp = await OTP.update({ deviceId, phone, client: client.code }, { expired: new Date(), type: OTP.TYPE.RESET_MPIN });
                let otp = await OTP.createOtpV2(opts);
                SMS.sendSmsToPhone({ tmpCode: Config.data.NOTIFICATION.subConfigs.OTP_VERIFY_FORGOT_PASSWORD.value, data: { value: otps, expiredAt: otp.expired }, cliTags: [client.code], usrTags: { user: { phone: phone, client: client?.code } } });
                return res.ok({ otp: true });
            }
            else {
                return res.error(respCode.get(res, respCode.ERR_NOEXISTED_ACCOUNT));
            }
        } catch (err) {
            log.logFile('UserController', 'resetPinWithId', err.message)
            return res.serverError();
        }
    },

    resetPinWithIdV2: async (req, res) => {
        try {
            let { client, infoAuth } = req.info;
            let { deviceId, phone, userId } = req.body;
            if (!deviceId || !phone || typeof phone != 'string' || !userId) {
                return res.invalidParams();
            }

            let user = await sails.models[client.code].findOne({ phone: phone, status: { '!=': constant.STATUS.CLOSED } });
            if (!user || (user.username != userId)) {
                // return res.error(respCode.get(res, respCode.ERR_NOEXISTED_ACCOUNT));
                return res.error(respCode.get(res, respCode.ERR_ACCOUNT_RESET_WITH_ID));
            }

            let auths = infoAuth ? infoAuth : await Auth.findOne(authQuery);
            if (auths) {
                let otps = auth.generateOtp();
                let opts = {
                    user: auths.user,
                    url: req.url,
                    ip: req.ipSource,
                    deviceId: deviceId,
                    otp: crypto.encrypt(otps),
                    phone: phone,
                    client: client,
                    expired: moment().add(Config.data.OTP_EXPIRY.subConfigs.OTP_LOGIN_EXPIRY.value, 'minutes').add(30, 'seconds').toDate(),
                    type: OTP.TYPE.RESET_MPIN
                }
                let uptOtp = await OTP.update({ deviceId, phone, client: client.code }, { expired: new Date(), type: OTP.TYPE.RESET_MPIN });
                let otp = await OTP.createOtpV2(opts);
                SMS.sendSmsToPhone({ tmpCode: Config.data.NOTIFICATION.subConfigs.OTP_VERIFY_FORGOT_PASSWORD.value, data: { value: otps, name: user?.name, surname: user?.surname, expiredAt: otp.expired }, cliTags: [client.code], usrTags: { user: { phone: phone, client: client?.code } } });
                return res.ok({ otp: true });
            }
            else {
                return res.error(respCode.get(res, respCode.ERR_NOEXISTED_ACCOUNT));
            }
        } catch (err) {
            log.logFile('UserController', 'resetPinWithId', err.message)
            return res.serverError();
        }
    },


    /**** For Mobile
      * @author  Dev02
      * @function: pinVerifyOTP
      * @creator  : Dev02: init function
      * @editor1  : Dev02: fix bruteforce((05/05/2020))
 
      **/
    pinVerifyOTP: async (req, res) => {
        try {
            let { otp, code, deviceId, phone } = req.body;
            let { client } = req.info;
            if (!otp || !deviceId || !phone)
                return res.invalidParams();
            let userObj = await sails.models[client.code].findOne({ phone, status: constant.STATUS.ACTIVE }).select(['code', 'name', 'email', 'phone']);
            if (!userObj) return res.error(respCode.get(res, respCode.ERR_NOEXISTED_ACCOUNT));
            let check = await OTP.checkOTPV2({ phone, client: client.code, otp, type: OTP.TYPE.RESET_MPIN, status: 0, deviceId, url: req.url, ip: req.ipSource, user: userObj });

            if (check.status === 0) {
                let aut = await Auth.findOne({ phone, client: client.code, status: Auth.STATUS.ACTIVE });
                if (aut) {
                    let des = await User.destroyToken({ user: aut.user, client: client.code });
                    let tokenInfo = await User.createToken({ user: aut.user, client: client.code, status: Token.STATUS.TEMP, ip: req.ipSource });

                    log.logFile(req.info.client?.code, 'pinVerifyOTP', 'SUCCESS', {
                        "reqId": req.id,
                        "type": req.info.client?.code,
                        "category": "operation",
                        "action": 'Verify OTP for Forgot PIN',
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": `${req.info.client?.code}: Verify OTP for Forgot PIN`,
                        "input": {
                            "headers": common.getHeadersLog(req),
                            "body": { ...req.body }
                        },
                        "output": {
                            'statusCode': 200,
                            'data': {}
                        }
                    });



                    res.ok(Object.assign(tokenInfo));//client check status to create password or login with password
                }
                else {
                    return res.error(respCode.get(res, respCode.ERR_NOEXISTED_ACCOUNT));
                }
            } else {
                return res.error({ message: check.message, err: check.err, authenFailureLogs: check.authenFailureLogs });
            }
        } catch (err) {
            log.logFile('UserCtrl', 'pinVerifyOTP', err.stack);
            return res.serverError();
        }

    },

    /**** For Mobile
     * @author  Dev02
     * @function: pinVerifyOTPWithId
     * @creator  : Dev02: init function
 
 
     **/
    pinVerifyOTPWithId: async (req, res) => {
        try {
            let { otp, userId, deviceId, phone } = req.body;
            let { client } = req.info;
            if (!otp || !deviceId || !phone || !userId)
                return res.invalidParams();
            let check = await OTP.checkOTPV2({ phone, client: client.code, otp, type: OTP.TYPE.RESET_MPIN, status: 0, deviceId, url: req.url, ip: req.ipSource, user: { id: userId, phone: phone, client: client.code } });

            if (check.status === 0) {
                // let aut = await Auth.findOne({ code: userId, phone, client: client.code, status: Auth.STATUS.ACTIVE });
                let aut = await Auth.findOne({ phone, client: client.code, status: Auth.STATUS.ACTIVE });

                if (!aut || (aut.code != userId && (!aut.owner || !aut.owner.code)) || (aut.owner && aut.owner.code && aut.owner.code != userId)) {
                    return res.error(respCode.get(res, respCode.ERR_ACCOUNT_RESET_WITH_ID));
                }
                if (aut) {
                    let des = await User.destroyToken({ user: aut.user, client: client.code });
                    let tokenInfo = await User.createToken({ user: aut.user, client: client.code, status: Token.STATUS.TEMP, ip: req.ipSource });
                    res.ok(Object.assign(tokenInfo));//client check status to create password or login with password
                }
                else {
                    return res.error(respCode.get(res, respCode.ERR_NOEXISTED_ACCOUNT));
                }
            } else {
                return res.error({ message: check.message, err: check.err, authenFailureLogs: check.authenFailureLogs });
            }
        } catch (err) {
            log.logFile('UserCtrl', 'pinVerifyOTP', err.stack);
            return res.serverError();
        }

    },

    // Edit by Dev03 16/10/2019 - Dev01 edit 22/11 fix error update auth
    /**** For Mobile
    * @author  Dev02
    * @function: createNewPin
    * @creator  : Dev02: init function
    * @editor1 :Dev02 add validate common password 06/03/2020)
 
 
 
    */
    createNewPin: async (req, res) => {
        try {
            let { code, deviceId } = req.body;
            let { user, client } = req.info;
            let digitRepeat = Config.data.PASSWORD_SETTING.subConfigs?.PASSWORD_CUSTOMER_DIGITREPEAT?.value || 0;
            let sequenceNumber = Config.data.PASSWORD_SETTING.subConfigs?.PASSWORD_CUSTOMER_SEQUENCENUMBER?.value || 0;
            let recentPasswordLimit = Number(Config.data.PASSWORD_SETTING.subConfigs?.[`NUM_LAST_PASS_${client.code.toUpperCase()}`]?.value) || 10;
            if (!code || !deviceId || !user || !client) {
                return res.invalidParams();
            }
            let phone = user.phone;
            if (auth.commonPassword(code, client)) {
                return res.error(respCode.get(res, respCode.ERR_COMMON_PASSWORD));
            }
            if (!auth.checkPasswordStrength_v1(code, client)) {
                return res.error(respCode.get(res, respCode.ERR_FORMAT_PASSWORD));
            }
            if (!auth.isValidConsecutiveRepeat(code, digitRepeat)) {
                return res.error(respCode.get(res, respCode.ERR_DIGITREPEAT_PASSWORD));
            }
            if (!auth.isValidSequenceConsecutive(code, sequenceNumber)) {
                return res.error(respCode.get(res, respCode.ERR_COMMON_PASSWORD));
            }
            let auths = await Auth.findOne({ phone, client: client.code, status: Auth.STATUS.ACTIVE });
            if (!auths)
                return res.invalidParams();

            let lastPass = auths.lastPass || []
            lastPass = [auths.password, ...lastPass].slice(0, recentPasswordLimit)
            for (const p of lastPass) {
                if (sails.services.auth.comparePassword(code, p)) {
                    let errorDetai = respCode.ERR_SAME_LAST_PASSWORD || {};
                    errorDetai.message = errorDetai.message.replace('{{recentPasswordLimit}}', `${recentPasswordLimit}`);
                    return res.error(errorDetai);
                }
            }
            let password = auth.hashPassword(code);
            let inputCheckSum = Auth.getChecksumData({ ...auths, password, lastPass })
            let checkSumNew = crypto.GenerateSignature({ input: inputCheckSum, key: configEnv.RSA_CHECKSUM_KEY })

            let updated = await Auth.update({ id: auths.id }, { password: password, lastPass, checksum: checkSumNew, askChangePwd: false, expiredAt: null });
            let destroy = await User.destroyToken({ user: auths.user, client: client.code })
            // let newToken = await User.createToken({ user: auths.user, client: client.code, status: Token.STATUS.ACCESS })
            // res.ok(Object.assign(newToken));//client check status to create password or login with password

            user.client = client.code
            pubsub.publish('FORGOT_PIN_SUCCESS', { user });


            log.logFile(client.code, 'createNewPin', 'SUCCESS', {
                "reqId": req.id,
                "type": client.code,
                "category": "authentication",
                "action": 'createNewPin',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": client.code + ':Create New PIN',
                "input": {
                    "headers": common.getHeadersLog(req),
                    "body": { ...req.body }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });


            return res.ok();
        } catch (err) {
            log.logFile('UserCtrl', 'createNewPIN', err.message);
            return res.serverError();
        }


    },

    // Edit by Dev03 16/10/2019 -Dev01 edit in 22.11 add rule for password
    /**** For Mobile
   * @author  Dev02
   * @function: changeMpin
   * @creator  : Dev02: init function
   * @editor1 :Dev02 add validate common password 06/03/2020)
   * @editor2 :Dev02 add bruteforce 07/04/2020)
 
 
   */
    changeMpin: async (req, res) => {
        try {
            let { oldCode, newCode, deviceId } = req.body;
            let { client, user } = req.info;
            let digitRepeat = Config.data.PASSWORD_SETTING.subConfigs?.PASSWORD_CUSTOMER_DIGITREPEAT?.value || 0;
            let sequenceNumber = Config.data.PASSWORD_SETTING.subConfigs?.PASSWORD_CUSTOMER_SEQUENCENUMBER?.value || 0;
            let numLastPass = Config.data.PASSWORD_SETTING.subConfigs?.[`NUM_LAST_PASS_${client.code.toUpperCase()}`]?.value || 0;
            if (!oldCode || !newCode || !deviceId || !client || !user) {
                return res.invalidParams();
            }
            if (oldCode == newCode) {
                return res.error(respCode.get(res, respCode.ERR_SAME_PASSWORD));
            }
            else {
                if (auth.commonPassword(newCode, client)) {
                    return res.error(respCode.get(res, respCode.ERR_COMMON_PASSWORD));
                }
                if (!auth.checkPasswordStrength_v1(newCode, client)) {
                    return res.error(respCode.get(res, respCode.ERR_FORMAT_PASSWORD));
                }
                if (!auth.isValidConsecutiveRepeat(newCode, digitRepeat)) {
                    return res.error(respCode.get(res, respCode.ERR_DIGITREPEAT_PASSWORD));
                }
                if (!auth.isValidSequenceConsecutive(newCode, sequenceNumber)) {
                    return res.error(respCode.get(res, respCode.ERR_COMMON_PASSWORD));
                }
                let options = {
                    where: {
                        phone: user.phone,
                        client: client.code,
                        status: Auth.STATUS.ACTIVE
                    }
                };
                let auths = await Auth.findOne(options)
                if (auths) {
                    if (!sails.services.auth.comparePassword(oldCode, auths.password)) {
                        // pubsub.publish('PIN_OTP_FAILED', {
                        //     phone: user.phone, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.PIN, deviceId: req.body.deviceId, ip: req.body.ip, createdBy: { phone: user.phone, client: client.code }, user: user.id
                        // });
                        let authenFailureLogs = await AuthHistory.handleAuthorizationFailure({
                            phone: user.phone, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.PIN, deviceId: req.body.deviceId, ip: req.body.ip, createdBy: { phone: user.phone, client: client.code }, user: user.id
                        })
                        return res.error(respCode.get(res, { ...respCode.ERR_WRONG_PASSWORD, authenFailureLogs: authenFailureLogs }));
                    }
                    let lastPass = auths.lastPass || []
                    lastPass = lastPass.slice(0, numLastPass)
                    for (const p of lastPass) {
                        if (sails.services.auth.comparePassword(newCode, p)) {
                            return res.error(respCode.get(res, { message: `PIN has been used in the last ${numLastPass} PIN changes. To secure your account, pls enter the other PIN.` }));
                        }
                    }
                    auths.lastPass = [auths.password, ...lastPass] || [];
                    let password = await auth.hashPassword(newCode);
                    let updated = await Auth.update({ where: { id: auths.id } }, { password: password, lastPass: auths.lastPass, checksum: crypto.GenerateSignature({ input: Auth.getChecksumData({ ...auths, password, expiredAt: null }), key: configEnv.RSA_CHECKSUM_KEY }), askChangePwd: false, expiredAt: null })
                    let destroy = await User.destroyToken({ user: user.id, client: client.code });

                    log.logFile(client.code, 'changeMpin', 'SUCCESS', {
                        "reqId": req.id,
                        "type": client.code,
                        "category": "authentication",
                        "action": 'Change Password',
                        "date": new Date().toISOString(),
                        "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                        "feature": "audit",
                        "message": client.code + ' change PIN normally',
                        "input": {
                            "headers": common.getHeadersLog(req),
                            "body": { deviceId, url: req.body.url }
                        },
                        "output": {
                            'statusCode': 200,
                            'data': {}
                        }
                    });
                    pubsub.publish('RESET_PIN_OTP_FAILED', {
                        phone: user.phone, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.PIN, deviceId: req.body.deviceId, ip: req.body.ip, createdBy: { phone: user.phone, client: client.code }, user: user.id
                    });
                    return res.error(respCode.get(res, respCode.CHANGE_PASS_OK));
                }
                else {
                    return res.error(respCode.get(res, respCode.ERR_NOTACTIVE_ACCOUNT));
                }

            }
        } catch (err) {
            log.logFile('UserCtrl', 'changeMpin', err.stack);
            return res.serverError();
        }
    },

    forceChangeMpin: (req, res) => {
        return self.changeMpin(req, res);
    },
    forceCheckMPin: (req, res) => {
        return self.checkMpin(req, res);
    },
    forceValidatePassword: (req, res) => {
        return self.validatePassword(req, res);
    },




    changeTpin: (req, res) => {
        let { oldCode, newCode, deviceId } = req.body;
        let { client, user } = req.info;

        if (!oldCode || !newCode || !deviceId || !client || !user) {
            return res.invalidParams();
        }
        else {
            Tpin.findOne({
                client: client.code, user: user.id, deviceId: deviceId
            }).then(val => {
                if (val) {
                    if (!sails.services.auth.comparePassword(oldCode, val.tpin)) {
                        return res.error(respCode.get(res, respCode.ERR_WRONG_PASSWORD));
                    }
                    else {
                        val.password = auth.hashPassword(newCode);
                        val.save().then(upt => {
                            res.ok();
                        }, err => {
                            res.serverError({ message: err.message });
                        })
                    }
                }


                else {
                    return badRequest();
                }
            })

        }
    },
    uploadAvatar: async (req, res) => {
        try {
            let { user, client } = req.info;
            if (!req.files || !req.files.file) {
                return req.invalidParams()
            }
            else {
                let check = common.validateFileImage(req.files.file, '', client.code);
                if (check) {
                    let dt = await common.uploadImage(req.files.file, '', client.code);
                    console.log('dt', dt);
                    let updated = await sails.models[client.code].update({ where: { id: user.id } }, { avatar: dt.data });
                    return res.ok({
                        data: dt.all.Location
                    })
                }
                else {
                    return res.invalidParams();
                }

            }
        } catch (err) {
            log.logFile('UserController', 'uploadAvatar', err.stack)
            return serverError();

        }
    },

    uploadAvatarV2: async (req, res) => {
        try {
            let { user, client } = req.info;
            let { file } = req.body;
            if (!file) {
                return res.invalidParams();
            }
            else {
                let check = common.validateNameImage(file);
                if (check) {
                    // let filename = `${crypto.SHA256(user.citizenId)}/${uuid.v4()}.${file.mimetype.split('/')[1]}`
                    // let link = await common.copyImage(file, Config.data.AMAZONE_S3.subConfigs.BUCKET_AVATAR.value, filename);
                    sails.models[client.code].update({ where: { id: user.id } }, { avatar: file }).then(updated => {
                        return res.ok({ data: `${Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value}${file}` })
                    })
                }
                else {
                    return res.invalidParams();
                }
            }
        } catch (err) {
            log.logFile('UserController', 'uploadAvatarV2', err.stack)
            return serverError();
        }
    },
    // Dev01 add
    
    addFavourite: async (req, res) => {
        let { list } = req.body;
        let client = req.info.client.code;
        let userId = req.info.user.id;
        let data = [];
        list = typeof list === 'string' ? JSON.parse(list) : list;
        if (!list.length || list.length == 0)
            return res.invalidParams();

        let lsSer = await Service.find({ select: Service.PUBLIC_FIELDS, where: { id: list } })
        if (lsSer.length != list.length) {
            return res.error(respCode.get(res, respCode.BAD_REQUEST));
        }
        let objRes = await sails.models[client].update({ where: { id: userId } }, { favourites: list })
        if (objRes && objRes.length > 0) {
            objRes[0].favourites.forEach(fa => {
                lsSer.forEach(item => {
                    if (item.id == fa) {
                        data.push(item)
                    }
                });
            })
        }

        return res.ok({ data: data });


    },

    // Edit by Dev03 20/10/2019 
    getFavourite: async (req, res) => {
        let client = req.info.client.code;
        let userId = req.info.user.id;
        let options = {
            where: { id: req.info.user.favourites },
            select: Service.PUBLIC_FIELDS,

        }

        let data = await Service.find(options)
        return res.ok({ data: data });

    },

    getBalance: async (req, res) => {
        try {
            let client = req.info.client.code;
            let user = req.info.user;
            let data = await Pocket.getBalance({
                isDefault: true,
                client,
                user: user.owner && user.owner.id ? user.owner.id : user.id,
                category: "wallet"
            }, Pocket.PUBLIC_FIELDS);

            if (data) {
                return res.ok({ data: data });
            }
            else {
                return res.ok({
                    data: {
                        balance: 0, currency: Config.data.LOCAL_CURRENCY.value,
                        reportTrans: ''
                    }
                })
            }

        } catch (err) {
            log.logFile('UserController', 'getBalance', err);
            return res.serverError();

        }
    },

    getRecentTopUP: (req, res) => {
        let client = req.info.client.code;
        let userId = req.info.user.id;

        return res.ok({ data: ['01676108850', '0912887773', '09677102111'] });

    },

    getContactUs1: (req, res) => {
        let client = req.info.client.code;
        let userId = req.info.user.id;

        Config.findOne({ code: 'CONTACT_US' }).then(configs => {
            if (configs) {
                return res.ok({ data: configs.subConfigs });

            }

        })

    },
    getContactUs: async (req, res) => {
        let client = req.info.client.code;
        let userId = req.info.user.id;

        let configs = await Config.findOne({ code: 'CONTACT_US' })
        if (configs) {

            log.logFile(req.info.client?.code, 'getContactUs', 'SUCCESS', {
                "reqId": req.id,
                "type": req.info.client?.code,
                "category": "operation",
                "action": 'Access to contact',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": `${req.info.client?.code}: get contact`,
                "input": {
                    "headers": common.getHeadersLog(req),
                    "body": { ...req.body }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });



            return res.ok({ data: configs.subConfigs });
        }
        else {
            return res.notFound();
        }

    },

    /**
            * @author  Dev02
            * @function: updateLocation use for AGENT, MERCHANT(11/12/2019)
            * @creator :  Dev02 init function (10/12/2019)
            * @editor1 :  Dev02 update location (15/02/2020)
             * @editor2 :  Dev02 remove check subuser (02/12/2020)
 
 
    */
    updateLocation: async (req, res) => {
        try {
            let client = req.info.client.code;
            let { user } = req.info;
            // let userId = req.info.user.id;
            // if (user && user.isSubMerchant) {
            //     return res.forbidden();
            // }
            let { lat, long, province, township, address, country, district } = req.body;
            if (!req.info.user || !lat || !long || Number(lat) == NaN || Number(long) == NaN || !province || !township || !address || !country || !district) {
                return res.invalidParams();
            }
            let countryData = await Country.findOne({ where: { code: country }, select: ['code', 'name'] })
            let provinceData = await Province.findOne({ where: { code: province, country }, select: Province.PUBLIC_FIELDS });
            let districtData = await District.findOne({ where: { code: district, province }, select: District.PUBLIC_FIELDS });
            let townshipData = await Township.findOne({ where: { code: township, district }, select: Township.PUBLIC_FIELDS });
            if (!countryData || !provinceData || !districtData || !townshipData) {
                return res.invalidParams();
            }
            let valueToSet = {
                user: req.info.user.id,
                name: req.info.user.name,
                phone: req.info.user.phone,
                gender: req.info.user.gender,
                lat: Number(lat),
                long: Number(long),
                country: countryData, district: districtData,
                address, province: provinceData, township: townshipData, client,
                type: constant.TYPE_DOCUMENT.LOCATION
            };

            // let upt = await sails.models[client].update({ id: userId }, valueToSet);
            // let upt = await UserDocument.create(valueToSet);
            // let old = await UserDocument.find({ user: user.id, status: constant.STATUS.PENDING, type: constant.TYPE_DOCUMENT.LOCATION }).sort('id desc').limit(1);
            // if (old && !old.length) {
            //     let crt = await UserDocument.create(valueToSet);
            // }
            // else {
            //     let upt = await UserDocument.update({ user: user.id, status: constant.STATUS.PENDING, type: constant.TYPE_DOCUMENT.LOCATION }, valueToSet);
            // }
            let upt = await UserDocument.update({ user: user.id, status: constant.STATUS.PENDING, type: constant.TYPE_DOCUMENT.LOCATION }, { status: constant.STATUS.CANCELLED });
            let crt = await UserDocument.create(valueToSet);
            return res.ok(respCode.get(res, respCode.UPDATE_LOCATION_OK));
        } catch (err) {
            return serverError();
        }
    },



    /**
            * @author  Dev02
            * @function: request Forgot Password for admin (11/12/2019)
            * @editor1 : Dev02 12/12/2019 : change name of function + add expiredAt, config
        */
    requestForgotPwd: async (req, res) => {
        let { phone, deviceId } = req.body;
        let { client } = req.info;

        try {
            if (!phone || !deviceId) {
                return res.invalidParams();
            }
            let officer = await Officer.findOne({
                where: {
                    or: [
                        { phone: phone },
                        { email: phone }
                    ]
                }
            })
            if (!officer) return res.error(respCode.get(res, respCode.ERR_NOEXISTED_ACCOUNT));
            if (officer.status == "locked") return res.error(respCode.get(res, respCode.ERR_INVALID_ACCOUNT));

            let opts = {
                user: officer.id, client: client.code, status: Token.STATUS.RESET_PWD, deviceId: deviceId,
                expiredAt: moment().add(Config.data.TOKEN_EXPIRY.subConfigs.TOKEN_RESET_PWD_TEMP.value, 'minutes').toDate(),
                ip: req.ipSource, channel: Token.CHANNEL.ADMIN
            }
            let tokenInfo = await User.createToken(opts);
            let config = await Config.find({ code: 'NOTIFICATION' });
            if (!config || config.length == 0) {
                log.logFile('UserController', 'requestUrlForgotPWD', 'error not config TEMPLATE_ID_FORGOT_PASSWORD');
                return res.serverError()
            }

            let notification = await Notification.findOne({ code: config[0].subConfigs.TEMPLATE_ID_FORGOT_PASSWORD.value })
            let data = {
                name: officer.name,
                url: req.headers.referer + '#!/confirmResetPassword?reset_password_token=' + tokenInfo.token.token + '&username=' + phone,
                page: req.headers.referer
            }
            let user = Object.assign({ client: client.code }, officer);
            Notification.pushTemplateToSingleUser({ templateId: notification.id, user, data })
            return res.ok()
        } catch (err) {
            log.logFile('UserController', 'requestUrlForgotPWD', 'ERROR', err.stack)
            return res.serverError()
        }
    },

    checkTokenForgotPwd: async (req, res) => {
        try {
            let { username } = req.body;
            let { token } = req.info;

            if (!username || !token) return res.invalidParams();

            let user = await Officer.findOne({ id: token.user })
            if (!user) return res.notFound();

            if ([user.username, user.phone, user.email].indexOf(username) === -1) return res.error(respCode.get(res, respCode.ERR_TOKEN_EXPIRE))
            return res.ok()
        } catch (error) {
            log.logFile('UserController', 'confirmForgotPassword', 'ERROR', error.stack)
            return res.serverError();
        }
    },

    confirmForgotPassword: async (req, res) => {
        let { password, reNewPass, username } = req.body;
        // let { username } = req.info.user;
        let { token, user, client } = req.info;
        if (!username || !password || !reNewPass || !token) return res.invalidParams()

        if (reNewPass !== password) return res.error(respCode.get(res, respCode.ERR_PASSWORD_NOT_SAME))

        let resCheckPass = common.checkIsStrongPassword(password)
        if (resCheckPass.err) {
            return res.error(respCode.get(res, resCheckPass));
        }

        let hashPassword = auth.hashPassword(password)

        // check username and phone
        let officer = await Officer.findOne({ id: token.user, status: constant.STATUS.ACTIVE })
        if (!officer) return res.notFound()
        if ([officer.username, officer.phone, officer.email].indexOf(username) === -1) return res.error(respCode.get(res, respCode.ERR_TOKEN_EXPIRE))
        let rsAuth = await Auth.findOne({ user: officer.id })
        if (!rsAuth) return res.notFound()

        // check new pass and old pass
        if (auth.comparePassword(password, rsAuth.password)) return res.error(respCode.get(res, respCode.ERR_SAME_CURRENT_PASSWORD))

        try {
            let checksum = crypto.GenerateSignature({ input: Auth.getChecksumData({ ...rsAuth, ...{ password: hashPassword, askChangePwd: false } }), key: configEnv.RSA_CHECKSUM_KEY });
            await Auth.update({ id: rsAuth.id }, { password: hashPassword, askChangePwd: false, checksum })
            // remove device and token
            await Token.update({ user: officer.id, client: 'officer' }, { expiredAt: new Date() })
            let devices = await Device.find({ 'user.id': officer.id, client: 'officer' }).meta({ enableExperimentalDeepTargets: true })
            let deviceHisParams = [], deviceIds = []
            for (let i = 0; i < devices.length; i++) {
                deviceIds.push(devices[i].id)
                deviceHisParams.push({
                    action: "forgotpassword",
                    refId: devices[i].id,
                    data: devices[i],
                    createdBy: {
                        id: user.id,
                        name: user.name,
                        phone: user.phone,
                        client: client.code,
                    },
                    valueSet: {}
                })
            }
            await Device.destroy({ id: deviceIds })
            await DeviceHistory.createEach(deviceHisParams)

            if (Config.data.NOTIFICATION && Config.data.NOTIFICATION.subConfigs.RESET_PASSWORD_SUCCESS && Config.data.NOTIFICATION.subConfigs.RESET_PASSWORD_SUCCESS.value) {
                let notification = await Notification.findOne({ code: Config.data.NOTIFICATION.subConfigs.RESET_PASSWORD_SUCCESS.value });
                if (notification) {
                    let user = Object.assign({ client: 'officer' }, officer);
                    let data = { ip: req.ipSource, createdAt: moment().format('YYYY-MM-DD hh:mm'), username: username, name: officer.name };
                    Notification.pushTemplateToSingleUser({
                        templateId: notification.id,
                        user, data
                    });
                }
            }
            return res.ok()
        } catch (err) {
            log.logFile('UserController', 'confirmForgotPassword', 'ERROR', err.stack)
            return res.serverError()
        }
    },

    // Edit by Dev03 26/10/2019 
    searchUser: (req, res) => {
        let { phone, walletId, merchantId, client } = req.body;
        if (!(phone || walletId || merchantId) || !client || (client != 'customer' && client != 'agent' && client != 'merchant' && client != 'biller' && client != 'aggregator' && client != 'corporate'))
            return res.invalidParams();
        // if (client == 'customer' || client == 'agent' || client == 'merchant') {
        let query = { status: constant.STATUS.ACTIVE }
        if (phone) query.phone = phone
        if (walletId) query.code = walletId
        if (merchantId) query.code = merchantId
        // if (type) {
        //     if (type !== 'corporate') return res.invalidParams();
        //     query.type = type
        // }
        if (client === 'biller') {
            query.billerCode = walletId;
            delete query.code
        }
        sails.models[client].findOne({ where: query, select: sails.models[client].PUBLIC_LOCATION }).then(async user => {
            if (!user) {
                return res.error({ message: 'Cannot find user in system.' })
            } else {
                let queryPocket = {
                    user: user.id,
                    client: client,
                    isDefault: true,
                    type: Pocket.TYPE.PRIMARY
                }
                if (client == 'merchant') {
                    let checkCustomer = await Customer.findOne({ code: user.code })
                    if (checkCustomer) {
                        queryPocket.user = checkCustomer.id
                        queryPocket.client = 'customer'
                    } else {
                        queryPocket.user = user.id
                        queryPocket.client = 'merchant'
                    }
                }
                if (client == 'customer') {
                    queryPocket.user = user.id
                    queryPocket.client = client
                }
                Pocket.findOne(queryPocket).then(poc => {
                    if (poc) {
                        user.balance = Number(poc.balance.toString());
                        res.ok({
                            data: user
                        })
                    }
                    else {
                        return res.error({ message: 'Cannot find user in system!' })

                    }
                })

            }

        })
        //  }
        // else if (client == 'biller') {
        //     sails.models[client].findOne({ phone: phone, status: constant.STATUS.ACTIVE }).then(biller => {
        //         if (!biller) {
        //             return res.error({ message: 'Cannot find biller in system.' })
        //         } else {
        //             Pocket.findOne({
        //                 user: biller.id,
        //                 client: client,
        //                 isDefault: true,
        //                 type: Pocket.TYPE.PRIMARY
        //             }).then(poc => {
        //                 if (poc) {
        //                     biller.balance = poc.balance
        //                     res.ok({ data: biller })
        //                 } else {
        //                     return res.error({ message: 'Cannot find biller in system.' })
        //                 }
        //             })
        //         }
        //     })
        // }
    },

    // verifyOtpForgotPwd: async (req, res) => {
    //     try {
    //         let client = req.info.client
    //         let { deviceId, otp, phone } = req.body

    //         if (!deviceId || !otp || !phone) return res.invalidParams()

    //         let result = await OTP.find({ deviceId, phone, client: client.code, value: crypto.encrypt(otp), type: OTP.TYPE.FORGOT_PASSWORD }).sort("id DESC").limit(1)
    //         if (result && result.length > 0) {
    //             if (moment().diff(moment(result[0].expired), 'seconds') >= 0) {
    //                 return res.error(respCode.get(res, respCode.ERR_EXPIRED_OTP));
    //             }
    //             return res.ok()
    //         } else {
    //             return res.error(respCode.get(res, respCode.ERR_INVALID_OTP));
    //         }
    //     } catch (err) {
    //         return res.serverError({ message: err.message })
    //     }
    // }

    updateFavouriteCorporate: async (req, res) => {
        try {
            const { type, corpId } = req.body;
            const { user, client } = req.info;
            if (!type || !corpId || ['add', 'remove'].indexOf(type) == -1) return res.invalidParams();

            const userInfo = await sails.models[client.code].findOne({ id: user.id });
            if (!userInfo) return res.notFound();

            let corporate = await Customer.findOne({ id: corpId });
            if (!corporate) return res.notFound();

            let favoritesCorporate = userInfo.favoritesCorporate ? lodash.clone(userInfo.favoritesCorporate) : []
            if (type == 'add') {
                favoritesCorporate.push(corpId)
            } else if (type == 'remove') {
                favoritesCorporate = favoritesCorporate.filter(i => i != corpId);
            }

            favoritesCorporate = favoritesCorporate.filter((item, index) => favoritesCorporate.findIndex(it => item == it) == index);
            await sails.models[client.code].updateOne({ id: user.id }).set({ favoritesCorporate });

            res.ok();
        } catch (error) {
            sails.log(error);
            res.serverError();
        }
    },

    queryUserBankLinkage: async (req, res) => {
        try {
            let { phone, client, type } = req.body;
            if (!phone || !client) return res.invalidParams();

            let select = ['id', 'phone', 'gender', 'birth', 'nric', 'kycType', 'passportInfo', 'name', 'electoral'];
            if (client == 'merchant' || client == 'agent') select.push('owner')
            else select.push('organizationName')

            let user = await sails.models[client.toLowerCase()].findOne({ where: { phone: phone, status: { '!=': [constant.STATUS.CLOSED, constant.STATUS.LOCKED, constant.STATUS.INIT] } } }).select(select);
            if (!user) return res.notFound();

            if ((client == 'merchant' || client == 'agent') && user.owner && user.owner.id) {
                let ownerInfo = await sails.models[client].findOne({ where: { id: user.owner.id, status: { '!=': [constant.STATUS.CLOSED, constant.STATUS.LOCKED, constant.STATUS.INIT] } } }).select(select);
                if (!ownerInfo) return res.notFound();

                user.kycType = ownerInfo.kycType
                user.nric = ownerInfo.nric
            }

            if (['idCard', 'electoral', 'passport'].indexOf(user.kycType) == -1) return res.badRequest();

            user.birth = moment(user.birth).format('YYYY-MM-DD');
            user.gender = user.gender.charAt(0).toUpperCase();
            if (user.kycType == 'idCard') {
                // user.userUidval = `${user.nric?.idNumber}/${moment(user.nric?.issueDate || "").format("YYYY-MM-DD")}/${moment(user.nric?.expireDate || "").format("YYYY-MM-DD")}`.replace(/ /g, '').toUpperCase();
                user.userUidval = user.nric?.idNumber || "";
            } else if (user.kycType == 'electoral') {
                // user.userUidval = `${user.electoral?.idNumber}/${moment(user.electoral?.issueDate || "").format("YYYY-MM-DD")}/${moment(user.electoral?.expireDate || "").format("YYYY-MM-DD")}`.replace(/ /g, '').toUpperCase();
                user.userUidval = user.electoral?.idNumber || "";
            }
            else {
                // user.userUidval = `${user.passportuser.countryCode}/${moment(user.passportuser.passportNo || "").format("YYYY-MM-DD")}/${moment(user.passportuser.expireDate || "").format("YYYY-MM-DD")}`.replace(/ /g, '').toUpperCase();
                user.userUidval = user.passportInfo.passportNo;
            }
            if (user.organizationName) user.name = user.organizationName

            return res.ok({ data: user });
        } catch (error) {
            log.logFile('UserController', 'queryUserBankLinkage', 'error', error.stack);
        }
    },

    queryBankInfo: async (req, res) => {
        try {
            let { bankAccount } = req.body;
            if (!bankAccount) return res.invalidParams();

            let url = Config.data.BANK_CONFIGURATION.subConfigs.URL.value + Config.data.BANK_CONFIGURATION.subConfigs.VALIDATE_BANK_ACCOUNT.value
            let accInfo = await restApi.request(url, null, { USERACCOUNT: bankAccount, USERID: Config.data.BANK_CONFIGURATION.subConfigs.USERID.value, queryOnly: true });
            if (!accInfo || accInfo.err !== 0) return res.error(accInfo);

            let data = accInfo.data;
            // if (accInfo.data.CTYPE == 'C') data = accInfo.data.CORP
            return res.ok({ data })
        } catch (error) {
            log.logFile('UserController', 'queryBankInfo', 'error', error.stack);
            res.serverError();
        }
    },

    userGetBankInfo: (req, res) => {
        self.queryBankInfo(req, res);
    },

    /**
     * @date 21/03/2022
     * @description for EWA
     * @param {*} req 
     * @param {*} res 
     * @returns 
     */
    userGetCorporateList: async (req, res) => {
        try {
            let { skip, limit, searchText } = req.body;
            skip = skip || 0
            limit = limit || 20

            let result = await restApi.request(Config.data.BRIDGE.value + Config.data.BRIDGE.subConfigs.LOANUNIT_GET_CORPORATELIST.value, null, { skip, limit, searchText });
            if (!result || result.err !== 0) {
                return res.error(result);
            }

            res.ok(result);
        } catch (error) {
            return res.serverError();
        }
    },


    userGetDepartment: async (req, res) => {
        try {
            let { skip, limit, searchText, organizationid } = req.body;
            skip = skip || 0
            limit = limit || 20
            if (!organizationid) return res.invalidParams();

            let result = await restApi.request(Config.data.BRIDGE.value + Config.data.BRIDGE.subConfigs.LOANUNIT_GET_DEPARTMENT.value, null, { skip, limit, searchText, organizationid });
            if (!result || result.err !== 0) {
                return res.error(result);
            }

            res.ok(result);
        } catch (error) {
            return res.serverError();
        }
    },

    userGetEmployeeInfo: async (req, res) => {
        try {
            let { customerPhone, organizationId, departmentId, requestType } = req.body;
            if (!customerPhone || !organizationId || !departmentId) return res.invalidParams();

            let result = await restApi.request(Config.data.BRIDGE.value + Config.data.BRIDGE.subConfigs.LOANUNIT_GET_EMPLOYEEINFO.value, null, { customerPhone, organizationId, departmentId, requestType });
            if (!result || result.err !== 0) {
                return res.error(result);
            }

            res.ok(result);
        } catch (error) {
            return res.serverError();
        }
    },
    userGetEmployeeInfoV2: async (req, res) => {
        try {
            let result = await restApi.request(Config.data.BRIDGE.value + Config.data.BRIDGE.subConfigs.LOANUNIT_GET_EMPLOYEE_INFO_V2.value, null, { phone: req.info.user.phone });
            if (!result || result.err !== 0) {
                return res.error(result);
            }

            res.ok(result);
        } catch (e) {
            return res.serverError();
        }
    },
    userGetEmployeeInfoV3: async (req, res) => {
        try {
            let { company } = req.body;
            let result = await restApi.request(
                Config.data.BRIDGE.value + Config.data.BRIDGE.subConfigs.LOANUNIT_GET_EMPLOYEE_INFO_V3.value,
                null,
                { phone: req.info.user.phone, company });
            if (!result || result.err !== 0) {
                return res.error(result);
            }

            res.ok(result);
        } catch (e) {
            return res.serverError();
        }
    },
    // end EWA

    verifyUserAccount: async (req, res) => {
        let { userId } = req.body;
        try {
            let phone = userId;
            let customer = await Customer.findOne({ where: { phone, status: constant.STATUS.ACTIVE }, select: ['name', 'phone', 'status', 'offer'] });
            if (!customer) {
                return res.notFound({ errorCode: 7004, errorMsg: 'User not found' });
            }

            // let offer = await OfferFactory.findOne({where: {id: customer.offer}, select: ['name', 'services']});
            customer.id = customer.phone;
            return res.ok({ errorCode: 0, errorMsg: 'Success', data: customer });
        } catch (e) {
            sails.log(e);
            return res.error({ errorCode: 1, errorMsg: 'Can not fetch user info: ' + e.message })
        }
    },
    //Payment hub
    getPartiesList: async (req, res) => {
        try {
            let result = await restApi.request(Config.data.BRIDGE.value + Config.data.BRIDGE.subConfigs.PAYMENTHUB_GET_PARTIES_LIST_PATH.value, null, {});
            if (!result || result.err !== 0) {
                return res.error(result);
            }
            res.ok(result);
        } catch (error) {
            return res.serverError();
        }
    },
    checkUserInOtherParty: async (req, res) => {
        try {
            let { userId, partyId } = req.body;
            if (!userId || !partyId) return res.invalidParams();
            let result = await restApi.request(Config.data.BRIDGE.value + Config.data.BRIDGE.subConfigs.PAYMENTHUB_CHECK_USER_OTHER_PARTY_PATH.value, null, { userId, partyId });
            if (!result || result.err !== 0) {
                return res.error(result);
            }
            res.ok(result);
        } catch (error) {
            return res.serverError();
        }
    },

    getKycOptions: async (user) => {
        const registrationDateRestricted = Config.data.CONFIG_KYC.subConfigs.REGISTRATION_DATE_RESTRICTED.value
        let alertUpgrade = true, existingUser = true, noFaceID = false;
        try {

            const currentOffer = await OfferFactory.findOne({ id: user.offer });
            if (currentOffer.level >= 2 && user.livePhoto) {
                alertUpgrade = false;
            }
            let isLv1 = currentOffer.level == 1;
            if (!isLv1 && currentOffer.level >= 2 && !user.livePhoto) {
                noFaceID = true;
            }
            if (moment(registrationDateRestricted, 'DD-MM-YYYY').diff(moment(user.regAt, 'DD-MM-YYYY'), 'days') < 0) {
                existingUser = false
            }

            return {
                alertUpgrade, existingUser, noFaceID, isLv1,
                requiredUpdate: (Config.data.CONFIG_KYC.subConfigs.REQUIRED_UPDATE || {}).value
            }
        } catch (error) {
            log.logFile('UserController', 'getKycOptions', 'error', error.stack);
            return { alertUpgrade };
        }
    },

    // Employee Loan
    getLoanProducts: async (req, res) => {
        try {
            let result = await restApi.request(Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value + Config.data.BRIDGE.subConfigs.GET_LOAN_PRODUCTS_PATH.value);
            if (!result || result.errorCode !== 0) {
                return res.error({ message: result.errorMsg });
            }

            res.ok({ data: result.metadata })
        } catch (e) {
            res.serverError();
        }
    },
    getLoanProductDetail: async (req, res) => {
        try {
            let { prodId } = req.body;
            if (!prodId) return res.invalidParams();

            let result = await restApi.request(Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value + Config.data.BRIDGE.subConfigs.GET_LOAN_PRODUCT_DETAIL_PATH.value, null, { loanId: prodId });
            if (!result || result.errorCode !== 0) {
                return res.error({ message: result.errorMsg });
            }

            res.ok({ data: result.metadata })
        } catch (e) {
            res.serverError();
        }
    },
    loanCalculator: async (req, res) => {
        const { productId, amount, loanTerm } = req.body;
        if (!productId || !amount || !loanTerm) return res.invalidParams();

        try {
            let result = await restApi.request(Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value + Config.data.BRIDGE.subConfigs.LOAN_CALCULATOR_PATH.value, null, { productId, amount, loanTerm });
            if (!result || result.errorCode !== 0) {
                return res.error({ message: result.errorMsg });
            }

            res.ok({ data: result.metadata })
        } catch (e) {
            res.serverError();
        }
    },
    getApplicationStatus: async (req, res) => {
        const { user } = req.info;
        try {
            let result = await restApi.request(Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value + Config.data.BRIDGE.subConfigs.APPLICATION_STATUS_PATH.value, null, { ...req.body, phone: user.phone });
            if (!result || result.errorCode !== 0) {
                return res.error({ message: result.errorMsg });
            }

            res.ok({ data: result.metadata })
        } catch (e) {
            res.serverError();
        }
    },
    getLoanHistory: async (req, res) => {
        const { user } = req.info;
        try {
            let result = await restApi.request(Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value + Config.data.BRIDGE.subConfigs.LOAN_HISTORY_PATH.value, null, { ...req.body, phone: user.phone });
            if (!result || result.errorCode !== 0) {
                return res.error({ message: result.errorMsg });
            }

            res.ok({ data: result.metadata, total: result.total })
        } catch (e) {
            res.serverError();
        }
    },
    getLoanRepaymentSchedule: async (req, res) => {
        const { user } = req.info;
        const { loanId } = req.body;
        if (!loanId) return res.invalidParams();

        try {
            let result = await restApi.request(Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value + Config.data.BRIDGE.subConfigs.LOAN_REPAYMENT_SCHEDULE_PATH.value, null, { loanId });
            if (!result || result.errorCode !== 0) {
                return res.error({ message: result.errorMsg });
            }

            res.ok({ data: result.metadata })
        } catch (e) {
            res.serverError();
        }
    },
    getLoanActiveByProduct: async (req, res) => {
        const { user } = req.info;
        const { productId } = req.body;
        if (!productId) return res.invalidParams();

        try {
            let result = await restApi.request(Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value + Config.data.BRIDGE.subConfigs.ACTIVATED_LOAN_PATH.value, null, { phone: user.phone, productId });
            if (!result || result.errorCode !== 0) {
                return res.error({ message: result.errorMsg });
            }

            res.ok({ data: result.metadata })
        } catch (e) {
            res.serverError();
        }
    },
    userCheckApplication: async (req, res) => {
        const { user } = req.info;
        const { productId } = req.body;
        try {
            let result = await restApi.request(Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value + Config.data.BRIDGE.subConfigs.CHECK_APPLICATION_PATH.value, null, { phone: user.phone, productId });
            if (!result || result.errorCode !== 0) {
                return res.error({ message: result.errorMsg });
            }

            res.ok({ data: result.metadata })
        } catch (e) {
            res.serverError();
        }
    },
    userGetDivision: async (req, res) => {
        try {
            let result = await restApi.request(Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value + Config.data.BRIDGE.subConfigs.GET_DIVISION_PATH.value, null, {});
            if (!result || result.errorCode !== 0) {
                return res.error({ message: result.errorMsg });
            }

            res.ok({ data: result.metadata })
        } catch (e) {
            res.serverError();
        }
    },
    userGetLoanPurpose: async (req, res) => {
        try {
            let result = await restApi.request(Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value + Config.data.BRIDGE.subConfigs.GET_LOANPURPOSE_PATH.value, null, {});
            if (!result || result.errorCode !== 0) {
                return res.error({ message: result.errorMsg });
            }

            res.ok({ data: result.metadata })
        } catch (e) {
            res.serverError();
        }
    },
    userGetTownship: async (req, res) => {
        try {
            let { parentId } = req.body;
            let result = await restApi.request(Config.data.BRIDGE.subConfigs.LOAN_INT_HOST.value + Config.data.BRIDGE.subConfigs.GET_TOWNSHIP_PATH.value, null, { parentId });
            if (!result || result.errorCode !== 0) {
                return res.error({ message: result.errorMsg });
            }

            res.ok({ data: result.metadata })
        } catch (e) {
            res.serverError();
        }
    },
    // End Employee Loan
    // custome bucket for mobile
    getCustomBucket: async (req, res) => {
        try {
            const { key } = req.body;
            if (!key) return res.invalidParams();

            let amazoneConfig = (Config.data.AMAZONE_S3.subConfigs[key] || {}).value;

            res.ok({ data: amazoneConfig });
        } catch (error) {
            sails.log(error);
            res.serverError();
        }
    },

    getProfileV2: async (req, res) => {
        try {
            let { user, client } = req.info;
            let profile = user;

            if (profile.avatar) {
                profile.avatar = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + profile.avatar;
            }

            if (client.code != 'officer') {
                profile = common.filterPublicFields(req.info.client.code, user);
                if (profile.accountNumber) {
                    profile.accountNumber = crypto.decrypt(profile.accountNumber);
                    profile.bankAccountNo = profile.accountNumber;
                }
                if (profile.nric && profile.nric.code && profile.nric.name && profile.nric.type && profile.nric.number) {
                    profile.nric = profile.nric.code + "/" + profile.nric.name + "(" + profile.nric.type + ")" + profile.nric.number
                }
                else {
                    profile.nric = '';
                }
                if (profile.owner && profile.owner.id && (profile.isSub || profile.isSubMerchant)) {
                    let owner = await sails.models[client.code].findOne({ where: { id: user.owner.id } }).select(sails.models[client.code].PUBLIC_FIELDS);
                    profile.owner = owner && owner.id ? owner : user.owner;
                    profile.offer = owner && owner.offer ? owner.offer : user.offer;
                }
                let poc = await Pocket.getBalance({ user: user.id, client: client.code, isDefault: true, type: Pocket.TYPE.PRIMARY }, Pocket.PUBLIC_FIELDS);

   
                profile.balance = poc.balance ? poc.balance : 0;
                profile.currency = poc && poc.currency ? poc.currency : Config.data.LOCAL_CURRENCY.value;
                profile.birth = profile.birth ? moment(profile.birth).format('YYYY-MM-DD') : '';
                let offers = await OfferFactory.findOne({ where: { id: profile.offer }, select: ['id', 'name', 'level'] });
                if (offers) {
                    let upgrade = await OfferFactory.find({ where: { level: { '>': offers.level }, role: client.code }, select: ['id', 'name'] }).sort('level ASC').limit(1);
                    profile.isUpgrade = upgrade && upgrade.length > 0 ? true : false;
                    // profile.levelUpgrade = upgrade && upgrade.length > 0 ? upgrade[0] : '';
                }
                profile.offer = offers ? offers.name : '';

                res.ok({ data: profile });

            }
            else {
                res.ok({ data: profile });

            }
        }
        catch (err) {
            log.logFile('UserController', 'getProfile', err.stack)
            return res.serverError()

        }
    },

    requestForgotPin: async (req, res) => {
        try {
            let { client } = req.info;
            let { deviceId, phone } = req.body;
            if (!deviceId || !phone)
                return res.invalidParams();

            let user = await sails.models[client.code].findOne({ phone: phone, status: { '!=': constant.STATUS.CLOSED } });
            if (!user)
                return res.error(respCode.get(res, respCode.ERR_NOEXISTED_ACCOUNT));

            let authQuery = {
                or: [{ phone }, { code: phone }],
                client: client.code,
                status: Auth.STATUS.ACTIVE
            }
            let authInfo = await Auth.findOne(authQuery);
            if (!authInfo)
                return res.error(respCode.get(res, respCode.ERR_NOEXISTED_OR_LOCKED_ACCOUNT));
            let device = await Device.find({ deviceId: deviceId, 'user.id': authInfo.user }).meta({ enableExperimentalDeepTargets: true });
            if (!device || !device.length) return res.error(respCode.get(res, respCode.ERR_NOT_EXITS_DEVICE));
            let otps = auth.generateOtp();
            let opts = {
                user: authInfo.user,
                url: req.url,
                ip: req.ipSource,
                deviceId: deviceId,
                otp: crypto.encrypt(otps),
                phone: phone,
                client: client,
                expired: moment().add(Config.data.OTP_EXPIRY.subConfigs.OTP_FORGOT_PASSWORD_EXPIRY.value, 'minutes').add(30, 'seconds').toDate(),
                type: OTP.TYPE.RESET_MPIN
            }
            await OTP.update({ deviceId, phone, client: client.code }, { expired: new Date(), type: OTP.TYPE.RESET_MPIN });
            let otp = await OTP.createOtpV2(opts);
            SMS.sendSmsToPhone({ tmpCode: constant.TEMPLATE_IDS.OTP_VERIFY_FORGOT_PASSWORD, data: { value: otps, expiredAt: otp.expired }, cliTags: [client.code], usrTags: { user: { phone: phone, client: client?.code } } });

            log.logFile(req.info.client?.code, 'requestForgetPin', 'SUCCESS', {
                "reqId": req.id,
                "type": req.info.client?.code,
                "category": "authentication",
                "action": 'Request Forget Pin',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": `${req.info.client?.code}: Request Forget Pin`,
                "input": {
                    "headers": common.getHeadersLog(req),
                    "body": { ...req.body }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });


            res.ok({ otp: true });
        } catch (err) {
            log.logFile('UserController', 'requestForgetPin', 'error', err.message)
            res.serverError();
        }
    },

    verifyUserIdentityForgotPin: async (req, res) => {
        try {
            let { client, user } = req.info;
            let { birth, kycType, nric = {}, passport = {}, deviceId, electoral = {} } = req.body;
            if (!user.birth || !birth || !kycType || ['idCard', 'passport', 'electoral'].indexOf(kycType) == -1 ||
                moment(user.birth).format('MM/DD/YYYY') != birth ||
                (kycType == 'idCard' && (!nric.idNumber || nric.idNumber != user.nric.idNumber)) || (kycType == 'electoral' && (!electoral.idNumber || electoral.idNumber != user.electoral.idNumber)) ||
                (kycType == 'passport' && (!passport.countryCode || !passport.passportNo || passport.countryCode != user.passportInfo.countryCode || passport.passportNo != user.passportInfo.passportNo))) {
                pubsub.publish('PIN_OTP_FAILED', {
                    phone: user.phone, user: user.id, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.RESET_PIN, deviceId, ip: req.ipSource, createdBy: { id: user.id, phone: user.phone, client: client.code }
                });
                return res.error(respCode.get(res, respCode.INFORMATION_NOT_MATCH));
            }

            let config = loadSecurityQuestionConfig();
            // return pre-defined question and random one non pre-defined question
            let auth = await Auth.findOne({ user: user.id });
            if (!auth) return res.badRequest();
            let preDefinedSqIds = lodash.keys(auth.securityQuestion);
            let preDefinedSq = await SecurityQuestion.find({ id: preDefinedSqIds }).select(['question']);
            let sqlist = preDefinedSq;
            // let nonDefinedSq = await SecurityQuestion.find({ where: { id: { '!=': preDefinedSqIds }, status: constant.STATUS.ACTIVE, isDeleted: false }, select: ['question'], limit: config.questionCount }).sort('id desc');
            // let sqlist = preDefinedSq.concat(nonDefinedSq[Math.floor((Math.random() * nonDefinedSq.length))]);

            return res.ok({ sqConfig: config, sqlist });

            // await User.destroyToken({ user: user.id, client: client.code });
            // let tokenInfo = await User.createToken({ user: user.id, client: client.code, status: Token.STATUS.TEMP, ip: req.ipSource });

            // res.ok(Object.assign(tokenInfo));
        } catch (err) {
            log.logFile('UserController', 'verifyUserIdentityForgotPin', 'error', err.message)
            res.serverError();
        }
    },

    verifySecurityQuestionForgotPin: async (req, res) => {
        try {
            let { client, user } = req.info;
            let { securityQuestions, deviceId } = req.body;
            if (!securityQuestions || !deviceId) {
                return res.invalidParams();
            }

            try {
                securityQuestions = typeof securityQuestions == 'string' ? JSON.parse(securityQuestions) : securityQuestions
            } catch (e) { }

            let auth = await Auth.findOne({ user: user.id, client: client.code }).select('securityQuestion');
            if (!auth || !auth.securityQuestion || Object.keys(auth.securityQuestion).length == 0) {
                // pubsub.publish('PIN_OTP_FAILED', {
                //     phone: user.phone, user: user.id, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.RESET_PIN, deviceId, ip: req.ipSource, createdBy: { id: user.id, phone: user.phone, client: client.code }
                // });
                return res.error(respCode.get(res, respCode.ERR_NOT_HAVE_SECURITY_QUESTION));
            }

            let sqConfig = loadSecurityQuestionConfig();
            let correctCount = 0;
            for (const sq of securityQuestions) {
                if (!sq.id || !sq.answer) {
                    pubsub.publish('PIN_OTP_FAILED', {
                        phone: user.phone, user: user.id, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.RESET_PIN, deviceId, ip: req.ipSource, createdBy: { id: user.id, phone: user.phone, client: client.code }
                    });
                    user.client = client.code
                    pubsub.publish('VERIFY_SECURITY_QUESTION_FAILED', { user, action: req.url });
                    return res.invalidParams();
                }

                let encrypted = SecurityQuestion.encryptSecurityQuestion(sq.answer)
                if (!auth.securityQuestion[sq.id] || auth.securityQuestion[sq.id] !== encrypted) {
                    pubsub.publish('PIN_OTP_FAILED', {
                        phone: user.phone, user: user.id, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.RESET_PIN, deviceId, ip: req.ipSource, createdBy: { id: user.id, phone: user.phone, client: client.code }
                    });
                    user.client = client.code
                    pubsub.publish('VERIFY_SECURITY_QUESTION_FAILED', { user, action: req.url });
                    return res.error(respCode.get(res, respCode.ANSWER_INCORRECT));
                }
                ++correctCount;
            }
            if (sqConfig.mustCorrect !== correctCount) {
                pubsub.publish('PIN_OTP_FAILED', {
                    phone: user.phone, user: user.id, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.RESET_PIN, deviceId, ip, createdBy: { id: user.id, phone: user.phone, client: client.code }
                });
                user.client = client.code
                pubsub.publish('VERIFY_SECURITY_QUESTION_FAILED', { user, action: req.url });
                return res.error({ message: `You must answer ${sqConfig.mustCorrect} questions correctly` });
            }

            await User.destroyToken({ user: user.id, client: client.code });
            let tokenInfo = await User.createToken({ user: user.id, client: client.code, status: Token.STATUS.TEMP, ip: req.ipSource });

            res.ok(Object.assign(tokenInfo));
        } catch (err) {
            log.logFile('UserController', 'verifySecurityQuestionForgotPin', 'error', err.message)
            res.serverError();
        }
    },

    userRequestUpdateSq: async (req, res) => {
        try {
            let { user, client } = req.info;
            let { deviceId } = req.body;
            if (!deviceId)
                return res.invalidParams();

            let otps = auth.generateOtp();
            let opts = {
                user: user.id,
                url: req.url,
                ip: req.ipSource,
                deviceId: deviceId,
                otp: crypto.encrypt(otps),
                phone: user.phone,
                client: client,
                expired: moment().add(Config.data.OTP_EXPIRY.subConfigs.OTP_UPDATE_SECURITY_QUESTION.value, 'minutes').add(30, 'seconds').toDate(),
                type: OTP.TYPE.SECURITY_QUESTION
            }
            await OTP.update({ deviceId, phone: user.phone, client: client.code }, { expired: new Date(), type: OTP.TYPE.SECURITY_QUESTION });
            let otp = await OTP.createOtpV2(opts);
            SMS.sendSmsToPhone({ tmpCode: constant.TEMPLATE_IDS.OTP_VERIFY_LOGIN, data: { value: otps, expiredAt: otp.expired }, cliTags: [client.code], usrTags: { user: { phone: user.phone, client: client?.code } } });
            res.ok({ otp: true });
        } catch (err) {
            log.logFile('UserController', 'userRequestUpdateSq', 'error', err.message)
            res.serverError();
        }
    },

    userVerifyUpdateSq: async (req, res) => {
        try {
            let { otp, deviceId, } = req.body;
            let { client, user } = req.info;
            if (!otp || !deviceId)
                return res.invalidParams();

            let check = await OTP.checkOTPV2({ phone: user.phone, client: client.code, otp, type: OTP.TYPE.SECURITY_QUESTION, status: 0, deviceId, url: req.url, ip: req.ipSource });
            if (check.status === 0) {
                res.ok();
            } else {
                res.error({ message: check.message, err: check.err, authenFailureLogs: check.authenFailureLogs });
            }
        } catch (err) {
            log.logFile('UserController', 'userVerifyUpdateSq', 'error', err.message)
            res.serverError();
        }
    },

    userUpdateSecurityQuestion: async function (req, res) {
        try {
            let { securityQuestions, deviceId } = req.body;
            let { user, client } = req.info;
            if (!securityQuestions || !deviceId)
                return res.invalidParams();

            securityQuestions = typeof securityQuestions == 'string' ? JSON.parse(securityQuestions) : securityQuestions

            let valueToSet = { securityQuestion: {}, changedSecurityQuestionAt: new Date() };
            for (let sq of securityQuestions) {
                let questionId = sq.id;
                // let answer = crypto.privateDecrypt(Buffer.from(sq.answer, "base64"), configEnv.RSA_PRIVATE_KEY, 'RSA_PKCS1_PADDING'); decrypt in policy decrypt password
                valueToSet.securityQuestion[questionId] = SecurityQuestion.encryptSecurityQuestion(sq.answer);
            }

            //update to auth
            let auth = await Auth.findOne({ user: user.id, client: client.code });
            if (!auth) return res.badRequest();

            valueToSet.checksum = crypto.GenerateSignature({ input: Auth.getChecksumData({ ...auth, ...valueToSet }), key: configEnv.RSA_CHECKSUM_KEY })
            await Auth.updateOne({ id: auth.id }, valueToSet);

            user.client = client.code
            pubsub.publish('UPDATE_SECURITY_QUESTION_SUCCESS', { user })

            //load current device
            let currentDevice = await Device.findOne({ deviceId, client: client.code, 'user.id': user.id }).meta({ enableExperimentalDeepTargets: true });
            //after update security question, check authorized device
            let authorizedDevice = await checkAuthorizedDevice(user.id, client.code, currentDevice);
            if (authorizedDevice) {
                await loginToNewDeviceAndNeedApproval(req, user, client, currentDevice, authorizedDevice);
                log.logFile(client.code, 'userUpdateSecurityQuestion', 'SUCCESS', {
                    "reqId": req.id,
                    "type": client.code,
                    "category": "authentication",
                    "action": 'userUpdateSecurityQuestion',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": client.code + ' wait for authorized device approval',
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { deviceId, securityQuestions: JSON.stringify(valueToSet.securityQuestion) }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': { waitForApproval: true }
                    }
                });
                return res.ok({ waitForApproval: true });
            }
            // check if need to change password
            let needToChangePassword = await checkChangePassword(user.id, client.code);
            // gen access token and return
            let loginData = await loginSuccessAndReturnToken(req, user, client, currentDevice, true, needToChangePassword);
            log.logFile(client.code, 'userUpdateSecurityQuestion', 'SUCCESS', {
                "reqId": req.id,
                "type": client.code,
                "category": "authentication",
                "action": 'userUpdateSecurityQuestion',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": client.code + ' update security question and need authorized device approval',
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { deviceId, securityQuestions: JSON.stringify(valueToSet.securityQuestion) }
                },
                "output": {
                    'statusCode': 200,
                    'data': { needToChangePassword }
                }
            });
            if (needToChangePassword) {
                return res.ok({ needToChangePassword, ...loginData })
            }


            res.ok(Object.assign({ profile: common.filterPublicFields(client.code, user) }, loginData));
        } catch (err) {
            log.logFile('UserController', 'userUpdateSecurityQuestion', 'error', err.message)
            res.serverError();
        }
    },
    loadSecurityQuestionConfig: function () {
        return loadSecurityQuestionConfig()
    },
    checkMpin: async (req, res) => {
        try {
            let { oldCode, deviceId } = req.body;
            let { client, user } = req.info;
            if (!oldCode || !deviceId || !client || !user) {
                return res.invalidParams();
            }
            let options = {
                where: {
                    phone: user.phone,
                    client: client.code,
                    status: Auth.STATUS.ACTIVE
                }
            };
            let auths = await Auth.findOne(options)
            if (auths) {
                if (!sails.services.auth.comparePassword(oldCode, auths.password)) {
                    pubsub.publish('PIN_OTP_FAILED', {
                        phone: user.phone, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.PIN, deviceId: req.body.deviceId, ip: req.body.ip, createdBy: { phone: user.phone, client: client.code }, user: user.id
                    });
                    return res.error(respCode.get(res, respCode.ERR_OLD_PASSWORD));
                }
                return res.ok(respCode.get(res, respCode.PASSWORD_IS_MATCH));
            }
            else {
                return res.error(respCode.get(res, respCode.ERR_NOTACTIVE_ACCOUNT));
            }
        } catch (err) {
            log.logFile('UserCtrl', 'checkMpin', err.stack);
            return res.serverError();
        }
    },

    auth: async (req, res) => {
        let user = req.info.user
        res.ok({ err: 0, user: user });
    },

    validatePassword: async (req, res) => {
        try {
            let { newCode, deviceId } = req.body;
            let { client, user } = req.info;
            if (!newCode || !deviceId || !client || !user) {
                return res.invalidParams();
            }
            if (auth.commonPassword(newCode, client)) {
                return res.error(respCode.get(res, respCode.ERR_COMMON_PASSWORD));
            }
            if (!auth.checkPasswordStrength_v1(newCode, client)) {
                return res.error(respCode.get(res, respCode.ERR_FORMAT_PASSWORD));
            }
            return res.ok(respCode.get(res, respCode.SUCCESS));
        } catch (err) {
            log.logFile('UserCtrl', 'validatePassword', err.stack);
            return res.serverError();
        }
    },

    validateUniqueKYC: async (req, res) => {
        try {
            let { kycType, nric, passportInfo, electoral } = req.body;
            if (kycType) {
                let validateUniqueKYC = await validateData.validateUniqueKYC(kycType, constant.CLIENT.CUSTOMER, { nric: nric, passport: passportInfo, electoral: electoral }, { id: "", type: 'retail' });
                if (!validateUniqueKYC.status) {
                    return res.error({ message: validateUniqueKYC.errMessage });
                }
                return res.ok({ data: validateUniqueKYC });
            }
            else return res.badRequest();
        } catch (error) {
            return res.serverError();
        }
    },
    newUserValidatePassword: async (req, res) => {
        return await self.validatePassword(req, res);
    },
    customerValidateUniqueKYC: async (req, res) => {
        return await self.validateUniqueKYC(req, res);
    },
    agentValidateUniqueKYC: async (req, res) => {
        return await self.validateUniqueKYC(req, res);
    },

    // Transaction-signing function
    //  2025-03-06
    registerPasscode: async function (req, res) {
        let { privateKey, deviceId } = req.body;
        let { user, client } = req.info;
        if (!privateKey || typeof privateKey !== 'string' || !deviceId || typeof deviceId !== 'string')
            return res.badRequest();

        try {
            let device = await Device.findOne({ where: { deviceId }, select: ['status', 'user'] });
            if (!device || device.status !== constant.STATUS.ACTIVE || device.user?.id !== user.id) {
                return res.forbidden({ message: 'Can not register passcode on this device' });
            }
            let valueToSet = {
                'user.privateKey': privateKey,
                updatedAt: new Date()
            }

            await Device.getDatastore().manager.collection(Device.tableName).updateOne({ deviceId }, { $set: valueToSet });

            //generate access token
            await Token.update({ deviceId: device.deviceId }, { expiredAt: new Date() })
            let tokenInfo = await User.createToken({ user: user.id, client: client.code, deviceId: device.deviceId, ip: req.ipSource, status: Token.STATUS.ACCESS });
            res.ok(Object.assign({ profile: common.filterPublicFields(client.code, user) }, tokenInfo));
        } catch (e) {
            //if more than one device found or some uncaught error occur
            res.serverError({ message: 'Can not register passcode: ' + e.message })
        }


    }



}

let checkSecurityQuestion = async function (userId, client) {
    let auth = await Auth.findOne({ where: { user: userId, client: client }, select: ['securityQuestion', 'changedSecurityQuestionAt'] });
    if (!auth || !auth.changedSecurityQuestionAt || Object.keys(auth.securityQuestion || {}).length == 0) {
        return false;
    }

    return true;
}

let checkAuthorizedDevice = async function (userId, client, currentDevice) {
    let devices = await Device.find({ where: { 'user.id': userId, client: client }, select: ['state', 'status', 'deviceId', 'firebaseToken'] }).meta({ enableExperimentalDeepTargets: true });
    //find authorized device
    let authorizedDevice = devices.find(el => el.state == Device.STATE.AUTHORIZED && el.deviceId != currentDevice.deviceId);
    if (!authorizedDevice) {
        //if no authorized device yet, set current device to authorized
        let updatedDevice = await Device.updateOne({ deviceId: currentDevice.deviceId, client, 'user.id': userId }, { state: Device.STATE.AUTHORIZED, stateChangedAt: new Date() }).meta({ enableExperimentalDeepTargets: true });
        // update checksum
        await Device.updateOne({ id: updatedDevice.id }).set({ checksum: crypto.GenerateSignature({ input: Device.getChecksumData(updatedDevice), key: configEnv.RSA_CHECKSUM_KEY }) })
        return null;
    }

    return authorizedDevice;
}

let loginSuccessAndReturnToken = async function (req, user, client, device, newDevice, needToChangePassword = false) {
    // if needToChangePassword is true, just generate temp token
    await Token.update({ user: user.id, client: client.code, deviceId: device.deviceId }, { expiredAt: new Date() })
    let tokenInfo = await User.createToken({ user: user.id, client: client.code, deviceId: device.deviceId, ip: req.ipSource, status: needToChangePassword ? Token.STATUS.TEMP : Token.STATUS.ACCESS });

    user.deviceId = device.deviceId;
    if (newDevice) {
        pubsub.publish('DELETE_OTHER_USER', { user: user ? user : "" });
        pubsub.publish('LOGIN_SUCCESS_NEW_DEVICE', { device: device, action: req.path, user });
    }
    return tokenInfo;
}

let loginToNewDeviceAndNeedApproval = async function (req, user, client, device, authorizedDevice) {

    let requestData = {
        user: { id: user.id, phone: user.phone, client: client.code, name: user.name },
        device: { deviceId: device.deviceId, deviceName: device.deviceName, lat: device.lat, lng: device.lng, address: device.address },
        authorizedDevice: { deviceId: authorizedDevice.deviceId, deviceName: authorizedDevice.deviceName, lat: authorizedDevice.lat, lng: authorizedDevice.lng, address: authorizedDevice.address },
        status: constant.STATUS.PENDING,
        expiredAt: moment().add((Config.data.CONFIG_REQUEST.subConfigs.EXPIRED_TIME_REQUEST_AUTHORIZATION_DEVICE || {}).value || 5, 'minutes').toDate(),

    };

    requestData.checksum = crypto.GenerateSignature({ input: RequestDevice.getChecksumData(requestData), key: configEnv.RSA_CHECKSUM_KEY });
    let request = await RequestDevice.create(requestData);

    if (Config.data.NOTIFICATION && Config.data.NOTIFICATION.subConfigs && Config.data.NOTIFICATION.subConfigs.REQUEST_LOGIN_NEW_DEVICE) {
        let notif = await Notification.findOne({
            where: {
                code: Config.data.NOTIFICATION.subConfigs.REQUEST_LOGIN_NEW_DEVICE.value
            }
        });
        if (notif) {
            user.client = client.code
            Notification.pushTemplateToDevice({ templateId: notif.id, user: user, device: authorizedDevice, data: request }).then(rs => { });
        }
    }
}

let askUserUpdateSecurityQuestion = async function (req, user, client, device) {
    let config = loadSecurityQuestionConfig();
    //find list sq
    let sqlist = await SecurityQuestion.find({ where: { status: constant.STATUS.ACTIVE, isDeleted: false }, select: ['question'], limit: config.questionCount }).sort('id desc');
    //generate temp token
    let tokenInfo = await User.createToken({ user: user.id, client: client.code, status: Token.STATUS.TEMP, deviceId: device.deviceId, ip: req.ipSource });
    //return list sq + temp token

    return { securityQuestions: sqlist, ...tokenInfo };
}

let loadSecurityQuestionConfig = () => {
    let config = Config.data.SECURITY_QUESTION?.subConfigs || {};

    return {
        questionCount: config?.COUNT_QUESTION?.value,
        mustFill: config?.MUST_FILL?.value,
        mustCorrect: config?.MUST_CORRECT?.value
    }
}

let checkChangePassword = async function (userId, client) {
    let auth = await Auth.findOne({ where: { user: userId, client: client }, select: ['askChangePwd'] });
    if ((auth || {}).askChangePwd) {
        return true;
    }

    return false;
}

let checkDeviceActiveFollowUser = async function (userId, client) {
    let device = await Device.find({ where: { "user.id": userId, client: client, status: Device.STATUS.ACTIVE }, limit: 1 }).meta({ enableExperimentalDeepTargets: true });
    return device && device.length ? true : false;
}