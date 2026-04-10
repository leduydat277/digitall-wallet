/**
 * EmailVerificationController
 *
 * @description :: Server-side logic for managing externalrequests
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const moment = require('moment');
let self = module.exports = {

    requestVerifyEmail: async (req, res) => {
        try {
            let { email, deviceId, type = 'userVerify' } = req.body;
            let { user, client } = req.info;

            if (!email || (email && !common.validateEmail(email)) || !user) return res.invalidParams();
            email = email.toLowerCase();
            let emailExists = await EmailVerification.findOne({ email: email, status: 'verified' });
            let activedUserWithEmail = await sails.models[client.code].findOne({ email, status: constant.STATUS.ACTIVE })

            if (emailExists) {
                if (emailExists.phone === user.phone)
                    return res.error(respCode.get(res, respCode.YOUR_EMAIL_HAS_BEEN_VERIFIED));
                else return res.error(respCode.get(res, respCode.EMAIL_IS_BEING_USED));
            }
            if (activedUserWithEmail) return res.error(respCode.get(res, respCode.EMAIL_IS_BEING_USED))


            let userData = await EmailVerification.find({ phone: user.phone, client: client.code });
            let userInfo = { id: user.id, code: user.code, name: user.name, phone: user.phone }
            let checkUser = userData.find(u => u.email == email), emailResult;
            if (!checkUser) {
                emailResult = await EmailVerification.create({ email: email, phone: user.phone, user: userInfo, citizenId: user.citizenId, status: 'pending', client: client.code, deviceId });
            }
            else {
                emailResult = await EmailVerification.updateOne({ id: checkUser.id }, { email: email, phone: user.phone, user: userInfo, citizenId: user.citizenId, status: 'pending', client: client.code, deviceId });
            }
            let timeExpiredToken = Config.data.EMAIL_VERIFICATION.subConfigs.TIME_EXPIRED_TOKEN.value || 5;
            let unit = Config.data.EMAIL_VERIFICATION && Config.data.EMAIL_VERIFICATION.subConfigs.UNIT_TOKEN ? Config.data.EMAIL_VERIFICATION.subConfigs.UNIT_TOKEN.value : constant.TOKEN_EXPIRY.UNIT;
            let template = Config.data.EMAIL_VERIFICATION.subConfigs.TEMPLATE_SEND_MAIL_EMAIL_VERIFICATION.value;
            await Token.update({ user: user.id, status: Token.STATUS.VERIFY_EMAIL, expiredAt: { '>': new Date() } }, { expiredAt: new Date() })
            let tokenExpiredAt = moment(new Date()).add(timeExpiredToken, unit).toDate();
            eventStream.scheduleEvent(eventStream.EVENT_TYPE.PARALLEL, {
                className: 'emailverification',
                funcName: 'checkVerifiedEmail',
                metadata: { id: emailResult.id }
            }, moment(tokenExpiredAt).add(10, 'seconds').diff(new Date(), 'milliseconds'))
            let token = await Token.createNewToken({ user: user.id, client: client.code, deviceId: deviceId || '', status: Token.STATUS.VERIFY_EMAIL, ip: req.ipSource, expiredAt: tokenExpiredAt, channel: client.channel });
            if (token && template) {
                let data = crypto.encrypt(JSON.stringify({ email, language: req.headers['accept-language'] }))
                let hostUrl = type == 'userVerify' ? Config.data.EMAIL_VERIFICATION.subConfigs.URL_VERIFY_EMAIL.value : Config.data.EMAIL_VERIFICATION.subConfigs.URL_VERIFY_EMAIL_NEWUSER.value;
                let urlVerify = hostUrl + `?token=${token.token}&data=${data}`;
                user.email = email;
                token.urlVerify = urlVerify;
                Notification.pushTemplateToSingleUser({ templateId: template, user, data: { urlVerify } })
                log.logFile(req.info.client?.code, 'requestVerifyEmail', 'SUCCESS', {
                    "reqId": req.id,
                    "type": req.info.client?.code,
                    "category": "verifyInfo",
                    "action": 'Request Verify Email',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": `${req.info.client?.code}:request Verify Email`,
                    "input": {
                        "headers": common.getHeadersLog(req),
                        "body": { ...req.body }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': {}
                    }
                });
                return res.ok({ data: { expiredAt: tokenExpiredAt } });
            }
            else return res.error(respCode.get(res, respCode.CAN_NOT_SEND_EMAIL_VERIFICATION));
        } catch (error) {
            log.logFile('EmailVerificationController', 'requestVerifyEmail', 'error', error.stack);
            return res.serverError(error);
        }

    },
    verifyEmail: async (req, res) => {
        try {
            let { data, type = "" } = req.query;
            let { user, client } = req.info;
            user.client = client.code;
            let { email, language = 'en' } = JSON.parse(crypto.decrypt(data));
            // sails.hooks.i18n.setLocale(language);
            let emailVerificationMessages = Config.data.EMAIL_VERIFICATION.subConfigs.EMAIL_VERIFICATION_MESSAGE?.value || {}

            let template = Config?.data?.EMAIL_VERIFICATION?.subConfigs?.TEMPLATE_EMAIL_VERIFICATION_SUCCESS?.value;
            let templateFaild = Config?.data?.EMAIL_VERIFICATION?.subConfigs?.TEMPLATE_EMAIL_VERIFICATION_FAILED?.value;
            if (!email || (email && !common.validateEmail(email)))
                return res.view('emailVerifyStatus', {
                    data: {
                        title: emailVerificationMessages?.[language]?.failure?.title || "Email verification fail",
                        content: emailVerificationMessages?.[language]?.failure?.content?.['invalid'] || respCode?.INVALID_EMAIL?.message || "",
                        icon: Config.data.EMAIL_VERIFICATION.subConfigs.ICON_EMAIL_VERIFICATION_FAILED.value
                    }
                })
            let checkEmail = await EmailVerification.findOne({ email: email, status: 'verified' })
            if (checkEmail) {
                Notification.pushTemplateToSingleUser({ templateId: templateFaild, user, data: { email } });
                return res.view('emailVerifyStatus', {
                    data: {
                        title: emailVerificationMessages?.[language]?.failure?.title || "Email verification fail",
                        content: emailVerificationMessages?.[language]?.failure?.content?.['inuse'] || respCode?.EMAIL_IS_ALREADY_IN_USE?.message || "",
                        icon: Config.data.EMAIL_VERIFICATION.subConfigs.ICON_EMAIL_VERIFICATION_FAILED.value
                    }
                })
            }

            let emailVerification = await EmailVerification.find({ email, status: 'pending', phone: user.phone });
            emailVerification = emailVerification[0];
            if (!emailVerification) {
                Notification.pushTemplateToSingleUser({ templateId: templateFaild, user, data: { email } });
                return res.view('emailVerifyStatus', {
                    data: {
                        title: emailVerificationMessages?.[language]?.failure?.title || "Email verification fail",
                        content: emailVerificationMessages?.[language]?.failure?.content?.['inuse'] || respCode?.EMAIL_IS_ALREADY_IN_USE?.message || "",
                        icon: Config.data.EMAIL_VERIFICATION.subConfigs.ICON_EMAIL_VERIFICATION_FAILED.value
                    }
                })
            }

            let result = await EmailVerification.updateOne({ id: emailVerification.id }, { status: 'verified', verifiedAt: new Date() });
            await EmailVerification.update({ phone: user.phone, client: client.code, id: { '!=': emailVerification.id } }, { status: 'cancelled' });
            await sails.models[client.code].updateOne({ id: user.id }, { email });
            if (type && type === 'newUserVerify' && emailVerification.deviceId) {
                let device = await Device.find({ deviceId: emailVerification.deviceId, client: client.code, status: Device.STATUS.ACTIVE }).limit(1);
                if (device[0])
                    Notification.pushTemplateToDevice({ templateId: template, user, data: { email }, device: device[0] });
            }
            else
                Notification.pushTemplateToSingleUser({ templateId: template, user, data: { result } });
            let contentVerifySS = type == 'newUserVerify' ?
                emailVerificationMessages?.[language]?.success?.content?.register || respCode?.REGISTER_VERIFY_EMAIL_SUCCESS?.message :
                emailVerificationMessages?.[language]?.success?.content?.existing || respCode?.VERIFY_EMAIL_SUCCESS?.message

            log.logFile(req.info.client?.code, 'verifyEmail', 'SUCCESS', {
                "reqId": req.id,
                "type": req.info.client?.code,
                "category": "verifyInfo",
                "action": 'Verify Email',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": `${req.info.client?.code}: Verify Email`,
                "input": {
                    "headers": common.getHeadersLog(req),
                    "body": { ...req.body, ...req.query, url: req.url }
                },
                "output": {
                    'statusCode': 200,
                    'data': { viewTemplate: 'emailVerifyStatus' }
                }
            });



            return res.view('emailVerifyStatus', {
                data: {
                    title: emailVerificationMessages?.[language]?.success?.title || "Verify success",
                    content: contentVerifySS || "",
                    icon: Config.data.EMAIL_VERIFICATION.subConfigs.ICON_EMAIL_VERIFICATION_SUCCESS.value
                }
            })
        } catch (error) {
            log.logFile('EmailVerificationController', 'verifyEmail', 'error', error.stack);
            return res.view('emailVerifyStatus', {
                data: {
                    title: emailVerificationMessages?.[language]?.failure?.title || "System error",
                    content: emailVerificationMessages?.[language]?.failure?.content?.['serverError'] || respCode?.INTERNAL_SERVER_ERROR?.message || "",
                    icon: Config.data.EMAIL_VERIFICATION.subConfigs.ICON_EMAIL_VERIFICATION_FAILED.value
                }
            })
        }
    },
    newUseRequestVerifyEmail: async (req, res) => {
        req.body.type = 'newUserVerify';
        return self.requestVerifyEmail(req, res);
    },
    newUserVerifyEmail: async (req, res) => {
        req.query.type = 'newUserVerify';
        return self.verifyEmail(req, res);
    },


};