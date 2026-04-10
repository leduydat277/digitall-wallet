/**
 * UserDocumentController
 *
 * @description :: Server-side logic for managing Userdocuments
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

const ObjectId = require('mongodb').ObjectId;

module.exports = {

    /**** For Admin 
       * @author Dev02
        * @function: findUserDocumentLocations
       * @creator  : Dev02: init function
       * @editor1 : Dev02: edit search by date 
    
    */
    findUserDocumentLocations: async function (req, res) {
        try {
            let { skip, limit, fromDate, toDate, client, status, name, phone } = req.body;
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let query = { where: { client: { '!=': 'customer' }, type: 'location' } }

            if (fromDate) {
                toDate = toDate || new Date()
                query.where.or = [
                    {
                        createdAt: {
                            ">=": common.getDateTimeFormat(fromDate, 'start'),
                            "<=": common.getDateTimeFormat(toDate, 'end')
                        }
                    },
                    {
                        statusChangedAt: {
                            ">=": common.getDateTimeFormat(fromDate, 'start'),
                            "<=": common.getDateTimeFormat(toDate, 'end')
                        }
                    }
                ]
            }
            if (client) {
                query.where.client = client
            }
            if (status) {
                query.where.status = status
            }
            if (name) query.where.name = { 'contains': name }
            if (phone) query.where.phone = { 'contains': phone }

            let count = await UserDocument.count(query)
            query.skip = skip
            query.limit = limit
            let data = await UserDocument.find(query).sort("id DESC")
            return res.ok({ data, count })
        } catch (err) {
            return res.serverError({ message: err.message })
        }
    },

    getInfoUser: async (req, res) => {
        try {
            let { id, client } = req.body;
            if (!id || !client) return res.invalidParams()

            let info = await sails.models[client].findOne({ id })
            if (!info) return res.notFound()

            if (info.avatar) {
                info.avatar = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + info.avatar
            }

            return res.ok({ info })
        } catch (err) {
            return res.serverError({ message: err.message })
        }
    },

    /**** For Admin 
     * @author Dev02
      * @function: approvedLocation
     * @creator  : Dev02: init function
     * @editor1 : Dev02: remove params model (30/12/2019)
  
  */
    approvedLocation: async (req, res) => {
        try {
            // let { id, lat, long, address, province, township, model, oldData } = req.body;
            let { id, lat, long, address, province, township, oldData, country, district } = req.body;

            let { user, client } = req.info

            if (!id) return res.invalidParams()

            let userDocument = await UserDocument.findOne({ id, status: constant.STATUS.PENDING })
            if (!userDocument) return res.notFound()

            await UserDocument.update({ id }, {
                status: constant.STATUS.APPROVED, statusChangedAt: new Date(),
                statusChangedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code },
                infoOld: {
                    lat: oldData.lat, long: oldData.lng, address: oldData.address, province: oldData.province,
                    township: oldData.township, approvedAt: oldData.approvedAt, approvedBy: oldData.approvedBy,
                    name: oldData.name, phone: oldData.phone, country: oldData.country, district: oldData.district
                }
            })

            let upd = await sails.models[userDocument.client].update({ id: userDocument.user }, {
                lat: lat || 0.0, long: long || 0.0, address: address || '', province: province || {}, township: township || {},
                approvedAt: new Date(), country: country || {}, district: district || {},
                approvedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code }
            })
            if (userDocument.client == 'agent') {
                pubsub.publish('AGENT_UPDATED', { user: upd[0] });
            } else if (userDocument.client == 'merchant') {
                await Shop.updateDefaultShop(upd[0])
            }
            return res.ok()
        } catch (err) {
            return res.serverError({ message: err.message })
        }
    },

    refusedLocation: async (req, res) => {
        try {
            let { id } = req.body;
            let { user, client } = req.info

            if (!id) return res.invalidParams()

            let userDocument = await UserDocument.findOne({ id, status: constant.STATUS.PENDING })
            if (!userDocument) return res.notFound()

            await UserDocument.update({ id }, {
                status: constant.STATUS.REFUSED, statusChangedAt: new Date(),
                statusChangedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code }
            })

            return res.ok()
        } catch (err) {
            return res.serverError({ message: err.message })
        }
    },

    complainceGetListDocument: async (req, res) => {
        let { skip, limit, name, walletId, phone, riskLevel, status, refNo } = req.body;
        skip = skip || 0
        limit = limit || 10

        try {
            let query = { state: 'compliance', status: { $ne: UserDocument.STATUS.CANCELLED } }
            if (phone) query.phone = phone
            if (name) query['$or'] = [
                { firstName: { $regex: new RegExp(name, 'i') } },
                { lastName: { $regex: new RegExp(name, 'i') } },
                { name: { $regex: new RegExp(name, 'i') } },
            ]
            if (status && status.length) query.status = status
            if (refNo) {
                let refNoQuery = {}
                if (refNo.length === 24) {
                    refNoQuery['_id'] = ObjectId(refNo)
                } else {
                    refNoQuery['walletId'] = refNo
                }
                query = { ...query, ...refNoQuery }
            }

            let total = await mongoConnector.getCollection(UserDocument.tableName).countDocuments(query);
            let data = await mongoConnector.getCollection(UserDocument.tableName).find(query, { skip, limit }).toArray();
            if (total) {
                data.forEach(d => {
                    d.id = d._id.toString()
                    delete d._id
                    d.previewURLs = { infoOld: {} }
                    if (d.documents && Object.values(d.documents).some(i => i)) {
                        Object.keys(d.documents).forEach(k => {
                            if (d.documents[k]) d.previewURLs[k] = common.requestTempLink({ fileName: d.documents[k] })?.url
                        })
                    }
                    if (d?.infoOld?.documents && Object.values(d.infoOld.documents).some(i => i)) {
                        Object.keys(d.documents).forEach(k => {
                            if (d.infoOld.documents[k]) d.previewURLs.infoOld[k] = common.requestTempLink({ fileName: d.infoOld.documents[k] })?.url
                        })
                    }

                    if (d.productImage) d.previewURLs.productImage = common.requestTempLink({ fileName: d.productImage })?.url
                    if (d.shopImage) d.previewURLs.shopImage = common.requestTempLink({ fileName: d.shopImage })?.url
                    if (d.selfieLocation) d.previewURLs.selfieLocation = common.requestTempLink({ fileName: d.selfieLocation })?.url
                    if (d.signatureImage) d.previewURLs.signatureImage = common.requestTempLink({ fileName: d.signatureImage })?.url
                })
            }

            res.ok({ total, data, s3Link: Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value })
        } catch (e) {
            res.serverError()
        }
    },

    opsGetListDocument: async (req, res) => {
        let { skip, limit, name, walletId, phone, riskLevel, state, type = 'operVerification', refNo } = req.body;
        skip = skip || 0
        limit = limit || 10

        try {
            let query = {}
            if (type === 'operVerification') {
                query.$or = [
                    { state: UserDocument.STATE.VERIFICATION, status: { $in: [UserDocument.STATUS.RETURNED, UserDocument.STATUS.PENDING, UserDocument.STATUS.REFUSED] } },
                    { state: UserDocument.STATE.APPROVAL, status: UserDocument.STATUS.RETURNED }
                ]
                if (state) {
                    delete query['$or']
                    if (state === 'pending') {
                        query.state = UserDocument.STATE.VERIFICATION
                        query.status = UserDocument.STATUS.PENDING
                    } else if (state === 'returned_approval') {
                        query.state = UserDocument.STATE.APPROVAL
                        query.status = UserDocument.STATUS.RETURNED
                    } else if (state === 'returned_doc') {
                        query.state = UserDocument.STATE.VERIFICATION
                        query.status = UserDocument.STATUS.RETURNED
                        query['reason.code'] = { '$ne': 'H' }
                    } else if (state === 'refused') {
                        query.state = UserDocument.STATE.VERIFICATION
                        query.status = UserDocument.STATUS.REFUSED
                    } else {
                        query['reason.code'] = 'H'
                        query.state = UserDocument.STATE.VERIFICATION
                        query.status = UserDocument.STATUS.RETURNED
                    }
                }
            } else if (type === 'operApproval') {
                query.state = UserDocument.STATE.APPROVAL
                if (state) query.status = state
            }
            if (phone) query.phone = phone
            if (name) {
                query['$and'] = [
                    {
                        $or: [
                            { firstName: { $regex: new RegExp(name, 'i') } },
                            { lastName: { $regex: new RegExp(name, 'i') } },
                            { name: { $regex: new RegExp(name, 'i') } },
                        ]
                    }
                ]
            }
            if (riskLevel && !isNaN(Number(riskLevel))) {
                query['customerRiskLogs.risk_level'] = { $in: [Number(riskLevel), riskLevel] }
            }
            if (refNo) {
                let refNoQuery = {}
                if (refNo.length === 24) {
                    refNoQuery['_id'] = ObjectId(refNo)
                } else {
                    refNoQuery['walletId'] = refNo
                }
                query = { ...query, ...refNoQuery }
            }

            let total = await mongoConnector.getCollection(UserDocument.tableName).countDocuments(query);
            let data = await mongoConnector.getCollection(UserDocument.tableName).find(query, { skip, limit }).toArray();
            if (total) {
                data.forEach(d => {
                    d.id = d._id.toString()
                    delete d._id

                    if (d.documents && Object.values(d.documents).some(i => i)) {
                        Object.keys(d.documents).forEach(k => {
                            if (d.documents[k]) d.documents[k] = common.requestTempLink({ fileName: d.documents[k] })?.url
                        })
                    }
                    if (d?.infoOld?.documents && Object.values(d.infoOld.documents).some(i => i)) {
                        Object.keys(d.infoOld.documents).forEach(k => {
                            if (d.infoOld.documents[k]) d.infoOld.documents[k] = common.requestTempLink({ fileName: d.infoOld.documents[k] })?.url
                        })
                    }

                    if (d.productImage) d.productImage = common.requestTempLink({ fileName: d.productImage })?.url
                    if (d.shopImage) d.shopImage = common.requestTempLink({ fileName: d.shopImage })?.url
                    if (d.selfieLocation) d.selfieLocation = common.requestTempLink({ fileName: d.selfieLocation })?.url
                    if (d.signatureImage) d.signatureImage = common.requestTempLink({ fileName: d.signatureImage })?.url

                    if (d.infoOld.productImage) d.infoOld.productImage = common.requestTempLink({ fileName: d.infoOld.productImage })?.url
                    if (d.infoOld.shopImage) d.infoOld.shopImage = common.requestTempLink({ fileName: d.infoOld.shopImage })?.url
                    if (d.infoOld.selfieLocation) d.infoOld.selfieLocation = common.requestTempLink({ fileName: d.infoOld.selfieLocation })?.url
                    if (d.infoOld.signatureImage) d.infoOld.signatureImage = common.requestTempLink({ fileName: d.infoOld.signatureImage })?.url

                    if (d.dipchipInfo?.logo) d.dipchipInfo.logo = common.requestTempLink({ fileName: d.dipchipInfo.logo })?.url
                })
            }


            res.ok({ total, data, s3Link: Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value })
        } catch (e) {
            res.serverError()
        }
    }
};

