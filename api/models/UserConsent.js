/**
 * UserConsent.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

    attributes: {
        phone: { type: 'string', required: true },
        citizenId: { type: 'string', required: true },
        client: { type: 'string', required: true },
        consentId: { type: 'string', required: true },
        consentType: { type: 'string', required: true },
        status: { type: 'string', required: true },
        createdBy: { type: 'json' },
        updatedBy: { type: 'json' }
    },
    acceptOrRejectTCConsent: async function (params) {
        try {
            let { phone, citizenId, client, consentId, status = constant.STATUS.ACTIVE } = params;
            if (!phone || !citizenId || !client || !consentId || !status || ![constant.STATUS.ACTIVE, constant.STATUS.REJECTED].includes(status))
                return respCode.INVALID_PARAMS;

            let consent = await Consent.findOne({ id: consentId, status: constant.STATUS.ACTIVE, isDeleted: false });
            if (!consent) return respCode.CONSENT_DOES_NOT_EXIST;
            if (status === constant.STATUS.REJECTED && consent.mandatory) respCode.CAN_NOT_REJECTED_CONSENT;
            let userconsent = await UserConsent.findOne({ phone, client, consentId });

            let result = null;
            if (!userconsent) result = await UserConsent.create({ phone, citizenId, client, consentId, status, consentType: consent.type })
            else result = await UserConsent.updateOne({ id: userconsent.id }, { status });
            if (!result) return respCode.BAD_REQUEST;
            return { err: 0, data: result };

        } catch (error) {
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },
    listConsentAcceptOrRejectByUser: async function (params) {
        try {
            let { phone, client, consentType } = params;
            if (!phone || !client) return respCode.INVALID_PARAMS;

            let query = { phone, client }
            if (consentType) query.consentType = consentType

            let listAcceptedOrRejected = await UserConsent.find(query);
            if (listAcceptedOrRejected || listAcceptedOrRejected.length) {
                let listConsentIds = listAcceptedOrRejected.map(u => u.consentId) || [];
                let listConsentType = listAcceptedOrRejected.map(u => u.consentType) || [];
                let listInfoConsents = await Consent.find({ 'or': [{ id: listConsentIds }, { 'type': { '!=': listConsentType }, status: 'active' }] }).select(["type", 'version', 'status', 'updatedAt']);
                let listNeedAccept = {};
                listInfoConsents.map(u => {
                    if (!listNeedAccept[u.type] && !listConsentType.includes(u.type) && u.status == constant.STATUS.ACTIVE) listNeedAccept[u.type] = true;
                })
                for (let x = 0; x < listAcceptedOrRejected.length; x++) {
                    let consentAcceptOrReject = listAcceptedOrRejected[x];
                    let consent = listInfoConsents.find(u => u.id === consentAcceptOrReject.consentId);
                    let type = consent?.type || consentAcceptOrReject.consentType;
                    if (typeof listNeedAccept[type] != 'boolean') listNeedAccept[type] = true;
                    if (consent && consent.status === constant.STATUS.ACTIVE && !(consentAcceptOrReject.status == constant.STATUS.REJECTED && consentAcceptOrReject.updatedAt < consent?.updatedAt)) listNeedAccept[type] = false;
                }
                return { err: 0, listAcceptedOrRejected, listNeedAccept };
            }
            else return { err: 0, listAcceptedOrRejected: [], listNeedAccept: {} };
        } catch (error) {
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },

    checkAndReturnConsentNeeded: async (opts) => {
        const { phone, client, citizenId, consentType } = opts;
        if (!phone || !client || !citizenId || !consentType) return respCode.INVALID_PARAMS;
        const consentTypes = consentType.split(',')
        try {
            let consents = []
            const userConsents = await UserConsent.find({ phone, client, citizenId, consentType: consentTypes, status: constant.STATUS.ACTIVE });
            if (!userConsents.length) {
                const listConsents = await Consent.find({ status: constant.STATUS.ACTIVE, type: consentTypes, isDeleted: false })
                consentTypes.forEach(item => {
                    let cs = listConsents.find(c => c.type === item)
                    consents.push(cs)
                })
            } else {

            }

            return { err: 0, data: consents }
        } catch (e) {
            return respCode.INTERNAL_SERVER_ERROR;
        }
    }
};