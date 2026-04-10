/**
 * TransFieldController
 *
 * @description :: Server-side logic for managing Transfields
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {


    createTransField: async function (req, res) {
        try {
            

            let { serviceId, arrField, version } = req.body;

            let { user } = req.info;
            let fields = [];

            if (!serviceId || !arrField || !version) {
                return res.invalidParams();

            }
            try {
                arrField = typeof arrField === 'string' ? JSON.parse(arrField) : arrField;
                if (!arrField.length) return res.badRequest()
                for (let i = 0; i < arrField.length; i++) {
                    if (!arrField[i].fieldName || !arrField[i].fieldFormat || (arrField[i].errorCode) && isNaN(arrField[i].errorCode)) {
                        return res.invalidParams();
                    }

                    let check = await common.checkEnum(arrField[i].fieldFormat, TransField.FIELD_FORMAT);
                    if (arrField[i].status) {
                        arrField[i].status = 1;
                    }
                    else {
                        arrField[i].status = 0;
                    }
                    if (check < 0)
                        return res.invalidParams();
                }
            } catch (err) {
                sails.log(err);
                return res.invalidParams();
            }

            let ser = await Service.findOne({ id: serviceId });
            if (ser) {
                arrField.forEach(el => {
                    fields.push({
                        service: serviceId,
                        fieldName: el.fieldName, fieldFormat: el.fieldFormat, minLength: el.minLength, maxLength: el.maxLength, regex: el.regex, status: el.status, errorCode: el.errorCode, errorMsg: el.errorMsg, isRequired: el.isRequired ? el.isRequired : 0,
                        needSecured: el.needSecured ? el.needSecured : false,
                        order: el.order

                    })
                });
                let upt = await TransactionDesignVersion.updateOne({ id: version }).set({ transField: fields });

                await TransField.destroy({ service: serviceId });

                let trans = await TransField.createEach(fields);
                let data = Object.assign({ type: constant.TRANSACTION_DESIGN.FIELDS.id, title: constant.TRANSACTION_DESIGN.FIELDS.name, updatedBy: { id: user.id, name: user.name, roles: user.roles } }, upt);
                pubsub.publish('TRANSACTION_DESIGN_UPDATE', { data: data });



                log.logFile('officer', 'createTransField', 'SUCCESS', {
                    "reqId": req.id,
                    "type": "admin",
                    "category": "operation",
                    "action": 'CreateTransField',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": "officer createTransField",
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body }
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
            log.logFile('TransFieldController', 'createTransField', err.stack);
            return res.serverError();
        }
    }
}



