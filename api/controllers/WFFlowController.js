/**
 * WFFlowController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

module.exports = {
    getFlow: async (req, res) => {
        try {
            let { search } = req.body;
          
    
            let db = WFFlow.getDatastore().manager;
            let collection = db.collection(WFFlow.tableName);
            let options = {};
            if (search) {
                options.$or = [{
                    name: { $regex: new RegExp(search, 'i') }
                }, {
                    code: { $regex: new RegExp(search, 'i') }
                }]
            }
            let select = ['id', 'code', 'name', 'desc', 'type', 'icon', 'status']
            let selected = {}
            for (let item of select) {
                selected[item] = 1
            }
            
            let list = await collection.find(options).project(selected).toArray()
            for (let item of list) {
                item.id = item._id.toString()
                delete item._id
            }

            return res.ok({ data: list })

        } catch (err) {
            log.logFile('WFFlowController', ' getFlow', err.stack);
            return res.serverError();
        }

    },
    detailFlow: async (req, res) => {
        try {
            let { id } = req.body;
            
            if (!id) {
                return res.invalidParams()
            }
            let data = await WFFlow.findOne({ id: id });
            return res.ok({ data: data })

        } catch (err) {
            log.logFile('WFFlowController', 'detailFlow', err.stack);
            return res.serverError();
        }

    },
    getMyFlow: async (req, res) => {
        try {
            let { text } = req.body;
            let { user } = req.info
            let db = WFFlowConfig.getDatastore().manager;
            let collection = db.collection(WFFlowConfig.tableName);
            let options = { 'maker.code': {$in: user.roles} };
            if (text) {
                options.$or = [{
                    name: { $regex: new RegExp(text, 'i') }
                }, {
                    code: { $regex: new RegExp(text, 'i') }
                }]
            }
            let list = await collection.find(options).project({'flowId' : 1}).toArray()
            let arr = [];
            list.forEach(item => {
                arr.push(item.flowId);
            })
            let data = await WFFlow.find({ id: arr, status: constant.STATUS.ACTIVE }).select(['id', 'name', 'icon']);
            return res.ok({ data: data })

        } catch (err) {
            log.logFile('WFFlowController', ' getMyFlow', err.stack);
            return res.serverError();
        }

    },

    userGetDetailFlow: async (req, res) => {
        try {
            let { flowId } = req.body;
            let { user } = req.info
            if (!flowId) {
                return res.invalidParams()
            }
            let objectData = await WFFlow.findOne({ id: flowId, status: constant.STATUS.ACTIVE }).select(['id', 'code', 'name', 'desc', 'formBuilder']);
            if (!objectData) {
                return res.invalidParams()
            }
            objectData.config = await WFFlowConfig.findOne({ flowId: flowId }).select(['authentication', 'checker', 'maker']);
            if (!objectData.config || ((objectData.config.checker && !user.roles.includes(objectData.config.checker.code)) && (objectData.config.maker && !user.roles.includes(objectData.config.maker.code)))) {
                return res.error(respCode.get(res, respCode.ERR_ACCESS_FLOW));
            }
            if (objectData.config && objectData.config.checker && objectData.config.checker.id) {
                objectData.checkers = await Officer.find({ roles: objectData.config.checker.code, status: constant.STATUS.ACTIVE }).select(['id', 'name', 'phone', 'email', 'offer']);
            }
            objectData.user = { id: user.id, phone: user.phone, name: user.name }
            return res.ok({ data: objectData })
        } catch (err) {
            log.logFile('WFFlowController', ' userGetDetailFlow', err.stack);
            return res.serverError();
        }
    },
    enquiryAPI: async (req, res) => {
        try {
            let { flowId, api, type } = req.body;
            let { user } = req.info;
            let listType = [constant.WORKFLOW.MAKER, constant.WORKFLOW.CHECKER];
            if (!flowId || !api || !type || !listType.includes(type)) {
                return res.invalidParams()
            }
            let objectData = await WFFlow.findOne({ id: flowId, status: constant.STATUS.ACTIVE }).select(['id', 'code', 'name', 'desc', 'formBuilder']);
            if (!objectData || !objectData.formBuilder || !objectData.formBuilder[type].api.includes(api)) {
                return res.invalidParams()
            }
            let flowConfig = await WFFlowConfig.findOne({ flowId: flowId }).select(['authentication', 'checker', 'maker']);
            if (!flowConfig || (!user.roles.includes(flowConfig.checker.code) && !user.roles.includes(flowConfig.maker.code))) {
                return res.forbidden();
            }
            let input = Object.assign({}, req.body)
            let requestParams = JSON.parse(objectData.formBuilder[type].params);
            let keys = Object.keys(requestParams);
            for (const key of keys) {
                if (input[key]) {
                    let valueParsed = expression.parse(requestParams[key]).evaluate(input);
                    requestParams[key] = !!valueParsed && valueParsed.constructor.name == 'Promise' ? (await valueParsed) : valueParsed;
                }

            }
            if (req.files) requestParams.files = req.files || {};
            let result = await WFFlow[api](requestParams);
            if (result && result.err) {
                return res.error(result)
            }
            return res.ok({ data: result });
        } catch (err) {
            log.logFile('WFFlowController', 'enquiryAPI', err.stack);
            return res.serverError();
        }

    },
    createFlow: async (req, res) => {
        try {
            let { name, fields, type, validations, fieldBuilder, formBuilder, action, desc, icon, status, code } = req.body;
            let { user, client } = req.info;
            if (!name || typeof name != 'string' || !desc || typeof desc != 'string' || !fields || !action || !action.type || (status && status != constant.STATUS.ACTIVE)) {
                return res.invalidParams()
            }
            if (validations) {
                try {
                    validations = typeof validations === 'string' ? JSON.parse(validations) : validations;
                    for (let i = 0; i < validations.length; i++) {
                        if (!validations[i].validateFunc || !validations[i].validateFields || !validations[i].errorCode || !validations[i].errorMsg || isNaN(validations[i].errorCode)) {
                            return res.invalidParams();
                        }
                        for (let j = i + 1; j < validations.length; j++) {
                            if (validations[i].order == validations[j].order) {
                                return res.invalidParams();
                            }
                        }
                    }
                } catch (err) {
                    sails.log(err);
                    return res.invalidParams();
                }
            }
            if (fields) {
                try {
                    fields = typeof fields === 'string' ? JSON.parse(fields) : fields;
                    if (!fields.length) return res.invalidParams();
                    for (const field of fields) {
                        if (!field.fieldName || !field.fieldFormat || (field.errorCode) && isNaN(field.errorCode)) {
                            return res.invalidParams();
                        }

                        let check = await common.checkEnum(field.fieldFormat, TransField.FIELD_FORMAT);
                        if (field.status) {
                            field.status = 1;
                        }
                        else {
                            field.status = 0;
                        }
                        if (check < 0)
                            return res.invalidParams();
                    }
                } catch (err) {
                    sails.log(err);
                    return res.invalidParams();
                }
            }
            let fieldBuilderArr = [];
            if (fieldBuilder) {
                try {
                    fieldBuilder = typeof fieldBuilder === 'string' ? JSON.parse(fieldBuilder) : fieldBuilder;
                    for(const item of fieldBuilder){
                        if (!item.name || !item.order || !item.rule || !item.datatype) {
                            return res.invalidParams();
                        }
                        if (item.rule == 'query' && !item.query) {
                            return res.invalidParams();
                        }
                        if ((item.rule == 'fixed' || item.rule == 'mapping') && !item.source) {
                            return res.invalidParams();

                        }
                        if (item.rule == 'mapping' && !item.variable) {
                            return res.invalidParams();
                        }
                        if (item.errorCode && isNaN(item.errorCode)) {
                            return res.invalidParams();
                        }
                        fieldBuilderArr.push({
                            order: item.order,
                            name: item.name,
                            rule: item.rule,
                            datatype: item.datatype,
                            variable: item.variable,
                            source: item.source,
                            query: item.query,
                            isReplaceIfExisted: item.isReplaceIfExisted,
                            errorCode: item.errorCode,
                            errorMsg: item.errorMsg
                        })
                    }

                } catch (err) {
                    sails.log(err);
                    return res.invalidParams();
                }
            }

            code = code || common.createDigitsCode('WFFlow', 20);
            let isExisted = await WFFlow.find({ code }).limit(1);
            if (isExisted.length) return res.error(respCode.get(res, respCode.ERR_CODE_EXISTED));

            let data = {
                code, name, desc, type, fields, validations,
                fieldBuilder: fieldBuilderArr, action, icon, status: status ? status : constant.STATUS.PENDING,
                createdBy: { id: user.id, name: user.name, code: user.code, phone: user.phone, roles: user.roles, client: client.code },
                formBuilder

            }
            let flow = await WFFlow.create(data);
            return res.ok({ data: flow });
        } catch (err) {
            log.logFile('WFFlowController', ' createFlow', err.stack);
            return res.serverError();
        }
    },

    updateFlow: async (req, res) => {
        try {
            let { id, name, fields, validations, fieldBuilder, formBuilder, action, desc, icon, status, type
            } = req.body;
            let { user, client } = req.info;
            if (!id || !name || typeof name != 'string' || !desc || typeof desc != 'string' || !fields || !action || !action.type || (status && status != constant.STATUS.ACTIVE || !type || (type !== constant.WORKFLOW.SINGLE_TYPE && type !== constant.WORKFLOW.MULTIPLE_TYPE))) {
                return res.invalidParams()
            }
            if (validations) {
                try {
                    validations = typeof validations === 'string' ? JSON.parse(validations) : validations;
                    for (let i = 0; i < validations.length; i++) {
                        if (!validations[i].validateFunc || !validations[i].validateFields || !validations[i].errorCode || !validations[i].errorMsg || isNaN(validations[i].errorCode)) {
                            return res.invalidParams();
                        }
                        for (let j = i + 1; j < validations.length; j++) {
                            if (validations[i].order == validations[j].order) {
                                return res.invalidParams();
                            }
                        }
                    }
                } catch (err) {
                    sails.log(err);
                    return res.invalidParams();
                }
            }
            if (fields) {
                try {
                    fields = typeof fields === 'string' ? JSON.parse(fields) : fields;
                    if (!fields.length) return res.badRequest()
                    for (const field of fields) {
                        if (!field.fieldName || !field.fieldFormat || (field.errorCode) && isNaN(field.errorCode)) {
                            return res.invalidParams();
                        }

                        let check = await common.checkEnum(field.fieldFormat, TransField.FIELD_FORMAT);
                        if (field.status) {
                            field.status = 1;
                        }
                        else {
                            field.status = 0;
                        }
                        if (check < 0)
                            return res.invalidParams();
                    }
                } catch (err) {
                    log.logFile('WFFlowController', ' updateFlow', err.stack);
                    return res.invalidParams();
                }
            }
            let fieldBuilderArr = [];

            if (fieldBuilder) {
                try {
                    fieldBuilder = typeof fieldBuilder === 'string' ? JSON.parse(fieldBuilder) : fieldBuilder;
                    for(const item of fieldBuilder){
                    
                        if (!item.name || !item.order || !item.rule || !item.datatype) {
                            return res.invalidParams();
                        }
                        if (item.rule == 'query' && !item.query) {
                            return res.invalidParams();
                        }
                        if ((item.rule == 'fixed' || item.rule == 'mapping') && !item.source) {
                            return res.invalidParams();
    
                        }
                        if (item.rule == 'mapping' && !item.variable) {
                            return res.invalidParams();
                        }
                        if (item.errorCode && isNaN(item.errorCode)) {
                            return res.invalidParams();
                        }
                        fieldBuilderArr.push({
                            order: item.order,
                            name: item.name,
                            rule: item.rule,
                            datatype: item.datatype,
                            variable: item.variable,
                            source: item.source,
                            query: item.query,
                            isReplaceIfExisted: item.isReplaceIfExisted,
                            errorCode: item.errorCode,
                            errorMsg: item.errorMsg
                        })
                    }

                } catch (err) {
                    sails.log(err);
                    return res.invalidParams();
                }
            }
            let data = {
                name, desc, type, fields, validations,
                fieldBuilder: fieldBuilderArr, action, icon,
                updatedBy: { id: user.id, name: user.name, code: user.code, phone: user.phone, roles: user.roles, client: client.code },
                formBuilder
            }
            if (status) {
                data.status = status;
            }

            let flow = await WFFlow.update({ id: id }).set(data);
            return res.ok({ data: flow });
        } catch (err) {
            log.logFile('WFFlowController', ' updateFlow', err.stack);
            return res.serverError();
        }
    },


    deleteFlow: async (req, res) => {
        try {
            let { flowId } = req.body;
            if (!flowId) {
                return res.invalidParams()
            }
            let objectData = await WFFlow.findOne({ id: flowId }).select(['id', 'code', 'name', 'status']);
            if (!objectData) {
                return res.invalidParams()
            }
            if (objectData.status == constant.STATUS.ACTIVE) {
                return res.error(respCode.get(res, respCode.ERR_CAN_NOT_DELETE_WORKFLOW));
            }
            if (objectData.status == constant.STATUS.PENDING) {
                await WFFlow.delete({ id: flowId })
                await WFFlowConfig.delete({ flowId: flowId });
            } else {
                await WFFlow.update({ id: flowId }).set({ status: constant.STATUS.DELETED });
            }
            return res.ok();
        } catch (err) {
            log.logFile('WFFlowController', ' deleteFlow', err.stack);
            return res.serverError();
        }

    },
    lockFlow: async (req, res) => {
        try {
            let { flowId } = req.body;
            if (!flowId) {
                return res.invalidParams()
            }
            let result = await WFFlow.updateOne({ id: flowId }).set({ status: constant.STATUS.LOCKED });
            return res.ok({ data: result });
        } catch (err) {
            log.logFile('WFFlowController', ' lockFlow', err.stack);
            return res.serverError();
        }

    },
    activeFlow: async (req, res) => {
        try {
            let { flowId } = req.body;
            if (!flowId) {
                return res.invalidParams()
            }
            let upt = await WFFlow.update({ id: flowId }).set({ status: constant.STATUS.ACTIVE });
            return res.ok({ data: upt });
        } catch (err) {
            log.logFile('WFFlowController', ' activeFlow', err.stack);
            return res.serverError();
        }

    },
}

