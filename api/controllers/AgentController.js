/**
 * AgentController
 *
 * @description :: Server-side logic for managing agents
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const geolib = require('geolib');
const mailController = require('./Core/MailController.js');
const moment = require('moment')
let auth = require('../services/auth.js')
let xlsx = require('node-xlsx')
let RandExp = require('randexp')
let deviceCtrl = require('./Core/DeviceController.js');
const respCode = require('../services/respCode.js');
const UserController = require('./UserController.js');

let self = module.exports = {
    // Dev01 add
    
    getListAgent: async (req, res) => {
        let { search, skip, limit, lat, long, type, province, district } = req.body;
        // type==1 search by province , district
        try {
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            search = search || "";
            let options = {
                where: {
                    or: [
                        { name: { 'contains': search } },
                        { address: { 'contains': search } },
                    ]
                },
                select: Agent.PUBLIC_FIELDS,
                skip,
                limit,
            }

            // search by province and distric
            if (type == 1) {
                options.where.province = province || null;
                options.where.district = district || null;

            }
            for(let key in options.where){
                if(options.where[key] == null){
                    delete options.where[key];
                }
            }
            let list = [];
            let agents = await Agent.find(options)
            agents.map((item, index) => {
                if (item.avatar) {
                    item.avatar = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + item.avatar;
                }
                let locate = { latitude: Number(item.lat).toFixed(6), longitude: Number(item.long).toFixed(6) };
                let userLocate = { latitude: Number(lat).toFixed(6), longitude: Number(long).toFixed(6) };
                let distance = geolib.getDistance(userLocate, locate) * 0.001;
                item.distance = distance.toFixed(2);// KM
                item.unit = 'km';
                list.push(item);

            })
            res.ok({ data: list });

        } catch (err) {
            return res.serverError({ message: err.message });
        }
    },


    createAgent: async (req, res) => {
        let { user, client } = req.info;
        let result = await Agent.createAgentGeneral(
            req.body, {
            id: user.id,
            name: user.name,
            phone: user.phone,
            client: client.code,
            roles: user.roles
        }, Agent.validateFields)
        if (result?.err) {
            return res.error(result)
        }

        log.logFile('officer', 'createAgent', 'SUCCESS', {
            "reqId": req.id,
            "type": "admin",
            "category": "operation",
            "action": 'Create Agent',
            "date": new Date().toISOString(),
            "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
            "feature": "audit",
            "message": "officer createAgent",
            "input": {
                "headers": {
                    'clientip': req.headers.clientip,
                    'ipSource': req.ipSource,
                    'accept-language': req.headers['accept-language'],
                    'content-length': req.headers['content-length'],
                    'country': req.headers['cloudfront-viewer-country'] || undefined,
                    'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                },
                "body": { ...req.body, client: 'agent' }
            },
            "output": {
                'statusCode': 200,
                'data': {}
            }
        });
        return res.ok(result)

    },

    updateAgent: async (req, res) => {
        try {
            let { id } = req.body;
            let { user, client } = req.info;
            if (!id) {
                return res.invalidParams();
            }
            let checkExist = await Agent.findOne({ id: id });
            if (!checkExist) {
                return res.error(respCode.ERR_AGENT_NOT_EXITS)
            }
            let check = await validateData.validateInput(Agent.validateUpdateFields, req.body);
            if (check.status) {
                return res.error({
                    err: respCode.INVALID_PARAMS.err, message: check.message
                })
            }
            let valueToSet = common.mappingDataIntoObject(check.fields);
            valueToSet = common.processSpecialData(valueToSet);
            if (valueToSet.kycType) {
                let validateUniqueKYC = await validateData.validateUniqueKYC(
                    valueToSet.kycType,
                    constant.CLIENT.AGENT,
                    { nric: valueToSet.nric, oldNric: valueToSet.oldNric, passport: valueToSet.passportInfo, electoral: valueToSet.electoral },
                    { id: checkExist.id, type: valueToSet.type || 'agent' }
                );
                if (!validateUniqueKYC.status) {
                    return res.error({ message: validateUniqueKYC.errMessage });
                }
            }

            valueToSet = {
                updatedBy: {id: user.id, name: user.name, roles: user.roles, client: client.code},
                modifiedAt: new Date(), ...valueToSet
            };
            let QRcode = await common.createQRCode(checkExist.id, null, constant.CLIENT.AGENT);
            if (QRcode?.data) {
                valueToSet.qrcode = QRcode.data;
            }
            let updated = await Agent.updateOne({ id: id }).set(valueToSet);
            if (!updated) {
                return res.error(respCode.ERR_AGENT_NOT_EXITS);

            }
            updated.objectType = constant.CLIENT.AGENT;

            await Agent.recordAgentHistory(updated, valueToSet.updatedBy, AgentHistory.ACTION.UPDATE, null);

            log.logFile('officer', 'updateAgent', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Update Agent',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer updateAgent",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, client: 'agent' }
                },
                "output": {
                    'statusCode': 200,
                    'data': { ...updated }
                }
            });
            return res.ok(updated);
        } catch (err) {
            log.logFile('AgentController', ' updateAgent', err.message);
            return res.serverError({ message: err.message });
        }

    },


    resetPassword: async (req, res) => {
        let { user, note } = req.body;
        if (!user || !note) {
            return res.invalidParams();
        }
        try {
            let objUser = await Agent.findOne({ id: user });
            if (!objUser) {
                return res.notFound()
            }
            let objAuth = await Auth.findOne({ user });
            if (!objAuth) {
                return res.notFound()
            }
            let regexRule = Config.data.PASSWORD_SETTING.subConfigs.PASSWORD_AGENT_RULE.value
            let timeExpire = moment().add(Config.data.PASSWORD_SETTING.subConfigs.PASS_TEMPORARY_TIME_EXPIRE_AGENT.value || 3, 'minutes').add(30, 'seconds').toDate();
            let password = new RandExp(regexRule).gen();
            let hashPwd = auth.hashPassword(password);
            let params = {
                client: "agent",
                newpassword: password,
                user: objUser,
                expiredAt: moment(timeExpire).format("MMMM Do YYYY, h:mm:ss a")
            }

            let setValue = { password: hashPwd, askChangePwd: true, securityQuestion: {}, changedSecurityQuestionAt: new Date(), note, expiredAt: timeExpire };
            setValue.checksum = crypto.GenerateSignature({ input: Auth.getChecksumData({ ...objAuth, ...setValue }), key: configEnv.RSA_CHECKSUM_KEY })
            let updateAuth = await Auth.update({ user: user, client: "agent" }, setValue)
            if (updateAuth.length > 0) {
                mailController.sendPassword(params);
                log.logFile('officer', 'resetPassword', 'SUCCESS', {
                    "reqId": req.id,
                    "type": "admin",
                    "category": "operation",
                    "action": 'resetPassword',
                    "date": new Date().toISOString(),
                    "user": {
                        id: req.info.user.id,
                        email: req.info.user.email,
                        name: req.info.user.name,
                        roles: req.info.user.roles,
                        phone: req.info.user.phone,
                        deviceId: req.body.deviceId,
                        client: req.info.client.code,
                        ip: req.ipSource
                    },
                    "feature": "audit",
                    "message": "officer reset AGENT PIN",
                    "input": {
                        "headers": {
                            // authorization: req.headers.authorization,
                            clientip: req.headers.clientip,
                            ipSource: req.ipSource,
                            // key: req.headers.key,
                            'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : "",
                            host: req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, client: "agent", ...common.filterPublicFields('agent', objUser, false, "PUBLIC_LOCATION") }
                    },
                    "output": {
                        "statusCode": 200,
                        data: { code: objUser.code, phone: objUser.phone, name: objUser.name, offer: objUser.offer }
                    }
                });

                return res.ok();
            } else {
                return res.error(respCode.get(res, respCode.RESET_PASSWORD_FAILED));
            }
        } catch (err) {
            log.logFile('AgentController', ' resetPassword', err.message);
            return res.serverError({ message: err.message });
        }

    },

    getAgentsData: async (req, res) => {
        try {
            let { selectRecords, skip, limit } = req.body;
            if (selectRecords && !Array.isArray(selectRecords)) {
                return res.invalidParams();
            }
            let options = generateQueryOptions(req.body);

            let total = await Agent.count(options).meta({ enableExperimentalDeepTargets: true });
            let agents = await Agent.find(options).select(Agent.SELECT_FIELDS).skip(skip).limit(limit).sort("id DESC").meta({ enableExperimentalDeepTargets: true });
            if (agents.length == 0) {
                return res.ok({ data: agents, count: total });
            }
            let listOffer = await OfferFactory.find({ role: 'agent' }).select(['id', 'name', 'level']);
            agents.map(async (obj) => {
                listOffer.forEach(item => {
                    if (obj.offer == item.id) {
                        obj.objOffer = item;
                        obj.offerName = item.name;

                    }
                })
                obj.createdDate = moment(obj.createdAt).format('YYYY-MMM-DD HH:mm');
                obj.link = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value : "";

            });
            return res.ok({ data: agents, count: total });
        } catch (err) {
            log.logFile('AgentController', ' getAgentsData', err.message);
            return res.serverError({ message: err.message });
        }
    },

    exportAgentData: async (req, res) => {
        let { method, selectFields } = req.body;
        let { user, client } = req.info;

        let options = generateQueryOptions(req.body);

        let exportFields = Config?.data?.FILE_UPLOAD_SETTING?.subConfigs?.AGENT?.value?.exportFields || "";
        let maxRow = Config?.data?.FILE_UPLOAD_SETTING?.subConfigs?.AGENT_MAX_ROWS_EXPORT?.value || constant.MAX_ROWS_EXPORT;

        if (!exportFields) {
            return res.error(respCode.get(res, respCode.BAD_SYSTEM_CONFIG_INFO))
        }
        let checkFields = exportFile.buildFields(method, exportFields, selectFields);
        if (!checkFields || checkFields.err) {
            return res.error(checkFields)

        }
        let { listSelectFields, headers } = checkFields;
        let total = await Agent.count(options).meta({ enableExperimentalDeepTargets: true });

        if (!total) {
            return res.error(respCode.get(res, respCode.ERR_NO_DATA_EXPORT))
        }
        if (total > maxRow) {
            return res.error(respCode.get(res, respCode.ERR_DATA_TOO_BIG))
        }

        let objReportSummary = await ReportSummary.create({
            name: constant.EXPORT_NAME.REPORT_AGENT,
            user: {
                id: user.id,
                phone: user.phone,
                name: user.name,
                client: client.code
            },
            status: constant.STATUS.PROCESSING
        });
        let checkMethod = exportFile.buildMethod(method, constant.EXPORT_NAME.AGENT, headers, '')
        if (!checkMethod || checkMethod.err) {
            return res.error(checkMethod)
        }
        res.ok();
        try {
            let { workbook, worksheet, csvWriter, dir, filename } = checkMethod;
            let limit = constant.EXPORT_LIMIT;
            let listOffer = await OfferFactory.find({ role: 'agent' }).select(['id', 'name', 'level']);
            listOffer = listOffer.reduce((acc, item) => {
                acc[item.id] = item;
                return acc;
            }, {});
            await processAgentData({options, listSelectFields, limit, listOffer, csvWriter, selectFields, worksheet});
            if (worksheet && workbook) {
                worksheet.commit();
                await workbook.commit();
            }
            await exportFile.moveFile(method, user, dir, constant.EXPORT_NAME.AGENT, filename, objReportSummary, 'EXPORT_AGENT');
            return
        } catch (err) {
            pubsub.publish('EXPORT_FILE', {
                report: objReportSummary, status: constant.STATUS.FAILED, user, link: "", template: `EXPORT_AGENT_FAILED`, desc: err.message
            });
            log.logFile('AgentController', ' exportAgentData', err.stack);
            return res.serverError({ message: err.message });
        }
    },

    findAgents: async (req, res) => {
        return self.getAgentsData(req, res)
    },

    detailAgent: async (req, res) => {
        try {
            let objData = await getAgentDetail(req, res);
            log.logFile('officer', 'detailAgent', 'SUCCESS -OUTPUT', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'getDetailAgent',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer detailAgent",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, client: 'agent' }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });
            return res.ok({
                err: 200,
                data: objData,
            });
        } catch (error) {
            log.logFile('AgentController', 'detailAgent', error.message);
            return res.serverError();
        }
    },

    exportAgents: async (req, res) => {
        let { selectFields, selectRecords } = req.body;
        if (!selectFields) {
            return res.invalidParams();
        }
        if (selectRecords && !Array.isArray(selectRecords)) {
            return res.invalidParams();
        }

        log.logFile('officer', 'exportAgents', 'SUCCESS', {
            "reqId": req.id,
            "type": "admin",
            "category": "operation",
            "action": 'exportAgents',
            "date": new Date().toISOString(),
            "user": {
                id: req.info.user.id,
                email: req.info.user.email,
                name: req.info.user.name,
                roles: req.info.user.roles,
                phone: req.info.user.phone,
                client: req.info.client.code,
                ip: req.ipSource
            },
            "feature": "audit",
            "message": "officer download AGENT",
            "input": {
                "headers": {
                    // authorization: req.headers.authorization,
                    clientip: req.headers.clientip,
                    ipSource: req.ipSource,
                    'accept-language': req.headers['accept-language'],
                    // key: req.headers.key,
                    'content-length': req.headers['content-length'],
                    'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : "",
                    host: req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                },
                "body": { ...req.body }
            },
            "output": {
                "statusCode": 200,
                data: {}
            }
        });
        return self.exportAgentData(req, res);
    },



    /*
    * Description:    Get Agent Pockets
    * @since 20Mar2020
    * @author Dev04
    * @link  /admin/agent/agentPockets
    * @memberof -
    * @see  - [relied on]
    */
    agentPockets: async (req, res) => {
        let { userId, client } = req.body;
        if (!userId)
            return res.badRequest();

        try {
            let options = { where: { user: userId, client: client, isDefault: true } };
            Object.keys(options.where).forEach(key => { (options[key] == null || options[key] == "") && delete options[key] });

            let selectFields = ['id', 'user', 'phone', 'client', 'name', 'category', 'type', 'isDefault', 'balance', 'suspend', 'currency', 'status', 'transDate', 'createdAt', 'updatedAt'];
            let result = await Pocket.find(options).select(selectFields);
            result.forEach(el => { el.balance = Number(el.balance.toString()) });
            return res.ok({ data: result });

        } catch (err) {
            log.logFile('AgentController', 'agentPockets', err.message);
            return res.serverError({ message: err.message });
        }

    },

    /*
    * Description:    Get Device List By User
    * @since 20Mar2020
    * @author Dev04
    * @link  /admin/agent/listDeviceByUser
    */

    listDeviceByUser: async (req, res) => {
        return deviceCtrl.listDeviceByUser(req, res);
    },

    listBankAccountsByUser: async (req, res) => {
        let { userId, startDate, endDate, search, status, state, skip, limit } = req.body;
        if (!userId)
            return res.badRequest();
        try {
            let options = { where: { user: userId, status: { '!=': BankAccount.STATUS.DELETED } } }
            if (startDate && endDate) {
                options.where.createdAt = { '>=': common.getDateTimeFormat(startDate, 'start'), '<=': common.getDateTimeFormat(endDate, 'end') }
            }

            if (status) {
                options.where.status = status;
            }

            if (state) {
                options.where.state = state;
            }

            if (search) {
                options.where.or = [
                    { accountName: { 'like': '%' + search + '%' } },
                    { accountNoShowed: { 'like': '%' + search + '%' } },
                ]
            }

            let count = await BankAccount.count(options);
            options.skip = skip || 0;
            options.limit = limit || constant.NUM_LIST_ITEM;
            const bankAccounts = await BankAccount.find(options)
            if(bankAccounts.length <= 0) {
                return res.ok({ data: bankAccounts, count });
            }
            for(let bankAccount of bankAccounts) {
                const bank = await Bank.findOne({ id: bankAccount.refBank });
                bankAccount.bankName = bank?.bankName || "";
                bankAccount.accountNumber = crypto.decrypt(bankAccount.accountNo);
                bankAccount.logo = bank?.logo ? Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + bank.logo : "";
                if (bankAccount.status == constant.STATUS.PENDING && moment().diff(moment(bankAccount.expiredOTP), 'seconds') >= 0) {
                    bankAccount.status = constant.STATUS.EXPIRED
                }
            }
            return res.ok({ data: bankAccounts, count });
        } catch (err) {
            return res.serverError({ message: err.message });
        }
    },

    listPocketsByUser: async (req, res) => {
        let { userId, client, startDate, endDate, status, skip, limit } = req.body;
        if (!userId)
            return res.badRequest();

        try {
            let options = { where: { user: userId, client: client } };
            if (startDate && endDate) {
                options.where.createdAt = { '>=': common.getDateTimeFormat(startDate, 'start'), '<=': common.getDateTimeFormat(endDate, 'end') }
            }
            if (status) {
                options.where.status = status;
            }
            let selectFields = ['id', 'user', 'phone', 'client', 'name', 'category', 'type', 'isDefault', 'balance', 'suspend', 'currency', 'status', 'transDate', 'createdAt', 'updatedAt'];
            let count = await Pocket.count(options);
            options.skip = skip || 0;
            options.limit = limit || constant.NUM_LIST_ITEM;
            let objPocket = await Pocket.find(options).select(selectFields);
            return res.ok({ data: objPocket, count });

        } catch (err) {
            log.logFile('AgentController', 'listPocketsByUser', err.message);
            return res.serverError({ message: err.message });
        }
    },

    
    updateBankaccountAgent: async (req, res) => {
        let { agent, bankAccount } = req.body;
        let officer = req.info.user;

        if (!agent || !bankAccount)
            return res.badRequest();
        try {
            let valueToSet = {
                accountName: bankAccount.accountName,
                accountNumber: crypto.encrypt(bankAccount.accountNumber),
                refBank: bankAccount.bank.id,
                status: Agent.STATUS.ACTIVE,
                activatedBy: { id: officer.id, name: officer.name, roles: officer.roles },
                statusChangedAt: new Date(),
            }

            let updated = await Agent.updateOne({ id: agent.id }, valueToSet)
            await Auth.updateOne({ user: agent.id }, { status: Auth.STATUS.ACTIVE });
            pubsub.publish('AGENT_NEW_ACTIVATED', { agent: updated });


            log.logFile('officer', 'updateBankaccountAgent', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'updateBankaccountAgent',
                "date": new Date().toISOString(),
                "user": {
                    id: req.info.user.id,
                    email: req.info.user.email,
                    name: req.info.user.name,
                    roles: req.info.user.roles,
                    phone: req.info.user.phone,
                    deviceId: req.body.deviceId,
                    client: req.info.client.code,
                    ip: req.ipSource
                },
                "feature": "audit",
                "message": "officer update AGENT bank account",
                "input": {
                    "headers": {
                        // authorization: req.headers.authorization,
                        clientip: req.headers.clientip,
                        ipSource: req.ipSource,
                        // key: req.headers.key,
                        'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : "",
                        host: req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body.agent }
                },
                "output": {
                    "statusCode": 200,
                    data: { ...updated }
                }
            });


            return res.ok({ data: updated });
        } catch (err) {
            log.logFile('AgentController', ' updateBankaccountAgent', err.message);
            return res.serverError({ message: err.message });
        }
    },



    /**** For Admin
    * @author  Dev04
    * @function: activateAgent
    * @creator  : Dev04 Init Function
    * @editor1 : Dev03 21/10/2019 
    * @editor2 : Dev02 : Add publicsub for location in (02/04/2020)
 
    */
    activateAgent: async (req, res) => {
        try {
            let { aid, note } = req.body;
            let officer = req.info.user;

            if (!aid || !note) {
                return res.badRequest();
            }

            let checkAccountStatus = await Agent.findOne({ id: aid, status: [Agent.STATUS.LOCKED, Agent.STATUS.PENDING] });
            if (!checkAccountStatus) {
                return res.error(respCode.get(res, respCode.ERR_ACTIVE_ACCOUNT));
            }

            let modifyUser = { id: officer.id, name: officer.name, roles: officer.roles };
            let valueToSet = {
                status: Agent.STATUS.ACTIVE,
                activatedBy: modifyUser,
                statusChangedAt: new Date(),
                note
            }
            let valueAuth = {
                status: Agent.STATUS.ACTIVE,
                unLockedAt: new Date(),
            }
            let authUpdated = await Auth.update({ user: aid, client: 'agent' }, valueAuth);
            await Auth.updateOne({ id: authUpdated[0].id }).set({ checksum: crypto.GenerateSignature({ input: Auth.getChecksumData(authUpdated[0]), key: configEnv.RSA_CHECKSUM_KEY }) })

            let rs = await Agent.updateOne({ where: { id: aid } }, valueToSet);
            await Pocket.update({ user: aid, client: 'agent' }, { status: Agent.STATUS.ACTIVE });

            pubsub.publish('AGENT_NEW_ACTIVATED', { agent: rs });

            await Agent.recordAgentHistory(rs, modifyUser, AgentHistory.ACTION.CHANGE_STATUS, null);

            log.logFile('officer', 'activateAgent', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'activateAgent',
                "date": new Date().toISOString(),
                "user": {
                    id: req.info.user.id,
                    email: req.info.user.email,
                    name: req.info.user.name,
                    roles: req.info.user.roles,
                    phone: req.info.user.phone,
                    deviceId: req.body.deviceId,
                    client: req.info.client.code,
                    ip: req.ipSource
                },
                "feature": "audit",
                "message": "officer activate AGENT",
                "input": {
                    "headers": {
                        // authorization: req.headers.authorization,
                        clientip: req.headers.clientip,
                        ipSource: req.ipSource,
                        // key: req.headers.key,
                        'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : "",
                        host: req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body }
                },
                "output": {
                    "statusCode": 200,
                    data: {
                        code: checkAccountStatus.code,
                        phone: checkAccountStatus.phone,
                        name: checkAccountStatus.name,
                        offer: checkAccountStatus.offer
                    }
                }
            });


            return res.ok(rs);

        } catch (err) {
            log.logFile('AgentController', ' updateBankaccountAgent', err.message);
            return res.serverError({ message: err.message });
        }
    },

    /**** For Admin
    * @author  Dev04
    * @function: lockAgent
    * @creator  : Dev04 Init Function
    */

    lockAgent: async (req, res) => {
        let { aid, note } = req.body;
        let officer = req.info.user;
        if (!aid || !note)
            return res.badRequest();

        let checkAccountStatus = await Agent.findOne({ id: aid, status: Agent.STATUS.ACTIVE });
        if (!checkAccountStatus) {
            return res.error(respCode.get(res, respCode.ERR_LOCK_ACCOUNT));
        }

        try {
            let modifyUser = { id: officer.id, name: officer.name, roles: officer.roles };
            let valueToSet = {
                status: Agent.STATUS.LOCKED,
                activatedBy: modifyUser,
                statusChangedAt: new Date(),
                note
            }
            let valueAuth = {
                status: Agent.STATUS.LOCKED,
                lockedAt: new Date(),
            }
            let authUpdated = await Auth.update({ user: aid, client: 'agent' }, valueAuth);
            await Auth.updateOne({ user: aid, client: 'customer' })
            .set({ checksum: crypto.GenerateSignature({ input: Auth.getChecksumData(authUpdated[0]), key: configEnv.RSA_CHECKSUM_KEY }) })
            let updated = await Agent.update({ id: aid }, valueToSet);
            await Pocket.update({ user: aid, client: 'agent' }, { status: Agent.STATUS.LOCKED });

            pubsub.publish('AGENT_NEW_LOCKED', { agent: updated })

            await Agent.recordAgentHistory(updated[0], modifyUser, AgentHistory.ACTION.CHANGE_STATUS, null);

            log.logFile('officer', 'lockAgent', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'lockAgent',
                "date": new Date().toISOString(),
                "user": {
                    id: req.info.user.id,
                    email: req.info.user.email,
                    name: req.info.user.name,
                    roles: req.info.user.roles,
                    phone: req.info.user.phone,
                    deviceId: req.body.deviceId,
                    client: req.info.client.code,
                    ip: req.ipSource
                },
                "feature": "audit",
                "message": "officer lock AGENT",
                "input": {
                    "headers": {
                        // authorization: req.headers.authorization,
                        clientip: req.headers.clientip,
                        ipSource: req.ipSource,
                        // key: req.headers.key,
                        'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : "",
                        host: req.ip + '|' + req.headers['x-forwarPded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body }
                },
                "output": {
                    "statusCode": 200,
                    data: {
                        code: checkAccountStatus.code,
                        phone: checkAccountStatus.phone,
                        name: checkAccountStatus.name,
                        offer: checkAccountStatus.offer
                    }
                }
            });

            return res.ok()

        } catch (err) {
            log.logFile('AgentController', ' updateBankaccountAgent', err.message);
            return res.serverError({ message: err.message });
        }

    },

    /**** For Admin
         * @author  Dev04
         * @function: getAgents
         * @creator  : Dev04: init function
         * @editor1 : Dev03: changed for sails v1 (4/10/2019)
         * @editor2 : Dev02: change search by phone or name (15/1/2020)
      */

    getAgents: async (req, res) => {
        let { search, skip, limit, id } = req.body;
        try {
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let selectFields = ['id', 'code', 'name', 'type', 'phone', 'address', 'avatar', 'lat', 'long'];
            let options = {};
            if (id) {
                options.id = id;
            }
            if (search) {
                options.or = [{
                    phone: { contains: search }
                },
                {
                    name: { contains: search }
                },
                ]
            }
            let objAgents = await Agent.find({ select: selectFields, skip, limit }).where(options)
            return res.ok({ data: objAgents })
        } catch (err) {
            log.logFile('AgentController', ' getAgents', err.message);
            return res.serverError({ message: err.message });
        }

    },


    getCustActivation: async (req, res) => {
        let { agentId, skip, limit, cusActStart, cusActEnd } = req.body;
        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;
        try {
            if (!agentId)
                return res.badRequest();

            let createdAt = null;
            if (cusActStart) {
                createdAt = {
                    ">=": new Date(moment(cusActStart).startOf('day').format()),
                    "<=": new Date(moment(cusActEnd).endOf('day').format()),
                };
            }
            let options = {
                where: {
                    createdAt,
                    'onBoard.id': agentId
                }
            };
            let total = await Customer.count(options).meta({ enableExperimentalDeepTargets: true })
            options.skip = skip
            options.limit = limit
            let result = await Customer.find(options).meta({ enableExperimentalDeepTargets: true })


            return res.ok({ data: result, count: total });

        } catch (err) {
            log.logFile('AgentController', ' getAgents', err.message);
            return res.serverError({ message: err.message });
        }

    },

    getTransactionSummary: async (req, res) => {
        let { userId, skip, limit, startDate, endDate, service, status, code, sender, receiver } = req.body;
        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;
        try {
            if (!userId)
                return res.badRequest();

            let processedAt = null;
            if (startDate) {
                processedAt = {
                    ">=": moment(startDate).startOf('day').toDate(),
                    "<=": moment(endDate).endOf('day').toDate()
                };
            }
            let options = {
                where: {
                    or: [
                        { "sender.id": userId },
                        { "receiver.id": userId }
                    ],
                    'sender.phone': sender,
                    'receiver.phone': receiver,
                    service: service,
                    code: code,
                    status: status,
                    processedAt
                }

            };


            Object.keys(options.where).forEach(key => { (options[key] == null || options[key] == "") && delete options[key] });
            let count = await Transaction.count(options).meta({ enableExperimentalDeepTargets: true })
            options.skip = skip
            options.limit = limit
            let result = await Transaction.find(options).select(['id', 'code', 'name', 'desc', 'transRefId', 'origAmount', 'amount', 'sender', 'receiver', 'beneficiary', 'depositor', 'message', 'status', 'processedAt', 'createdAt', 'updatedAt']).meta({ enableExperimentalDeepTargets: true })

            return res.ok({ data: result, count: count });
        } catch (err) {
            log.logFile('AgentController', ' getTransactionSummary', err.message);
            return res.serverError({ message: err.message });
        }

    },


    
    getListTransaction: async (req, res) => {
        let result = []
        let data = await Transaction.find({ 'sender.id': req.info.user.id }).meta({ enableExperimentalDeepTargets: true })

        for (let item of data) {
            let i = {
                serviceID: item.service, serviceName: item.name, amount: item.amount,
                status: item.status, processedAt: item.processedAt
            }
            result.push(i)
        }

        return res.ok({ data: result })
    },

    
    listDetailWalet: async (req, res) => {
        let { searchDate } = req.body;
        let { user } = req.info;
        let result = []
        let dateList = {};
        try {
            let today = moment().startOf('day').format();
            let endDay = moment().endOf('day').format();
            let startOfWeek = moment().startOf('week').format();
            let endOfWeek = moment().endOf('week').format();
            let startOfMonth = moment().startOf('month').format();
            let endOfMonth = moment().endOf('month').format();
            let startOfQuarter = moment().startOf('quarter').format();
            let endOfQuarter = moment().endOf('quarter').format();

            dateList.today = { startDate: today, endDate: endDay };
            dateList.thisWeek = { startDate: startOfWeek, endDate: endOfWeek };
            dateList.thisMonth = { startDate: startOfMonth, endDate: endOfMonth };
            dateList.thisQuarter = { startDate: startOfQuarter, endDate: endOfQuarter };

            let options = {
                where: {
                    or: [{
                        "sender.id": user.id,
                        "sender.client": 'agent'
                    }, {
                        "receiver.id": user.id,
                        "receiver.client": 'agent'
                    }],
                    status: Transaction.STATUS.DONE,
                }
            }

            if (!searchDate) {
                return res.badRequest()
            }

            for (let item of Object.keys(dateList)) {
                if (searchDate == item) {
                    options.where.processedAt = {
                        ">=": moment(dateList[item].startDate).startOf('day').toDate(),
                        "<=": moment(dateList[item].endDate).endOf('day').toDate()
                    }
                }
            }

            let data = await Transaction.find(options).sort('id DESC').meta({ enableExperimentalDeepTargets: true })

            for (let item of data) {
                let i = {
                    txnID: item.id, serviceID: item.service, serviceName: item.name, amount: item.amount, status: item.status,
                    processedAt: item.processedAt, sender: item.sender, receiver: item.receiver
                }
                result.push(i)
            }

            return res.ok({ data: result })
        } catch (err) {
            log.logFile('AgentController', ' listDetailWalet', err.message);
            return res.serverError({ message: err.message });
        }

    },

    
    releasedState: async (req, res) => {
        let { id } = req.body;
        let officer = req.info.user;

        if (!id)
            return res.badRequest();
        try {
            let valueToSet = {
                state: "released",
                activatedBy: { id: officer.id, name: officer.name, roles: officer.roles },
                statusChangedAt: new Date(),
            }

            let objResult = await Agent.update({ id: id }, valueToSet)


            log.logFile('officer', 'releasedState', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'releasedState',
                "date": new Date().toISOString(),
                "user": {
                    id: req.info.user.id,
                    email: req.info.user.email,
                    name: req.info.user.name,
                    roles: req.info.user.roles,
                    phone: req.info.user.phone,
                    deviceId: req.body.deviceId,
                    client: req.info.client.code,
                    ip: req.ipSource
                },
                "feature": "audit",
                "message": "officer release AGENT STATE",
                "input": {
                    "headers": {
                        // authorization: req.headers.authorization,
                        clientip: req.headers.clientip,
                        ipSource: req.ipSource,
                        // key: req.headers.key,
                        'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : "",
                        host: req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, client: "agent" }
                },
                "output": {
                    "statusCode": 200,
                    data: {}
                }
            });


            return res.ok({ data: objResult[0] });

        } catch (err) {
            log.logFile('AgentController', ' releasedState', err.message);
            return res.serverError({ message: err.message });
        }

    },

    
    uploadAgent: async (req, res) => {
        try {
            let user = req.info.user
            if (req.files) {
                let fileName = (req.files.file) ? req.files.file.name : ""
                let check = common.validateFileData(req.files.file);
                if (!check) {
                    return res.invalidParams()
                }
                let s3ImageObj = await common.uploadFile(req.files.file)
                let options = {
                    type: TaskQueue.TYPE.FILE,
                    meta: { bucket: s3ImageObj.all.Bucket, key: s3ImageObj.all.key, fileName: fileName },
                    status: TaskQueue.STATUS.PENDING,
                    timeout: 20000,
                    funcName: TaskQueue.FUNC.UPLOADAGENT,
                    models: 'TaskQueue',
                    uploadFor: TaskQueue.UPLOAD_FOR.AGENT,
                    createdBy: { name: user.name, phone: user.phone, email: user.email, client: 'officer' }

                }
                let params = {
                    Bucket: s3ImageObj.all.Bucket,
                    Key: s3ImageObj.all.key
                };
                const response = await common.getObjectFromStorage(params);
                let file = response
                let buffers = [];

                file.on('data', function (data) {
                    buffers.push(data);
                });

                file.on('end', async function () {
                    try {
                        let buffer = Buffer.concat(buffers);
                        let workbook = xlsx.parse(buffer);
                        let worksheet = workbook[0]
                        if (Config.data.FILE_UPLOAD_SETTING.subConfigs.MAX_ROWS_UPLOAD.value < worksheet.data.length) {
                            options.status = TaskQueue.STATUS.FAIL
                            await TaskQueue.create(options)
                            return res.error(respCode.get(res, respCode.UPLOAD_FILE_TO_MAX));
                        } else {
                            await TaskQueue.create(options)
                            TaskQueue.getJobToPerform();


                            log.logFile('officer', 'uploadAgent', 'SUCCESS', {
                                "reqId": req.id,
                                "type": "admin",
                                "category": "operation",
                                "action": 'uploadAgent',
                                "date": new Date().toISOString(),
                                "user": {
                                    id: req.info.user.id,
                                    email: req.info.user.email,
                                    name: req.info.user.name,
                                    roles: req.info.user.roles,
                                    phone: req.info.user.phone,
                                    deviceId: req.body.deviceId,
                                    client: req.info.client.code,
                                    ip: req.ipSource
                                },
                                "feature": "audit",
                                "message": "officer upload AGENT",
                                "input": {
                                    "headers": {
                                        // authorization: req.headers.authorization,
                                        clientip: req.headers.clientip,
                                        ipSource: req.ipSource,
                                        'accept-language': req.headers['accept-language'],
                                        // key: req.headers.key,
                                        'content-length': req.headers['content-length'],
                                        'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : "",
                                        host: req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                                    },
                                    "body": { ...req.body, agents: options }
                                },
                                "output": {
                                    "statusCode": 200,
                                    data: {}
                                }
                            });


                            return res.error(respCode.get(res, respCode.UPLOAD_FILE_SUCCESS));
                        }
                    } catch (err) {
                        log.logFile('agentController', ' uploadAgent', err.stack)
                        options.status = TaskQueue.STATUS.FAIL
                        try {
                            await TaskQueue.create(options);
                            return res.serverError()

                        } catch (err) {
                            return res.serverError()
                        }
                    }


                })



            }
        } catch (err) {
            log.logFile('AgentController', ' uploadAgent', err.message);
            return res.serverError({ message: err.message });
        }
    },

    // new function import
    importAgent: async (req, res) => {
        let user = req.info.user;
        let { importType } = req.body;
        try {
            if (req?.files?.file) {
                let check = common.validateFileData(req.files.file);
                if (!check) {
                    return res.invalidParams()
                }
                let funcName = '';
                switch (importType) {
                    case 'update':
                        funcName = 'bulkEditAgent';
                        break;
                    case 'mapping':
                        funcName = 'mappingAgent';
                        break;
                    default:
                        funcName = 'importAgent';
                        break;
                }
                let options = {
                    funcName: funcName,
                    models: "agent",
                    uploadFor: "agent",
                    configName: "AGENT",
                    user, file: req.files.file, fileName: (req.files.file) ? req.files.file.name : "",
                    cronjobEvent: {
                        className: 'agent',
                        cronjobFunc: funcName
                    }
                }
                if (funcName === 'mappingAgent') {
                    options.subFieldName = 'mappingFields'
                }
                let result = await TaskQueue.importFile(options);
                if (result.err || result.errorCode) {
                    return res.error(result)
                }
                log.logFile('officer', 'importAgent', 'SUCCESS', {
                    "reqId": req.id,
                    "type": "admin",
                    "category": "operation",
                    "action": 'importAgent',
                    "date": new Date().toISOString(),
                    "user": {
                        id: req.info.user.id,
                        email: req.info.user.email,
                        name: req.info.user.name,
                        roles: req.info.user.roles,
                        phone: req.info.user.phone,
                        deviceId: req.body.deviceId,
                        client: req.info.client.code,
                        ip: req.ipSource
                    },
                    "feature": "audit",
                    "message": "officer import AGENT",
                    "input": {
                        "headers": {
                            // authorization: req.headers.authorization,
                            clientip: req.headers.clientip,
                            ipSource: req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            // key: req.headers.key,
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : "",
                            host: req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, client: 'customer' }
                    },
                    "output": {
                        "statusCode": 200,
                        data: {}
                    }
                });


                return res.ok({ data: result })

            }
            return res.invalidParams()
        } catch (err) {
            log.logFile('AgentController', ' importAgent', err.message);
            return res.serverError();
        }

    },

    activeBankAccount: async (req, res) => {
        let { bank } = req.body
        let officer = req.info.user
        if (!bank?.id || !bank?.user || !bank?.client) {
            return res.badRequest();
        }
        try {
            await BankAccount.update({
                where: {
                    user: bank.user,
                    client: bank.client,
                }
            }, {
                state: BankAccount.STATE.INACTIVE
            });
            let active = await BankAccount.updateOne({
                where: {
                    id: bank.id
                }
            }, {
                state: BankAccount.STATE.ACTIVE
            })
            await sails.models[bank.client].update({ where: { id: bank.user } }, {
                accountName: active.accountName,
                accountNumber: active.accountNo,
                refBank: active.refBank,
                status: Agent.STATUS.ACTIVE,
                activatedBy: { id: officer.id, name: officer.name, roles: officer.roles },
                statusChangedAt: new Date(),
            })


            log.logFile('officer', 'activeBankAccount', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'activeBankAccount',
                "date": new Date().toISOString(),
                "user": {
                    id: req.info.user.id,
                    email: req.info.user.email,
                    name: req.info.user.name,
                    roles: req.info.user.roles,
                    phone: req.info.user.phone,
                    deviceId: req.body.deviceId,
                    client: req.info.client.code,
                    ip: req.ipSource
                },
                "feature": "audit",
                "message": "officer import AGENT",
                "input": {
                    "headers": {
                        // authorization: req.headers.authorization,
                        clientip: req.headers.clientip,
                        ipSource: req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        // key: req.headers.key,
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : "",
                        host: req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body }
                },
                "output": {
                    "statusCode": 200,
                    data: {}
                }
            });


            return res.ok()
        } catch (err) {
            log.logFile('AgentController', ' releasedState', err.message);
            return res.serverError({ message: err.message });
        }

    },

    /**** For Admin
     * @author  Dev02
     * @function: getTransactionGroupServiceForAgent
     * @creator  : Dev02: init function (14/1/2020)
  */

    getTransactionGroupServiceForAgent: async (req, res) => {
        try {
            req.body.client = 'agent';
            return User.getTransactionGroupServiceByUser(req, res);

        } catch (err) {
            res.serverError()

        }

    },

    getCommission: async function (req, res) {
        let { user } = req.body
        if (!user) {
            return res.invalidParams()
        }
        try {
            let pocket = await Pocket.findOne({ where: { phone: user.phone, client: 'agent', type: Pocket.TYPE.PRIMARY, isDefault: true, status: Pocket.STATUS.ACTIVE }, select: ['id'] })
            if (!pocket) {
                return res.serverError();
            }
            let daily = moment().format('YYYY-MM-DD');
            let monthly = moment().format('MM');
            let weekly = moment().week();
            let amountDaily = 0;
            let amountMonthly = 0;
            let amountWeekly = 0;
            let db = TransactionTrail.getDatastore().manager;
            let collection = db.collection(TransactionTrail.tableName);


            let query = [
                {
                    '$project': {
                        'status': 1,
                        'createdAt': 1,
                        'outputMessage': 1,
                        'code': 1,
                        'glPostingLog': "$transStepLog.3.glPostingLog"

                    }
                },
                {
                    '$match': {
                        'createdAt': {
                            "$gte": new Date(moment().startOf('month').format()),
                            "$lte": new Date(moment().endOf('month').format())
                        },
                        status: constant.STATUS.DONE,
                        '$or': [{
                            "outputMessage.SENDERPHONE": user.phone,
                            "outputMessage.SENDERCLIENT": 'agent'
                        }, {
                            "outputMessage.RECEIVERPHONE": user.phone,
                            "outputMessage.RECEIVERCLIENT": 'agent'
                        }],

                    }
                },

            ]

            const trans = await collection.aggregate(query).toArray()
            trans.forEach(item => {
                if (item?.glPostingLog) {
                    item.debitAmount = 0;
                    item.creditAmount = 0;
                    item.sumDistribution = 0;
                    item.glPostingLog.forEach(el => {
                        item.debitAmount += (el.debit && el.debit.type == 'productLevel' && el.debit.pocketId == pocket.id) ? el.amount : 0;
                        item.creditAmount += (el.credit && el.credit.type == 'productLevel' && el.credit.pocketId == pocket.id) ? el.amount : 0;
                    })
                    if (item.outputMessage) {
                        item.diff = (item.creditAmount - item.debitAmount);
                        if (item.diff < 0) {
                            item.sumDistribution += (item.diff + item.outputMessage.TOTALAMOUNT);
                        }
                        else if (item.diff > 0) {
                            item.sumDistribution += (item.diff - item.outputMessage.AMOUNT);

                        }
                    }
                    if (moment(item.createdAt).format('YYYY-MM-DD') == daily)
                        amountDaily += item.sumDistribution
                    if (moment(item.createdAt).format('MM') == monthly)
                        amountMonthly += item.sumDistribution
                    if (moment(item.createdAt).week() == weekly)
                        amountWeekly += item.sumDistribution


                }

            })
            return res.ok({ data: { daily: amountDaily, weekly: amountWeekly, monthly: amountMonthly } });

        } catch (err) {
            return res.serverError({ message: err.message });
        }


    },

    /**** For Admin
     * @author  Dev04
     * @function: getCommissionSummary
     * @creator  : Dev04 CreatedDate-27Feb2020
    */
    getCommissionSummary: async (req, res) => {
        let { id, startDate, endDate, listData, skip, limit } = req.body;
        if (!id) {
            return res.invalidParams()
        }
        let objAgent = await Agent.findOne({ id: id }).select(['id', 'phone']);
        if (!objAgent) {
            return res.invalidParams()
        }
        startDate = startDate || moment().startOf('year').format("YYYY-MM-DD");
        endDate = endDate || moment().endOf('day').format("YYYY-MM-DD");
        try {
            let options = {
                where: {
                    or: [{
                        "outputMessage.SENDERPHONE": objAgent.phone,
                        "outputMessage.SENDERCLIENT": 'agent'
                    }, {
                        "outputMessage.RECEIVERPHONE": objAgent.phone,
                        "outputMessage.RECEIVERCLIENT": 'agent'
                    }],
                    status: constant.STATUS.DONE,
                    createdAt: { '>=': common.getDateTimeFormat(startDate, 'start'), '<=': common.getDateTimeFormat(endDate, 'end') }
                }
            }


            let count = await TransactionTrail.count(options).meta({ enableExperimentalDeepTargets: true });
            options.skip = skip || 0;
            options.limit = limit || -1;
            options.select = ['id', 'code', 'serviceId', 'serviceName', "outputMessage", "status", 'createdAt'];

            let objTxnTrail = await TransactionTrail.find(options).meta({ enableExperimentalDeepTargets: true });
            let resultData = [];
            objTxnTrail.map(obj => {
                let distributionKeys = Object.keys(obj.outputMessage.DISTRIBUTIONCALCULATING);
                let dstbServiceId = distributionKeys[0];
                let temp = {
                    id: obj.id,
                    serviceName: obj.serviceName,
                    SENDERPHONE: obj.outputMessage.SENDERPHONE || null,
                    SENDERCLIENT: obj.outputMessage.SENDERCLIENT || null,
                    RECEIVERPHONE: obj.outputMessage.RECEIVERPHONE || null,
                    RECEIVERCLIENT: obj.outputMessage.RECEIVERCLIENT || null,
                    PHONE: obj.outputMessage.TRANSBODY.BENEFICIARYPHONE || obj.outputMessage.TRANSBODY.RECEIVERPHONE || obj.outputMessage.TRANSBODY.SENDERPHONE || null,
                    transAgent: typeof obj.outputMessage.DISTRIBUTIONCALCULATING[dstbServiceId] != "undefined" ? obj.outputMessage.DISTRIBUTIONCALCULATING[dstbServiceId].transAgent : null,
                    redeemAgent: typeof obj.outputMessage.DISTRIBUTIONCALCULATING[dstbServiceId] != "undefined" ? obj.outputMessage.DISTRIBUTIONCALCULATING[dstbServiceId].redeemAgent : null,
                    amount: obj.outputMessage.AMOUNT,
                    createdAt: obj.createdAt
                }

                temp.commission = 0;
                if (temp.transAgent && temp.SENDERPHONE && (temp.RECEIVERCLIENT == null || temp.RECEIVERCLIENT != "agent")) {
                    temp.commission = temp.transAgent.debit + temp.transAgent.credit;
                }

                if (temp.redeemAgent && temp.RECEIVERPHONE && temp.RECEIVERPHONE == objAgent.phone && temp.RECEIVERCLIENT == "agent") {
                    temp.commission = temp.redeemAgent.debit + temp.redeemAgent.credit;
                }

                if (temp.transAgent && temp.SENDERPHONE && (temp.SENDERCLIENT == 'customer' && temp.RECEIVERCLIENT == "agent")) {
                    temp.commission = temp.transAgent.debit + temp.transAgent.credit;
                }

                let tmp = {
                    transRefId: temp.id,
                    sumDistribution: temp.commission,
                    name: temp.serviceName,
                    phone: temp.PHONE,
                    amount: temp.amount,
                    createdAt: temp.createdAt
                }
                resultData.push(tmp);
            });

            //sort by date DESC
            resultData.sort((a, b) => b.createdAt - a.createdAt);

            let daily = moment().format('YYYY-MM-DD');
            let monthly = moment().format('MM');
            let weekly = moment().week();
            let amountDaily = 0, amountMonthly = 0, amountWeekly = 0;
            let yearly = 0;
            yearly = resultData.reduce(function (sum, item) {
                if (moment(item.createdAt).format('YYYY-MM-DD') == daily)
                    amountDaily += item.sumDistribution
                if (moment(item.createdAt).format('MM') == monthly)
                    amountMonthly += item.sumDistribution
                if (moment(item.createdAt).week() == weekly)
                    amountWeekly += item.sumDistribution

                return sum + item.sumDistribution;
            }, 0);


            let txnQty = resultData.length;
            if (listData !== 1) {
                //not show list data
                resultData = [];
            }
            return res.ok({
                valueList: {
                    amountDaily,
                    amountWeekly,
                    amountMonthly,
                    yearly,
                    txnQty
                },
                data: resultData,
                count: count
            });

        } catch (err) {
            return res.error(err.message);
        }
    },

    /**** For Admin
     * @author  Dev04
     * @function: closedAgent
     * @creator  : Dev04 CreatedDate-4Mar2020
    */
    closedAgent: async (req, res) => {
        let { id, remark } = req.body;
        let officer = req.info.user;

        if (!id)
            return res.invalidParams();

        let agent = await Agent.findOne({ id });
        if (!agent || agent.status == Customer.STATUS.CLOSED) {
            return res.badRequest();
        }
        let location = await Location.find({ user: id, type: 'agent', status: 'active' });
        if (!location) return res.badRequest();

        let objPockets = await Pocket.find({ user: id, client: "agent" });
        if (objPockets.length > 0) {
            let accountBalance = objPockets.reduce(function (sum, obj) { return sum + obj.balance; }, 0);
            if (accountBalance > 0) {
                return res.error(respCode.get(res, respCode.DENIED_CLOSE_ACCOUNT));
            }
        }

        //check pending cashcode
        let cashcodes = await CashCode.getDatastore().manager.collection(CashCode.tableName).find({ 'sender.id': id, status: CashCode.STATUS.PENDING }).toArray();
        if (cashcodes && cashcodes.length > 0) {
            return res.error(respCode.get(res, respCode.DENIED_CLOSE_ACCOUNT_CASHCODE));
        }

        try {
            let modifyUser = { id: officer.id, name: officer.name, roles: officer.roles };
            let valueToSet = {
                status: constant.STATUS.CLOSED,
                updatedBy: modifyUser,
                statusChangedAt: new Date(),
                globalStatus: constant.STATUS.CLOSED + id
            }
            let valueToUpdate = {
                status: constant.STATUS.CLOSED,
                statusChangedAt: new Date(),
            }

            let updatedInfo = await Agent.updateOne({ id: id }, valueToSet);
            let authUpdated = await Auth.updateOne({ user: id, client: 'agent' }, valueToUpdate);
            await Auth.updateOne({ id: authUpdated.id }).set({ checksum: crypto.GenerateSignature({ input: Auth.getChecksumData(authUpdated), key: configEnv.RSA_CHECKSUM_KEY }) })
            await Pocket.update({ user: id, client: 'agent' }, valueToUpdate);
            await Location.update({ user: id, type: 'agent' }, { status: constant.STATUS.CLOSED });

            await Agent.recordAgentHistory(updatedInfo, modifyUser, AgentHistory.ACTION.CHANGE_STATUS, remark);


            log.logFile('officer', 'closedAgent', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'closedAgent',
                "date": new Date().toISOString(),
                "user": {
                    id: req.info.user.id,
                    email: req.info.user.email,
                    name: req.info.user.name,
                    roles: req.info.user.roles,
                    phone: req.info.user.phone,
                    deviceId: req.body.deviceId,
                    client: req.info.client.code,
                    ip: req.ipSource
                },
                "feature": "audit",
                "message": "officer close AGENT",
                "input": {
                    "headers": {
                        // authorization: req.headers.authorization,
                        clientip: req.headers.clientip,
                        ipSource: req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        // key: req.headers.key,
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : "",
                        host: req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body }
                },
                "output": {
                    "statusCode": 200,
                    data: {
                        code: agent.code,
                        phone: agent.phone,
                        name: agent.name,
                        offer: agent.offer
                    }
                }
            });


            return res.ok()
        } catch (err) {
            log.logFile('AgentController', 'closedAgent', err.message);
            return res.serverError({ message: err.message });
        }

    },


    /**** For Admin
     * @author  Dev04
     * @function: getAgentHistory
     * @creator  : Dev04 CreatedDate-4Mar2020
    */
    getAgentHistory: async (req, res) => {
        let { id, startDate, endDate, skip, limit } = req.body;
        if (!id) {
            return res.invalidParams()
        }

        let objAgent = await Agent.findOne({ id: id }).select(['id', 'phone']);
        if (!objAgent) {
            return res.invalidParams()
        }

        startDate = startDate || moment().startOf('year').format("YYYY-MM-DD");
        endDate = endDate || moment().endOf('day').format("YYYY-MM-DD");

        try {
            let options = {
                where: {
                    refId: id,
                    createdAt: { '>=': common.getDateTimeFormat(startDate, 'start'), '<=': common.getDateTimeFormat(endDate, 'end') }
                }
            }

            let count = await AgentHistory.count(options);
            options.skip = skip || 0;
            options.limit = limit || -1;

            let objResult = await AgentHistory.find(options).sort('id DESC');
            return res.ok({
                data: objResult,
                count: count
            })

        } catch (err) {
            return res.serverError({ message: err.message });
        }

    },

    removeDevice: async (req, res) => {
        try {
            let { id, userId, note } = req.body;
            let { user, client } = req.info;
            if (!id || !user || !userId || !note) {
                return res.invalidParams();
            }

            let checkDevice = await Device.findOne({ id: id, 'user.id': userId }).meta({ enableExperimentalDeepTargets: true });
            if (!checkDevice) {
                return res.error({
                    err: 400,
                    message: "Device not found with this user. Please check params."
                });
            }

            let valueToUpdate = {
                user: {},
                firebaseToken: '',
                status: constant.STATUS.PENDING,
                lockedEvents: {},
                state: 'UNAUTHORIZED',
                stateChangedAt: new Date()
            }
            valueToUpdate.checksum = crypto.GenerateSignature({ input: Device.getChecksumData({ ...checkDevice, ...valueToUpdate }), key: configEnv.RSA_CHECKSUM_KEY })
            await Device.update({ id: id, 'user.id': userId }, valueToUpdate).meta({ enableExperimentalDeepTargets: true });

            try {
                let authQuery = { user: userId, status: "active", client: "agent" };
                let objAuth = await Auth.findOne(authQuery).select(["id", "lockedDevices"]);
                objAuth.lockedDevices[checkDevice.deviceId] = {};
                let lockedDevicesInfo = objAuth.lockedDevices;
                await Auth.updateOne(authQuery, { lockedDevices: lockedDevicesInfo });

            } catch (e) {
                console.log("@@@@@@##################Error Agent: Update Auth for LockedDevice.", e.message);
            }

            let objUserInfo = {
                id: userId,
                deviceId: checkDevice.deviceId,
                client: 'agent'
            }

            let qParams = { user: userId, client: 'agent', deviceId: checkDevice.deviceId };
            await Token.delete(qParams);
            await RefreshToken.delete(qParams);
            pubsub.publish('DEL_FINGER_PRINT_ON_DEVICE', { user: objUserInfo || "" });


            let deviceHisParams = {
                action: "removed",
                refId: id,
                data: checkDevice,
                note: note,
                createdBy: {
                    id: user.id,
                    name: user.name,
                    phone: user.phone,
                    client: client.code,
                    role: user.role
                }
            }

            await DeviceHistory.create(deviceHisParams);


            log.logFile('officer', 'removeDevice', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'removeDevice',
                "date": new Date().toISOString(),
                "user": {
                    id: req.info.user.id,
                    email: req.info.user.email,
                    name: req.info.user.name,
                    roles: req.info.user.roles,
                    phone: req.info.user.phone,
                    deviceId: req.body.deviceId,
                    client: req.info.client.code,
                    ip: req.ipSource
                },
                "feature": "audit",
                "message": "officer remove AGENT device",
                "input": {
                    "headers": {
                        // authorization: req.headers.authorization,
                        clientip: req.headers.clientip,
                        ipSource: req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        // key: req.headers.key,
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : "",
                        host: req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, client: "agent" }
                },
                "output": {
                    "statusCode": 200,
                    data: {}
                }
            });


            return res.ok();
        } catch (err) {
            return res.serverError();
        }
    },

    fnUpdateAdvanceConfig: async (req, res) => {
        try {
            let { id, type, n } = req.body;
            if (!id || !type || ['internal', 'external'].indexOf(type) == -1) return res.invalidParams();
            if (type == 'internal' && !n) return res.invalidParams();

            let info = await Agent.findOne({ id });
            if (!info) return res.notFound();

            await Agent.updateOne({ id }).set({ accountType: { type, n: n && Number(n) || '' } });


            log.logFile('officer', 'fnUpdateAdvanceConfig', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'fnUpdateAdvanceConfig',
                "date": new Date().toISOString(),
                "user": {
                    id: req.info.user.id,
                    email: req.info.user.email,
                    name: req.info.user.name,
                    roles: req.info.user.roles,
                    phone: req.info.user.phone,
                    deviceId: req.body.deviceId,
                    client: req.info.client.code,
                    ip: req.ipSource
                },
                "feature": "audit",
                "message": "officer update AGENT advance config",
                "input": {
                    "headers": {
                        // authorization: req.headers.authorization,
                        clientip: req.headers.clientip,
                        ipSource: req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        // key: req.headers.key,
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : "",
                        host: req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, client: "agent" }
                },
                "output": {
                    "statusCode": 200,
                    data: {}
                }
            });


            return res.ok();
        } catch (err) {
            log.logFile('AgentController', 'fnUpdateAdvanceConfig', 'ERROR', err.stack);
            return res.serverError();
        }
    },

    getListImport: async (req, res) => {
        try {
            let { skip, limit, text } = req.body;
            let result = await TaskQueue.getListImport({ skip, limit, text, type: 'file', models: 'agent' });
            log.logFile('officer', 'getListImport', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'getListImport',
                "date": new Date().toISOString(),
                "user": {
                    id: req.info.user.id,
                    email: req.info.user.email,
                    name: req.info.user.name,
                    roles: req.info.user.roles,
                    phone: req.info.user.phone,
                    deviceId: req.body.deviceId,
                    client: req.info.client.code,
                    ip: req.ipSource
                },
                "feature": "audit",
                "message": "officer get list import AGENT",
                "input": {
                    "headers": {
                        // authorization: req.headers.authorization,
                        clientip: req.headers.clientip,
                        ipSource: req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        // key: req.headers.key,
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : "",
                        host: req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body }
                },
                "output": {
                    "statusCode": 200,
                    data: {}
                }
            })
            return res.ok(result);

        } catch (err) {
            log.logFile('AgentController', 'getListImport', err.stack);
            return res.serverError();
        }

    },
    getDetailImport: async (req, res) => {
        try {
            let { parent } = req.body;
            if (!parent) {
                return res.invalidParams()
            }
            req.body.models = 'agent';
            req.body.exportClient = 'AGENT'
            return await TaskQueue.getDetailImport(req, res);
        } catch (err) {
            log.logFile('AgentController', 'getDetailImport', err.stack);
            return res.serverError();
        }

    },

    documentsHistoryAgent: async (req, res) => {
        try {
            let { skip, limit, from, to, updatedBy, userId } = req.body;
            if (!userId) return res.invalidParams();
            let search = { where: { refId: userId } };
            let queryAgent = { where: { id: userId } };

            if (from) {
                to = to || new Date();
                let createdAt = {
                    '>=': common.getDateTimeFormat(from, 'start'),
                    '<=': common.getDateTimeFormat(to, 'end')
                }
                search.where.createdAt = createdAt
                queryAgent.where.createdAt = createdAt
            }
            if (updatedBy) {
                search.where['createdBy.name'] = { contains: updatedBy };
                queryAgent.where['createdBy.name'] = { contains: updatedBy };
            }

            let data = []
            let count = await AgentHistory.count(search).meta({ enableExperimentalDeepTargets: true });
            search.skip = skip || 0
            search.limit = limit || constant.NUM_LIST_ITEM
            if (search.skip == 0) {
                let agent = await Agent.find(queryAgent).meta({ enableExperimentalDeepTargets: true });
                if (agent[0]) data = [{ action: 'create', refId: userId, data: agent[0], createdAt: agent[0].createdAt, createdBy: agent[0].createdBy }]
            }
            data = [...(await AgentHistory.find(search).sort('createdAt DESC').meta({ enableExperimentalDeepTargets: true })), ...data];


            return res.ok({ count, data });
        } catch (error) {
            sails.log('documentsHistoryAgent error ', error.stack);
            return res.serverError();
        }
    },

    // Master/Mega Agent
    getMasterAgentList: async (req, res) => {
        try {
            const { offerId } = req.body;
            if (!offerId) return res.invalidParams();

            let offerMapping = Config?.data?.FILE_UPLOAD_SETTING?.subConfigs?.AGENT?.value?.offerMapping;
            if (!(offerMapping?.[offerId])) return res.ok({ data: [] });

            let agents = await Agent.find({ offer: offerMapping[offerId] }).select(['id', 'code', 'name', 'phone']);

            res.ok({ data: agents });
        } catch (e) {
            console.log('', e.stack);
            res.serverError();
        }
    },

    customerOnboarding: async (req, res) => {
        let { user, client } = req.info;
        req.body.onBoard = {
            id: user.id,
            client: client.code,
        }
        client.code = 'customer'
        req.body.channel = 'agent'
        req.body.regType = Customer.TYPE_REGISTER.APP
        try {
            let { 
                phone, deviceId, firebaseToken, name, gender, referCode, address, kycType, nric,
                electoral, passportInfo, onBoard, country, province, district, township, isResident
            } = req.body;
            let birth
            gender = validateData.validateGender(gender);
            name = validateData.validateStringName(name, 'uppercase');
            let checkBirth = await validateData.validateBirth(req.body);
            if (checkBirth.status) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_BIRTH));
            } else {
                birth = checkBirth.data;
            }
            if (!phone || phone == user.phone || !deviceId || !gender || !name || !address || !kycType || (!nric && !electoral)) {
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
                return res.error({ message: validateUniqueKYC.errMessage });
            }
            let checkPhone = await auth.checkPhone(phone, client.code)
            if (!checkPhone) {
                return res.error(respCode.get(res, respCode.ERR_FORMAT_PHONE));
            }

            let users = await Customer.createCustomer({ phone, code: common.createCodeMixData(phone, constant.CLIENT.CUSTOMER) });
            if (users) {
                await User.destroyToken({ user: users.id, client: client.code });
            } else {
                log.logFile('AgentController', 'createCustomerOnboarding', 'FAIL Create Customer !!!');
                return res.serverError();
            }
            if (users?.status !== constant.STATUS.INIT) {
                log.logFile('AgentController', 'createCustomerOnboarding', 'sails.models[client.code].find not found user');
                return res.error(respCode.get(res, respCode.ERR_CUSTOMER_EXITS))
            }

            let pin = sails.services.auth.generatePass().toString(); // generate random a password 6 digit
            let crt = await User.createPasswordV2({ user: users, client: client.code, password: pin });
            if (crt.err !== respCode.OK.err) {
                return res.error(crt);
            }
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
                referCode: referCode || '',
                offer: objectOffer.id,
                onBoard: onBoard,
                country: countryData,
                province: provinceData,
                district: districtData,
                township: townshipData,
                isResident: isResident
            });
            let result = await UserController.automaticallyUpdateKycV2(req.body, updated, client);
            if (result.err !== 200) {
                await Auth.destroyOne({ user: users.id })
                await sails.models[client.code].updateOne({ id: updated.id }).set({ ...users, status: 'init' })
                return res.error(result);
            }
            let valueToSet = { securityQuestion: {}, changedSecurityQuestionAt: new Date(), askChangePwd: true };
            //update to auth
            valueToSet.checksum = crypto.GenerateSignature({ input: Auth.getChecksumData({ ...crt.auth, ...valueToSet }), key: configEnv.RSA_CHECKSUM_KEY })
            await Auth.updateOne({ user: users.id, client: client.code }, valueToSet);

            await Pocket.createPrimaryPocket(updated, 'customer');
            await CustomerStatistic.handleCustomerCreated(updated);
            await User.destroyToken({ user: user.id, client: client.code });
            let authorizedDevice = await Device.update({ deviceId, client: client.code }, {
                user: {
                    id: user.id, code: user.code, phone: user.phone, name: user.name, client: client.code
                },
                status: Device.STATUS.ACTIVE,
                state: Device.STATE.AUTHORIZED, stateChangedAt: new Date(),
                firebaseToken, lastOnlineAt: new Date()
            });
            if (authorizedDevice?.length) {
                let checksum = crypto.GenerateSignature({ input: Device.getChecksumData(authorizedDevice[0]), key: configEnv.RSA_CHECKSUM_KEY });
                await Device.updateOne({ id: authorizedDevice[0].id }).set({ checksum });
            }

            pubsub.publish(`${client.code.toUpperCase()}_CREATED`, { user: updated });

            log.logFile(client.code, 'customerOnboarding', 'SUCCESS', {
                "reqId": req.id,
                "type": client.code,
                "category": "registration",
                "action": 'registerInfo',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: { ...updated }, client: client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": client.code + ' Agent finish customerOnboarding',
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

            pubsub.publish('CUSTOMER_CREATED', { user: updated, password: pin, createdBy: user, offerId: objectOffer.id });
            pubsub.publish('CUSTOMER_CREATED_NOTIFICATION', { user: updated, password: pin, createdBy: user });

            return res.ok({profile: common.filterPublicFields(client.code, updated)});//client check status to create password or login with password
        } catch (err) {
            log.logFile('UserCtrl', 'registerInfo', err.stack);
            return res.serverError();
        }
    }
};

