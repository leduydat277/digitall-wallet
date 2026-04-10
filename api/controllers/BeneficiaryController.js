/**
 * BeneficiaryController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

module.exports = {
    listBeneficiary: async (req, res) => {
        try {
            let { user, client } = req.info;
            let { serviceId, start, number, search } = req.body;
            if (!serviceId) {
                return res.invalidParams();
            }
            let options = {
                where: {
                    user: user.id,
                    'service': serviceId,
                    status: constant.STATUS.ACTIVE,
                }
            }
            if (search) {
                options.where['beneficiary.accountName'] = { 'like': '%' + search + '%' };

            }
            options.skip = start
            options.limit = number

            let list = await Beneficiary.find(options).select(['id', 'beneficiary', 'service', 'favoriteName']).sort([{ order: 'ASC' }, { createdAt: 'DESC' }]).meta({ enableExperimentalDeepTargets: true });
            let arr = [];
            list.forEach(item => {
                if (item.beneficiary && item.beneficiary.accountNo) {
                    item.beneficiary.accountNo = item.beneficiary.accountNo ? crypto.decrypt(item.beneficiary.accountNo) : item.beneficiary.accountNo;
                    item.beneficiary.id = item.id;
                    item.beneficiary.favoriteName = item.favoriteName
                    arr.push(item.beneficiary);
                } else if (item.beneficiary) {
                    arr.push({
                        id: item.id,
                        favoriteName: item.favoriteName,
                        ...item.beneficiary
                    })
                }
            })

            log.logFile(req.info.client?.code, 'listBeneficiary', 'SUCCESS', {
                "reqId": req.id,
                "type": req.info.client?.code,
                "category": "operation",
                "action": 'Get list favorite',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": `${req.info.client?.code}: Get list favorite`,
                "input": {
                    "headers": common.getHeadersLog(req),
                    "body": { ...req.body }
                },
                "output": {
                    'statusCode': 200,
                    'data': { data: arr }
                }
            });


            return res.ok({ data: arr })
        } catch (err) {
            log.logFile("BeneficiaryController", "listBeneficiary", err.stack);
            return res.serverError();

        }
    },
    removeBeneficiary: async (req, res) => {
        try {
            let { user, client } = req.info;
            let { id } = req.body;
            if (!id) {
                return res.invalidParams();
            }
            let objectData = await Beneficiary.findOne({ id: id, user: user.id, status: constant.STATUS.ACTIVE }).select(['id', 'beneficiary', 'service']).meta({ enableExperimentalDeepTargets: true });
            if (!objectData) {
                return res.error(respCode.get(res, respCode.ERR_DATA_INVALID));
            } else {
                await Beneficiary.update({ id: id }).set({ status: constant.STATUS.DELETED })
            }

            log.logFile(req.info.client?.code, 'removeBeneficiary', 'SUCCESS', {
                "reqId": req.id,
                "type": req.info.client?.code,
                "category": "operation",
                "action": 'Delete favorite',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": `${req.info.client?.code}: Delete favorite`,
                "input": {
                    "headers": common.getHeadersLog(req),
                    "body": { ...req.body }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });


            return res.ok()
        } catch (err) {
            log.logFile("BeneficiaryController", "listBeneficiary", err.stack);
            return res.serverError();

        }
    },
    sortBeneficiary: async (req, res) => {
        try {
            let { data } = req.body;

            if (data.length > 0) {
                let sortData = data.map((beneficiary, index) => {
                    beneficiary.order = index;
                    return beneficiary;
                })

                sortData.map(async ({ id, order }) => {
                    await Beneficiary.updateOne({ id }).set({ order });
                })

                return res.ok({ data: sortData });
            } else {
                return res.serverError({ msg: "Nothing to sort!" });
            }
        } catch (error) {
            log.logFile("BeneficiaryController", "sortBeneficiary", err.stack);
            return res.serverError();
        }
    },
    setFavouriteNameBeneficiary: async (req, res) => {
        try {
            let { id, favoriteName } = req.body;
            await Beneficiary.updateOne({ id }).set({ favoriteName });

            log.logFile(req.info.client?.code, 'setFavouriteNameBeneficiary', 'SUCCESS', {
                "reqId": req.id,
                "type": req.info.client?.code,
                "category": "operation",
                "action": 'Update favorite',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": `${req.info.client?.code}: Update favorite`,
                "input": {
                    "headers": common.getHeadersLog(req),
                    "body": { ...req.body }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });


            return res.ok();
        } catch (error) {
            log.logFile("BeneficiaryController", "setFavouriteNameBeneficiary", err.stack);
            return res.serverError();
        }
    },
    createBeneficiary: async (req, res) => {
        try {
            let { user, client } = req.info;

            let { data, serviceId, billerFormId, favoriteName } = req.body;
            let options = {
                serviceId,
                status: true
            }

            if (billerFormId) {
                options.billerFormId = billerFormId;
            }

            let billerFormByService = await BillerForm.find(options);

            if (billerFormByService.length != 1) {
                return res.serverError();
            }

            let listFavourite = billerFormByService[0]?.fieldList.filter((field) => field.isFavourite);

            let defaultLang = await Language.getDefaultLang();
            let defaultLangCode = defaultLang.code;
            let query = {}
            let beneficiary = {}
            listFavourite.map((field) => {
                if (!data[field.fieldName]) {
                    return res.invalidParams({ message: field.label[defaultLangCode] + " is not fill" });
                }
                if (typeof data[field.fieldName] != field.dataType) {
                    return res.invalidParams({ message: field.label[defaultLangCode] + " is wrong type" });
                }
                if (field?.isFavouriteKey) {
                    query[`beneficiary.${field.fieldName}`] = data[field.fieldName];
                }
                beneficiary[field.fieldName] = data[field.fieldName];
            })

            if (Object.keys(query).length) {
                let checkExist = await Beneficiary.count(query).meta({ enableExperimentalDeepTargets: true });
                if (checkExist) {
                    return res.dataExists('Key name is existed')
                }
            }

            let service = await Service.findOne({ id: serviceId });

            let dataValidate = {
                "name": service.name,
                "client": client.code,
                "service": serviceId,
                "createdBy": {
                    "id": user?.id,
                    "name": user?.name,
                    "phone": user?.phone,
                    "client": user?.client,
                    "glCode": user?.glCode ? user?.glCode : null
                },
                "user": user.id,
                "beneficiary": beneficiary,
                "favoriteName": favoriteName ? favoriteName : '',
            }

            await Beneficiary.create(dataValidate);

            log.logFile(req.info.client?.code, 'createBeneficiary', 'SUCCESS', {
                "reqId": req.id,
                "type": req.info.client?.code,
                "category": "operation",
                "action": 'Add favorite',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": `${req.info.client?.code}: Add favorite`,
                "input": {
                    "headers": common.getHeadersLog(req),
                    "body": { ...req.body }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });



            return res.ok();

        } catch (error) {
            log.logFile("BeneficiaryController", "createBeneficiary", err.stack);
            return res.serverError();
        }
    },
    updateBeneficiary: async (req, res) => {
        try {
            let { user, client } = req.info;

            let { data, serviceId, billerFormId, favoriteName, idBeneficiary } = req.body;

            let options = {
                serviceId,
                status: true
            }

            if (billerFormId) {
                options.billerFormId = billerFormId;
            }

            let billerFormByService = await BillerForm.find(options);

            if (billerFormByService.length != 1) {
                return res.serverError();
            }

            let listFavourite = billerFormByService[0]?.fieldList.filter((field) => field.isFavourite);

            let defaultLang = await Language.getDefaultLang();
            let defaultLangCode = defaultLang.code;
            let query = { id: { '!=': idBeneficiary } }
            let beneficiary = {}
            listFavourite.map((field) => {
                if (!data[field.fieldName]) {
                    return res.invalidParams({ message: field.label[defaultLangCode] + " is not fill" });
                }
                if (typeof data[field.fieldName] != field.dataType) {
                    return res.invalidParams({ message: field.label[defaultLangCode] + " is wrong type" });
                }
                if (field?.isFavouriteKey) {
                    query[`beneficiary.${field.fieldName}`] = data[field.fieldName];
                }
                beneficiary[field.fieldName] = data[field.fieldName];
            })

            if (Object.keys(query).length) {
                let checkExist = await Beneficiary.count(query).meta({ enableExperimentalDeepTargets: true })
                if (checkExist) {
                    return res.dataExists('Key name is existed')
                }
            }

            let service = await Service.findOne({ id: serviceId });

            let dataValidate = {
                "name": service.name,
                "client": client.code,
                "service": serviceId,
                "createdBy": {
                    "id": user?.id,
                    "name": user?.name,
                    "phone": user?.phone,
                    "client": user?.client,
                    "glCode": user?.glCode ? user?.glCode : null
                },
                "user": user.id,
                "beneficiary": beneficiary,
                "favoriteName": favoriteName ? favoriteName : '',
            }

            await Beneficiary.updateOne({ id: idBeneficiary }).set({ dataValidate });

            return res.ok();
        } catch (error) {
            log.logFile("BeneficiaryController", "createBeneficiary", err.stack);
            return res.serverError();
        }
    }
}


