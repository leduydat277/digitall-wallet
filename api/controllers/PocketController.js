/**
 * PocketController
 *
 * @description :: Server-side logic for managing Pockets
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {


    createPocket: (req, res) => {
        let { name, currency, type } = req.body;
        let { user, client } = req.info;

        if (!name) return res.badRequest({ message: 'Missing pocket\'s name' });
        if (!currency || !Currency.cache[currency])
            return res.badRequest({ message: 'Missing currency or currency not supported' })
        if (!type || [Pocket.TYPE.PRIMARY, Pocket.TYPE.SECONDARY].indexOf(type) === -1)
            return res.badRequest({ message: 'Missing pocket\'s type or type not supported' })

        //check num of pocket user
        new Promise((resolve, reject) => {
            OfferFactory.findOne({ code: user.offer }).then(offerFactory => {
                if (!offerFactory) return reject({});//return non offer error

                if (type === Pocket.TYPE.PRIMARY && user.numPrimPocket >= offerFactory.maxPrimPocket)
                    return reject({})// return exceeded num of pocket error
                if (type === Pocket.TYPE.SECONDARY && user.num2ndPocket >= offerFactory.max2ndPocket)
                    return reject({})// return exceeded num of pocket error

                return resolve()
            })
        }).then(() => {
            Pocket.create({
                user: user.id, phone: user.phone, client: client.code,
                name, type
            }).then(pocket => {
                log.logFile('PocketCtrl', 'handleCustomerCreated', 'SUCCESS !!!', { user: user.id, client: client.code, pocket });
                pubsub.publish('POCKET_CREATED', { pocket });
                res.ok();
            }, err => {
                log.logFile('PocketCtrl', 'handleCustomerCreated', 'FAIL !!!', { err: err.message, user: user.id, client: client.code });
                res.serverError({ message: err.message });
            })
        })
    },


    findPockets: (req, res) => {
        let { name, currency, type } = req.body;
        let { user, client } = req.info;

        let options = { user: user.id, client: client.code };
        if (name)
            options.name = { contains: name };
        if (type) options.type = type;
        if (currency)
            options.currency = currency;

        Pocket.find(options).then(rs => {
            rs.forEach(el => {el.balance = Number(el.balance.toString())});
            res.ok({ data: rs });
        }, err => {
            res.serverError({ message: err.message });
        })
    },


    userPockets: async (req, res) => {
        let { userId, client } = req.body;
        if (!userId)
            return res.badRequest();

        try {
            let options = { where: { user: userId, client: client, isDefault: true } };
            Object.keys(options.where).forEach(key => { (options[key] == null || options[key] == "") && delete options[key] });

            let selectFields = ['id', 'user', 'phone', 'client', 'name', 'category', 'type', 'isDefault', 'balance', 'suspend','currency','status','transDate', 'createdAt', 'updatedAt'];
            let result = await Pocket.find(options).select(selectFields);
            result.forEach(el => {el.balance = Number(el.balance.toString())});
            return res.ok({ data: result });

        } catch (err) {
            log.logFile('PocketController', 'userPockets', err.message);
            return res.serverError({ message: err.message });
        }

    },

    updatePocket: (req, res) => {
        let { pid, name } = req.body;

        if (!pid || !name) return res.badRequest();

        Pocket.update({ id: pid }, { name }).then(rs => {
            res.ok();
        }, err => {
            res.serverError({ message: err.message });
        })
    },

    changePocketType: (req, res) => {
        let { pid, type } = req.body;
        let { user } = req.info;

        if (!pid || !type)
            return res.badRequest();

        new Promise((resolve, reject) => {
            OfferFactory.findOne({ code: user.offer }).then(offerFactory => {
                if (!offerFactory) return reject({});//return non offer error

                if (type === Pocket.TYPE.PRIMARY && user.numPrimPocket >= offerFactory.maxPrimPocket)
                    return reject({})// return exceeded num of pocket error
                if (type === Pocket.TYPE.SECONDARY && user.num2ndPocket >= offerFactory.max2ndPocket)
                    return reject({})// return exceeded num of pocket error

                return resolve()
            })
        }).then(() => {
            Pocket.update({ id: pid }, { type }).then(rs => {
                res.ok();
            }, err => {
                res.serverError({ message: err.message });
            })
        }, err => {
            res.error({ message: 'Can not create ' + type + ' pocket' });
        })
    },


    setPocketToPrimary: (req, res) => {
        let { pid } = req.body

        if (!pid) return res.badRequest();


        Pocket.update({ id: { '!=': [pid] }, type: 'prim' }, { name: 'Second Pocket', type: '2nd' }).then(rs => {
         
            Pocket.update({ id: pid }, { name: 'Primary Pocket', type: 'prim' }).then(rs1 => {
                res.ok();
            })
        }, err => {
            res.serverError({ message: err.message });
        })
    },

    setPocketToDefault: (req, res) => {
        let { pid } = req.body

        if (!pid) return res.badRequest();

    
        Pocket.update({ id: { '!=': [pid] }, payment: true }, { payment: false }).then(rs => {
         
            Pocket.update({ id: pid }, { payment: true }).then(rs1 => {
                res.ok();
            })
        }, err => {
            res.serverError({ message: err.message });
        })
    },

};

