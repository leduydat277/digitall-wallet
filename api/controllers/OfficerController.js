/**
 * OfficerController
 *
 * @description :: Server-side logic for managing Officers
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const common = require('../services/common.js');
let mailController = require('./Core/MailController.js');
let moment = require('moment')
const RandExp = require('randexp');
const validateData = require('../services/validateData.js');

let self = module.exports = {
   

    createOfficer: async (req, res) => {
        try {
            log.logFile(req.info.client.code, 'createOfficer', 'CHECKINPUT', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Create Officer',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "temp",
                "message": "officer create account Officer",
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
            let { phone, email, avatar } = req.body;
            let { user, client } = req.info;

            avatar = avatar ? avatar.data : '';

            let newOfficer = await Officer.createOfficer({ ...req.body, avatar },
                {
                    id: user.id,
                    name: user.name,
                    phone: user.phone,
                    client: client.code,
                    roles: user.roles
                }
            );
            if (newOfficer && newOfficer.err) {
                return res.error(newOfficer)
            }
            let regexRule = Config.data.PASSWORD_SETTING.subConfigs.PASSWORD_OFFICER_RULE.value
            let password = new RandExp(regexRule).gen();

            let setValue = {
                user: newOfficer.id,
                code: email,
                phone,
                client: 'officer',
                status: constant.STATUS.ACTIVE,
                askChangePwd: true,
                password: auth.hashPassword(password),
                citizenId: ''
            }
            setValue.checksum = crypto.GenerateSignature({ input: Auth.getChecksumData(setValue), key: configEnv.RSA_CHECKSUM_KEY })

            await Auth.create(setValue)
            let params = {
                client: 'officer',
                name: newOfficer.name,
                phone: newOfficer.phone,
                password,
                email: newOfficer.email
            }
            let notification = await Notification.findOne({ code: Config.data.NOTIFICATION.subConfigs.OFFICER_CREATION_NTF_CODE.value }).select(['id']);
            if (notification) Notification.pushTemplateToSingleUser({ templateId: notification.id, user: newOfficer, data: params });


            log.logFile(req.info.client.code, 'createOfficer', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Create Officer',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer create account Officer",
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
                    'data': { id: newOfficer.id, phone: newOfficer.phone, email: newOfficer.email }
                }
            });

            return res.ok({ data: newOfficer });
        } catch (err) {
            return res.serverError({ message: err.message });
        }


    },
   


    updateOfficer: async (req, res) => {
        try {
            log.logFile('officer', 'updateOfficer', 'CHECKIN', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Update Officer',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "temp",
                "message": "officer update Officer",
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
            let { id, name, phone, code, roles, email, avatar, note, offer, orgStruct, department } = req.body;
            
            let { user, client } = req.info;
            if (!id) return res.invalidParams();
            let info = await Officer.findOne({ id });
            if (!info) return res.notFound();

            avatar = avatar || '';
            try {
                roles = typeof roles === 'string' ? JSON.parse(roles || '[]') : roles;
                if (!(roles instanceof Array))
                    return res.badRequest();
            } catch (err) {
                return res.badRequest();
            }

            let checkExist = await Officer.findOne({ id: { "!=": id }, phone: phone, email: email, code: code });
            if (checkExist)
                return res.json(respCode.ERR_EXISTED_DATA);

            let validateInput = await validateData.validateInput(Officer.validateFields, req.body);
            if (validateInput.status) return res.error({ message: validateInput.message });

            let validateUnique = await validateData.validateUnique(Officer.validateUniqueFields, req.body, 'queryDiff');
            if (validateUnique.status) return res.error({ message: validateUnique.message });

            let valueToSet = { code, name, phone, email, avatar, roles, offer, orgStruct, department };
            valueToSet.updatedBy = { id: user.id, name: user.name, roles: user.roles, client: client.code }

            Object.keys(valueToSet).forEach(key => { valueToSet[key] === null && delete valueToSet[key] });
            valueToSet.offer = offer || "";

            await Officer.update({ id: id }, valueToSet);
            let setValue = { phone: phone, code: email };
            let auth = await Auth.findOne({ user: id })
            setValue.checksum = crypto.GenerateSignature({ input: Auth.getChecksumData({ ...auth, ...setValue }), key: configEnv.RSA_CHECKSUM_KEY })
            await Auth.update({ user: id }, setValue);


            log.logFile('officer', 'updateOfficer', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Update Officer',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer updateOfficer",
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

            return res.ok();

        } catch (err) {
            sails.log(err)
            return res.serverError();
        }
    },

    
    getOfficerData: async (req, res) => {
        try {
            let { skip, limit, code, name, phone, email, roles, status, startDate, endDate, branch } = req.body;

            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let db = Officer.getDatastore().manager;
            let collection = db.collection(Officer.tableName);

            let options = {}

            if (code) options.code = { '$regex': new RegExp(code, 'i') }
            if (email) options.email = { '$regex': new RegExp(email, 'i') }
            if (phone) options.phone = { '$regex': new RegExp(phone, 'i') }
            if (name) options.name = { '$regex': new RegExp(name, 'i') }
            if (status) options.status = { '$regex': new RegExp(status, 'i') }
            if (roles && roles.length != 0) options.roles = { $in: roles }
            if (branch) options.branch = branch
            if (startDate || endDate) {
                let checkFilterDate = validateData.validateFilterRequest("RPA_TXN_REPORT", req)
                startDate = checkFilterDate.startDate
                endDate = checkFilterDate.endDate
            }
            if (startDate && endDate) {
                options.createdAt = { '$gte': common.getDateTimeFormat(startDate, 'start'), '$lte': common.getDateTimeFormat(endDate, 'end') }
            }

            let total = await collection.countDocuments(options);
            let result = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of result) {
                item.id = item._id.toString()
                delete item._id
            }
            if (result) {
                result.map(obj => {
                    obj.avatar = obj.avatar ? Config.data.AMAZONE_S3.subConfigs.LINK_URL.value + obj.avatar : "";
                    obj.createdDate = moment(obj.createdAt).format('YYYY-MMM-DD HH:mm');
                    obj.statusInfo = obj.status == 1 ? "active" : "locked";
                });
            }

            let obj = { result, total };
            return obj;
        } catch (err) {
            return res.serverError({ message: err.message });

        }
    },
     
    findOfficers: async (req, res) => {
        try {
            let objData = await self.getOfficerData(req, res);
            return res.ok({
                err: 200,
                data: objData.result,
                count: objData.total ? objData.total : 0
            });
        } catch (err) {
            return res.serverError();

        }
    },

    exportOfficers: async (req, res) => {
        try {
            req.body.limit = -1;
            let objData = await self.getOfficerData(req, res);
            let dt = await exportFile.genFile({ data: objData.result }, constant.EXPORT_TEMP.OFFICER, constant.EXPORT_NAME.OFFICER);

            log.logFile('officer', 'exportOfficers', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Export Officers',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer exportOfficers",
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
            return res.ok(dt);
        } catch (err) {
            return res.serverError({ message: err.message });
        }
    },
   

    activateOfficer: async (req, res) => {
        try {
            let { oid, note } = req.body;
            let { user, client } = req.info;

            if (!oid)
                return res.badRequest();

            let valueToSet = {
                status: constant.STATUS.ACTIVE,
                actedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code },
                statusChangedAt: new Date(),
                note: note || ''
            }
            let valueAuth = {
                status: constant.STATUS.ACTIVE,
                unLockedAt: new Date(),
            }

            if (note) valueToSet.note = note;

            let rs = await Officer.update({ id: oid }, valueToSet);
            await Auth.update({ user: oid, client: 'officer' }, valueAuth);

            if (rs.length)
                pubsub.publish('OFFICER_ACTIVATED', { officer: rs[0] })



            log.logFile('officer', 'activeOfficer', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Active Officer',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer activeOfficer",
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
            res.ok();

        } catch (err) {
            return res.serverError();

        }
    },
   

    lockOfficer: async (req, res) => {
        try {
            let { oid, note } = req.body;
            let { user, client } = req.info;

            if (!oid)
                return res.badRequest();

            let valueToSet = {
                status: constant.STATUS.LOCKED,
                actedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code },
                statusChangedAt: new Date(),
                note: note || ''
            }
            let valueAuth = {
                status: constant.STATUS.LOCKED,
                lockedAt: new Date(),
            }

            if (note) valueToSet.note = note;

            let rs = await Officer.update({ id: oid }, valueToSet);
            let lockAuth = await Auth.update({ user: oid, client: 'officer' }, valueAuth);
            if (rs.length)
                pubsub.publish('OFFICER_LOCKED', { officer: rs[0] })


            log.logFile('officer', 'lockOfficer', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Lock Officer',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer lockOfficer",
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

            res.ok();

        } catch (err) {
            return res.serverError();

        }
    },
   

    setPassword: async (req, res) => {
        try {
            let { oid, password } = req.body;
            if (!oid || !password)
                return res.badRequest();

            let officer = await Officer.findOne({ id: oid });
            if (!officer)
                return res.notFound();
            let rs = await Auth.updateAuth({ user: officer.id, code: officer.code, phone: officer.phone, password });

            log.logFile('officer', 'setPassword', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Set Password officer',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer setPassword",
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
            res.ok();
        } catch (err) {
            return res.serverError();

        }


    },
 
    /**** For Admin 
      * @author  Dev04
      * @function: resetPassword for Officer
      * @creator  : Dev04: init function
      * @editor1 : Dev03: changed for sails v1 (4/10/2019)
      * @editor2 : Dev02: changed to check officer first then update auth and change function send mail (5/1/2020)
   */

    resetPassword: async (req, res) => {
        try {
            let { user, password, askChangePwd } = req.body;
            if (!user) {
                return res.badRequest();
            }
            if (!password) {
                let regexRule = Config.data.PASSWORD_SETTING.subConfigs.PASSWORD_OFFICER_RULE.value
                password = new RandExp(regexRule).gen();
            } else {
                let resCheckPass = common.checkIsStrongPassword(password)
                if (resCheckPass.err) {
                    return res.error(respCode.get(res, resCheckPass));
                }
            }
            let hashPwd = auth.hashPassword(password);
            let objUser = await Officer.findOne({ id: user });
            if (!objUser) {
                return res.notFound()
            }
            let objAuth = await Auth.findOne({ user });
            if (!objAuth) {
                return res.notFound()
            }
            let params = {
                client: "officer",
                newpassword: password,
                user: objUser
            }
            let setValue = { password: hashPwd, askChangePwd: askChangePwd || false };
            setValue.checksum = crypto.GenerateSignature({ input: Auth.getChecksumData({ ...objAuth, ...setValue }), key: configEnv.RSA_CHECKSUM_KEY })
            let updateAuth = await Auth.update({ user: user, client: "officer" }, setValue)
            if (updateAuth.length > 0) {
                mailController.sendPassword(params);
                await User.destroyToken({ user: user.id, client: "officer" });
                log.logFile('officer', 'resetPassword', 'SUCCESS', {
                    "reqId": req.id,
                    "type": "admin",
                    "category": "operation",
                    "action": 'resetPassword',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": "officer resetPassword",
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
                return res.ok();
            }
            else {
                return res.error(respCode.get(res, respCode.RESET_PASSWORD_FAILED));
            }
        } catch (err) {
            log.logFile('OfficerController', ' resetPassword', err.message);
            return res.serverError({ message: err.message });
        }

    },

    changePassword: async (req, res) => {
        try {
            let { oldPassword, newPassword, askChangePwd } = req.body;
            let { user, client } = req.info;

            if (!oldPassword || !newPassword || !user) {
                return res.invalidParams();
            }
            let resCheckPass = common.checkIsStrongPassword(newPassword)
            if (resCheckPass.err) {
                return res.error(respCode.get(res, resCheckPass));
            }
            let authQuery = {
                or: [{
                    phone: user.phone
                }, { code: user.phone }], client: "officer"
            }

            let rs = await Auth.findOne(authQuery)
            if (!rs) return res.badRequest()

            if (!sails.services.auth.comparePassword(oldPassword, rs.password)) {
                pubsub.publish('PIN_OTP_FAILED', {
                    phone: user.phone, client: client.code, lockEvent: req.url, type: constant.AUTH_METHOD.PIN, deviceId: req.body.deviceId, ip: req.body.ip, createdBy: { phone: user.phone, client: client.code }, user: user.id
                });
                return res.error(respCode.get(res, respCode.ERR_WRONG_PASSWORD));
            }

        
            let setValue = { password: auth.hashPassword(newPassword), askChangePwd: askChangePwd || false };
            setValue.checksum = crypto.GenerateSignature({ input: Auth.getChecksumData({ ...rs, ...setValue }), key: configEnv.RSA_CHECKSUM_KEY })
            await Auth.updateOne({ id: rs.id }, setValue)

            await User.destroyToken({ user: user.id, client: "officer" })

            log.logFile('officer', 'changePassword', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'changePassword',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer changePassword",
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
            return res.ok()
        } catch (err) {
            log.logFile('OfficerController', 'changePassword', err.message)
            return res.serverError({ message: err.message })
        }
    },


   

    lockDevice: async (req, res) => {
        try {
            let { id } = req.body;

            let valueToSet = {
                status: 'locked',
                lockedAt: new Date()
            }

            await Device.update({ id: id }, valueToSet);

            log.logFile('officer', 'lockDevice', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'lockDevice',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer lockDevice",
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
            res.ok();

        } catch (err) {
            return res.serverError();

        }
    },
   

    activeDevice: async (req, res) => {
        try {
            let { id } = req.body;

            let valueToSet = {
                status: 'active',
                unLockedAt: new Date(),
            }

            await Device.update({ id: id }, valueToSet);

            log.logFile('officer', 'activeDevice', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'activeDevice',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer activeDevice",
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
            res.ok();

        } catch (err) {
            return res.serverError();

        }
    },
   

    removeDevice: async (req, res) => {
        try {
            let { id } = req.body;
            await Device.delete({ id: id });

            log.logFile('officer', 'removeDevice', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'removeDevice',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer removeDevice",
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
            return res.ok();
        } catch (err) {
            return res.serverError();

        }

    },


    updateFirebaseToken: async (req, res) => {
        try {
            let { firebaseToken } = req.body, { device } = req.info;

            if (firebaseToken) {
                await Device.updateOne({ id: device.id }).set({ firebaseToken })
            }

            log.logFile('officer', 'updateFirebaseToken', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Update FirebaseToken',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer updateFirebaseToken",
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
            return res.ok();
        } catch (error) {
            return res.serverError();
        }
    }

}


