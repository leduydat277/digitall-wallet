/**
 * ReportBankAccountController
 *
 * @description :: Server-side logic for managing reports
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const moment = require('moment')

module.exports = {

    /**
     * @author Dev03 init function( 24/10/2019)
     * @editor Dev02 edit 20/12/2019
     */
    reportBankAccount: async (req, res) => {
        try {
            let dataReq = validateData.validateFilterRequest("BANK_ACCOUNT_REPORT",req);
            let { accountName, accountNo, client, start, limit, status, state, fromDate, toDate, phone } = dataReq;
            let result = []

            let skip = start || 0;
            let db = BankAccount.getDatastore().manager;
            let collection = db.collection(BankAccount.tableName);
            let options = {}
            if (accountName) options.accountName = { $regex: new RegExp(accountName, 'i') }
            if (accountNo) options.accountNo = { $regex: new RegExp(crypto.encrypt(accountNo), 'i') }
            if (client) options.client = client
            if (status) options.status = status
            if (state) options.state = state

            if (fromDate) {
                options.createdAt = {
                    "$gte": new Date(moment(fromDate).startOf('day').format()),
                    "$lte": toDate ? new Date(moment(toDate).endOf('day').format()) : new Date(moment(new Date()).endOf('day').format())
                }
            }

            if (phone) {
                let pocket = await Pocket.find({ phone })
                if (pocket.length == 0) return res.notFound()
                let userId = []
                pocket.map(i => userId.push(i.user))
                options.user = { $in: userId }
            }

            let count = await collection.countDocuments(options)
            let bankAccounts = await collection.find(options).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
            for (let item of bankAccounts) {
                item.id = item._id.toString()
                delete item._id
            }
            if (count > 0) {
                let userId = [], bankId = []
                bankAccounts.forEach(item => {
                    if (item.user) userId.push(item.user)
                    if (item.refBank) bankId.push(item.refBank)
                })

                let pockets = await Pocket.find({ user: userId });
                let banks = await Bank.find({ id: bankId })

                bankAccounts.forEach(item => {
                    item.accountNumber = crypto.decrypt(item.accountNo)
                    item.pocket = pockets.find(poc => { return _.includes(poc.user, item.user) })
                    item.bankName = banks.find(bank => { return _.includes(item.refBank, bank.id) })
                })

                bankAccounts.forEach(bank => {
                    if(bank.pocket) bank.pocket.balance = Number(bank.pocket.balance.toString());
                    let obj = {
                        pocket: bank.pocket ? bank.pocket : {},
                        accountName: bank.accountName,
                        accountNumber: bank.accountNumber,
                        createdAt: bank.createdAt,
                        bankName: bank.bankName.bankName,
                        status: bank.status,
                        statusChangedBy: bank.statusChangedBy,
                        state: bank.state,
                        linkedDate: bank.linkedDate
                    }
                    result.push(obj)
                })
            }
            return res.ok({ data: result, count })
        } catch (err) {
            return res.serverError();

        }
    },

    
    exportReportBankAccount: async (req, res) => {
        try {
            let dataReq = validateData.validateFilterRequest("BANK_ACCOUNT_REPORT",req);
            let { accountName, accountNo, client, start, limit, status, state, fromDate, toDate } = dataReq
            let result = []

            let skip = start || 0;
            let options = {
                where: {
                    accountName: accountName ? accountName : '',
                    accountNo: accountNo ? crypto.encrypt(accountNo) : '',
                    client: client ? client : '',
                    status: status ? status : '',
                    state: state ? state : ''
                }
            }

            if (fromDate && toDate) {
                options.where.createdAt = {
                    ">=": new Date(moment(fromDate).startOf('day').format()),
                    "<=": toDate ? new Date(moment(toDate).endOf('day').format()) : new Date(moment(new Date()).endOf('day').format())
                }
            }

            Object.keys(options.where).forEach(key => { (!options.where[key] && options.where[key] === '') && delete options.where[key] });

            let count = await BankAccount.count(options)
            options.skip = skip
            // options.limit = limit
            let bankAccounts = await BankAccount.find(options);
            if (count > 0) {
                let userId = [], bankId = []
                bankAccounts.forEach(item => {
                    if (item.user) userId.push(item.user)
                    if (item.refBank) bankId.push(item.refBank)
                })

                let pockets = await Pocket.find({ user: userId });
                let banks = await Bank.find({ id: bankId })

                bankAccounts.forEach(item => {
                    item.accountNumber = crypto.decrypt(item.accountNo)
                    item.pocket = pockets.find(poc => { return _.includes(poc.user, item.user) })
                    item.bankName = banks.find(bank => { return _.includes(item.refBank, bank.id) })
                })

                bankAccounts.forEach(bank => {
                    if(bank.pocket) bank.pocket.balance = Number(bank.pocket.balance.toString());
                    let obj = {
                        pocket: bank.pocket ? bank.pocket : {},
                        accountName: bank.accountName,
                        accountNumber: bank.accountNumber,
                        createdAt: bank.createdAt ? moment(bank.createdAt).format("YYYY-MM-DD HH:mm:ss") : '',
                        bankName: bank.bankName.bankName,
                        status: bank.status,
                        statusChangedBy: bank.statusChangedBy,
                        linkedDate: bank.linkedDate ? moment(bank.linkedDate).format("YYYY-MM-DD HH:mm:ss") : ''
                    }
                    result.push(obj)
                })
            }

            let dt = await exportFile.genFile({ dt: result }, constant.REPORT_TEMP.BANK_ACCOUNT, constant.REPORT_NAME.BANK_ACCOUNT);
            return res.ok(dt)
        } catch (err) {
            return res.serverError();

        }
    }


};

