/**
 * TransactionTrailController
 *
 * @description :: Server-side logic for managing Transactiontrails
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {

    listTransaction: async function (req, res) {
        let { startDate, endDate, serviceId, start, number, status, name } = req.body

        let total = 0;

        let skip = start || 0;
        let limit = number || constant.NUM_LIST_ITEM;

        let options = {
            where: {
                service: serviceId ? serviceId : null,

                status: status ? status : null,
                createdAt: {
                    '>=': startDate && new Date(startDate) ? new Date(startDate) : null,
                    '<=': endDate && new Date(endDate) ? new Date(endDate) : null
                }
            }

        }
        if (name) {
            options.where.name = { 'like': '%' + name + '%' }

        }


        Object.keys(options.where).forEach(key => {
            options.where[key] === null && delete options.where[key];
            if (typeof (options.where[key]) == 'object') {
                Object.keys(options.where[key]).forEach(item => {
                    options.where[key][item] === null && delete options.where[key][item];

                })

                if (Object.keys(options.where[key]).length === 0)
                    delete options.where[key];
            }
        });

        try {
            total = await TransactionTrail.count(options)
        } catch (e) {
            res.serverError();
        }
        if (total != null || total != undefined) {
            try {
                options.skip = skip
                options.limit = limit
                let data = await TransactionTrail.find(options).sort('id DESC');
                data.forEach(item => {
                    if (item && (!item.depositor || !item.depositor.phone)) {
                        item.depositor = item.sender;
                    }

                    if (item && (!item.beneficiary || (!item.beneficiary.phone && !item.beneficiary.nric))) {
                        item.beneficiary = item.receiver;
                    }
                    if (item.bankTrans && item.bankTrans.data) {
                        item.bankTrans = {
                            err: item.bankTrans.err,
                            message: item.bankTrans.message,
                            debitAccount: item.bankTrans.data.FACCTNO,
                            creditAccount: item.bankTrans.data.TACCTNO
                        }
                    }
                })
                return res.ok({
                    data: data,
                    total: total
                })
            } catch (e) {
                res.serverError();
            }
        }

    },

};

