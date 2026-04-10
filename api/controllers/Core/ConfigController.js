/**
 * Core/ConfigController
 *
 * @description :: Server-side logic for managing core/configs
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const ObjectId = require('mongodb').ObjectId;
const moment = require('moment')
module.exports = {

    // Dev02 edit for sailsv1 5/12/2019
    createConfig: async (req, res) => {
        try {
            let { code, name, value, type, subConfigs, desc } = req.body;
            let officer = req.info.user;

            if (!code || code.indexOf(" ") !== -1 || !name || (value && !type) || (!value && !subConfigs))
                return res.invalidParams()
            try {
                if (subConfigs) subConfigs = typeof subConfigs === 'string' ? JSON.parse(subConfigs) : subConfigs;
                let cnfCodes = Object.keys(subConfigs), len = cnfCodes.length;
                for (let i = 0; i < len; i++) {
                    if (cnfCodes[i].indexOf(" ") !== -1)
                        return res.badRequest({ message: `Config code "${cnfCodes[i]}" contains white space` })
                    let config = subConfigs[cnfCodes[i]];
                    if (!config.value || !config.type)
                        return res.badRequest({ message: `Config "${cnfCodes[i]}" is missing "value" or "type" field` })
                    if (config.type == 'object' && config.value)
                        try {
                            config.value = JSON.parse(config.value);
                        }
                        catch (err) {
                            return res.invalidParams()

                        }

                }
            } catch (err) {
                log.logFile('ConfigController', 'createConfig', err.stack)
                return res.badRequest({ message: err.message });
            }

            let checkCode = await Config.find({ code: code.trim() }).limit(1)
            if (checkCode && checkCode.length > 0) { return res.serverError({ message: 'Duplicate Code!' }) }

            let checkName = await Config.find({ name: name.trim() }).limit(1)
            if (checkName && checkName.length > 0) { return res.serverError({ message: 'Duplicate Name!' }) }

            let config = await Config.create({
                code, name, value, type, subConfigs, desc: desc || '',
                createdBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                }
            })
            pubsub.publish('CONFIG_CREATED', { config, createdBy: officer });
            log.logFile('officer', 'createConfig', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'createConfig',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer createConfig",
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
            log.logFile('ConfigController', 'createConfig', err.stack)
            return res.serverError({ message: err.message })
        }
    },

    updateConfig: async (req, res) => {
        try {
            let { cid, code, name, value, type, subConfigs, desc } = req.body;
            let officer = req.info.user;

            if (!cid || !code || (code && code.indexOf(" ") !== -1)) {
                return res.badRequest();
            }

            let cf = await Config.findOne({ id: cid })
            if (!cf) return res.notFound()

            try {
                if (subConfigs) subConfigs = typeof subConfigs === 'string' ? JSON.parse(subConfigs) : subConfigs;
                let cnfCodes = Object.keys(subConfigs), len = cnfCodes.length;
                for (let i = 0; i < len; i++) {
                    if (cnfCodes[i].indexOf(" ") !== -1)
                        return res.badRequest({ message: `Config code "${cnfCodes[i]}" contains white space` })
                    let config = subConfigs[cnfCodes[i]];
                    if (!config.value || !config.type)
                        return res.badRequest({ message: `Config "${cnfCodes[i]}" is missing "value" or "type" field` })

                    if (config.type == 'boolean' && ["true", "false"].indexOf(config.value) == -1)
                        return res.badRequest({ message: `Config "${cnfCodes[i]}" is incorrect "value" or "type" field` })
                    if (config.type == 'boolean' && config.value == 'true') config.value = true
                    if (config.type == 'boolean' && config.value == 'false') config.value = false
                    if (config.type == 'object' && config.value)
                        try {
                            config.value = JSON.parse(config.value);
                        }
                        catch (err) {
                            return res.invalidParams()

                        }
                }
            } catch (err) {
                return res.badRequest({ message: err.message });
            }

            let checkName = await Config.find({ id: { '!=': cid }, name: name.trim() }).limit(1)
            if (checkName && checkName.length > 0) { return res.serverError({ message: 'Duplicate Name!' }) }

            let valueToSet = {
                code, name, value, type, subConfigs, desc,
                updatedBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                }
            }

            Object.keys(valueToSet).forEach(key => { valueToSet[key] === null && delete valueToSet[key] });

            let rs = await Config.update({ id: cid }, valueToSet)

            pubsub.publish('CONFIG_UPDATED', { config: rs.length ? rs[0] : null, updatedBy: officer });

            log.logFile('officer', 'updateConfig', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Update Config',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer updateConfig",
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
            log.logFile('ConfigController', 'createConfig', err.stack)
            return res.serverError({ message: err.message })
        }
    },

    findConfigs: async (req, res) => {
        try {
            let { search, skip, limit } = req.body;
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let db = Config.getDatastore().manager;
            let collection = db.collection(Config.tableName);

            let query = {};

            if (search) {
                query.$or = [
                    { name: { '$regex': new RegExp(search, 'i') } },
                    { code: { '$regex': new RegExp(search, 'i') } },
                    { value: { '$regex': new RegExp(search, 'i') } },
                    { desc: { '$regex': new RegExp(search, 'i') } },
                    { ['subConfigs.name']: { '$regex': new RegExp(search, 'i') } },
                ]
            }

            let count = await collection.countDocuments(query)
            let data = await collection.find(query).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }

            return res.ok({ data, count })
        } catch (err) {
            return res.serverError({ message: err.message })
        }
    },

    //config value for PASSWORD_SETTING/PHONE_SETTING/IMAGE_LIMIT
    findConfig: (req, res) => {
        let configfor = { "pwd": "PASSWORD_SETTING", 'phs': "PHONE_SETTING", 'img': "IMAGE_LIMIT", 'nrc': "NRIC_MOBILE", "country": "COUNTRY", 'regex': "REGEX_RULE", rcode: 'RISKCODE' };
        let { code } = req.body;
        let codeVal = ''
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

    getlinkTemplate: (req, res) => {
        let { client } = req.body
        try {
            if (Config.data.FILE_UPLOAD_SETTING && Config.data.FILE_UPLOAD_SETTING.subConfigs[`${client.toUpperCase()}_TEMPLATE`]) {
                return res.ok({
                    data: Config.data.FILE_UPLOAD_SETTING.subConfigs[`${client.toUpperCase()}_TEMPLATE`].value
                })
            } else {
                return res.invalidParams();
            }

        } catch (err) {
            return res.serverError({ message: err.message })
        }

    },
    getConfigHaveBankAccount: (req, res) => {
        let { client } = req.body
        if (Config.data[`${client.toUpperCase()}_CONFIG`] && Config.data[`${client.toUpperCase()}_CONFIG`].subConfigs.HAVE_LINK_BANK_ACCOUNT) {
            return res.ok({
                data: Config.data[`${client.toUpperCase()}_CONFIG`].subConfigs.HAVE_LINK_BANK_ACCOUNT.value
            })
        } else {
            return res.invalidParams();
        }
    },
    findNric: async (req, res) => {
        try {
            if (!Config.data) {
                let configs = await Config.find({ code: 'NRIC_MOBILE' }).limit(1);
                return res.ok({ data: configs[0] ? configs[0].subConfigs : '' });

            }

            else {
                let nric = Config.data['NRIC_MOBILE'].subConfigs.nric.value;
                return res.ok({ data: nric })

            }
        } catch (err) {
            log.logFile('ConfigController', 'findNric', err);
            return res.serverError();
        }

    },
    //use for no bearer

    /**** 
         * @author  Dev02
         * @function: findConfigKyc
         * @creator  :Dev02: init function(11/05/2020)
      */
    findConfigKyc: async (req, res) => {
        try {
            if (!Config.data) {
                let configs = await Config.find({ code: 'NRIC_MOBILE' }).limit(1);
                return res.ok({ data: configs[0] ? configs[0].subConfigs : '' });

            }

            else {
                let nric = Config.data['NRIC_MOBILE'].subConfigs.nric.value;
                return res.ok({ data: nric })
            }
        } catch (err) {
            log.logFile('ConfigController', 'findConfigKyc', err);
            return res.serverError();
        }

    },

    /**
     * @author Dev07
     * @createdAt 06/07/2020 
     */
    getCfTransAggregator: async (req, res) => {
        try {
            let data = await Config.find({ code: 'SERVICE' }).limit(1), objectData = {};

            Object.keys(data[0].subConfigs).map(item => {
                if (item === 'BILLER_TO_AGGREGATOR' || item === 'AGGREGATOR_TO_BANK') objectData[item] = data[0].subConfigs[item];
            })

            return res.ok({ data: objectData });
        } catch (err) {
            log.logFile('ConfigController', 'getCfTransAggregator', err);
            return res.serverError();
        }
    },

    getConfigFirebase: async (req, res) => {
        try {
            let config = (Config.data.FIREBASE.subConfigs.ADMINPORTAL_CFDEV || {}).value;

            if (sails.config.environment === constant.ENV.PRO) {
                config = (Config.data.FIREBASE.subConfigs.ADMINPORTAL_CFPRO || {}).value;
            }

            if (sails.config.environment === constant.ENV.UAT) {
                config = (Config.data.FIREBASE.subConfigs.ADMINPORTAL_CFUAT || {}).value;
            }

            return res.ok({ config: config || {} })
        } catch (error) {
            log.logFile('ConfigController', 'getConfigFirebase', 'ERROR', error.stack);
            return res.serverError();
        }
    },

    /**** 
        * @author  Dev02
        * @function: findConfigUpload use for upload file
        * @creator  :Dev02: init function(21/07/2021)
     */
    findConfigUpload: async (req, res) => {
        try {
            let configs = '';
            if (!Config.data || !Config.data.FILE_UPLOAD_SETTING) {
                configs = await Config.findOne({ code: 'FILE_UPLOAD_SETTING' });
            } else {
                configs = Config.data.FILE_UPLOAD_SETTING;
            }
            return res.ok({ data: configs ? configs.subConfigs : '' });

        } catch (err) {
            log.logFile('ConfigController', 'findConfigUpload', err);
            return res.serverError();
        }

    },

    /**
     * @author Dev05
     * @function: get config passworf for officer use in forgot password page
     * @creator Dev05 init function 04/08/2021
     */
    getConfigPasswordOfficer: async (req, res) => {
        try {
            let configs = '';
            if (!Config.data || !Config.data.PASSWORD_SETTING) {
                let result = await Config.findOne({ code: 'PASSWORD_SETTING' });
                configs = ((result.subConfigs || {}).PASSWORD_OFFICER_RULE || {}).value
            } else {
                configs = ((Config.data.PASSWORD_SETTING.subConfigs || {}).PASSWORD_OFFICER_RULE || {}).value
            }
            return res.ok({ data: configs });

        } catch (err) {
            log.logFile('ConfigController', 'getConfigPasswordOfficer', 'err---', err.stack);
            return res.serverError();
        }
    },

    getConfigByCode: async (req, res) => {
        try {
            let { configCode, subCode } = req.body;
            if (!configCode) return res.invalidParams();

            let data = null;
            if (!Config.data[configCode]) {
                data = await Config.findOne({ code: configCode })
            } else {
                data = Config.data[configCode]
            }

            if (subCode) {
                data = data.subConfigs[subCode]
            }
            if (!data) return res.notFound();

            return res.ok({ data: data })
        } catch (error) {
            return res.serverError();
        }
    },

    getConfigIdentifyBank: (req, res) => {
        try {
            let bankConfig = Config.data.BANK_CONFIGURATION.subConfigs;

            return res.ok({ data: bankConfig.VALIDATE_BANKCODE_VALID ? bankConfig.VALIDATE_BANKCODE_VALID.value : [] })
        } catch (error) {
            return res.serverError();
        }
    },

    findConfigTags: async (req, res) => {
        try {
            let tags = []
            if (!Config.data) {
                let configs = await Config.find({ code: 'NOTIFICATION' }).limit(1);
                tags = configs[0] ? configs[0].subConfigs.TAGS.value : []

            } else {
                tags = Config.data['NOTIFICATION'].subConfigs.TAGS.value;
            }

            res.ok({ data: tags })
        } catch (err) {
            log.logFile('ConfigController', 'findConfigTag', err);
            return res.serverError();
        }
    },

    // corporate interbank transfer
    getBanksListCIBT: async (req, res) => {
        const data = Config.data.SERVICE.subConfigs.CORPORATE_INTERBANK_TRANSFER
            && Config.data.SERVICE.subConfigs.CORPORATE_INTERBANK_TRANSFER.value
            && Config.data.SERVICE.subConfigs.CORPORATE_INTERBANK_TRANSFER.value.BANK_LIST
            ? Config.data.SERVICE.subConfigs.CORPORATE_INTERBANK_TRANSFER.value.BANK_LIST : []

        res.ok({ data });
    },

    getBankBranchesListCIBT: async (req, res) => {
        const { serviceId } = req.body;
        if (!serviceId) return res.invalidParams();

        const data = Config.data.SERVICE.subConfigs.CORPORATE_INTERBANK_TRANSFER
            && Config.data.SERVICE.subConfigs.CORPORATE_INTERBANK_TRANSFER.value
            && Config.data.SERVICE.subConfigs.CORPORATE_INTERBANK_TRANSFER.value
            && Config.data.SERVICE.subConfigs.CORPORATE_INTERBANK_TRANSFER.value.BRANCHES
            && Config.data.SERVICE.subConfigs.CORPORATE_INTERBANK_TRANSFER.value.BRANCHES[serviceId]
            ? Config.data.SERVICE.subConfigs.CORPORATE_INTERBANK_TRANSFER.value.BRANCHES[serviceId] : []

        res.ok({ data });
    },

    // interbank transfer
    getBanksList: async (req, res) => {
        const data = Config.data.SERVICE.subConfigs.INTERBANK_TRANSFER
            && Config.data.SERVICE.subConfigs.INTERBANK_TRANSFER.value
            && Config.data.SERVICE.subConfigs.INTERBANK_TRANSFER.value.BANK_LIST
            ? Config.data.SERVICE.subConfigs.INTERBANK_TRANSFER.value.BANK_LIST : []

        res.ok({ data });
    },

    getBankBranchesList: async (req, res) => {
        const { serviceId } = req.body;
        if (!serviceId) return res.invalidParams();

        const data = Config.data.SERVICE.subConfigs.INTERBANK_TRANSFER
            && Config.data.SERVICE.subConfigs.INTERBANK_TRANSFER.value
            && Config.data.SERVICE.subConfigs.INTERBANK_TRANSFER.value
            && Config.data.SERVICE.subConfigs.INTERBANK_TRANSFER.value.BRANCHES
            && Config.data.SERVICE.subConfigs.INTERBANK_TRANSFER.value.BRANCHES[serviceId]
            ? Config.data.SERVICE.subConfigs.INTERBANK_TRANSFER.value.BRANCHES[serviceId] : []

        res.ok({ data });
    },

    /**
        * export config by query config
        * query one by one level, after higher level then build query for next level
        */
    exportConfig: async function (req, res) {
        let { query } = req.body;
        let queryObject = {};
        try {
            queryObject = JSON.parse(query);
        } catch (e) {
            sails.log(e);
            queryObject = query;
        }

        try {

            let output = {};

            let coll_names = Object.keys(queryObject);
            //at root level, load document for root level
            for (let coll_name of coll_names) {
                let collection = queryObject[coll_name];
                collection.documents = collection.documents || [];
                let primary_fields = !collection.primary_fields || collection.primary_fields.length == 0 ? ["_id"] : collection.primary_fields;
                let query = (collection.primary_fields || []).length == 1 ? { [primary_fields[0]]: { $in: [] } } : { $or: [] };

                if (collection.documents.length == 0)
                    continue;

                for (let doc of collection.documents) {
                    if (doc._id) doc._id = ObjectId(doc._id);
                    if (primary_fields.length == 1)
                        query[primary_fields[0]].$in.push(doc[primary_fields[0]]);
                    else query.$or.push(doc);
                }

                for (let [key, value] of Object.entries(collection.additional_queries || {})) {
                    if (key === '_id') value = ObjectId(value)
                    query[key] = value
                }

                let documents = await Config.getDatastore().manager.collection(coll_name).find(query).project(collection.projection).toArray();               
                output[coll_name] = {
                    import_mode: collection.import_mode,
                    primary_fields: collection.primary_fields,
                    documents: documents
                }

                await join_for_collection(coll_name, collection, documents, output);
            }

            res.ok({ data: output });
        } catch (e) {
            sails.log(e);
            res.invalidParams({ errorMsg: e.message });
        }
    },

    importConfig: async function (req, res) {
        let { data } = req.files;

        if (!data || !data.data) {
            return res.invalidParams();
        }

        try {
            let dataObject = {};
            try {
                dataObject = JSON.parse(data.data.toString());
            } catch (e) {
                sails.log(e);
                return res.invalidParams();
            }

            let collections = Object.keys(dataObject);
            console.log("collections: ", collections);
            for (let coll_name of collections) {
                console.log("coll_name: ", coll_name);
                let coll_data = dataObject[coll_name];
                if (coll_data.import_mode == 'override') {
                    //delete old version
                    let query = { $or: [] };
                    for (let doc of coll_data.documents) {
                        let single_query = {}
                        for (let key of coll_data.primary_fields) {
                            single_query[key] = key == '_id' ? ObjectId(doc[key]) : doc[key];
                        }
                        query.$or.push(single_query);
                    }
                    for (let [key, value] of Object.entries(collection.additional_queries || {})) {
                        if (key === '_id') value = ObjectId(value)
                        query[key] = value
                    }
                    console.log('check delete query: ', coll_name, query);
                    let rs = await Config.getDatastore().manager.collection(coll_name).deleteMany(query);
                    console.log('deleted: ', rs.result);
                }

                //insert new version
                //format data (ObjectId, date)
                for (let el of coll_data.documents) {
                    let fields = Object.keys(el);
                    for (let field of fields) {
                        if (field == '_id') {
                            el[field] = ObjectId(el[field])
                        } else if (typeof el[field] == 'string' && moment(el[field], moment.ISO_8601).isValid()) {
                            console.log('check date', el[field]);
                            el[field] = new Date(el[field]);
                        }
                    }
                }
                console.log('Documents: ', coll_name, coll_data.documents.length);
                await Config.getDatastore().manager.collection(coll_name).insertMany(coll_data.documents);
            }

            res.ok();
        } catch (e) {
            sails.log(e);
            res.invalidParams({ errorMsg: e.message });
        }

    },

    getAppParameterConfig: (req, res) => {
        const data = Config.data.PARAMETER.subConfigs || {};
        const dt = {}
        Object.keys(data).forEach(key => {
            dt[key] = data[key]?.value
        })
        res.ok({ data: dt });
    },
};

