/**
 * Consent.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

    attributes: {
        name: { type: 'string', required: true },
        status: { type: 'string', required: true, isIn: ['active', 'inactive'] },
        type: { type: 'string', required: true },
        client: { type: 'string' },
        version: { type: 'number', required: true },
        mandatory: { type: 'boolean', required: true }, // force confirm
        title: { type: 'json', required: true },
        content: { type: 'json', required: true },
        description: { type: 'string', required: false },
        isDeleted: { type: 'boolean', defaultsTo: false },
        createdBy: { type: 'json' },
        updatedBy: { type: 'json' },
        deletedBy: { type: 'json' },
        acceptType: { type: 'string', required: true } // it is consent or T&C ...
    },
    createConsent: async function (data) {
        try {
            let { type, name, version, mandatory, title, content, description, client, user , acceptType } = data;
            if (!type || !name || !version || typeof mandatory != 'boolean' || !title || !content || !user)
                return respCode.INVALID_PARAMS;
            version = Number(version);
            if (isNaN(version)) return respCode.CONSENT_WRONG_VERSION;
            let oldConsent = await Consent.find({ type, isDeleted: false }).sort('version DESC').limit(1) || [];
            oldversion = oldConsent[0] && oldConsent[0].version ? oldConsent[0].version : 0;
            if (oldversion >= version) return respCode.CONSENT_VERSION_INVALID;
            let resultCreate = await Consent.create({
                name,
                type,
                status: 'active',
                version: version,
                mandatory,
                title,
                content,
                description,
                client,
                createdBy: user,
                acceptType
            })
            if (resultCreate && resultCreate.id && resultCreate.status === "active") {
                await Consent.update({ id: { '!=': resultCreate.id }, status: 'active', type: type }).set({ status: 'inactive' });
            }
            else return respCode.CAN_NOT_CREATE_CONSENT;
            return { err: 200, data: resultCreate };
        } catch (error) {
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },
    deleteConsent: async function (data) {
        try {
            let { id, user } = data;
            if (!id || !user) return respCode.INVALID_PARAMS;
            let consent = await Consent.findOne({ id });
            if (!consent) {
                return respCode.CONSENT_DOES_NOT_EXIST;
            }
            if (consent.status === 'active') return respCode.CAN_NOT_DELETE_CONSENT_ACTIVE;
            resultUpdate = await Consent.updateOne({ id }).set({ isDeleted: true, status: 'inactive', deletedBy: user });
            return { err: 200, data: resultUpdate };
        } catch (error) {
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },
    changeStatus: async function (data) {
        try {

            let { id, status, user } = data;
            if (!id || !status || !user) {
                return respCode.INVALID_PARAMS;
            }
            let consent = await Consent.findOne({ id });
            if (!consent) {
                return respCode.CONSENT_DOES_NOT_EXIST;
            }
            if (consent.status === 'active' && status === 'inactive') return respCode.CAN_NOT_LOCK_ACTIVE_CONSENT
            resultUpdate = await Consent.updateOne({ id }).set({ status, updatedBy: user });
            if (status === 'active') await Consent.update({ id: { '!=': consent.id }, type: consent.type }).set({ status: 'inactive'});
            return { err: 200, data: resultUpdate };

        } catch (error) {
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },
    getListConsentForUser: async (params) => {
        try {
            let { name, status, start, number, type, fromDate, toDate } = params;
            start = start || 0;
            number = number || 20;
            let options = {};
            if (name) options.name = { 'like': '%' + name + '%' }
            if (status) options.status = status;
            if (type) options.type = type;
            if (fromDate && toDate) {
                toDate = new Date(toDate);
                toDate.setDate(toDate.getDate() + 1)
                options.createdAt = { '>=': new Date(fromDate), '<=': toDate }
            }
            options.isDeleted = false;

            let db = Transaction.getDatastore().manager;
            let dbcollection = db.collection(Consent.tableName);
            result = await dbcollection.aggregate([
                {
                    $match: options
                },
                {
                    $group: {
                        _id: '$type',
                        latestRecord: { $first: '$$ROOT' }
                    }
                },
                {
                    $replaceRoot: { newRoot: '$latestRecord' }
                },
                {
                    $sort: { updatedAt: 1 }
                }
            ]).toArray() || [];
            for (let i = 0; i < result.length; i++) {
                if (result[i]?._id !== undefined) {
                    result[i].id = result[i]._id.toString();
                    delete result[i]._id;
                }
            }
            return { err: 0, data: result };

        } catch (error) {
            return respCode.INTERNAL_SERVER_ERROR;
        }
    }

};