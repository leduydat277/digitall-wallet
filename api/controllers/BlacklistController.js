/**
 * BlacklistController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */
const ObjectId = require('mongodb').ObjectId;
module.exports = {
    listBlacklist: async function (req, res) {
        let { name, ip, deviceId, phone, skip, limit, citizenId } = req.body;

        if ((skip && isNaN(skip)) || (limit && isNaN(limit))) {
            return res.badRequest();
        }
        try {
            let db = Blacklist.getDatastore().manager;
            let collection = db.collection(Blacklist.tableName);

            let query = {};
            if (name) {
                query.name = { '$regex': new RegExp(name, 'i') }
            }
    
            if (ip) {
                query['blockBy.ip'] = { '$regex': new RegExp(ip, 'i') }
            }
    
            if (deviceId) {
                query['blockBy.deviceId'] = { '$regex': new RegExp(deviceId, 'i') }
            }
    
            if (phone) {
                query['blockBy.phone'] = { '$regex': new RegExp(phone, 'i') }
            }
            
            if (citizenId) {
                query['blockBy.citizenId'] = { '$regex': new RegExp(citizenId, 'i') }
            }
    
            skip = skip || 0;
            limit = Math.max(Number(limit), constant.NUM_LIST_ITEM);
    
            let blacklists = await collection.find(query).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of blacklists) {
                item.id = item._id.toString()
                delete item._id
            }
            return res.ok({ data: blacklists, hasMore: blacklists.length >= limit });
        } catch (error) {
            return res.serverError({ message: err.message });
        
        }
    },

    addBlacklist: async function (req, res) {
        let { name, ip, deviceId, phone, blockLevel, note, citizenId } = req.body;

        if (!name || (!ip && !deviceId && !phone && !citizenId) || !blockLevel || !blockLevel.level || !blockLevel.notification || !blockLevel.target?.length) {
            return res.invalidParams();
        }

        if ((typeof name != "string") || (deviceId && typeof deviceId != "string") || (phone && typeof phone != "string") || (ip && typeof ip != "string"))
            return res.badRequest();


        await Blacklist.create({
            name,
            blockBy: {
                ip, deviceId, phone, citizenId
            },
            blockLevel: {
                level: blockLevel.level,
                notification: blockLevel.notification,
                target: blockLevel.target
            },
            note: note ? note : ''
        });

        log.logFile('officer', 'addBlacklist', 'SUCCESS', {
            "reqId": req.id,
            "type": "admin",
            "category": "operation",
            "action": 'addBlacklist',
            "date": new Date().toISOString(),
            "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
            "feature": "audit",
            "message": "officer addBlacklist",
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
    },

    updateBlacklist: async function (req, res) {
        let { id, name, ip, deviceId, phone, blockLevel, note, citizenId } = req.body;

        if (!id || !blockLevel || !blockLevel.level || !blockLevel.notification || !blockLevel.target?.length) {
            return res.invalidParams();
        }

        if ((name && typeof name != "string") || (deviceId && typeof deviceId != "string") || (phone && typeof phone != "string") || (citizenId && typeof citizenId != "string"))
            return res.badRequest();

        let query = { id };
        let valueToSet = {};
        if (name) valueToSet.name = name;

        if (phone !== null) valueToSet['blockBy.phone'] = phone;
        if (ip !== null) valueToSet['blockBy.ip'] = ip;
        if (deviceId !== null) valueToSet['blockBy.deviceId'] = deviceId;
        if (citizenId !== null) valueToSet['blockBy.citizenId'] = citizenId;

        valueToSet['blockLevel.level'] = blockLevel.level;
        valueToSet['blockLevel.notification'] = blockLevel.notification;
        valueToSet['blockLevel.target'] = blockLevel.target;
        valueToSet['note'] = note || '';

        try {
            let blacklist = await Blacklist.findOne(query);
            if (!blacklist) return res.notFound();

            await Blacklist.getDatastore().manager.collection(Blacklist.tableName).updateOne({ _id: ObjectId(id) }, { $set: valueToSet });


            log.logFile('officer', 'updateBlacklist', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'updateBlacklist',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer updateBlacklist",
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
        } catch (e) {
            return res.error({ message: e.stack || e.message })
        }

    },

    deleteBlacklist: async function (req, res) {
        let { id } = req.body;

        if (!id) {
            return res.invalidParams();
        }

        let query = { id };

        try {
            let blacklist = await Blacklist.findOne(query);
            if (!blacklist) return res.notFound();

            await Blacklist.destroy(query);

            log.logFile('officer', 'deleteBlacklist', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'deleteBlacklist',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer deleteBlacklist",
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
        } catch (e) {
            return res.error({ message: e.stack || e.message })
        }
    }
};