let join_for_collection = async function (p_coll_name, collection, documents, output) {
    if (!documents || !documents.length)
        return;
    let join = collection.join || {};
    let fields = Object.keys(join);

    let dependency_queries = {}; 
    for (let field of fields) {
        let collections = join[field];
        let coll_names = Object.keys(collections);
        for (let coll_name of coll_names) {
            join_many(documents, dependency_queries, field, coll_name, collections[coll_name]);
        }
    }

    console.log('Query document: ', p_coll_name, JSON.stringify(dependency_queries))
    let documents_mapping = {}; 
    let coll_queries = Object.keys(dependency_queries);
    for (let coll_name of coll_queries) {
        let query = dependency_queries[coll_name];
        let documents = await Config.getDatastore().manager.collection(coll_name).find(query.query).project(query.projection).toArray();

        if (documents.length == 0)
            continue;
       
        documents_mapping[coll_name] = documents;
        let existing_documents = output[coll_name];
        if (!existing_documents)
            output[coll_name] = {
                import_mode: dependency_queries[coll_name].import_mode, primary_fields: dependency_queries[coll_name].primary_fields, documents
            };
        else {
            merge_documents(existing_documents.documents, documents);
        }
    }

    for (let field of fields) {
        let collections = join[field];
        let coll_names = Object.keys(collections);
        for (let coll_name of coll_names) {
            await join_for_collection(coll_name, collections[coll_name], documents_mapping[coll_name], output)
        }
    }

}

