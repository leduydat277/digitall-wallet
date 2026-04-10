/**
 * TransactionDefinitionController
 *
 * @description :: Server-side logic for managing transactiondefinitions
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {
    createDefinition: async (req, res) => {
        try {
            let { serviceId, glSteps, version } = req.body;
            let { user } = req.info;

            if (!serviceId || !glSteps || !version) {
                return res.invalidParams();
            }

            try {
                glSteps = typeof glSteps === 'string' ? JSON.parse(glSteps) : glSteps;
                
                for (let i = 0; i < glSteps.length; i++) {
                    if (!glSteps[i].amount || !glSteps[i].credit || !glSteps[i].debit || !glSteps[i].debit.rule || !glSteps[i].debit.type || !glSteps[i].debit.rule || !glSteps[i].debit.target || (glSteps[i].debit.type != 'glLevel' && glSteps[i].debit.type != 'productLevel') || (glSteps[i].debit.type == 'productLevel' && glSteps[i].debit.target != 'sender' && glSteps[i].debit.target != 'receiver' && glSteps[i].debit.target != 'aggregator' && glSteps[i].debit.target != 'onBoardAgent') || (glSteps[i].debit.type == 'glLevel' && glSteps[i].debit.rule != 'manual' && glSteps[i].debit.rule != 'mapping') || !glSteps[i].credit.rule || !glSteps[i].credit.type || !glSteps[i].credit.rule || !glSteps[i].credit.target || (glSteps[i].credit.type != 'glLevel' && glSteps[i].credit.type != 'productLevel') || (glSteps[i].credit.type == 'productLevel' && glSteps[i].credit.target != 'sender' && glSteps[i].credit.target != 'receiver' && glSteps[i].credit.target != 'aggregator' && glSteps[i].credit.target != 'onBoardAgent') || (glSteps[i].credit.type == 'glLevel' && glSteps[i].credit.rule != 'manual' && glSteps[i].credit.rule != 'mapping') || (glSteps[i].isMultiComponents && glSteps[i].componentType != 'fee' && glSteps[i].componentType != 'discount' && glSteps[i].componentType != 'tax')) {
                        return res.invalidParams();
                    }
                }
            } catch (err) {
                sails.log(err);
                res.serverError({ message: err.message });
            }

            let ser = await Service.findOne({ id: serviceId });
            if (ser) {
                let query = {
                    code: serviceId, name: ser.name, desc: ser.desc,
                    glSteps: glSteps.map(jn => {
                        return { amount: jn.amount, desc: jn.desc, debit: jn.debit, credit: jn.credit, isMultiComponents: jn.isMultiComponents ? jn.isMultiComponents : false, componentType: jn.componentType ? jn.componentType : '' }
                    }),
                    createdBy: { id: user.id, name: user.name, roles: user.roles },
                    updateBy: { id: user.id, name: user.name, roles: user.roles }
                };
                let upt = await TransactionDesignVersion.updateOne({ id: version }).set({ transDefinition: query.glSteps, updatedBy: { id: user.id, name: user.name, roles: user.roles } });
                let oldDefinitions = await TransDefinition.findOne({ code: serviceId });
                if (oldDefinitions) {
                    await TransDefinition.updateOne({ id: oldDefinitions.id }, query);
                }
                else {
                   
                    await TransDefinition.create(query);
                }
                let data = Object.assign({ type: constant.TRANSACTION_DESIGN.DEFINITION.id, title: constant.TRANSACTION_DESIGN.DEFINITION.name }, upt);
                pubsub.publish('TRANSACTION_DESIGN_UPDATE', { data: data });


                log.logFile('officer', 'createDefinition', 'SUCCESS', {
                    "reqId": req.id,
                    "type": "admin",
                    "category": "operation",
                    "action": 'Create Definition',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": "officer createDefinition",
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
                        'data': { ...upt }
                    }
                });

                return res.ok({ data: upt });
            }
            else {
                return res.invalidParams();

            }
        } catch (err) {
            log.logFile('TransDefinitionController', 'createDefinition', err.stack);
            return res.serverError();
        }

    },



    findDefinitions: (req, res) => {
        TransDefinition.find().then(rs => {
            res.ok({ data: rs });
        })
    },

    updateDefinition: (req, res) => {
        let { tid, code, name, desc, journals } = req.body;
        let { user, client } = req.info;

        if (!tid || !code)
            return res.badRequest();

        if (journals) {
            try {
                journals = typeof journals === 'string' ? JSON.parse(journals) : journals;
                if (!journals.length) return res.badRequest()
                for (let i = 0; i < journals.length; i++) {
                    if (!journals[i].step || !journals[i].type || (journals[i].type === 'loop' && !journals[i].field) || !journals[i].rule || !journals[i].action || (journals[i].rule === 'fixed' && (!journals[i].glId || !journals[i].glCode)) || !journals[i].amount || !journals[i].desc || Number(journals[i].phase) === NaN)
                        return res.badRequest()
                }
            } catch (err) {
                return res.badRequest();
            }
        }

        let valueToSet = {
            name, desc: desc || '',
            journals: journals ? journals.map(jn => {
                return { step: jn.step, type: jn.type, field: jn.field, action: jn.action, rule: jn.rule, glId: jn.glId, glCode: jn.glCode, amount: jn.amount, userCli: jn.userCli, userSide: jn.userSide, desc: jn.desc, phase: jn.phase }
            }) : null,
            updatedBy: { id: user.id, name: user.name, roles: user.roles }
        };

        Object.keys(valueToSet).forEach(key => { valueToSet[key] === null && delete valueToSet[key] });

        TransDefinition.update({ id: tid, code }, valueToSet).then(rs => {

            log.logFile('officer', 'updateDefinition', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Update Definition',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer updateDefinition",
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
            res.ok();
        }, err => {
            res.serverError({ message: err.message });
        })
    },

    deleteDefinition: (req, res) => {
        let { tid, code } = req.body;
        let { user } = req.info;

        if (!tid || !code)
            return res.badRequest();

        TransDefinition.delete({ id: tid, code }, {
            deletedBy: {
                id: user.id, name: user.name, roles: user.roles
            },
            deletedAt: new Date()
        }).then(rs => {

            log.logFile('officer', 'deleteDefinition', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Delete Definition',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer deleteDefinition",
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
            res.ok();
        }, err => {
            res.serverError({ message: err.message });
        })
    }
};

