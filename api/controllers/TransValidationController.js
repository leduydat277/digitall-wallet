/**
 * TransValidationController
 *
 * @description :: Server-side logic for managing Transvalidations
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {
    createTransVal: async function (req, res) {
        try {
            let { serviceId, arrField, version } = req.body;

            let { user } = req.info;
            let val = [];

            if (!serviceId || !arrField || !version) {
                return res.invalidParams();
            }
            try {
                arrField = typeof arrField === 'string' ? JSON.parse(arrField) : arrField;
                if (!arrField.length) return res.invalidParams();
                for (let i = 0; i < arrField.length; i++) {
                    if (!arrField[i].validateFunc || !arrField[i].validateFields || !arrField[i].errorCode || !arrField[i].errorMsg || isNaN(arrField[i].errorCode)) {
                        return res.invalidParams();
                    }
                    for (let j = i + 1; j < arrField.length; j++) {
                        if (arrField[i].order == arrField[j].order) {
                            return res.invalidParams();
                        }
                    }

                }
            } catch (err) {
                sails.log(err);
                return res.invalidParams();
            }

            let ser = await Service.findOne({ id: serviceId });
            if (ser) {

                let del = await TransValidation.destroy({ service: serviceId });
                arrField.forEach(el => {
                    val.push({
                        service: serviceId,
                        order: el.order,
                        validateFunc: el.validateFunc, validateFields: el.validateFields, errorCode: el.errorCode, errorMsg: el.errorMsg, status: el.status ? el.status : 0

                    })
                })
                let upt = await TransactionDesignVersion.updateOne({ id: version }).set({ transValidation: val });
                let trans = await TransValidation.createEach(val);
                let data = Object.assign({ type: constant.TRANSACTION_DESIGN.VALIDATIONS.id, title: constant.TRANSACTION_DESIGN.VALIDATIONS.name, updatedBy: { id: user.id, name: user.name, roles: user.roles } }, upt);
                pubsub.publish('TRANSACTION_DESIGN_UPDATE', { data: data });


                log.logFile('officer', 'createTransValidation', 'SUCCESS', {
                    "reqId": req.id,
                    "type": "admin",
                    "category": "operation",
                    "action": 'createTransValidation',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": "officer createTransValidation",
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

                return res.ok({ data: trans });
            }
            else {
                return res.invalidParams();
            }
        } catch (err) {
            log.logFile('TransValidationController', 'createTransVal', err.stack);
            return res.serverError();
        }

    }
}

