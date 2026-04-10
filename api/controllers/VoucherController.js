/**
 * VoucherController
 *
 * @description :: Server-side logic for managing vouchers
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

 const moment = require('moment');

module.exports = {
    createVoucher: (req, res) => {
        let {amount, currency, product} = req.body;
        let {user, client} = req.info;

        if(!amount || !currency || !product)
            return res.badRequest();
        
        //check product availability
        Product.findOne({code: product}).then(service => {
            if(!service || !service.status)
                return res.error(respCode.get(res, respCode.ERR_SERVICE_UNAVAILABLE));

            service.pricing({amount, currency}).then(prcDetail => {
                //check balance availability
                Balance.findOne({user: user.id, phone: user.phone}).then(balance => {
                    if(!balance)
                        return res.unknownError({message: 'balance is not existed'});
                    if(balance.wallets[currency].value < prcDetail.endPrice)
                        return res.error(respCode.get(res, respCode.ERR_BALANCE_SUFFICIENT))
                    //all condition ok
                    balance.wallets[currency].value -= amount;
                    balance.custodies[currency].value += amount;

                })
            })
        })
    },

	findVouchers: (req, res) => {
        let {skip, limit, code, amount, currency, status} = req.body;
        let {user, client} = req.info;

        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;

        try{
            if(status) status = typeof status === 'string' ? JSON.parse(status) : status;
            if(currency) currency = typeof currency === 'string' ? JSON.parse(currency) : currency;
        }catch(err){
            return res.badRequest();
        }

        let query = {
            skip, limit, code, sort: 'createdAt DESC',
            currency: currency && currency.length ? currency: null,
            status: status && status.length ? status: null,
            amount: amount && (amount['>='] || amount['<=']) ? amount : null,
        }

        Object.keys(query).forEach(key => {!query[key] && delete query[key]});

        Voucher.find(query).then(vouchers => {
            Voucher.count(query).then(count => {
                res.ok({data: vouchers, count});
            })
        }, err => {
            res.serverError({message: err.message});
        })
    },
    
    disableVoucher: (req, res) => {

    },

    userFindVouchers: (req, res) => {
        let {skip, limit} = req.body;
        let {user} = req.info;

        skip = skip || 0;
        limit = limit || constant.NUM_LIST_ITEM;

        let query = {
            skip, limit,
            'user.id': user.id,
            sort: 'createdAt DESC'
        }


        Voucher.find(query).then(vouchers => {
            Voucher.count(query).then(count => {
                vouchers.forEach(v => {
                    if(v.status === Voucher.STATUS.ACTIVE && moment().diff(moment(v.expired), 'minutes') >= 0)
                        v.status = Voucher.STATUS.EXPIRED;
                })
                res.ok({data: vouchers, count});
            })
        }, err => {
            res.serverError({message: err.message});
        })
    }
};

