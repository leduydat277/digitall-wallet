/**
 * VersionController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

const OfferFactoryController = require('./OfferFactoryController')
module.exports = {

    findVersions: async (req, res) => {
        try {
            log.logFile('officer', 'findVersions', 'CHECKINPUT', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Find Versions',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "temp",
                "message": "officer findVersions",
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
            let { code, model, createdBy, fromDate, toDate, limit, skip, criteria = {}, action } = req.body;
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM
            let db = Version.getDatastore().manager;
            let collection = db.collection(Version.tableName);

            let query = {}

            if (code) query.code = { '$regex': new RegExp(code, 'i') }
            if (model) query.model = { '$regex': new RegExp(model, 'i') }
            if (createdBy) query['createdBy.name'] = { '$regex': new RegExp(createdBy, 'i') }
            if (fromDate) {
                toDate = toDate || new Date()
                query.createdAt = {
                    '$gte': common.getDateTimeFormat(fromDate, 'start'),
                    '$lte': common.getDateTimeFormat(toDate)
                }
            }
            if (action) query.action = action

            let count = await collection.countDocuments(query)
            let data = await collection.find(query).skip(skip).limit(limit).sort({ createdAt: -1 }).toArray()
            for (let item of data) {
                item.id = item._id.toString()
                delete item._id
            }

            log.logFile('officer', 'findVersions', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Find Versions',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer findVersions",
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
            return res.ok({ count, data });
        } catch (error) {
            log.logFile('VersionController', 'findVersions', 'error', { error: error.stack });
            return res.serverError();
        }
    },

    versionHistory: async (req, res) => {
        try {
            let { id } = req.body, currentVersion = {};
            if (!id) return res.invalidParams();

            let info = await Version.findOne({ id });
            if (!info) return res.error(respCode.get(res, respCode.NOT_FOUND));

            if (info.model === Version.MODEL.OFFER_FACTORY) {
                info.metadata.services.forEach((item, index) => {
                    info.metadata.services[index] = info.metadata.srvConfigs.find(cf => cf.service === item)
                })
                delete info.metadata.srvConfigs

                let offerFactory = await OfferFactoryController.offerDetail({ ...req, body: { id: info.metadata.id } }, res);
                currentVersion = offerFactory.data
            }

            return res.ok({ oldVersion: info, currentVersion });
        } catch (error) {
            log.logFile('VersionController', 'versionHistory', 'error', { error: error.stack });
            return res.serverError();
        }
    }
};

