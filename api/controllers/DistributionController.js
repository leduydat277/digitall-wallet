/**
 * DistributionController
 *
 * @description :: Server-side logic for managing Distributions
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

//  add by Dev03

module.exports = {
    loadCreateDistribution: async (req, res) => {
        try {
            let listFee = await Fee.find();
            let currencies = await Currency.find({ where: { status: 1 } });
            return res.ok({
                listFee: listFee,
                listCurrency: currencies
            })
        } catch (err) {
            return res.serverError();

        }
    },
    /**** For Admin
              * @author  Dev04
              * @function: createDistribution
              * @creator  : Dev04: init function
              * @editor1 : Dev02: changed for sails v1 ( 07/11)
              * @editor2 : Dev01: add beneficiary, and validation (17/3/2020)
              *  @editor3 :Dev02: fix validate and return message invalidParams
           */
    createDistribution: async (req, res) => {
        try {
            let { name, feeTarget, currency, note, system, onBoardAgent, transAgent, redeemAgent, merchant, aggregator, distributor, customer, beneficiary, gl, onBoardRedeemAgent } = req.body
            if (!name || !feeTarget || !currency || !transAgent || !redeemAgent || !onBoardAgent || !system || !distributor || !aggregator || !customer || !beneficiary || !onBoardRedeemAgent) {
                return res.invalidParams();
            }
            if (transAgent.debit < 0 || redeemAgent.debit < 0 || onBoardAgent.debit < 0 || system.debit < 0 || distributor.debit < 0 || aggregator.debit < 0)
                return res.invalidParams();
            if (transAgent.credit < 0 || redeemAgent.credit < 0 || onBoardAgent.credit < 0 || system.credit < 0 || distributor.credit < 0 || aggregator.credit < 0)
                return res.invalidParams();

            if (validateDistributions(req.body))
                return res.invalidParams();

            let code = common.createCode('distribution', 6);
            let officer = req.info.user;
            let checkDuplicate = await Distribution.find({ name: name });
            if (checkDuplicate.length > 0) {
                return res.json(respCode.ERR_EXISTED_DATA);
            }

            await Distribution.create({
                code: code,
                name: name,
                currency: currency,
                feeTarget: feeTarget,
                system: system,
                onBoardAgent: onBoardAgent,
                transAgent: transAgent,
                redeemAgent: redeemAgent,
                merchant: merchant,
                aggregator: aggregator,
                distributor: distributor,
                customer: customer,
                beneficiary: beneficiary,
                onBoardRedeemAgent: onBoardRedeemAgent,
                settlement: 'realtime',
                gl: gl,
                createdBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                },
                note: note
            });


            log.logFile('officer', 'createDistribution', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Create Distribution',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer createDistribution",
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

            return res.ok()
        } catch (err) {
            return res.serverError();

        }

    },

    // Dev01 edit 7/11 upgrate sails 1.0
    /**** For Admin
             * @author  Dev04
             * @function: listDistribution
             * @creator  : Dev04: init function
             * @editor1 : Dev02: changed for sails v1 ( 07/11)
             * 
          */
    listDistribution: async (req, res) => {
        try {
            let { search, start, number } = req.body
            start = start || 0;
            number = number || constant.NUM_LIST_ITEM;
            let db = Distribution.getDatastore().manager;
            let collection = db.collection(Distribution.tableName);

            let options = {}
            if (search) {
                options.$or = [{
                    name: { '$regex': new RegExp(search, 'i') },

                }, {
                    code: { '$regex': new RegExp(search, 'i') }
                }]
            }
            let total = await collection.countDocuments(options);
            let rs = await collection.find(options).skip(start).limit(number).sort({ _id: -1 }).toArray()
            for (let item of rs) {
                item.id = item._id.toString()
                delete item._id
            }
            return res.ok({
                data: rs,
                total: total
            })
            
        } catch (err) {
            return res.serverError();

        }

    },
    /**** For Admin
                 * @author  Dev04
                 * @function: editDistribution
                 * @creator  : Dev04: init function
                 * @editor1 : Dev02: changed for sails v1 ( 07/11)
                 * @editor2 : Dev01: add beneficiary (17/3/2020)
                 *@editor3 :Dev02: fix validate and return message invalidParams

              */

    editDistribution: async (req, res) => {
        try {
            let { id, name, feeTarget, currency, note, system, onBoardAgent, transAgent, redeemAgent, merchant, aggregator, distributor, customer, beneficiary, gl, onBoardRedeemAgent } = req.body
            if (!id || !name || !feeTarget || !currency || !transAgent || !redeemAgent || !onBoardAgent || !system || !distributor || !aggregator || !onBoardRedeemAgent) {
                return res.invalidParams();
            }

            if (transAgent.debit < 0 || redeemAgent.debit < 0 || onBoardAgent.debit < 0 || system.debit < 0 || distributor.debit < 0 || aggregator.debit < 0)
                return res.badRequest()
            if (transAgent.credit < 0 || redeemAgent.credit < 0 || onBoardAgent.credit < 0 || system.credit < 0 || distributor.credit < 0 || aggregator.credit < 0)
                return res.invalidParams();

            if (validateDistributions(req.body))
                return res.invalidParams();

            let checkDuplicate = await Distribution.find({ id: { "!=": id }, name: name });
            if (checkDuplicate.length > 0) {
                return res.json(respCode.ERR_EXISTED_DATA);
            }

            let officer = req.info.user;

            let valueToSet = {
                name: name,
                currency: currency,
                feeTarget: feeTarget,
                system: system,
                onBoardAgent: onBoardAgent,
                transAgent: transAgent,
                redeemAgent: redeemAgent,
                merchant: merchant,
                aggregator: aggregator,
                distributor: distributor,
                customer: customer,
                beneficiary: beneficiary,
                onBoardRedeemAgent: onBoardRedeemAgent,
                settlement: 'realtime',
                gl: gl,
                createdBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                },
                note: note
            };
            let rs = await Distribution.update({ id: id }, valueToSet);


            log.logFile('officer', 'editDistribution', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'editDistribution',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer editDistribution",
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

            res.ok({ message: 'Updated successfully' });
            
        } catch (err) {
            res.serverError();

        }
    },
    // Dev01 edit 7/11 upgrate sails 1.0
    /**** For Admin
                * @author  Dev04
                * @function: getInfoDistribution
                * @creator  : Dev04: init function
                * @editor1 : Dev02: changed for sails v1 ( 07/11)
             */
    getInfoDistribution: async (req, res) => {
        try {
            let { id } = req.body
            if (!id) {
                return res.invalidParams();
            }
            let rs = await Distribution.findOne({
                where: { id: id }
            });
            let fee = await Fee.findOne({
                where: {
                    id: rs.feeTarget
                }
            });
            rs.feeTarget = fee
            return res.ok({
                data: rs
            })


        } catch (err) {
            res.serverError();

        }
    },
   
    /**** For Admin
                   * @author  Dev04
                   * @function: activateDistribution
                   * @creator  : Dev04: init function
                   * @editor1 : Dev02: changed for sails v1 ( 07/11)
                */
    activateDistribution: async (req, res) => {
        try {
            let { id, code, note } = req.body;
            let officer = req.info.user;

            if (!id || !code)
                return res.invalidParams();

            let valueToSet = {
                status: 1, statusChangedAt: new Date(),
                statusChangedBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                }
            }
            if (note)
                valueToSet.note = note;
            await Distribution.update({ id: id, code }, valueToSet);

            log.logFile('officer', 'activateDistribution', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'activateDistribution',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer activateDistribution",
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

            res.ok();
           
        } catch (err) {
            return res.serverError();

        }
    },
   
    /**** For Admin
                   * @author  Dev04
                   * @function: lockDistribution
                   * @creator  : Dev04: init function
                   * @editor1 : Dev02: changed for sails v1 ( 07/11)
                */
    lockDistribution: async (req, res) => {
        try {
            let { id, code, note } = req.body;
            let officer = req.info.user;

            if (!id || !code)
                return res.invalidParams();

            let valueToSet = {
                status: 0, statusChangedAt: new Date(),
                lockedBy: {
                    id: officer.id, name: officer.name, roles: officer.roles
                }
            }
            if (note)
                valueToSet.note = note;
            await Distribution.update({ id: id, code }, valueToSet);


            log.logFile('officer', 'lockDistribution', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'lockDistribution',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer lockDistribution",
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

            res.ok();

        } catch (err) {
            return res.serverError();

        }
    },

    removeDistribution: async (req, res) => {
        let { id } = req.body;
        let { user, client } = req.info;
        try {
            if (!id)
                return res.invalidParams();

            let distribution = await Distribution.findOne({ id })
            if (!distribution) return res.notFound();

            if (distribution.status === 1) {
                return res.error({ message: 'Cannot delete this distribution.' })
            }

            await Distribution.delete({ id: id }, {
                deletedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code },
                deletedAt: new Date()
            });


            log.logFile('officer', 'removeDistribution', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'removeDistribution',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer removeDistribution",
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

            res.ok();

        } catch (err) {
            res.serverError();

        }
    }

};

let validateDistributions = (inputData) => {
    let { system, onBoardAgent, transAgent, redeemAgent, merchant, aggregator, distributor, customer, beneficiary, onBoardRedeemAgent } = inputData
    let distributions = [transAgent, redeemAgent, onBoardAgent, merchant, system, distributor, aggregator, customer, beneficiary, onBoardRedeemAgent];
    let isParamsError = false;
    let totalDebit = 0;
    let totalCredit = 0;
    distributions.forEach(d => {
        if (!d || isNaN(d.debit) || isNaN(d.credit) || Number(d.debit) < 0 || Number(d.credit) < 0)
            isParamsError = true;
        else {
            d.debit = Number(d.debit);
            d.credit = Number(d.credit);
            totalCredit += d.credit;
            totalDebit += d.debit;
        }
    })
    if (totalCredit != 100 || totalDebit != 100)
        isParamsError = true;


    return isParamsError;
}