/**** For Admin
     * @author  Dev05
     * @function: getAgentDetail
     * @creator  : Dev05: init function
     * @editor1 : Dev02: add decrypt bankAccount (4/4/2020)
      */
const getAgentDetail = async (req, res) => {
    let { id } = req.body;

    try {
        let agents = await Agent.findOne({ id: id });

        if (agents) {
            agents.createdDate = moment(agents.createdAt).format('YYYY-MMM-DD HH:mm');
            agents.objOffer = await OfferFactory.findOne({ id: agents.offer }).select(['id', 'name', 'level']);
            agents.link = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value;
            let objStatistic = await AgentStatistic.findOne({ user: agents.id });
            agents.accountNumber = agents.accountNumber ? common.lastFour(crypto.decrypt(agents.accountNumber)) : agents.accountNumber;
            if (agents.refBank) {
                try {
                    let bank = await Bank.findOne({ id: agents.refBank }).select(['id', 'bankName']);
                    agents.refBank = bank ? bank.bankName : '';
                } catch (err) {
                    agents.refBank = "";
                }
            }
            let temp = {};
            let week = moment().format('w');
            let month = moment().format('M');
            let day = moment().format('YYYY-MM-DD')
            let year = moment().format('YYYY');
            if (objStatistic) {
                temp.transRecordsOnService = objStatistic.transRecordsOnService;
                let tmpByTime = {
                    thisYear: objStatistic.transRecordsOnTime?.annually?.[year] || {},
                    thisMonth: objStatistic.transRecordsOnTime?.monthly?.[month] || {},
                    thisWeek: objStatistic.transRecordsOnTime?.weekly?.[week] || {},
                    today: objStatistic.transRecordsOnTime?.daily?.[day] || {}
                };
                temp.transRecordsOnTime = tmpByTime;

            }
            agents.statistic = temp;
            agents.reportOnBoadingSubscriber = objStatistic.onBoardingRecord;
        }

        return agents;
    } catch (err) {
        log.logFile('AgentController', ' getAgentDetail', err.stack);
        return respCode.INTERNAL_SERVER_ERROR;
    }
}

