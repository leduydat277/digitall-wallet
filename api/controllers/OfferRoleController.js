/**
 * OfferRoleController
 *
 * @description :: Server-side logic for managing Offerroles
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {
    createOfferRole: async (req, res) => {

        log.logFile('officer', 'createOfferRole', 'CHECKINPUT', {
            "reqId": req.id,
            "type": "admin",
            "category": "operation",
            "action": 'Create Offer Role',
            "date": new Date().toISOString(),
            "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
            "feature": "temp",
            "message": "officer create OfferRole",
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

        let { name, role, client } = req.body;
        let { user } = req.info;

        if (!name || !role || !client)
            return res.badRequest();

        let checkDuplicate = await OfferRole.find({ name: name });
        if (checkDuplicate.length > 0) {
            return res.json(respCode.ERR_EXISTED_DATA);
        }

        let query = {
            code: common.createCode('offerrole', 6), name, role, client,
            createdBy: {
                id: user.id, name: user.name, roles: user.roles, client: req.info.client.code
            }
        }

        OfferRole.create(query).then(rs => {

            log.logFile('officer', 'createOfferRole', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Create Offer Role',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer createOfferRole",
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
                    'data': { ...rs }
                }
            });

            res.ok({ data: rs });
        }, err => {
            res.serverError({ message: err.message });
        })
    },

    findOfferRoles: (req, res) => {
        let { name, role } = req.body;

        let query = {
            name: name ? { contains: name } : null,
            role: role || null,
        }

        Object.keys(query).forEach(key => { !query[key] && delete query[key] });

        OfferRole.find(query).then(roles => {
            res.ok({ data: roles });
        }, err => {
            res.serverError({ message: err.message });
        })
    },

    deleteOfferRole: (req, res) => {

        log.logFile('officer', 'deleteOfferRole', 'CHECKINPUT', {
            "reqId": req.id,
            "type": "admin",
            "category": "operation",
            "action": 'deleteOfferRole',
            "date": new Date().toISOString(),
            "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
            "feature": "temp",
            "message": "officer delete OfferRole",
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

        let { rid } = req.body;
        let { user, client } = req.info;

        if (!rid)
            return res.badRequest();

        OfferRole.delete({ id: rid }, {
            deletedAt: new Date(),
            deletedBy: {
                id: user.id, name: user.name, roles: user.roles, client: client.code
            }
        }).then(rs => {

            log.logFile('officer', 'deleteOfferRole', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'deleteOfferRole',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer deleteOfferRole",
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
                    'data': { ...rs }
                }
            });
            res.ok({ data: rs })
        }, err => {
            res.serverError({ message: err.message });
        })
    },

    //Dev02 ADD
    listOfferRole: (req, res) => {
        let lsOfferRole = []
        Object.keys(OfferRole.cache).forEach(code => { lsOfferRole.push(OfferRole.cache[code]) })
        res.ok({ data: lsOfferRole })
    }
};

