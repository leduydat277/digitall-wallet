/**
 * RPSummaryController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */
const moment = require('moment')

let self = module.exports = {

    initRPSummary: async (req, res) => {
        try {
            let { startDate, endDate } = req.body;
            if (!startDate || !endDate) {
                return false;
            }
            let dateFactor = moment(endDate).diff(moment(startDate), 'days');

            do {
                await self.cronjobTransactionSummary(dateFactor, endDate);
                await self.cronjobBankFloatSummary(dateFactor, endDate);
                dateFactor -= 1
            } while (dateFactor > 0)
            return true;
        } catch (err) {
            log.logFile('RPSummaryController', 'initRPSummary', err.stack);
            return res.serverError();
        }
    },

    cronjobTransactionSummary: async (dateFactor, endDate) => {
        dateFactor = dateFactor || 1;//should be 1
        endDate = endDate || new Date();
        let startTime = moment(endDate).subtract(dateFactor, 'day').startOf('date');
        let endTime = moment(endDate).subtract(dateFactor, 'day').endOf('date');
        let currentData = await RPSummary.getDatastore().manager.collection('rpsummary').findOne({ type: 'transaction', date: moment().subtract(dateFactor, 'days').startOf('date').format('YYYY-MM-DD') });
        if (currentData) {
            console.log('RPSummary', 'cronjobTransactionSummary', dateFactor, 'startTime: ' + startTime.toISOString(), new Date().toISOString());
            return;
        }
        //load and category services
        let allServices = await Service.getDatastore().manager.collection(Service.tableName).find().toArray();
        let categorizedServices = {};
        allServices.forEach(s => {
            categorizedServices[s._id.toString()] = s;
        });

        console.log('RPSummary', 'cronjobTransactionSummary', '000', 'startTime: ' + startTime.toISOString(), 'endTime: ' + endTime.toISOString(), new Date().toISOString());
        //remove all report in that day
        await RPSummary.getDatastore().manager.collection('rpsummary').remove({ type: 'transaction', date: startTime.format('YYYY-MM-DD') });
        console.log('RPSummary', 'cronjobTransactionSummary', '111', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
        let openingReport = null, currentReport = null, closingReport = null;

        //query report startTime - 1, previous day
        let lastReport = await RPSummary.getDatastore().manager.collection('rpsummary').findOne({ type: 'transaction', date: moment().subtract(dateFactor + 1, 'days').startOf('date').format('YYYY-MM-DD') });
        console.log('RPSummary', 'cronjobTransactionSummary', '222', 'startTime: ' + startTime.toISOString(), new Date().toISOString(), moment().subtract(dateFactor + 1, 'days').startOf('date').format('YYYY-MM-DD'));
        if (!lastReport) {
            console.log('RPSummary', 'cronjobTransactionSummary', '333', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
            openingReport = await self.categoryCustomerTxtImpl(null, startTime, categorizedServices);
        } else {
            console.log('RPSummary', 'cronjobTransactionSummary', '444', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
            openingReport = lastReport.closing;
        }

        currentReport = await self.categoryCustomerTxtImpl(startTime, endTime, categorizedServices);
        console.log('RPSummary', 'cronjobTransactionSummary', '555', 'startTime: ' + startTime.toISOString(), new Date().toISOString());

        //calculate closing
        closingReport = {};
        Object.keys(currentReport).forEach(key => {
            closingReport[key] = {};
            openingReport[key] = openingReport[key] || { cus: 0, tr: 0, amt: 0 };
            currentReport[key] = currentReport[key] || { cus: 0, tr: 0, amt: 0 };

            closingReport[key].cus = openingReport[key].cus + currentReport[key].cus;
            closingReport[key].tr = openingReport[key].tr + currentReport[key].tr;
            closingReport[key].amt = openingReport[key].amt + currentReport[key].amt;
        });
        Object.keys(openingReport).forEach(key => {
            closingReport[key] = closingReport[key] || openingReport[key];
            currentReport[key] = currentReport[key] || { cus: 0, tr: 0, amt: 0 };
        })



        let reportObject = {
            name: 'CBM Transaction summary ' + startTime.format('YYYY-MM-DD'),
            type: 'transaction',
            reportDate: startTime.toDate(),
            date: startTime.format('YYYY-MM-DD'),
            owner: 'cbm',
            opening: openingReport,
            current: currentReport,
            closing: closingReport,
            createdAt: new Date(),
            updatedAt: new Date()
        };

        await RPSummary.getDatastore().manager.collection(RPSummary.tableName).insertOne(reportObject);
        console.log('RPSummary', 'cronjobTransactionSummary', '666', new Date().toISOString())
    },

    cronjobBankFloatSummary: async (dateFactor, endDate) => {
        dateFactor = dateFactor || 1; //should be 1 - previous day
        endDate = endDate || new Date();
        let startTime = moment(endDate).subtract(dateFactor, 'day').startOf('date');
        let endTime = moment(endDate).subtract(dateFactor, 'day').endOf('date');
        let currentData = await RPSummary.getDatastore().manager.collection('rpsummary').findOne({ type: 'bankFloat', date: moment().subtract(dateFactor, 'days').startOf('date').format('YYYY-MM-DD') });
        if (currentData) {
            console.log('RPSummary', 'cronjobTransactionSummary-Exits', dateFactor, 'startTime: ' + startTime.toISOString(), new Date().toISOString());
            return;
        }
        console.log('RPSummary', 'summaryBankFloatImpl', '000', 'startTime: ' + startTime.toISOString(), 'endTime: ' + endTime.toISOString(), new Date().toISOString());
        //remove all report in that day
        await RPSummary.getDatastore().manager.collection('rpsummary').remove({ type: 'bankFloat', date: startTime.format('YYYY-MM-DD') });
        console.log('RPSummary', 'summaryBankFloatImpl', '111', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
        let openingReport = null, currentReport = null, closingReport = null;

        //query report startTime - 1, previous day
        let lastReport = await RPSummary.getDatastore().manager.collection('rpsummary').findOne({ type: 'bankFloat', date: moment().subtract(dateFactor + 1, 'days').startOf('date').format('YYYY-MM-DD') });
        console.log('RPSummary', 'summaryBankFloatImpl', '222', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
        if (!lastReport) {
            console.log('RPSummary', 'summaryBankFloatImpl', '333', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
            openingReport = await self.summaryBankFloatImpl(null, startTime);
        } else {
            console.log('RPSummary', 'summaryBankFloatImpl', '444', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
            openingReport = lastReport.closing;
        }

        currentReport = await self.summaryBankFloatImpl(startTime, endTime);
        console.log('RPSummary', 'summaryBankFloatImpl', '555', 'startTime: ' + startTime.toISOString(), new Date().toISOString());

        //calculate closing
        closingReport = { tr: openingReport.tr + currentReport.tr, amt: openingReport.amt + currentReport.amt };

        let reportObject = {
            name: 'CBM Bank Float summary ' + startTime.format('YYYY-MM-DD'),
            type: 'bankFloat',
            reportDate: startTime.toDate(),
            date: startTime.format('YYYY-MM-DD'),
            owner: 'cbm',
            opening: openingReport,
            current: currentReport,
            closing: closingReport,
            createdAt: new Date(),
            updatedAt: new Date()
        };

        await RPSummary.getDatastore().manager.collection(RPSummary.tableName).insertOne(reportObject);
        console.log('RPSummary', 'summaryBankFloatImpl', '666', new Date().toISOString())
    },



    getCustomerByServiceCategory: async function (txt, category) {
        switch (category) {
            case 'REGISTER':
                return txt.sender.client == 'customer' ? txt.sender.phone : txt.receiver.phone;
            case 'UNREGISTER':
                return txt.sender.client == 'agent' ? (txt.beneficiary.phone || txt.refFields.CARDNUMBER || txt.refFields.MOBILENUMBER || txt.refFields.REGISTEREDMOBILENO || txt.refFields.USERIDEND || txt.refFields.CONTRACTID) : (txt.depositor.phone);
            case 'P2B':
                return txt.sender.client == 'customer' ? txt.sender.phone : (txt.beneficiary.phone || txt.refFields.CARDNUMBER || txt.refFields.MOBILENUMBER || txt.refFields.REGISTEREDMOBILENO || txt.refFields.USERIDEND || txt.refFields.CONTRACTID || txt.refFields.CUSTOMERPHONE);
            case 'B2B':
                return null;
            case 'B2P':
                return txt.receiver.phone;
            case 'P2G':
                return txt.sender.client == 'customer' ? txt.sender.phone : (txt.beneficiary.phone || txt.refFields.PHONENO);
            case 'G2P':
                return null;
            case 'P2P':
                return txt.sender.client == 'customer' ? txt.sender.phone : (txt.receiver.client == 'customer' ? txt.receiver.phone : txt.beneficiary.phone);
            default:
                return null;
        }
    },

    categoryCustomerTxtImpl: async function (startTime, endTime, categorizedServices) {

        let start = 0, fetch = 0;
        let txtSummary = {
            P2B: { cus: 0, tr: 0, amt: 0 }, P2B_BILL: { cus: 0, tr: 0, amt: 0 }, P2B_TAX: { cus: 0, tr: 0, amt: 0 },
            B2B: { cus: 0, tr: 0, amt: 0 }, B2B_BILL: { cus: 0, tr: 0, amt: 0 }, B2B_TAX: { cus: 0, tr: 0, amt: 0 },
            B2P: { cus: 0, tr: 0, amt: 0 }, B2P_BILL: { cus: 0, tr: 0, amt: 0 }, B2P_TAX: { cus: 0, tr: 0, amt: 0 },
            P2G: { cus: 0, tr: 0, amt: 0 }, P2G_BILL: { cus: 0, tr: 0, amt: 0 }, P2G_TAX: { cus: 0, tr: 0, amt: 0 },
            G2P: { cus: 0, tr: 0, amt: 0 }, G2P_BILL: { cus: 0, tr: 0, amt: 0 }, G2P_TAX: { cus: 0, tr: 0, amt: 0 },
            P2P: { cus: 0, tr: 0, amt: 0 }, P2P_BILL: { cus: 0, tr: 0, amt: 0 }, P2P_TAX: { cus: 0, tr: 0, amt: 0 },
            G2G: { cus: 0, tr: 0, amt: 0 },
            REGISTER: { cus: 0, tr: 0, amt: 0 }, REGISTER_BILL: { cus: 0, tr: 0, amt: 0 },
            UNREGISTER: { cus: 0, tr: 0, amt: 0 },
            CASHIN: { cus: 0, tr: 0, amt: 0 },
            CASHOUT: { cus: 0, tr: 0, amt: 0 },
        };

        let userSummary = {
            P2B: [], P2B_BILL: [], P2B_TAX: [],
            B2B: [], B2B_BILL: [], B2B_TAX: [],
            B2P: [], B2P_BILL: [], B2P_TAX: [],
            P2G: [], P2G_BILL: [], P2G_TAX: [],
            G2P: [], G2P_BILL: [], G2P_TAX: [],
            P2P: [], P2P_BILL: [], P2P_TAX: [], G2G: [],
            REGISTER: [], UNREGISTER: [], REGISTER_BILL: [],
            CASHIN: [], CASHOUT: []
        };

        let query = { createdAt: {} };
        if (startTime) query.createdAt['$gt'] = startTime.toDate();
        if (endTime) query.createdAt['$lte'] = endTime.toDate();

        do {
            let transactions = await Transaction.getDatastore().manager.collection('transaction').find(query, { _id: 1, code: 1, 'service': 1, 'name': 1, 'transRefId': 1, 'origAmount': 1, 'amount': 1, 'status': 1, 'transType': 1, 'sender': 1, 'receiver': 1, 'beneficiary': 1, 'depositor': 1, 'message': 1, refFields: 1 }).skip(start).limit(1000).toArray();
            fetch = transactions.length;
            start += transactions.length;

            transactions.forEach(txt => {
                if ((txt.sender.client == 'customer' || txt.receiver.client == 'customer')) { // all transaction bill payment/topup/move money/transfer
                    txtSummary.REGISTER.amt += txt.origAmount;
                    txtSummary.REGISTER.tr += 1;

                    let customer = self.getCustomerByServiceCategory(txt, 'REGISTER');
                    if (userSummary.REGISTER.indexOf(customer) == -1) {
                        txtSummary.REGISTER.cus += 1;
                        userSummary.REGISTER.push(customer)
                    }
                } else if ((txt.sender.client == 'agent' && txt.receiver.client != 'customer' && txt.receiver.client != 'biller') || (txt.sender.client != 'officer' && txt.sender.client != 'customer' && txt.receiver.client == 'agent')) {
                    txtSummary.UNREGISTER.amt += txt.origAmount;
                    txtSummary.UNREGISTER.tr += 1;

                    let customer = self.getCustomerByServiceCategory(txt, 'UNREGISTER');
                    if (customer && userSummary.UNREGISTER.indexOf(customer) == -1) {
                        txtSummary.UNREGISTER.cus += 1;
                        userSummary.UNREGISTER.push(customer)
                    }
                }

                if (txt.receiver.name == 'MOVEMONEYBANKTOWALLET') { // all transaction bill payment/topup/move money/transfer
                    txtSummary.CASHIN.amt += txt.origAmount;
                    txtSummary.CASHIN.tr += 1;
                } else if (txt.receiver.name == 'MOVEMONEYWALLETTOBANK') {
                    txtSummary.CASHOUT.amt += txt.origAmount;
                    txtSummary.CASHOUT.tr += 1;
                }

                let serviceCategory = categorizedServices[txt.service].category;
                if (serviceCategory) {
                    txtSummary[serviceCategory] = txtSummary[serviceCategory] || { cus: 0, tr: 0, amt: 0 };
                    txtSummary[serviceCategory].amt += txt.origAmount;
                    txtSummary[serviceCategory].tr += 1;
                    userSummary[serviceCategory] = userSummary[serviceCategory] || [];
                    let customer = self.getCustomerByServiceCategory(txt, serviceCategory);
                    if (customer && userSummary[serviceCategory].indexOf(customer) == -1) {
                        if (!txtSummary[serviceCategory]) {
                            console.log('serviceCategory', serviceCategory)
                        }
                        txtSummary[serviceCategory].cus += 1;
                        userSummary[serviceCategory].push(customer);
                    }

                    if (categorizedServices[txt.service].action == Service.ACTIONS.REQBILLER) {
                        let subCategory = serviceCategory + (categorizedServices[txt.service].code.includes('TAXPAYERID') ? '_TAX' : '_BILL');
                        txtSummary[subCategory] = txtSummary[subCategory] || { cus: 0, tr: 0, amt: 0 };
                        txtSummary[subCategory].amt += txt.origAmount;
                        txtSummary[subCategory].tr += 1;
                        userSummary[subCategory] = userSummary[subCategory] || [];
                        if (customer && userSummary[subCategory].indexOf(customer) == -1) {
                            txtSummary[subCategory].cus += 1;
                            userSummary[subCategory].push(customer);
                        }
                    }
                }



            })
        } while (fetch != 0);

        return txtSummary;
    },

    summaryBankFloatImpl: async function (startTime, endTime) {
        let start = 0, fetch = 0;
        let bankFloat = {
            tr: 0, amt: 0
        };

        let query = { createdAt: {}, refGLs: { $all: ['A100000201'] } };
        // let query = {createdAt: {}};
        if (startTime) query.createdAt['$gt'] = startTime.toDate();
        if (endTime) query.createdAt['$lte'] = endTime.toDate();

        do {
            let journalEntries = await JournalEntry.getDatastore().manager.collection(JournalEntry.tableName).find(query, { _id: 1, glSteps: 1 }).skip(start).limit(1000).toArray();
            fetch = journalEntries.length;
            start += journalEntries.length;
            bankFloat.tr += journalEntries.length;

            journalEntries.forEach(e => {
                e.glSteps.forEach(step => {
                    if (step.credit.target == 'A100000201') {
                        bankFloat.amt += step.amount
                    }
                    if (step.debit.target == 'A100000201') {
                        bankFloat.amt -= step.amount
                    }
                })
            });
        } while (fetch != 0);

        return bankFloat;
    }


}

