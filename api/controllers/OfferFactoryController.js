/**
 * OfferFactoryController
 *
 * @description :: Server-side logic for managing offerfactories
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

let _ = require('lodash');

let self = module.exports = {

    //get list distribution
    getDistribution: (req, res) => {
        let { fee } = req.body
        if (!fee) {
            return res.badRequest()
        }

        Distribution.find({
            where: {
                feeTarget: fee.id
            }
        }).then(result => {
            return res.ok({
                data: result
            })
        }, err => {
            return res.serverError({ message: err.message });
        })
    },


    /**
     * create offer with service information, after creating, all service in offer is inactive, admin makes service enable in update offer
     * name: string
     * role: string, refer to OfferRole.role
     * maxPrimPocket, max2ndPocket, maxNumCard, maxNumBankAccount: integer
     * primPocketConfig, secondaryPocketConfig: {currency: {min, max}}, e.g {USD: {min: 0, max: 1000000}, USD: {min: 0, max: 1000}}
     * services: [{id, fees: [feeid*], distributions: {feeid: distributionid}, limitInTransaction: {currency: {min, max}, limitInPeriod: {period: {currency: {min, max}}, limitInternal: integer},}}]
     * e.g services: [{id: 'service_id', fees: ['feeId1', 'feeId2'], distributions: {feeId1: distributionId1, feeId2: distributionId2}, limitIntransaction:{USD: {min: 0, max: 10000}}, limitInPeriod: {daily: {USD: {min: 0, max: 1000000}}}, limitInterval: 60*1000}]
     * @param req
     * @param res
     * @returns {Promise<void>}
     */
 
    createOfferOld: async function (req, res) {
        let { name, role, maxPrimPocket, max2ndPocket, primPocketConfig, secondaryPocketConfig, maxNumCard, maxNumBankAccount, services } = req.body;
        let { user, client } = req.info;
        if (!maxPrimPocket) {
            maxPrimPocket = 1
        } // now only support 1 primPocket
        //convert data
        let temp = {
            configSecondaryPocket: {},
            configPrimaryPocket: {}
        }
        maxPrimPocket = Number(maxPrimPocket);
        max2ndPocket = Number(max2ndPocket);
        maxNumCard = Number(maxNumCard);
        maxNumBankAccount = Number(maxNumBankAccount);

        try {
            primPocketConfig = typeof primPocketConfig === 'string' ? JSON.parse(primPocketConfig) : primPocketConfig;
            if (secondaryPocketConfig)
                secondaryPocketConfig = typeof secondaryPocketConfig === 'string' ? JSON.parse(secondaryPocketConfig) : secondaryPocketConfig;
        } catch (e) {
            return res.invalidParams({ message: 'Params is not Object: ' + e.message });
        }
        for (let i = 0; i < secondaryPocketConfig.length; i++) {
            temp.configSecondaryPocket[secondaryPocketConfig[i].currency.code] = { min: secondaryPocketConfig[i].min, max: secondaryPocketConfig[i].max }
        }
        temp.configPrimaryPocket[Config.data.LOCAL_CURRENCY.value] = { max: primPocketConfig.max, min: primPocketConfig.min }
        let offerFields = { name, role, maxPrimPocket, max2ndPocket, primPocketConfig: temp.configPrimaryPocket, secondaryPocketConfig: temp.configSecondaryPocket, maxNumCard, maxNumBankAccount }

        let validateOfferResult = OfferFactory.validateInputFields(offerFields);
        if (!validateOfferResult.isValid)
            return res.invalidParams({ message: validateOfferResult.message });


        try {
            services = services || []
            // format 
            let limitInPeriod = {
                monthly: {},
                weekly: {},
                daily: {}
            }
            for (let item of services) {
                item.limitInTransaction[Config.data.LOCAL_CURRENCY.value] = { min: item.limit.minAmount, max: item.limit.maxAmount }
                item.limitInPeriod.monthly[Config.data.LOCAL_CURRENCY.value] = { min: 0, max: item.limit.limitMonth }
                item.limitInPeriod.weekly[Config.data.LOCAL_CURRENCY.value] = { min: 0, max: item.limit.limitWeek }
                item.limitInPeriod.daily[Config.data.LOCAL_CURRENCY.value] = { min: 0, max: item.limit.limitDay }
                item.limitInterval = item.limit.limitInterval
                item.authentication = { method: item.authen.method.name }
                item.resultNotification = { method: item.authen.method.name }

            }
            let validateServicesResult = ServiceConfig.validateInputFields(services);
            if (!validateServicesResult.isValid) {
                return res.invalidParams({ message: validateServicesResult.message });
            }
        } catch (err) {
            return res.invalidParams({ message: 'Params is not Object: ' + err.message });
        }


        let query = {
            code: common.createCode('offerfactory', 9),
            name, role, maxPrimPocket, max2ndPocket, primPocketConfig, secondaryPocketConfig, maxNumCard, maxNumBankAccount, services: services ? services.map(p => p.id) : null,
            createdBy: {
                id: user.id, name: user.name, roles: user.roles, client: client.code
            }
        }

        Object.keys(query).forEach(key => { query[key] === undefined && delete query[key] });

        let offerCreated = await OfferFactory.create(query);
        await ServiceConfig.create(
            services.map(p => {
                return {
                    offer: offerCreated.id, service: p.id,
                    distributions: p.distributions, fees: p.fees,
                    limitInTransaction: p.limitInTransaction,
                    limitInPeriod: p.limitInPeriod,
                    limitInterval: p.limitInterval,
                    // status: constant.STATUS_INT.INACTIVE,
                    authentication: p.authentication,
                    resultNotification: p.authen.notificationResult.id,
                    createdBy: {
                        id: user.id, name: user.name, roles: user.roles, client: client.code
                    },
                }
            })
        )


        return res.ok({ data: offerCreated });
    },

    fnPromisSecondPocket: async (secondaryPockets) => {
        let secondaryPocketConfig = {};
        let promises = secondaryPockets.map(async (secondPocket) => {
            let objCurrency = await Currency.findOne({ id: secondPocket.currency });
            if (objCurrency) {
                secondaryPocketConfig[objCurrency.code] = {
                    min: secondPocket.min,
                    max: secondPocket.max
                }
                return secondaryPocketConfig;
            }
        });
        const result = await Promise.all(promises); // resolving all promises

        return result;
    },

    createOffer: async (req, res) => {
        try {
            let { offerFactory, note } = req.body;
            let { user, client } = req.info;
            if (!offerFactory || !note) return res.invalidParams();
            let primPocketConfig = {};
            primPocketConfig[Config.data.LOCAL_CURRENCY.value] = {
                min: offerFactory.primPocket.min,
                max: offerFactory.primPocket.max
            };
            let secondaryPocketConfig = await self.fnPromisSecondPocket(offerFactory.secondaryPocketConfig);

            let checkDuplicate = await OfferFactory.find({ name: offerFactory.name, isDeleted: false });
            if (checkDuplicate.length > 0) {
                return res.error(respCode.get(res, respCode.ERR_EXISTED_DATA))
            }

            let checkDuplicateRL = await OfferFactory.find({ role: offerFactory.role, level: offerFactory.level, isDeleted: false });
            if (checkDuplicateRL.length > 0) {
                return res.error(respCode.get(res, respCode.ERR_DUPLICATE_OFRLVR_DATA));
            }

            let query = {
                code: common.createCode('offerfactory', 9),
                name: offerFactory.name,
                role: offerFactory.role,
                desc: offerFactory.desc,
                level: offerFactory.level || 0,
                status: offerFactory.status,
                primPocketConfig: primPocketConfig,
                maxPrimPocket: 1,
                max2ndPocket: offerFactory.secondaryPocketConfig.length,
                secondaryPocketConfig: secondaryPocketConfig[0],
                maxNumCard: offerFactory.maxNumCard,
                maxNumBankAccount: offerFactory.maxNumBankAccount,
                services: offerFactory.services ? offerFactory.services.map(service => service.id) : [],
                createdBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                }, note, version: 1
            }

            let offerCreated = await OfferFactory.create(query);
            query.srvconfig = offerFactory.services.map(objService => {
                let feeDistributions = {};
                let fees = [];
                let discounts = [];
                let limitIntransaction = {};
                let limitInPeriod = {};
                let taxes = []
                let feesHaveTax = {}
                limitInPeriod.daily = {};
                limitInPeriod.weekly = {};
                limitInPeriod.monthly = {};

                limitIntransaction[Config.data.LOCAL_CURRENCY.value] = {
                    min: objService.minAmount,
                    max: objService.maxAmount
                }

                limitInPeriod.daily[Config.data.LOCAL_CURRENCY.value] = {
                    min: 0,
                    max: objService.limitPerDay
                }

                limitInPeriod.weekly[Config.data.LOCAL_CURRENCY.value] = {
                    min: 0,
                    max: objService.limitPerWeek
                }

                limitInPeriod.monthly[Config.data.LOCAL_CURRENCY.value] = {
                    min: 0,
                    max: objService.limitPerMonth
                }
                let authentication = {
                    "method": objService.method,
                    "otpTemplate": objService.otpTemplate,
                    "otpReceiver": objService.otpReceiver,
                    "OTPExpiry": objService.OTPExpiry,
                    "resultTemplate": objService.resultTemplate
                }

                let senderTemp = objService.senderTemp ? objService.senderTemp : { owner: null, user: null };
                let receiverTemp = objService.receiverTemp ? objService.receiverTemp : { owner: null, user: null };
                let beneficiaryTemp = objService.beneficiaryTemp ? objService.beneficiaryTemp : { owner: null, user: null };
                let depositorTemp = objService.depositorTemp ? objService.depositorTemp : { owner: null, user: null };

                senderTemp.owner = objService.senderIsBusiness !== true ? null : objService.senderTemp.owner;
                receiverTemp.owner = objService.receiverIsBusiness !== true ? null : objService.receiverTemp.owner;
                beneficiaryTemp.owner = objService.beneficiaryIsBusiness !== true ? null : objService.beneficiaryTemp.owner;
                depositorTemp.owner = objService.depositorIsBusiness !== true ? null : objService.depositorTemp.owner;
                let notifications = {
                    "sender": { "status": objService.senderStatus || false, "isBusiness": objService.senderIsBusiness || false, "template": senderTemp },
                    "receiver": { "status": objService.receiverStatus || false, "isBusiness": objService.receiverIsBusiness || false, "template": receiverTemp },
                    "beneficiary": { "status": objService.beneficiaryStatus || false, "isBusiness": objService.beneficiaryIsBusiness || false, "template": beneficiaryTemp },
                    "depositor": { "status": objService.depositorStatus || false, "isBusiness": objService.depositorIsBusiness || false, "template": depositorTemp }
                }

                if (objService.addedFees) {
                    objService.addedFees.map(fee => {
                        feeDistributions[fee.id] = fee.distributions.id;
                        fees.push(fee.id);
                    });
                }
                if (objService.addedDiscounts) {
                    objService.addedDiscounts.map(discount => {
                        discounts.push(discount.id);
                    });
                }
                if (objService.addedTaxes) {
                    objService.addedTaxes.map(tax => {
                        taxes.push(tax.id);
                        feesHaveTax[tax.id] = tax.fees || []
                    });
                }

                return {
                    offer: offerCreated.id,
                    service: objService.id,
                    fees: fees,
                    discounts,
                    taxes, feesHaveTax,
                    distributions: feeDistributions,
                    limitInTransaction: limitIntransaction,
                    limitInPeriod: limitInPeriod,
                    limitInterval: objService.limitInterval || 0,
                    serviceState: objService.status || 0,
                    authentication: authentication,
                    notifications: notifications,
                    createdBy: {
                        id: user.id, name: user.name, roles: user.roles, client: client.code
                    },
                }
            });

            //remove duplicate services
            query.srvconfig = query.srvconfig.filter((li, idx, self) => self.map(itm => itm.service).indexOf(li.service) === idx);
            await ServiceConfig.createEach(query.srvconfig);

            let versionParams = {
                code: common.createCode('version', 16),
                model: Version.MODEL.OFFER_FACTORY,
                version: 1, action: Version.ACTION.CREATE,
                createdBy: query.createdBy,
                metadata: {
                    ...offerCreated,
                    srvConfigs: query.srvconfig
                }
            }
            await Version.create(versionParams)

            log.logFile('officer', 'createOffer', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'createOffer',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer createOffer",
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

        } catch (err) {
            log.logFile('OfferFactoryController', 'createOffer', err.stack);
            return res.serverError();
        }

    },



    /**
     * listing offer with full information, including offer detail, services of offer in detail, serviceconfig of offer in detail
     * @param req
     * @param res
     * @returns {Promise<void>}
     * 
     */
    getOfferFactory: async (req, res) => {
        try {
            let { role, status = 1, level, isDeleted, mode, offerId } = req.body
            let options = {
                select: ['id', 'name', 'level', 'role'],
                where: {
                    isDeleted: isDeleted || false
                }
            }
            if (role) {
                options.where.role = role
            }
            if (status)
                options.where.status = status;

            if (level != null || level != undefined)
                options.where.level = level;

            if (mode && mode === 'update' && offerId)
                options.where.id = { '!=': offerId }

            let result = await OfferFactory.find(options)
            return res.ok({ data: result });
        } catch (err) {
            log.logFile('OfferFactoryController', 'getOfferFactory', err.stack);
            return res.serverError();
        }

    },

    listOfferFactory: async (req, res) => {
        try {
            let { search, start, number } = req.body
            let skip = start || 0;
            let limit = number || constant.NUM_LIST_ITEM;
            let db = OfferFactory.getDatastore().manager;
            let collection = db.collection(OfferFactory.tableName);

            let options = {}
            if (search) {
                options.name = { '$regex': new RegExp(search, 'i') }
            }

            let total = await collection.countDocuments(options);

            let rs = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of rs) {
                item.id = item._id.toString()
                delete item._id
            }
            return res.ok({
                total: total,
                data: rs
            })
        } catch (err) {
            log.logFile('OfferFactoryController', 'listOfferFactory', err.stack);
            return res.serverError();
        }
    },

    findOffers: async function (req, res) {
        try {
            let { name, role } = req.body;

            let query = {
                name: name || null,
                role: role || null
            }

            Object.keys(query).forEach(key => { !query[key] && delete query[key] });

            let offers = await OfferFactory.find(query);

            let offerIds = [], serviceIds = [];
            offers.forEach(offer => {
                offerIds.push(offer.id);
                serviceIds = _.union(serviceIds, offer.services);
            })

            console.log('offer', offerIds);
            console.log('product', serviceIds);

            let services = await Service.find({ id: serviceIds });

            let serviceConfigs = await ServiceConfig.find({ offer: offerIds, service: serviceIds });

            offers.forEach(offer => {
                let offerServices = services.filter(s => offer.services.indexOf(s.id) !== -1).slice(0); // just take copy of service array
                let offerServiceConfigs = serviceConfigs.filter(sc => offer.id === sc.offer && offer.services.indexOf(sc.service) !== -1)

                offerServices.forEach(service => {
                    for (let i = 0; i < offerServiceConfigs.length; i++) {
                        let config = offerServiceConfigs[i];
                        if (service.id === config.service) {
                            service.config = config;
                            break;
                        }
                    }
                })

                offer.services = offerServices;
            })
            return res.ok({ data: offers });
        } catch (err) {
            log.logFile('OfferFactoryController', 'findOffers', err.stack);
            return res.serverError();
        }
    },

    /**
     * just get offer info, but service, serviceconfig detail will be queried on each offer selected
     * @param req
     * @param res return offerObject refer to OfferFactory model
     * @returns {Promise<void>}
     */
    listingOffers: async function (req, res) {
        try {
            let { name, role } = req.body;

            let query = {
                name: name || null,
                role: role || null
            }
            Object.keys(query).forEach(key => { !query[key] && delete query[key] });

            let offers = await OfferFactory.find(query);
            return res.ok({ data: offers })
        } catch (err) {
            log.logFile('OfferFactoryController', 'listingOffers', err.stack);
            return res.serverError();
        }
    },

    /**
     * get detail of a offer, including services detail and serviceConfig detail
     *
     * @param req
     * @param res offer: {...offerFields, services: [serviceObject*], serviceConfigs: [serviceConfigObject*]}
     *              serviceObject: {...service_fields, config}
     *              config: refer to ServiceConfig model
     * @returns {Promise<void>}
     */
    fnConfigDetail: async (serviceConfigs) => {
        try {
            let promiseAll = serviceConfigs.map(async (serviceConfig) => {
                let conditionFee = { where: { id: serviceConfig.fees }, select: ['id', 'code', 'name', 'desc'] }
                let objFees = await Fee.find(conditionFee);
                serviceConfig.addedFees = objFees;

                let conditionDiscount = { where: { id: serviceConfig.discounts ? serviceConfig.discounts : [] }, select: ['id', 'code', 'name', 'desc'] }
                let objDiscounts = await Discount.find(conditionDiscount);
                serviceConfig.addedDiscounts = objDiscounts;

                if (serviceConfig.taxes) serviceConfig.addedTaxes = await Tax.find({ where: { id: serviceConfig.taxes }, select: ['id', 'code', 'name', 'desc'] })

                return serviceConfig;
            })
            const result = await Promise.all(promiseAll); // resolving all promises
            return result;
        } catch (err) {
            log.logFile('OfferFactoryController', 'fnConfigDetail', err.stack);
            return false
        }
    },

    getOfferDetail: async function (req, res) {
        return res.ok(await self.offerDetail(req, res));
    },

    distributionOptions: async (req, res) => {
        try {
            let { status, skip, limit } = req.body;
            status = status || 1;
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let objResult = await Distribution.find({ status: status }).select(['id', 'code', 'name', 'feeTarget']);

            return res.ok({ data: objResult });
        } catch (err) {
            log.logFile('OfferFactoryController', 'distributionOptions', err.stack);
            return res.serverError();
        }
    },

    offerServices: async (req, res) => {
        try {
            let { status, skip, limit } = req.body;
            status = status || 1;
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let selectFields = ['id', 'code', 'name', 'status'];

            let count = await Service.count({ status: status });
            let objResult = await Service.find({ status: status })
                .select(selectFields)
                .skip(skip)
                .limit(limit);

            return res.ok({
                data: objResult,
                count
            });
        } catch (err) {
            log.logFile('OfferFactoryController', 'offerServices', err.stack);
            return res.serverError();
        }
    },

    offerCurrency: async (req, res) => {
        try {
            let { status, skip, limit } = req.body;
            status = status || 1;
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let objResult = await Currency.find({ status: status })
                .skip(skip).limit(limit)
                .select(['id', 'code', 'name', 'status']);
            return res.ok({ data: objResult });
        } catch (err) {
            log.logFile('OfferFactoryController', 'offerCurrency', err.stack);
            return res.serverError();
        }
    },



    offerFees: async (req, res) => {
        try {
            let { status, skip, limit } = req.body;
            status = status || 1;
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let objResult = await Fee.find({ status: status }).select(['id', 'code', 'name', 'status']);
            return res.ok({ data: objResult });
        } catch (err) {
            log.logFile('OfferFactoryController', 'offerFees', err.stack);
            return res.serverError();

        }
    },

    offerTaxs: async (req, res) => {
        try {
            let { status, skip, limit } = req.body;
            status = status || 1;
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            let objResult = await Tax.find({ status: status }).select(['id', 'code', 'name', 'status']);
            return res.ok({ data: objResult });
        } catch (err) {
            log.logFile('OfferFactoryController', 'offerTaxs', err.stack);
            return res.serverError();

        }
    },

    /****
    * @author  Dev02
    * @function: offerDiscount
    * @creator  :Dev02: init function(15/04/2020)
    */
    offerDiscounts: async (req, res) => {
        try {
            let objResult = await Discount.find({ status: constant.STATUS_INT.ACTIVE }).select(['id', 'code', 'name', 'status']);
            return res.ok({ data: objResult });
        } catch (err) {
            log.logFile('OfferFactoryController', 'offerDiscounts', err.stack);
            return res.serverError();
        }
    },

    /****
    * @author  SawNay
    * @function: updateOffer
    * @creator  :SawNay: init function
    * @editor1  :Dev02: change sailjs  (07/11/2019)
    * @editor1  :Dev02: add discount (15/04/2020)
    */
    updateOffer: async (req, res) => {
        try {
            log.logFile('officer', 'updateOffer', 'CHECKINPUT', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'updateOffer',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "temp",
                "message": "officer update Offer factory",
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
            let { offerFactory, serviceUpdate = [], note, action, listServiceRemove } = req.body;
            let { user, client } = req.info;
            if (!offerFactory || !note) return res.invalidParams();

            let info = await OfferFactory.findOne({ id: offerFactory.id })
            if (!info) return res.notFound();

            let primPocketConfig = {};
            primPocketConfig[Config.data.LOCAL_CURRENCY.value] = {
                min: offerFactory.primPocket.min,
                max: offerFactory.primPocket.max
            };
            let secondaryPocketConfig = await self.fnPromisSecondPocket(offerFactory.secondaryPocketConfig);

            let checkDuplicate = await OfferFactory.find({ id: { "!=": offerFactory.id }, name: offerFactory.name, isDeleted: false });
            if (checkDuplicate.length > 0) {
                return res.error(respCode.get(res, respCode.ERR_EXISTED_DATA))
            }

            let checkDuplicateRL = await OfferFactory.find({
                id: { "!=": offerFactory.id },
                role: offerFactory.role,
                level: offerFactory.level,
                isDeleted: false
            });
            if (checkDuplicateRL.length > 0) {
                return res.error(respCode.get(res, respCode.ERR_DUPLICATE_OFRLVR_DATA));
            }

            let valueToSet = {
                name: offerFactory.name,
                role: offerFactory.role,
                desc: offerFactory.desc,
                level: offerFactory.level || 0,
                status: offerFactory.status,
                primPocketConfig: primPocketConfig,
                maxPrimPocket: 1,
                max2ndPocket: offerFactory.secondaryPocketConfig.length,
                secondaryPocketConfig: secondaryPocketConfig[0],
                maxNumCard: offerFactory.maxNumCard,
                maxNumBankAccount: offerFactory.maxNumBankAccount,
                services: offerFactory.services ? offerFactory.services.map(service => service.id) : [],
                updatedBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                }, note, version: info.version + 1
            }
            if (action === Version.ACTION.RESTORE && info.isDeleted) valueToSet.isDeleted = false
            let updated = await OfferFactory.updateOne({ id: offerFactory.id }, valueToSet);

            if (listServiceRemove && listServiceRemove.length){
                await ServiceConfig.destroy({ service: listServiceRemove, offer: info.id });
            }
            if (serviceUpdate.length) {
                let destroyIds = serviceUpdate.map(i => i.id);

                let params = serviceUpdate.map(objService => {
                    let feeDistributions = {};
                    let fees = [];
                    let discounts = [];
                    let limitIntransaction = {};
                    let limitInPeriod = {};
                    let taxes = []
                    let feesHaveTax = {}
                    limitInPeriod.daily = {};
                    limitInPeriod.weekly = {};
                    limitInPeriod.monthly = {};

                    limitIntransaction[Config.data.LOCAL_CURRENCY.value] = {
                        min: objService.minAmount,
                        max: objService.maxAmount
                    }

                    limitInPeriod.daily[Config.data.LOCAL_CURRENCY.value] = {
                        min: 0,
                        max: objService.limitPerDay
                    }

                    limitInPeriod.weekly[Config.data.LOCAL_CURRENCY.value] = {
                        min: 0,
                        max: objService.limitPerWeek
                    }

                    limitInPeriod.monthly[Config.data.LOCAL_CURRENCY.value] = {
                        min: 0,
                        max: objService.limitPerMonth
                    }
                    let authentication = {
                        "method": objService.method,
                        "otpTemplate": objService.otpTemplate,
                        "otpReceiver": objService.otpReceiver,
                        "OTPExpiry": objService.OTPExpiry,
                        "resultTemplate": objService.resultTemplate
                    }


                    let senderTemp = objService.senderTemp ? objService.senderTemp : { owner: null, user: null };
                    let receiverTemp = objService.receiverTemp ? objService.receiverTemp : { owner: null, user: null };
                    let beneficiaryTemp = objService.beneficiaryTemp ? objService.beneficiaryTemp : {
                        owner: null,
                        user: null
                    };
                    let depositorTemp = objService.depositorTemp ? objService.depositorTemp : { owner: null, user: null };

                    senderTemp.owner = objService.senderIsBusiness !== true ? null : objService.senderTemp.owner;
                    receiverTemp.owner = objService.receiverIsBusiness !== true ? null : objService.receiverTemp.owner;
                    beneficiaryTemp.owner = objService.beneficiaryIsBusiness !== true ? null : objService.beneficiaryTemp.owner;
                    depositorTemp.owner = objService.depositorIsBusiness !== true ? null : objService.depositorTemp.owner;

                    let notifications = {
                        "sender": {
                            "status": objService.senderStatus || false,
                            "isBusiness": objService.senderIsBusiness || false,
                            "template": senderTemp
                        },
                        "receiver": {
                            "status": objService.receiverStatus || false,
                            "isBusiness": objService.receiverIsBusiness || false,
                            "template": receiverTemp
                        },
                        "beneficiary": {
                            "status": objService.beneficiaryStatus || false,
                            "isBusiness": objService.beneficiaryIsBusiness || false,
                            "template": beneficiaryTemp
                        },
                        "depositor": {
                            "status": objService.depositorStatus || false,
                            "isBusiness": objService.depositorIsBusiness || false,
                            "template": depositorTemp
                        }
                    }

                    if (objService.addedFees) {
                        objService.addedFees.map(fee => {
                            feeDistributions[fee.id] = fee.distributions.id || "";
                            fees.push(fee.id);
                        });
                    }
                    if (objService.addedDiscounts) {
                        objService.addedDiscounts.map(discount => {
                            discounts.push(discount.id);
                        });
                    }
                    if (objService.addedTaxes) {
                        objService.addedTaxes.map(tax => {
                            taxes.push(tax.id);
                            feesHaveTax[tax.id] = tax.fees || []
                        });
                    }

                    return {
                        offer: offerFactory.id,
                        service: objService.id,
                        fees: fees,
                        discounts: discounts,
                        distributions: feeDistributions,
                        taxes, feesHaveTax,
                        limitInTransaction: limitIntransaction,
                        limitInPeriod: limitInPeriod,
                        limitInterval: objService.limitInterval || 0,
                        serviceState: objService.status || 0,
                        authentication: authentication,
                        notifications: notifications,
                        createdBy: {
                            id: user.id, name: user.name, roles: user.roles, client: client.code
                        },
                    }
                });
                //remove duplicate services
                params = params.filter((li, idx, self) => self.map(itm => itm.service).indexOf(li.service) === idx);
                await ServiceConfig.destroy({ service: destroyIds, offer: info.id });
                await ServiceConfig.createEach(params);
            }


            let versionParams = {
                code: common.createCode('version', 16),
                model: Version.MODEL.OFFER_FACTORY,
                version: info.version + 1, action: action || Version.ACTION.UPDATE,
                createdBy: valueToSet.updatedBy,
                metadata: updated
            }
            let srvConfigs = await ServiceConfig.find({ offer: info.id })
            srvConfigs.forEach(item => {
                let srv = serviceUpdate.find(i => i.id === item.service)
                if (srv) item.isModify = true
            })
            versionParams.metadata.srvConfigs = srvConfigs
            await Version.create(versionParams)


            log.logFile('officer', 'updateOffer', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'updateOffer',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer update Offer factory",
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
                    'data': { ...valueToSet }
                }
            });
            return res.ok({ data: valueToSet });
        } catch (err) {
            log.logFile('OfferFactoryController', 'updateOffer', 'ERROR', err.stack);
            return res.serverError();
        }
    },

    deleteOffer: async (req, res) => {
        try {
            log.logFile('officer', 'deleteOffer', 'CHECKINPUT', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'deleteOffer',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "temp",
                "message": "officer delete Offer factory",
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
            let { oid, note } = req.body;
            let { user, client } = req.info;

            if (!oid || !note)
                return res.badRequest();

            let info = await OfferFactory.findOne({ id: oid });
            if (!info) return res.error(respCode.get(res, respCode.NOT_FOUND))

            let updated = await OfferFactory.updateOne({ id: oid }, {
                isDeleted: true, note,
                updatedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code },
                version: info.version + 1
            })

            let versionParams = {
                code: common.createCode('version', 16),
                model: Version.MODEL.OFFER_FACTORY,
                version: info.version + 1, action: Version.ACTION.DELETE,
                createdBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                }, metadata: updated
            }
            let srvConfigs = await ServiceConfig.find({ offer: oid });
            versionParams.metadata.srvConfigs = srvConfigs
            await Version.create(versionParams);

            await ServiceConfig.destroy({ offer: oid });


            log.logFile('officer', 'deleteOffer', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'deleteOffer',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer delete Offer factory",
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
        } catch (err) {
            log.logFile('OfferFactoryController', 'deleteOffer', err.stack);
            return res.serverError();
        }
    },

    activateOffer: async function (req, res) {
        try {
            let { id, note } = req.body;
            let { user, client } = req.info;

            if (!id || typeof id !== "string" || !note)
                return res.invalidParams();

            let offer = await OfferFactory.findOne({ id });
            if (!offer)
                return res.notFound();

            let updated = await OfferFactory.updateOne({ id }, {
                status: constant.STATUS_INT.ACTIVE,
                statusChangedAt: new Date(),
                activatedBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                }, note, version: offer.version + 1
            });

            let versionParams = {
                code: common.createCode('version', 16),
                model: Version.MODEL.OFFER_FACTORY,
                version: offer.version + 1, action: Version.ACTION.ACTIVE,
                createdBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                }, metadata: updated
            }
            let srvConfigs = await ServiceConfig.find({ offer: id });
            versionParams.metadata.srvConfigs = srvConfigs
            await Version.create(versionParams);

            log.logFile('officer', 'activateOffer', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'activateOffer',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer activateOffer",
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
            res.ok({ data: updated });
        } catch (err) {
            log.logFile('OfferFactoryController', 'activateOffer', err.stack);
            return res.serverError();
        }
    },

    lockOffer: async function (req, res) {
        try {
            let { id, note } = req.body;
            let { user, client } = req.info;

            if (!id || typeof id !== "string" || !note)
                return res.invalidParams();

            let offer = await OfferFactory.findOne({ id });
            if (!offer)
                return res.notFound();

            let updated = await OfferFactory.updateOne({ id }, {
                status: constant.STATUS_INT.INACTIVE,
                statusChangedAt: new Date(),
                lockedBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                }, note, version: offer.version + 1
            });

            let versionParams = {
                code: common.createCode('version', 16),
                model: Version.MODEL.OFFER_FACTORY,
                version: offer.version + 1, action: Version.ACTION.LOCK,
                createdBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                }, metadata: updated
            }
            let srvConfigs = await ServiceConfig.find({ offer: id });
            versionParams.metadata.srvConfigs = srvConfigs
            await Version.create(versionParams);


            log.logFile('officer', 'lockOffer', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'lockOffer',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer lockOffer",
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
            return res.ok({ data: updated });
        } catch (err) {
            log.logFile('OfferFactoryController', 'lockOffer', err.stack);
            return res.serverError();
        }
    },

    findServicesByOffer: async (req, res) => {
        try {
            let { user } = req.info;

            let offer = await OfferFactory.findOne({ code: user.offer });
            if (!offer)
                return res.error();

            let services = await Service.find({ where: { id: offer.services, status: constant.STATUS_INT.ACTIVE }, select: ['code', 'name', 'desc'] });
            return res.ok({ data: services });
        } catch (err) {
            log.logFile('OfferFactoryController', 'findServicesByOffer', err.stack);
            return res.serverError();
        }
    },

    getListTempNotification: async (req, res) => {
        try {
            let { category, action } = req.body;
            let options = { where: { ctg: category, action: "transaction" }, select: ['id', 'code', 'desc', 'title', 'name'] };
            if (action) {
                options.where.action = action;
            }
            let result = await Notification.find(options);
            return res.ok({ data: result });
        } catch (err) {
            log.logFile('OfferFactoryController', 'getListTempNotification', err.stack);
            return res.serverError();
        }
    },

    //Dev02 ADD
    getListOfferFactoryByRoleIsOfficer: async (req, res) => {
        try {
            let result = await OfferFactory.find({ role: 'officer' });
            return res.ok({ data: result });
        } catch (err) {
            log.logFile('OfferFactoryController', 'getListTempNotification', err.stack);
            return res.serverError();
        }
    },

    offerDetail: async (req, res) => {
        let { id } = req.body;
        if (!id || typeof id !== "string")
            return res.invalidParams();

        //query offer detail
        try {
            let options = {
                where: {
                    id: id
                },

                select: ["id", "code", "name", 'role', 'level', 'desc', 'status', 'primPocketConfig', 'secondaryPocketConfig', 'maxNumCard', 'maxNumBankAccount', 'services', 'version', 'isDeleted']
            };

            let offer = await OfferFactory.findOne(options);

            if (!offer)
                return res.notFound();

            let services = await Service.find({ where: { id: offer.services }, select: ['id', 'name', 'code'] });
            let serviceConfig = await ServiceConfig.find({ where: { offer: id, service: offer.services } });
            let serviceConfigs = await self.fnConfigDetail(serviceConfig);

            let offerServiceList = [];
            services.forEach(service => {
                serviceConfigs.map(async (objServiceConfg) => {
                    if (service.id === objServiceConfg.service) {
                        service.status = objServiceConfg.serviceState || 0;
                        service.config = objServiceConfg;
                        offerServiceList.push(service);
                    }
                });
            })

            offer.services = offerServiceList;

            log.logFile('officer', 'offerDetail', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'offerDetail',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer offerDetail",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection?.remoteAddress
                    },
                    "body": { ...req.body, }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });
            return { data: offer }
        } catch (err) {
            console.log("🚀 ~ offerDetail: ~ err:", err)
            log.logFile('OfferFactoryController', 'offerDetail', 'error', err.stack);
            return respCode.INTERNAL_SERVER_ERROR;
        }
    },

    getEmployeeOffer: async (req, res) => {
        try {
            if (!Config.data.FILE_UPLOAD_SETTING.subConfigs.CUSTOMER.value.employeeOffer) {
                return res.error(respCode.get(res, respCode.BAD_SYSTEM_CONFIG_INFO));
            }

            let offers = await OfferFactory.find({ code: Config.data.FILE_UPLOAD_SETTING.subConfigs.CUSTOMER.value.employeeOffer }).select(['id', 'name']);

            res.ok({ data: offers });
        } catch (err) {
            sails.log(err)
            return res.serverError();
        }
    }
};

