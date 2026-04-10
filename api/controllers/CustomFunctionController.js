/**
 * SoftFunctionController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

const moment = require('moment');
module.exports = {
    /**
     * this api should not be migrated to production env since the custom function might make data change
     */
    testFunction: async function (req, res) {
        let { funcStr, input, expectedOutput } = req.body;
        if (!funcStr || !expectedOutput) {
            return res.badRequest();
        }
        let output = await CustomFunction.testFunction(funcStr, input);
        if (output.err !== respCode.SUCCESS.err) {
            return res.error(output);
        }
        let rs = CustomFunction.validateOutput(output.data, expectedOutput);
        if (rs.err === respCode.SUCCESS.err)
            return res.ok(rs);
        return res.error(rs);
    },

    listFunctions: async function (req, res) {
        let { skip, limit, name, type, fromDate, toDate, sort, status } = req.body;
        try {
            if ((name && typeof name !== 'string') ||
                (type && (!Array.isArray(type) || _.intersection([CustomFunction.TYPE.TNX_VAL, CustomFunction.TYPE.SRV_ACT, CustomFunction.TYPE.CUSTOM], type).length != type.length)) ||
                (fromDate && new Date(fromDate) == constant.NOT_A_DATE) ||
                (toDate && new Date(toDate) == constant.NOT_A_DATE) ||
                (fromDate && toDate && moment(fromDate).startOf('date').isAfter(moment(toDate).endOf('date'))) ||
                (sort && [-1, 1].indexOf(sort) == -1) ||
                (status && (!Array.isArray(status) || _.intersection([constant.STATUS.PENDING, constant.STATUS.ACTIVE, constant.STATUS.INACTIVE, constant.STATUS.DELETED], status).length != status.length))
            ) {
                return res.badRequest();
            }
            skip = skip || 0;
            limit = Math.min(limit || constant.NUM_LIST_ITEM, constant.NUM_LIST_ITEM);
            sort = sort || -1;

            let query = {};
            if (name) query.name = { contains: name };
            if (type) query.type = type;
            if (status) query.status = status;
            if (fromDate) {
                query.createdAt = { '>=': moment(fromDate).startOf('date').toDate() };
            }
            if (toDate) {
                query.createdAt = query.createdAt || {};
                query.createdAt['<='] = moment(toDate).endOf('date').toDate();
            }

            let output = await CustomFunction.find(query).skip(skip).limit(limit).sort(sort === 1 ? 'id ASC' : 'id DESC');
            res.ok({ data: output });
        } catch (e) {
            console.error(e);
            res.error(respCode.INTERNAL_SERVER_ERROR);
        }
    },

    /**
     * validate mandatory
     * check duplicate
     * insert function
     * notify to other backend pod
     * load function to mem immediately
     */
    createFunction: async function (req, res) {
        let { name, type, description, funcStr } = req.body;
        if (!name || !funcStr)
            return res.invalidParams();


        if (typeof name !== "string" ||
            (type && [CustomFunction.TYPE.TNX_VAL, CustomFunction.TYPE.SRV_ACT, CustomFunction.TYPE.CUSTOM].indexOf(type) == -1) ||
            (description && typeof description !== "string") ||
            typeof funcStr !== "string" ||
            !(/^[a-z]\w{2,62}$/.test(name))
        ) {
            return res.badRequest();
        }
        let data = {
            name, type, description,
            funcStr, status: constant.STATUS.PENDING
        }

        let duplicated = await CustomFunction.find({ name }).limit(1);
        if (duplicated && duplicated.length) {
            return res.error(respCode.EXISTED_DATA);
        }

        let inserted = await CustomFunction.create(data);
        return res.ok({ data: inserted });
    },

    /**
     * Can only update non active function
     * validate mandatory
     * update function
     * notify to other backend pod
     * load function to mem immediately
     */
    updateFunction: async function (req, res) {
        let { name, description, funcStr } = req.body;
        let { user, client } = req.info;
        if (!name)
            return res.invalidParams();
        if (typeof name !== "string" ||
            (description && typeof description !== "string") ||
            (funcStr && typeof funcStr !== "string")) {
            return res.badRequest();
        }
        try {
            let existing = await CustomFunction.findOne({ name });
            if (!existing) {
                return res.notFound();
            }

            if (existing.status === constant.STATUS.ACTIVE) {
                return res.forbidden({ message: "You can not update active function." });
            }

            let data = { updatedBy: { id: user.id, name: user.name, roles: user.roles, email: user.email, client: client.code } };
            if (description) data.description = description;
            if (funcStr) data.funcStr = funcStr;

            let updatedAt = await CustomFunction.updateOne({ name }, data);
            return res.ok();
        } catch (e) {
            console.log(e);
            return res.serverError({ message: e.message });
        }
    },

    /**
     * validate mandatory
     * update function
     * notify to other backend pod
     * reload function to mem immediately
     */
    activateFunction: async function (req, res) {
        let { name } = req.body;
        let { user, client } = req.info;
        if (!name)
            return res.badRequest();
        if (typeof name !== "string") {
            return res.invalidParams();
        }
        try {
            name = String(name).trim()
            let existing = await CustomFunction.findOne({ name });
            if (!existing) {
                return res.notFound();
            }
            if (!_.values(CustomFunction.TYPE).includes(existing.type) || !existing.funcStr || typeof existing.funcStr !== "string" || !existing.funcStr?.trim()) {
                return res.badRequest();
            }

            let data = {
                status: constant.STATUS.ACTIVE,
                updatedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code }
            };
            await CustomFunction.updateOne({ name }, data);
            //notify to all pod backend to reload custom function
            redis.publish('CUSTOM_FUNCTION_ACTIVE', name);
            return res.ok();
        } catch (e) {
            console.log(e);
            return res.serverError({ message: e.message });
        }
    },

    /**
     * validate mandatory
     * update function
     * notify to other backend pod
     * reload function to mem immediately
     */
    deactivateFunction: async function (req, res) {
        let { name } = req.body;
        let { user, client } = req.info;
        if (!name)
            return res.badRequest();
        if (typeof name !== "string") {
            return res.invalidParams();
        }
        try {
            name = String(name).trim()
            let existing = await CustomFunction.findOne({ name });
            if (!existing) {
                return res.notFound();
            }

            let data = {
                status: constant.STATUS.INACTIVE,
                updatedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code }
            };
            await CustomFunction.updateOne({ name }, data);
            redis.publish('CUSTOM_FUNCTION_INACTIVE', name);
            return res.ok();
        } catch (e) {
            console.log(e);
            return res.serverError({ message: e.message });
        }
    }

};