const generateQueryOptions = (input) => {
    let {
        selectRecords, roles, status, startDate, endDate, activatedDate, fromModificationDate,
        toModificationDate, fatherName, motherName, nric = {}, passportInfo = {}, electoral = {}
    } = input;
    let options = {
        where: {}
    };
    if (selectRecords?.length > 0) {
        return { id: selectRecords };
    }
    const pipeline = [
        { criteria: !!input['code'], field: 'code', value: input['code'] },
        { criteria: !!input['type'], field: 'type', value: input['type'] },
        { criteria: !!input['offer'], field: 'offer', value: input['offer'] },
        { criteria: !!input['state'], field: 'state', value: input['state'] },
        { criteria: !!input['kycType'], field: 'kycType', value: input['kycType'] },
        { criteria: !!input['maritalStatus'], field: 'maritalStatus', value: input['maritalStatus'] },
        { criteria: !!input['name'], field: 'name', value: { contains: input['name'] } },
        { criteria: !!input['phone'], field: 'phone', value: { contains: input['phone'] } },
        { criteria: !!input['email'], field: 'email', value: { contains: input['email'] } },
        { criteria: !!input['ownerName'], field: 'ownerName', value: { contains: input['ownerName'] } },
        { criteria: !!input['phone2'], field: 'phone2', value: { contains: input['phone2'] } },
        { criteria: !!input['contactNumber'], field: 'contactNumber', value: { contains: input['contactNumber'] } },
        { criteria: !!input['tinNumber'], field: 'tinNumber', value: input['tinNumber'] },
        { criteria: !!input['staffReferral'], field: 'staffReferral', value: input['staffReferral'] },
        { criteria: !!roles, field: 'roles', value: typeof roles === 'string' ? JSON.parse(roles) : roles },
        { criteria: !!status, field: 'status', value: typeof status === 'string' ? JSON.parse(status) : status },
        { criteria: !!(startDate && endDate), field: 'createdAt', value: { '>=': common.getDateTimeFormat(startDate, 'start'), '<=': common.getDateTimeFormat(endDate, 'end') } },
        { criteria: !!activatedDate, field: 'updatedAt', value: { '>=': common.getDateTimeFormat(activatedDate, 'start'), '<=': common.getDateTimeFormat(activatedDate, 'end') } },
        { criteria: !!(fromModificationDate && toModificationDate), field: 'updatedAt', value: { '>=': common.getDateTimeFormat(fromModificationDate, 'start'), '<=': common.getDateTimeFormat(toModificationDate, 'end') } },
        { criteria: !!fatherName, field: 'ownerInfo.fatherName', value: { contains: fatherName } },
        { criteria: !!motherName, field: 'ownerInfo.motherName', value: { contains: motherName } },
        { criteria: !!nric.idNumber, field: 'nric.idNumber', value: nric.idNumber },
        { criteria: !!nric.oldNric, field: 'oldNric', value: nric.oldNric },
        { criteria: !!passportInfo.countryCode, field: 'passportInfo.countryCode', value: passportInfo.countryCode },
        { criteria: !!passportInfo.passportNo, field: 'passportInfo.passportNo', value: passportInfo.passportNo },
        { criteria: !!passportInfo.expireDate, field: 'passportInfo.expireDate', value: moment(passportInfo.expireDate).format('YYYY-MM-DD') },
        { criteria: !!electoral.idNumber, field: 'electoral.idNumber', value: electoral.idNumber }
    ]
    for(let step of pipeline) {
        if(step.criteria) {
            options.where[step.field] = step.value;
        }
    }
    return options;
}
const formatAgentData = (obj) => {

    const pipeline = [
        { criteria: true, field: 'createdAt', value: common.safeFormatMoment(obj?.createdAt, 'YYYY-MM-DD HH:mm') },
        { criteria: true, field: 'updatedAt', value: common.safeFormatMoment(obj?.updatedAt, 'YYYY-MM-DD HH:mm') },
        { criteria: true, field: 'birth', value: common.safeFormatMoment(obj?.birth, 'YYYY-MM-DD') },
        { criteria: !!obj?.passportInfo?.expireDate, field: 'passportInfo.expireDate', value: common.safeFormatMoment(obj?.passportInfo?.expireDate, 'YYYY-MM-DD') },
        { criteria: !!obj?.kycType, field: 'kycType', value: common.safeLookup(constant.KYC_VALUE, obj.kycType) },
        { criteria: !!obj?.openHoursType, field: 'openHoursType', value: common.safeLookup(constant.CUSTOMER_HOUR, obj.openHoursType) },
        { criteria: !!obj?.accountNumber, field: 'accountNumber', value: crypto.decrypt(obj.accountNumber), default: obj.accountNumber },
        { criteria: !!obj?.accountNumber, field: 'accountNoShow', value: bank.simplifyBankAccountNo(crypto.decrypt(obj.accountNumber)), default: '' },
        { criteria: !!obj?.shopImages, field: 'shopImages', value: common.safeToString(obj.shopImages) },
        { criteria: !!obj?.documents?.agreementContract, field: 'documents.agreementContract', value: common.safeToString(obj.documents?.agreementContract) },
        { criteria: !!obj?.documents?.businessDocuments, field: 'documents.businessDocuments', value: common.safeToString(obj.documents?.businessDocuments) },
        { criteria: !!obj?.documents?.bankAccountOpenForm, field: 'documents.bankAccountOpenForm', value: common.safeToString(obj.documents?.bankAccountOpenForm) },
        { criteria: !!obj?.documents?.bankLinkageForm, field: 'documents.bankLinkageForm', value: common.safeToString(obj.documents?.bankLinkageForm) },
    ]

    pipeline.forEach(step => {
        if (step.criteria) {
            common.setNestedProperty(obj, step.field, step.value);
        } else if (step.default !== undefined) {
            common.setNestedProperty(obj, step.field, step.default);
        }
    });

    if (obj.openHours) {
        obj.openHours.forEach(item => {
            if (item.status && item.openHours) {
                obj[item.day] = item.openHours.timeFrom + "-" + item.openHours.timeTo;
                return
            }
            obj[item.day] = "closed";
        });
    }

    obj.nricImages.forEach(item => {
        obj.nricFront = item?.type == 'front' ? item.url : obj.nricFront;
        obj.nricBack = item?.type == 'back' ? item.url : obj.nricBack;
    });
}

const processAgentData = async (input) => {
    const { options, listSelectFields, limit, listOffer, csvWriter, selectFields, worksheet } = input
    let skip = 0;
    while (true) {
        let agents = await Agent
            .find(options)
            .select(listSelectFields)
            .skip(skip)
            .limit(limit)
            .sort('id DESC')
            .meta({ enableExperimentalDeepTargets: true });
        if (agents.length == 0) break;
        let records = [];
        agents.forEach(obj => {
            let row = [];
            obj.offer = listOffer[obj.offer]?.name || "_";
            formatAgentData(obj);
            if (csvWriter) {
                selectFields.forEach(field => {
                    let columValue = common.mappingField(obj, field) || "";
                    row.push(columValue);

                });
                records.push(row);
            }
            if (worksheet) {
                let objectData = {};
                selectFields.forEach(field => {
                    let columValue = common.mappingField(obj, field) || "";
                    objectData[field] = columValue;

                });
                worksheet.addRow(objectData).commit();
            }
        });
        if (csvWriter) {
            await csvWriter.writeRecords(records);
        }
        skip += agents.length;
    }
}

