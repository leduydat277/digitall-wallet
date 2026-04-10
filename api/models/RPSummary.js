/**
 * RPSummary.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */
const moment = require('moment');
const ObjectId = require('mongodb').ObjectId;

module.exports = {

  attributes: {
    name: { type: 'string' },
    type: { type: 'string' },
    reportDate: { type: 'ref', columnType: 'datetime' },
    date: {type: 'string'},
    owner: { type: 'string', defaultsTo: 'cbm' },
    opening: { type: 'json' },
    current: { type: 'json' },
    closing: { type: 'json' }
  },

  cronjobTransactionSummaryImpl: async (meta) => {
    let {eventId, currentDate} = meta;
    let dateFactor = 1;

    try{
      if(currentDate){
        try{
          dateFactor = moment().diff(moment(currentDate), "days") + 1;
        }catch (e) {
        }
      }

      let startTime = moment().subtract(dateFactor, 'day').startOf('date');
      let endTime = moment().subtract(dateFactor, 'day').endOf('date');

      //load and category services
      let allServices = await Service.getDatastore().manager.collection(Service.tableName).find().toArray();
      let categorizedServices = {};
      allServices.forEach(s => {
   
        categorizedServices[s._id.toString()] = s;
      });

      console.log('RPSummary', 'cronjobTransactionSummary', '000', 'startTime: ' + startTime.toISOString(), 'endTime: ' + endTime.toISOString(), new Date().toISOString());
      //remove all report in that day
      await RPSummary.getDatastore().manager.collection('rpsummary').remove({ type: 'transaction', reportDate: startTime.toDate() });

      console.log('RPSummary', 'cronjobTransactionSummary', '111', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
      let openingReport = null, currentReport = null, closingReport = null;

      //query report startTime - 1, previous day
      let lastReport = await RPSummary.getDatastore().manager.collection('rpsummary').findOne({ type: 'transaction', reportDate: moment().subtract(dateFactor + 1, 'days').startOf('date').toDate() });
      console.log('RPSummary', 'cronjobTransactionSummary', '222', 'startTime: ' + startTime.toISOString(), new Date().toISOString(), moment().subtract(dateFactor + 1, 'days').startOf('date').toDate());
      if (!lastReport) {
        console.log('RPSummary', 'cronjobTransactionSummary', '333', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
        openingReport = await categoryCustomerTxtImpl(null, startTime, categorizedServices);
      } else {
        console.log('RPSummary', 'cronjobTransactionSummary', '444', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
        openingReport = lastReport.closing;
      }

      currentReport = await categoryCustomerTxtImpl(startTime, endTime, categorizedServices);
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
      console.log('RPSummary', 'cronjobTransactionSummary', '666', new Date().toISOString());
      await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({_id: ObjectId(eventId)}, {$set: {status: 'done', finishedAt: new Date()}});
    }catch (e) {
      sails.log(e);
      await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({_id: ObjectId(eventId)}, {$set: {status: 'failed', errorMsg: e.message, finishedAt: new Date()}});
    }
  },

  cronjobBankFloatSummaryImpl: async (meta) => {
    let {eventId, currentDate} = meta;
    let dateFactor = 1;

    try{
      if(currentDate){
        try{
          dateFactor = moment().diff(moment(currentDate), "days") + 1;
        }catch (e) {
        }
      }

      let startTime = moment().subtract(dateFactor, 'day').startOf('date');
      let endTime = moment().subtract(dateFactor, 'day').endOf('date');

      console.log('RPSummary', 'summaryBankFloatImpl', '000', 'startTime: ' + startTime.toISOString(), 'endTime: ' + endTime.toISOString(), new Date().toISOString());
      //remove all report in that day
      await RPSummary.getDatastore().manager.collection('rpsummary').remove({ type: 'bankFloat', reportDate: startTime.toDate() });
      console.log('RPSummary', 'summaryBankFloatImpl', '111', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
      let openingReport = null, currentReport = null, closingReport = null;

      //query report startTime - 1, previous day
      let lastReport = await RPSummary.getDatastore().manager.collection('rpsummary').findOne({ type: 'bankFloat', reportDate: moment().subtract(dateFactor + 1, 'days').startOf('date').toDate() });
      console.log('RPSummary', 'summaryBankFloatImpl', '222', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
      if (!lastReport) {
        console.log('RPSummary', 'summaryBankFloatImpl', '333', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
        openingReport = await summaryBankFloatImpl(null, startTime);
      } else {
        console.log('RPSummary', 'summaryBankFloatImpl', '444', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
        openingReport = lastReport.closing;
      }

      currentReport = await summaryBankFloatImpl(startTime, endTime);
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
      console.log('RPSummary', 'summaryBankFloatImpl', '666', new Date().toISOString());
      await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({_id: ObjectId(eventId)}, {$set: {status: 'done', finishedAt: new Date()}});
    }catch (e) {
      sails.log(e);
      await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({_id: ObjectId(eventId)}, {$set: {status: 'failed', errorMsg: e.message, finishedAt: new Date()}});
    }
  },

  /**
   * version 1.0.0 batch mng
   * @param meta
   */
  jobTransactionSummary: async (meta) => {
    let {currentDate} = meta;
    let dateFactor = 1;

    try{
      if(currentDate){
        try{
          dateFactor = moment().diff(moment(currentDate), "days") + 1;
        }catch (e) {
        }
      }

      let startTime = moment().subtract(dateFactor, 'day').startOf('date');
      let endTime = moment().subtract(dateFactor, 'day').endOf('date');

      //load and category services
      let allServices = await Service.getDatastore().manager.collection(Service.tableName).find().toArray();
      let categorizedServices = {};
      allServices.forEach(s => {

        categorizedServices[s._id.toString()] = s;
      });

      console.log('RPSummary', 'cronjobTransactionSummary', '000', 'startTime: ' + startTime.toISOString(), 'endTime: ' + endTime.toISOString(), new Date().toISOString());
      //remove all report in that day
      await RPSummary.getDatastore().manager.collection('rpsummary').remove({ type: 'transaction', reportDate: startTime.toDate() });

      console.log('RPSummary', 'cronjobTransactionSummary', '111', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
      let openingReport = null, currentReport = null, closingReport = null;

      //query report startTime - 1, previous day
      let lastReport = await RPSummary.getDatastore().manager.collection('rpsummary').findOne({ type: 'transaction', reportDate: moment().subtract(dateFactor + 1, 'days').startOf('date').toDate() });
      console.log('RPSummary', 'cronjobTransactionSummary', '222', 'startTime: ' + startTime.toISOString(), new Date().toISOString(), moment().subtract(dateFactor + 1, 'days').startOf('date').toDate());
      if (!lastReport) {
        console.log('RPSummary', 'cronjobTransactionSummary', '333', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
        openingReport = await categoryCustomerTxtImpl(null, startTime, categorizedServices);
      } else {
        console.log('RPSummary', 'cronjobTransactionSummary', '444', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
        openingReport = lastReport.closing;
      }

      currentReport = await categoryCustomerTxtImpl(startTime, endTime, categorizedServices);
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
      console.log('RPSummary', 'cronjobTransactionSummary', '666', new Date().toISOString());
    }catch (e) {
      sails.log(e);
    }
  },

  /**
   * version 1.0.0 batch mng
   * @param meta
   */
  jobBankFloatSummary: async (meta) => {
    let {currentDate} = meta;
    let dateFactor = 1;

    try{
      if(currentDate){
        try{
          dateFactor = moment().diff(moment(currentDate), "days") + 1;
        }catch (e) {
        }
      }

      let startTime = moment().subtract(dateFactor, 'day').startOf('date');
      let endTime = moment().subtract(dateFactor, 'day').endOf('date');

      console.log('RPSummary', 'summaryBankFloatImpl', '000', 'startTime: ' + startTime.toISOString(), 'endTime: ' + endTime.toISOString(), new Date().toISOString());
      //remove all report in that day
      await RPSummary.getDatastore().manager.collection('rpsummary').remove({ type: 'bankFloat', reportDate: startTime.toDate() });
      console.log('RPSummary', 'summaryBankFloatImpl', '111', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
      let openingReport = null, currentReport = null, closingReport = null;

      //query report startTime - 1, previous day
      let lastReport = await RPSummary.getDatastore().manager.collection('rpsummary').findOne({ type: 'bankFloat', reportDate: moment().subtract(dateFactor + 1, 'days').startOf('date').toDate() });
      console.log('RPSummary', 'summaryBankFloatImpl', '222', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
      if (!lastReport) {
        console.log('RPSummary', 'summaryBankFloatImpl', '333', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
        openingReport = await summaryBankFloatImpl(null, startTime);
      } else {
        console.log('RPSummary', 'summaryBankFloatImpl', '444', 'startTime: ' + startTime.toISOString(), new Date().toISOString());
        openingReport = lastReport.closing;
      }

      currentReport = await summaryBankFloatImpl(startTime, endTime);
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
      console.log('RPSummary', 'summaryBankFloatImpl', '666', new Date().toISOString());
    }catch (e) {
      sails.log(e);
    }
  },

};

let getCustomerByServiceCategory = function (txt, category) {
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
};

let categoryCustomerTxtImpl = async function (startTime, endTime, categorizedServices) {

  let start = 0, fetch = 0;
  let txtSummary = {
    P2B: { cus: 0, tr: 0, amt: 0 }, P2B_BILL: { cus: 0, tr: 0, amt: 0 }, P2B_TAX: { cus: 0, tr: 0, amt: 0 },
    B2B: { cus: 0, tr: 0, amt: 0 }, B2B_BILL: { cus: 0, tr: 0, amt: 0 }, B2B_TAX: { cus: 0, tr: 0, amt: 0 },
    B2P: { cus: 0, tr: 0, amt: 0 }, B2P_BILL: { cus: 0, tr: 0, amt: 0 }, B2P_TAX: { cus: 0, tr: 0, amt: 0 },
    P2G: { cus: 0, tr: 0, amt: 0 }, P2G_BILL: { cus: 0, tr: 0, amt: 0 }, P2G_TAX: { cus: 0, tr: 0, amt: 0 },
    G2P: { cus: 0, tr: 0, amt: 0 }, G2P_BILL: { cus: 0, tr: 0, amt: 0 }, G2P_TAX: { cus: 0, tr: 0, amt: 0 },
    P2P: { cus: 0, tr: 0, amt: 0 }, P2P_BILL: { cus: 0, tr: 0, amt: 0 }, P2P_TAX: { cus: 0, tr: 0, amt: 0 },
    REGISTER: { cus: 0, tr: 0, amt: 0 },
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
    P2P: [], P2P_BILL: [], P2P_TAX: [],
    REGISTER: [], UNREGISTER: [],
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

        let customer = getCustomerByServiceCategory(txt, 'REGISTER');
        if (userSummary.REGISTER.indexOf(customer) == -1) {
          txtSummary.REGISTER.cus += 1;
          userSummary.REGISTER.push(customer)
        }
      } else if ((txt.sender.client == 'agent' && txt.receiver.client != 'customer' && txt.receiver.client != 'biller') || (txt.sender.client != 'officer' && txt.sender.client != 'customer' && txt.receiver.client == 'agent')) {
        txtSummary.UNREGISTER.amt += txt.origAmount;
        txtSummary.UNREGISTER.tr += 1;

        let customer = getCustomerByServiceCategory(txt, 'UNREGISTER');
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
        txtSummary[serviceCategory].amt += txt.origAmount;
        txtSummary[serviceCategory].tr += 1;

        let customer = getCustomerByServiceCategory(txt, serviceCategory);
        if (customer && userSummary[serviceCategory].indexOf(customer) == -1) {
          txtSummary[serviceCategory].cus += 1;
          userSummary[serviceCategory].push(customer);
        }

        if (categorizedServices[txt.service].action == Service.ACTIONS.REQBILLER) {
          let subCategory = serviceCategory + (categorizedServices[txt.service].code.includes('TAXPAYERID') ? '_TAX' : '_BILL');
          txtSummary[subCategory].amt += txt.origAmount;
          txtSummary[subCategory].tr += 1;
          if (customer && userSummary[subCategory].indexOf(customer) == -1) {
            txtSummary[subCategory].cus += 1;
            userSummary[subCategory].push(customer);
          }
        }
      }


    })
  } while (fetch != 0);

  return txtSummary;
};

let summaryBankFloatImpl = async function (startTime, endTime) {
  let bankFloat = {amt: 0, tr: 0};
  let txtCount = [];

  let glcode = 'A100000201';
  let query = {$or: [{debit: glcode}, {credit: glcode}], createdAt: {}};
  if (startTime) query.createdAt['$gte'] = startTime.toDate();
  if (endTime) query.createdAt['$lt'] = endTime.toDate();

  let balanceSummary = await JournalEntryNew.getDatastore().manager.collection(JournalEntryNew.tableName).aggregate(
      [
        {$match: query},
        {
          $group: {
            _id: {
              transRefId: '$transRefId', debit: "$debit", date: {$dateToString: {format: "%Y-%m-%d", date: "$createdAt"}}, credit: "$credit", currency: '$currency'
            },
            amount: {$sum: "$amount"},
            count: {$sum: 1}
          }
        }
      ], mongoConnector.aggregateOpts
  ).toArray();

  balanceSummary.forEach(group => {
    if (group._id.debit == glcode) {
      bankFloat.amt -= group.amount;
    }

    if (group._id.credit == glcode) {
      bankFloat.amt += group.amount;
    }

    if(txtCount.indexOf(group._id.transRefId) == -1){
      txtCount.push(group._id.transRefId);
    }
  });

  bankFloat.tr = txtCount.length;
  return bankFloat;
};

