/**
 * OfferFactory.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

    cache: {},
    triggerAction: ['history'],//history',
    attributes: {
        code: { type: 'string', required: true }, // code of offer, automatically generated
        name: { type: 'string', required: true }, // name of offer, inputted by admin
        desc: { type: 'string', defaultsTo: '', allowNull: true }, // name of offer, inputted by admin

        role: { type: 'string', required: true },//refer to OfferRole.role, indicates which target will be applied this offer (e.g subscriber, merchant, agent...)

        maxPrimPocket: { type: 'number', defaultsTo: 1, columnType: 'integer' },// accept only 1 primary pocket for now
        primPocketConfig: { type: 'json', defaultsTo: {} }, // {currency: {min, max, settlement, n}} => just allow local currency
        max2ndPocket: { type: 'number', defaultsTo: 1, columnType: 'integer' },
        secondaryPocketConfig: { type: 'json', defaultsTo: {} },//{currency: {min, max, settlement, n}}
        maxNumCard: { type: 'number', defaultsTo: 1, columnType: 'integer' },
        maxNumBankAccount: { type: 'number', defaultsTo: 1, columnType: 'integer' },

        services: { type: 'json', defaultsTo: [], columnType: 'array' },//service ids

        status: { type: 'number', defaultsTo: 0, columnType: 'integer' },//active/inactive refer to STATUS_INT in constant.js
        lockedBy: { type: 'json', defaultsTo: {} },
        activatedBy: { type: 'json', defaultsTo: {} }, //activated by
        statusChangedAt: { type: 'ref', columnType: 'datetime' },

        conditions: { type: 'json', defaultsTo: [], columnType: 'array' }, //[condition id*] -> move sang bang offerfactory ???
        associating: { type: 'string', isIn: ['&&', '||'], defaultsTo: '||', allowNull: true },//operator

        createdBy: { type: 'json', defaultsTo: {} }, // admin user who creates the offer
        updatedBy: { type: 'json', defaultsTo: {} }, // admin user who updates the offer
        level: { type: 'number', defaultsTo: 1, columnType: 'integer' }, // edit by Dev03 28/10/2019.

        version: { type: 'number', columnType: 'integer', required: true },
        isDeleted: { type: 'boolean', defaultsTo: false },
        note: { type: 'string', required: true }
    },

    validateInputFields: (offerFields) => {
        if (!offerFields.name && typeof offerFields.name !== 'string')
            return ({ isValid: false, message: 'Invalid name field' });

        // if(maxPrimPocket === NaN || maxPrimPocket < 0)
        //     return ({isValid: false, message: 'Invalid Max Primary Pocket'})

        if (offerFields.max2ndPocket === NaN || offerFields.max2ndPocket < 0)
            return ({ isValid: false, message: 'Invalid Max Secondary Pocket' })

        if (offerFields.maxNumCard === NaN || offerFields.maxNumCard < 0)
            return ({ isValid: false, message: 'Invalid Max Number of Card' })

        if (offerFields.maxNumBankAccount === NaN || offerFields.maxNumBankAccount < 0)
            return ({ isValid: false, message: 'Invalid Max Number of Bank Account' });


        if (!offerFields.primPocketConfig || offerFields.primPocketConfig.constructor !== Object || !offerFields.primPocketConfig[Config.data.LOCAL_CURRENCY.value])
            return ({ isValid: false, message: 'Mising Primary Pocket\'s config' });

        let currencies = Object.keys(offerFields.primPocketConfig);
        for (let i = 0; i < currencies.length; i++) {
            let limit = offerFields.primPocketConfig[currencies[i]];
            if (Number(limit.min) === NaN || Number(limit.max) === NaN || limit.max < 0 || limit.max < limit.min)
                return ({ isValid: false, message: 'Invalid Primary Pocket Limitation' });
        }

        if (offerFields.secondaryPocketConfig || offerFields.secondaryPocketConfig.constructor !== Object) {
            let currencies = Object.keys(offerFields.secondaryPocketConfig);
            for (let i = 0; i < currencies.length; i++) {
                let limit = offerFields.secondaryPocketConfig[currencies[i]];
                if (Number(limit.min) === NaN || Number(limit.max) === NaN || limit.max < 0 || limit.max < limit.min)
                    return ({ isValid: false, message: 'Invalid Secondary Pocket Limitation' });
            }
        }

        return { isValid: true };
    },

    validateTransactionAtAgent: (phone, amount, currency, payActor) => {
        return new Promise((resolve, reject) => {
            Customer.findOne({ phone }).then(customer => {
                if (!customer)
                    return reject();

                OfferFactory.validateTransaction(customer, amount, currency, payActor).then(rs => {
                    resolve(rs)
                }, err => {
                    resolve(err);
                })
            })
        })
    },

    validateTransaction: (customer, amount, currency, payActor) => {
        return new Promise((resolve, reject) => {
            let customerOffer = OfferFactory.cache[customer.offer];
            if (!customerOffer)
                return reject();

            Pocket.findOne({ phone: phone, client: 'customer', isDefault: true, status: Pocket.STATUS.ACTIVE }).then(pocket => {
                if (!pocket)
                    return reject(respCode.ERR_CUSTOM_ERROR);
                pocket.balance = Number(pocket.balance.toString());
                try {
                    //kiem tra limit so du trong pocket - pocket o day la pocket default (duy nhat)
                    if (payActor === 'debit' && Number(customerOffer.productCnf[pocket.type][currency].min) > pocket.balance - amount) {
                        return reject(respCode.ERR_BALANCE_INSUFFICIENT);
                    }

                    if (payActor === 'debit' && Number(customerOffer.productCnf[pocket.type][currency].max) < pocket.balance + amount)
                        return reject(respCode.ERR_BALANCE_EXCEEDED);
                } catch (e) {
                    // exception xay ra khi ko co setting trong productCnf - tuc la no limit
                }

                return resolve({ customer, pocket, customerOffer });
            })
        })
    },

    checkServiceAvaibility: (offerCode, serviceId) => {
        return new Promise((resolve, reject) => {
            Offer.findOne({ code: offerCode }).then(offer => {
                if (offer.products.indexOf(serviceId) === -1)
                    return reject();
                resolve();
            })
        })
    },

    findOfferUser: async (user, client, offerId = null) => {
        try {
            let query = {
                where: {
                    role: 'customer',
                    level: 1
                }

            };
            if (client === 'agent')
            // query.where.role = 'agent'
            {
                query.where = {
                    role: 'agent',
                    level: 1
                }
            }
            else if (client === 'biller')
                // query.where.role = 'biller'
                query.where = {
                    role: 'biller',
                    level: 1
                }
            else if (client === 'merchant')
                // query.where.role = 'merchant'
                query.where = {
                    role: 'merchant',
                    level: 1
                }

            let offers = await OfferFactory.findOne(query);
            if (!offers || offers.length == 0) {
                return null;
            } else {
                return offers
            }

        } catch (err) {
            log.logFile('OfferFactory', 'assignOffer', err.stack)
            return null;
        }
    },
    upgradeOffer: async (otps) => {
        try {
            let { USERID, CLIENT, LEVEL } = otps;
            if (!USERID || !CLIENT || !LEVEL) return respCode.INVALID_PARAMS
            let upgradeOfferInfo = await OfferFactory.findOne({ where: { level: LEVEL, role: CLIENT, status: 1 }, select: ['id', 'name', 'level'] });
            if (upgradeOfferInfo) {
                let result = await sails.models[CLIENT].updateOne({ id: USERID }).set({ offer: upgradeOfferInfo.id });
                return { ...respCode.OK, data: { ...result } };
            } else {
                return { ...respCode.NOT_FOUND };
            }
        } catch (error) {
            log.logFile('User', 'actionUpdateOffer', 'ERROR', error.stack);
            return respCode.INTERNAL_SERVER_ERROR
        }
    },

    bootstrap: () => {
        
        pubsub.subscribe('CUSTOMER_UPGRADE', upgradeOfferCustomer);


        pubsub.subscribe('OFFER_CREATED', refreshOfferList);
        pubsub.subscribe('OFFER_UPDATED', refreshOfferList);
        pubsub.subscribe('AGENT_OFFER_CREATED', createdOfferAgent);
        pubsub.subscribe('CUSTOMER_OFFER_CREATED', createdOfferCustomer);
        pubsub.subscribe('MERCHANT_OFFER_CREATED', createdOfferMerchant);
        pubsub.subscribe('BANK_CONFIGURATION', upgradeOfferCustomer);

        refreshOfferList();
        setInterval(() => {
            refreshOfferList()
        }, 1000 * 25 * 4); //100s per time
    }
};

let createdOfferAgent = (msg, data) => {
    return new Promise((resolve, reject) => {
        let agent = (data.user) ? data.user : data.agent;
        assignOffer(agent, 'agent', data.offerId).then(() => {
            resolve()
        }, err => {
            reject()
        })
    })
}

let createdOfferCustomer = (msg, data) => {
    return new Promise((resolve, reject) => {
        let customer = (data.user) ? data.user : data.customer;
        assignOffer(customer, 'customer', data.offerId || null).then(() => {
            resolve()

        }, err => {
            reject()
        })
    })
}

let upgradeOfferCustomer = (msg, data) => {
    return new Promise((resolve, reject) => {
        let { customer } = data;

        upgradeOffer(customer, 'customer').then(() => {
            resolve()
        }, err => {
            reject()
        })
    })
}
let createdOfferMerchant = (msg, data) => {
    return new Promise((resolve, reject) => {
        let merchant = (data.user) ? data.user : data.merchant

        assignOffer(merchant, 'merchant').then(() => {
            resolve()
        }, err => {
            reject()
        })
    })
}
let refreshOfferList = (msg, data) => {
    OfferFactory.find().then(offers => {
        OfferFactory.cache = {};
        offers.forEach(c => {
            OfferFactory.cache[c.id] = c;
        })
    })
}




let assignOffer = (user, client, offerId = null) => {
    return new Promise((resolve, reject) => {

        let query = {
            where: {
                role: 'customer',
                level: 1
            }

        };
        if (client === 'agent')
        // query.where.role = 'agent'
        {
            query.where = {
                role: 'agent',
                level: 1
            }
        }
        else if (client === 'biller')
            // query.where.role = 'biller'
            query.where = {
                role: 'biller',
                level: 1
            }
        else if (client === 'merchant')
            // query.where.role = 'merchant'
            query.where = {
                role: 'merchant',
                level: 1
            }

        OfferFactory.findOne(query).then(offers => {
            if (!offers || offers.length == 0) return reject();
            sails.models[client].update({ id: user.id }, { offer: offerId || offers.id }).then(upt => {
                pubsub.publish(`REPORT_ONBOARDING_CUSTOMER`, { user: upt[0] });
                resolve()
            }, err => {
                reject()
            })
        }, err => {
            log.logFile('OfferFactory', 'assignOffer', err.stack)
        })


    })
}

let upgradeOffer = (user, client) => {
    return new Promise((resolve, reject) => {

        let query = {
            role: 'customer',
            level: 2
        };
        if (client === 'agent')
            query.role = 'agent'
        else if (client === 'biller')
            query.role = 'biller'
        else if (client === 'merchant')
            query.role = 'merchant'
        OfferFactory.findOne(query).sort("id desc").then(offers => {
            if (!offers || offers.length == 0) return reject();
            sails.models[client].update({ id: user.id }, { offer: offers.id }).then(upt => {
                resolve()
            }, err => {

                reject()
            })



        })


    })
}




