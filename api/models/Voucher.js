/**
 * Product => transaction => voucher (voucher la transaction)
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

const moment = require('moment');

module.exports = {

    TYPE: {},
    STATUS: {
        ACTIVE: 'act',
        EXPIRED: 'exp',
        CANCELLED: 'can',
        DONE: 'don'
    },
    attributes: {
        code: {type: 'string', required: true},
        user: {type: 'json', required: true},//{id, phone, name, client}
        amount: {type: 'number', required: true, columnType: 'float'},
        origAmt: {type: 'number', required: true, columnType: 'float'},
        currency: {type: 'string', required: true},//code
        expired: {type: 'string', required: true, columnType: 'datetime'},

        type: {type: 'string', required: true}, //type: cashout

        status: {type: 'string', isIn: ['act', 'exp', 'dis', 'don'], defaultsTo: 'act'},//[valid, expired, disabled, done]
        lockedBy: {type: 'json', defaultsTo: {}},
        activatedBy: {type: 'json', defaultsTo: {}},
        statusChangedAt: {type: 'ref', columnType: 'datetime'},

        transaction: {type: 'json', required: true},//{id, code, name}

        //product: {type: 'json', required: true},

        prcedBy: {type: 'json', defaultsTo: {}},//{agent, subagent} or {customer} - required OTP
        prcedAt: {type: 'ref', columnType: 'datetime'},

        //fee: {type: 'json', defaultsTo: {}}, //{value, id, amount}
        //commission: {type: 'json', defaultsTo: {}}, //{value, id, amount}

        devGrp: {type: 'number', defaultsTo: 0, columnType: 'integer'},//for only dev
    },

    createVoucher: (opts) => {
        return new Promise((resolve, reject) => {
            let {amount, origAmt, currency, transaction, user, client} = opts;
            if (!amount || !origAmt || !currency || !transaction)
                return reject({message: respCode.BAD_REQUEST.message});
            Voucher.create({
                code: common.createCode('voucher', 15),
                amount, origAmt, currency, type: 'cout',
                expired: moment().add(2, 'hours').toDate(),
                transaction: {
                    id: transaction.id,
                    code: transaction.code,
                    name: transaction.name,
                    desc: transaction.desc
                },
                user: {
                    id: user.id, phone: user.phone, name: user.name, client: client.code
                }
            }).then(voucher => {
                resolve(voucher)
            }, err => {
                reject(err);
            })
        })
    },

    bootstrap: () => {
        pubsub.subscribe('VOUCHER_CREATED', handleVoucherCreated);
    }
};

let handleVoucherCreated = (msg, data) => {
    let voucher = data.voucher;
    Notification.pushNtfTemplate({tempCode: constant.TEMPLATE_IDS.VOUCHER_UPDATED, data: voucher, cliTags: [voucher.user.client], usrTags: [voucher.user.id]})
}

