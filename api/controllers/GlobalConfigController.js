/**
 * GlobalConfigController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */
const moment = require('moment');



module.exports = {

    getListGlbConfig: async function (req, res) {
        try {

            let { textSearch, skip, limit } = req.body
            skip = Number(skip || 0)
            limit = Math.min(Number(limit || constant.NUM_LIST_ITEM), constant.NUM_LIST_ITEM)
            let query = { version: 1, }
            if (textSearch)
                query.or = [
                    { name: { contains: textSearch } },
                    { code: { contains: textSearch } },
                ]

            let total = await GlobalConfig.count({ ...query })
            let rs = await GlobalConfig.find(query).skip(skip).limit(limit).sort('id DESC')

            return res.ok({ data: rs, hasMore: rs.length >= constant.NUM_LIST_ITEM, total })

        } catch (error) {
            log.logFile('GlobalConfigController', 'getListGlbConfig', error.stack);
            return res.serverError();
        }
    },
    getDetailGlbConfig: async function (req, res) {
        try {
            let { id } = req.body;
            let check = await GlobalConfig.findOne({ id: id, version: 1 });
            if (!check) return res.notFound();

            let rs = await GlobalConfig.find({ code: check.code }).sort('id DESC')

            let configVal = Config.data[GlobalConfig.CODE_CONFIG]?.subConfigs?.[check.code]?.value || {};
            let indexEffective = rs.findIndex(x => x.id == configVal.id)
            if (indexEffective > -1) {
                rs[indexEffective].isEffective = true;
            }

            return res.ok({ data: rs, })
        } catch (error) {
            log.logFile('GlobalConfigController', 'getDetailGlbConfig', error.stack);
            return res.serverError();
        }
    },


    createGlbConfig: async function (req, res) {
        try {
            let { user } = req.info;
            let { code, name, desc, formula, type, startAt, endAt, } = req.body;
            if (!code || !name || !formula || !type || !['manual', 'auto'].includes(type) || !startAt) return res.invalidParams();
            code = (String(code).trim());

            let result = validateFormula(formula)
            if (result.err !== respCode.OK.err) {
                return res.invalidParams({ message: result.message })
            }

            let lastVer = await GlobalConfig.find({ code }).limit(1).sort('version DESC');
            let version = lastVer.length ? lastVer[0].version + 1 : 1;

            if (1 != version && startAt && !moment(startAt).isAfter()) return res.invalidParams({ message: 'Start time invalid' });

            let valueToSet = {
                code, name, desc, formula, type, version,
                startAt: startAt ? moment(startAt).startOf('minute').toDate() : null,
                endAt: endAt ? moment(endAt).toDate() : null,
                createdAt: new Date(),
                status: GlobalConfig.STATUS.PENDING,
                dataType: 'number',
                createdBy: { id: user.id, name: user.name, roles: user.roles }
            }
            const dbSession = mongoConnector.getSession();
            await dbSession.withTransaction(async function () {
                try {
                    let glbConfigCollection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('globalconfig');
                    let configCollection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('config');
                    let rs = await glbConfigCollection.insertOne({ ...valueToSet }, { session: dbSession })
                    if (!rs.insertedCount) throw new Error('Insert data failed')
                    rs = rs.ops[0]
                    rs.id = rs._id.toString()
                    delete rs._id

                    let recordConfig = await configCollection.findOne({ code: GlobalConfig.CODE_CONFIG }, { session: dbSession })
                 
                    if (!recordConfig) {
                        let valueToCreate = {
                            "code": GlobalConfig.CODE_CONFIG,
                            "name": "Global config",
                            "value": "",
                            "subConfigs": {
                                [code]: {
                                    "name": name,
                                    "value": { ...rs },
                                    "type": "object"
                                },
                            },
                            "type": "string",
                            "createdAt": new Date(),
                            "desc": "",
                            "createdBy": {
                                id: user.id, name: user.name, roles: user.roles
                            },
                        }
                        await configCollection.insertOne({ ...valueToCreate }, { session: dbSession });
                        // set to cache
                        Config.data[GlobalConfig.CODE_CONFIG] = {
                            ...valueToCreate
                        }

                    } else if (!recordConfig.subConfigs[code]) {
                        let valueToUpdate = {
                            [`subConfigs.${code}`]: {
                                "name": name,
                                "value": { ...rs },
                                "type": "object"
                            },
                            updatedAt: new Date(),
                            updatedBy: { id: user.id, name: user.name, roles: user.roles }
                        }
                        await configCollection.updateOne({ _id: recordConfig._id }, { $set: valueToUpdate }, { session: dbSession });
                        // set to cache
                        Config.data[GlobalConfig.CODE_CONFIG].subConfigs[code] = {
                            "name": name,
                            "value": { ...rs },
                            "type": "object"
                        }
                    }

                } catch (error) {
                    log.logFile('GlobalConfigController', 'createGlbConfig', error.stack);
                    throw new Error('Error create global config')
                }
            })

            return res.ok()

        } catch (error) {
            log.logFile('GlobalConfigController', 'createGlbConfig', error.stack);
            return res.serverError();
        }
    },
    updateGlbConfig: async function (req, res) {
        try {
            let { id, code, name, desc, formula, startAt, type } = req.body;
            let { user } = req.info;
            let infoUser = { id: user.id, name: user.name, roles: user.roles };

            if (!id || !code || !name || !formula || !startAt || !type || !['manual', 'auto'].includes(type)) {
                return res.invalidParams();
            }

            let result = validateFormula(formula)
            if (result.err !== respCode.OK.err) {
                return res.invalidParams({ message: result.message })
            }


            let rcExisted = await GlobalConfig.findOne({ id });
            if (!rcExisted) return res.notFound();
            let rcConfig = (Config.data[GlobalConfig.CODE_CONFIG]?.subConfigs?.[rcExisted.code]?.value || {})
            if (rcConfig.id == rcExisted.id || rcExisted.status !== GlobalConfig.STATUS.PENDING) {
                return res.invalidParams({ message: 'Can not update config' })
            }
            let valueToSet = {
                name, desc, formula, startAt: moment(startAt).startOf('minute').toDate(), updatedBy: infoUser, type
            }
            rcExisted.status == 'active' && delete valueToSet.startAt
            await GlobalConfig.updateOne({ id }, valueToSet)
            return res.ok()


        } catch (error) {
            log.logFile('GlobalConfigController', 'updateGlbConfig', error.stack);
            return res.serverError();
        }
    },
    activateGlbConfig: async function (req, res) {
        try {
            let { id } = req.body
            let { user } = req.info

            let rs = await GlobalConfig.activateGlbConfig(id, user)
            if (rs.err == respCode.OK.err) {
                return res.ok()
            }
            return res.error(rs)

        } catch (error) {
            log.logFile('GlobalConfigController', 'activateGlbConfig', error.stack);
            return res.serverError();
        }
    },

    deleteGlbConfig: async function (req, res) {
        try {
            let { id } = req.body;
            let { user } = req.info;
            let infoUser = { id: user.id, name: user.name, roles: user.roles };
            if (!id) {
                return res.invalidParams();
            }
            let rcExisted = await GlobalConfig.findOne({ id });
            if (!rcExisted) return res.notFound();

            if (rcExisted.status !== GlobalConfig.STATUS.PENDING) {
                return res.invalidParams({ message: 'Can not delete config version current' })
            }
            await GlobalConfig.updateOne({ id }, { status: GlobalConfig.STATUS.DEPRECATED, updatedBy: infoUser });

            let rcConfig = (Config.data[GlobalConfig.CODE_CONFIG]?.subConfigs?.[rcExisted.code]?.value || {})
            if (rcConfig.id == rcExisted.id) {
                try {
                    Config.data[GlobalConfig.CODE_CONFIG].subConfigs[rcExisted.code].value.status = GlobalConfig.STATUS.DEPRECATED;
                    let configCollection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('config');
                    await configCollection.updateOne({ code: GlobalConfig.CODE_CONFIG }, {
                        $set: {
                            updatedBy: infoUser,
                            [`subConfigs.${rcExisted.code}.value.status`]: GlobalConfig.STATUS.DEPRECATED
                        },

                    })
                } catch (error) {

                }
            }
            return res.ok()

        } catch (error) {
            log.logFile('GlobalConfigController', 'deleteGlbConfig', error.stack);
            return res.serverError();
        }
    },



};

function validateFormula(formula) {
    try {
        if (!formula) return respCode.INVALID_PARAMS_FORMULA
        let result = expression.parse(formula).evaluate({})
        return respCode.OK
    } catch (error) {
        return respCode.INVALID_PARAMS_FORMULA
    }
}