let join_many = function (documents, dependency_queries, field_name, joined_coll_name, joined_coll_config) {
    console.log('join_many: ', documents.length, field_name, joined_coll_name, joined_coll_config);
    let existing = dependency_queries[joined_coll_name];
    if (!existing) {
        existing = {
            projection: {},
            query: {},
            import_mode: joined_coll_config.import_mode,
            primary_fields: joined_coll_config.primary_fields
        }
        dependency_queries[joined_coll_name] = existing;
    }
    let merged_projection = { ...existing.projection, ...joined_coll_config.projection };
    let fields = Object.keys(existing.projection);
    for (let f of fields) {
        merged_projection[f] = merged_projection[f] || existing[f] || 0; //
    }
    dependency_queries[joined_coll_name].projection = merged_projection;

    let query = dependency_queries[joined_coll_name].query;
    if (joined_coll_config.documents && joined_coll_config.documents.length > 0) {
        query.$or = query.$or || [];
        for (let d of joined_coll_config.documents) {
            query.$or.push(d);
        }
    }
   
    joined_coll_config.compound_fields = joined_coll_config.compound_fields || []
    if (joined_coll_config.ref_field && joined_coll_config.compound_fields.length == 0) {

        let values = [];
        documents.forEach(doc => {
            if (doc._id) doc._id = doc._id.toString(); // other coll refer to this coll by string value, not ObjectId value
            values = _.union(values, getField(doc, field_name));

        })
        if (joined_coll_config.ref_field == '_id')
            values = values.map(el => ObjectId(el));

        let query_by_ref_fields = { [joined_coll_config.ref_field]: { $in: values } };
        if (query.$or && values.length > 0) query.$or.push(query_by_ref_fields);
        else if (values.length > 0) query = query_by_ref_fields;

        console.log('check ', field_name, joined_coll_name, query_by_ref_fields)
    } else if (joined_coll_config.ref_field && joined_coll_config.compound_fields.length > 0) {
        let query_by_ref_fields = { $or: [] };
        documents.forEach(doc => {
            if (doc._id) doc._id = doc._id.toString(); // other coll refer to this coll by string value, not ObjectId value
            let single_query = {};
            single_query[joined_coll_config.ref_field] = joined_coll_config.ref_field == '_id' ? ObjectId(doc[field_name]) : doc[field_name];

            for (let { src_field, ref_field } of joined_coll_config.compound_fields) {
                single_query[ref_field] = ref_field == '_id' ? ObjectId(doc[src_field]) : doc[src_field];
            }

            query_by_ref_fields.$or.push(single_query);
        })
        if (query.$or) query.$or.push(query_by_ref_fields.$or);
        else query = query_by_ref_fields;
        
    }

    for (let [key, value] of Object.entries(joined_coll_config.additional_queries || {})) {
        if (key === '_id') value = ObjectId(value)
        query[key] = value
    }

    dependency_queries[joined_coll_name].query = query;
    
}

