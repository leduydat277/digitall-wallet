/**
 * TransactionDesignHistoryController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */
const moment = require('moment')

module.exports = {



    findHistory: async (req, res) => {
        try {
            let { skip, limit, type, serviceId, status, version, startDate, endDate } = req.body;
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let createdAt = {
                ">=": startDate ? new Date(moment(startDate).startOf('day').format()) : null,
                "<=": endDate ? new Date(moment(endDate).endOf('day').format()) : null
            }
            let valueToSet = {
                where: {
                    service: serviceId ? serviceId : null,
                    version: version ? version : null,
                    type: type ? { 'like': '%' + type + '%' } : null,
                    createdAt
                }

            }
            Object.keys(valueToSet.where).forEach(key => {
                valueToSet.where[key] === null && delete valueToSet.where[key];
                if (typeof (valueToSet.where[key]) == 'object') {
                    Object.keys(valueToSet.where[key]).forEach(item => {
                        valueToSet.where[key][item] === null && delete valueToSet.where[key][item];

                        if (valueToSet.where[key][item] && typeof (valueToSet.where[key][item]) == 'object') {
                            Object.keys(valueToSet.where[key][item]).forEach(el => {
                                valueToSet.where[key][item][el] == null && delete valueToSet.where[key][item][el];
                            })

                        }

                    })

                    if (Object.keys(valueToSet.where[key]).length === 0)
                        delete valueToSet.where[key];
                }

            });
            let count = await TransactionDesignHistory.count(valueToSet);
            let dt = await TransactionDesignHistory.find(valueToSet).skip(skip).limit(limit).sort('id DESC')

            return res.ok({ err: 200, data: dt, count: count });
        } catch (err) {
            log.logFile('TransactionDesignHistoryController', 'findHistory', err.stack);
            return res.serverError();
        }

    },
    pushBackVersion: async (req, res) => {
        try {
            let { id } = req.body;
            let { user, client } = req.info;
            if (!id)
                return res.invalidParams();

            let checkHistory = await TransactionDesignHistory.findOne({ id: id });
            if (!checkHistory || checkHistory.type != constant.TRANSACTION_DESIGN.DELETE_VERSION.id) {
                return res.invalidParams();
            }
            let valueToSet = {
                service: checkHistory.service,
                transDefinition: checkHistory.transDefinition,
                transField: checkHistory.transField,
                transValidation: checkHistory.transValidation,
                desc: checkHistory.desc,
                updatedAt: new Date(),
                updatedBy: {
                    id: user.id, name: user.name, roles: user.roles
                },
                createdAt: new Date(),
                createdBy: {
                    id: user.id, name: user.name, roles: user.roles
                }
            }
            let dt = await TransactionDesignVersion.find({ service: checkHistory.service }).sort('id desc').limit(1);
            if (dt && dt.length == 0) {
                valueToSet.version = 1;
                valueToSet.isUsing = 1;
            }
            else {
                valueToSet.version = dt[0].version + 1;
            }
            let crt = await TransactionDesignVersion.create(valueToSet);
            let data = Object.assign({ type: constant.TRANSACTION_DESIGN.PUSH_BACK.id, title: constant.TRANSACTION_DESIGN.PUSH_BACK.name }, crt);
            let opts = {
                versionId: data.id,
                service: data.service,
                title: data.title,
                version: data.version,
                transDefinition: data.transDefinition,
                transField: data.transField,
                transValidation: data.transValidation,
                isUsing: data.isUsing,
                createdAt: data.updatedAt,
                createdBy: data.updatedBy,
                type: data.type
            }
            let his = await TransactionDesignHistory.create(opts);
            return res.ok({ data: his });


        } catch (err) {
            log.logFile('TransactionDesignVersionController', 'pushBackVersion', err.stack);
            return res.serverError();
        }


    },

};