let merge_documents = function (src_documents, des_documents) {
    let src_mapping = {};
    for (let d of src_documents) {
        src_mapping[d._id] = d;
    }

    for (let d of des_documents) {
        if (!src_mapping[d._id]) {
            src_documents.push(d);
        } else {
            let merged = { ...src_documents[d._id], ...d };
            src_mapping[d._id] = merged;
            let index = src_documents.findIndex(function (el) { return el._id == d._id });
            if (index > -1) {
                src_documents[index] = merged;
            }
        }
    }
}

/**
 * case 1: field = single_field
 * case 2: field = parent_field.nested_field
 * case 3: field = parent_field.$.nested_field (exam: user.$.sid with {user: [{sid: '29321831273}]})
 * case 4: field = parent_field.$ (exam permissions.$ with {permissions: ['6123487124', '79437539']})
 * =>   case 1,2 return a value
 *      case 3 return an array
 *
 * support 2 level for first version (a.b.c.$.d.e.f is ok, a.b.c.$.d.e.f.$.g.h.i is not ok)
 */
let getField = function (document, field) {
    console.log('getField: ', document, field);
    if (!document) return [];
    let field_parts = field.split('.$.');
    if (field_parts.length == 1) {
        if (field.endsWith('.$'))
            return common.mappingField(document, field.substring(0, field.indexOf('.$')))
        return [common.mappingField(document, field)];
    }

    let parent = common.mappingField(document, field_parts[0]);//parent is an array

    let output = [];
    if (!parent) return output;
    for (let el of parent) {
        output.push(common.mappingField(el, field_parts[1]));
    }

    return output;
}
