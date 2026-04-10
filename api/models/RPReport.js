/**
 * RPReport.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

const moment = require('moment');

module.exports = {

  REPORT_TYPE: {
    TXT_DAILY: 'dailyTransaction',
    TXT_MONTHLY: 'monthlyTransaction',
    PARTNER_MONTHLY: 'monthlyPartner',
    BANKFLOAT_MONTHLY: 'monthlyBankFloat',
    MPTXT_MONTHLY: 'monthlyMobilePayTransaction',
    GL: 'gl'
  },

  REPORT_TEMPLATE: {
    dailyTransaction: 'CBM-with-summary-dd-txt',
    monthlyTransaction: 'CBM-with-summary-mm-txt',
    //monthlyPartner: 'monthlyPartner.xlsx',
    monthlyBankFloat: 'Mobile-Pay-Monthly-bankfloat',
    monthlyMobilePayTransaction: 'Mobile-Pay-Monthly-txt',
  },
  REPORT_NAME: {
    dailyTransaction: 'dailyTransaction',
    monthlyTransaction: 'monthlyTransaction',
    monthlyPartner: 'monthlyPartner',
    monthlyBankFloat: 'monthlyBankFloat',
    monthlyMobilePayTransaction: 'monthlyMobilePayTransaction',
    GL: 'gl'
  },

  attributes: {
    name: { type: 'string', required: true }, // name of report, user key in
    type: { type: 'string', required: true }, // type of report, refer REPORT_TYPE
    status: { type: 'string', isIn: ['inProgress', 'uploading', 'idle', 'done', 'failed'], defaultsTo: 'inProgress' },
    startDate: { type: 'ref', columnType: 'datetime' },
    endDate: { type: 'ref', columnType: 'datetime' },
    reportUrl: { type: 'string', allowNull: true }, // report url to download will be return after finishing upload report to cloud
    metadata: { type: 'string', allowNull: true }, // report data, used to retry upload if uploading report failed before
    template: { type: 'string', required: true }, // template name of report
    errorMsg: { type: 'string', defaultsTo: '' }, // if making report failed, store reason of failure
    createdBy: { type: 'json' }, // user create report,
    owner: { type: 'string', defaultsTo: 'cbm' }, // owner of report, who provide report template
  },

  dailyTransaction: async (startDate, endDate) => {
    console.log('000 categorize service: ', startDate, endDate, new Date().toISOString());
    //load and category services
    let allServices = await Service.getDatastore().manager.collection(Service.tableName).find({}, { _id: 1, category: 1 }).toArray();
    let categorizedServices = {};
    allServices.forEach(s => {
      categorizedServices[s._id.toString()] = s;
    });

    let txtSummary = {
      P2B: [], B2B: [], B2P: [], P2G: [], G2P: [], P2P: [], date: moment().format('YYYY-MM-DD')
    };
    console.log('111 find all bank transaction trail', new Date().toISOString());

    let start = 0, fetch = 0;
    let query = {
      createdAt: {
        $gt: moment(startDate).startOf('date').toDate(),
        $lte: moment(endDate).endOf('date').toDate()
      }
    };

    //since bankTrans not logged in transaction, so need to query from transactionTrail
    let transTrails = {};
    do {
      let transactionTrails = await TransactionTrail.getDatastore().manager.collection(TransactionTrail.tableName).find(Object.assign({}, query, { "outputMessage.BANKTRANS": { $exists: true, $ne: null }, status: { $in: ["done", "reversed"] } }), { _id: 1, "outputMessage.BANKTRANS": 1 }).skip(start).limit(1000).toArray();
      transactionTrails.forEach(txt => {
        if (!txt.outputMessage.BANKTRANS) return;
        txt.outputMessage.BANKTRANS.data = JSON.parse(crypto.decrypt(txt.outputMessage.BANKTRANS.data));
        transTrails[txt._id.toString()] = txt;
      });

      fetch = transactionTrails.length || 0;
      console.log('test fetch: ', fetch);
      start += transactionTrails.length;
    } while (fetch > 0);

    console.log('222 find all bank transaction', Object.keys(transTrails).length, new Date().toISOString());
    start = 0;
    fetch = 0;
    do {
      let transactions = await Transaction.getDatastore().manager.collection(Transaction.tableName).find(query, { _id: 1, code: 1, 'service': 1, 'name': 1, 'transRefId': 1, 'origAmount': 1, 'amount': 1, 'sender': 1, 'receiver': 1, 'beneficiary': 1, 'depositor': 1, 'message': 1, 'refFields': 1 }).skip(start).limit(1000).toArray();
      for (let i = 0, len = transactions.length; i < len; i++) {
        let txt = transactions[i];

        let serviceCategory = categorizedServices[txt.service].category;
        if (serviceCategory) {
          let record = {
            sector: serviceCategory,
            transRefId: txt.transRefId,
            senderPhone: getSenderByServiceCategory(txt, serviceCategory, transTrails[txt.transRefId] || null).phone,
            senderName: getSenderByServiceCategory(txt, serviceCategory, transTrails[txt.transRefId] || null).name,
            receiverPhone: getReceiverByServiceCategory(txt, serviceCategory, transTrails[txt.transRefId] || null).phone,
            receiverName: getReceiverByServiceCategory(txt, serviceCategory, transTrails[txt.transRefId] || null).name,
            amount: txt.origAmount,
            message: txt.message,
            senderSourceOfFund: 'NA',
            senderRelationship: 'NA',
          };

          txtSummary[serviceCategory] = txtSummary[serviceCategory] || [];
          txtSummary[serviceCategory].push(record);
        }
      }

      start += transactions.length;
      fetch = transactions.length || 0;
    } while (fetch > 0);

    //fill default if a category has no transaction
    Object.keys(txtSummary).forEach(category => {
      if (category === 'date')
        return;
      if (txtSummary[category].length == 0)
        txtSummary[category].push({
          sector: category,
          transRefId: 'NA',
          senderPhone: 'NA',
          senderName: 'NA',
          receiverPhone: 'NA',
          receiverName: 'NA',
          amount: 'NA',
          message: 'NA',
          senderSourceOfFund: 'NA',
          senderRelationship: 'NA',
        })
    })

    console.log('333 finish', new Date().toISOString());
    return { report: txtSummary, isRetryable: false }
  },

  monthlyTransaction: async (startDate, endDate) => {
    console.log('000 monthlyTransaction', startDate, endDate, new Date().toISOString());

    let currentRecords = await RPSummary.getDatastore().manager.collection(RPSummary.tableName).find({ type: "transaction", date: { $gte: moment(startDate).startOf("date").format('YYYY-MM-DD'), $lte: moment(endDate).endOf("date").format('YYYY-MM-DD') } }).toArray();
    if (!currentRecords || !currentRecords.length)
      return null;
    currentRecords.sort((a, b) => a.date < b.date ? -1 : 1);
    let firstRecord = currentRecords[0];
    let opening = firstRecord.opening;

    let current = {}, lastRecordCheck = null;
    currentRecords.forEach(record => {
      let rCurrent = record.current;
      Object.keys(rCurrent).forEach(category => {
        current[category] = current[category] || { cus: 0, tr: 0, amt: 0 };
        current[category].cus += rCurrent[category].cus;
        current[category].tr += rCurrent[category].tr;
        current[category].amt += rCurrent[category].amt;
      });
      lastRecordCheck = record;
    });

    console.log('222 calculate closing', startDate, endDate, new Date().toISOString(), current);
    let closing = {};
    Object.keys(opening).forEach(category => {
      closing[category] = closing[category] || { cus: 0, tr: 0, amt: 0 };
      current[category] = current[category] || { cus: 0, tr: 0, amt: 0 };
      closing[category].cus = opening[category].cus + (current[category].cus || 0);
      closing[category].tr = opening[category].tr + (current[category].tr || 0);
      closing[category].amt = opening[category].amt + (current[category].amt || 0);
    });
    //check if closing missing data from current
    Object.keys(current).forEach(category => {
      if (!closing[category])
        closing[category] = current[category];
    });

    console.log('333 finish', new Date().toISOString());
    return { report: { opening, current, closing, date: moment().format('YYYY-MM-DD') }, isRetryable: true }
  },
  monthlyPartner: async (startDate, endDate) => {

  },
  monthlyBankFloat: async (startDate, endDate) => {
    console.log('000 monthlyBankFloat', startDate, endDate, new Date().toISOString());
 
    let currentRecords = await RPSummary.getDatastore().manager.collection(RPSummary.tableName).find({ type: "bankFloat", date: { $gte: moment(startDate).startOf("date").format('YYYY-MM-DD'), $lte: moment(endDate).startOf("date").format('YYYY-MM-DD') } }).toArray();
    if (!currentRecords || !currentRecords.length)
      return null;
    currentRecords.sort((a, b) => a.date < b.date ? -1 : 1);
    let firstRecord = currentRecords[0];
    let opening = firstRecord.opening;

    let current = {}, lastRecordCheck = null;
    currentRecords.forEach(record => {
      let rCurrent = record.current;
      Object.keys(rCurrent).forEach(key => {
        current[key] = current[key] || 0;
        current[key] += rCurrent[key];
      });
      lastRecordCheck = record;
    });

    console.log('222 calculate closing', startDate, endDate, new Date().toISOString());
    //calculate closing
    let closing = {};
    Object.keys(opening).forEach(key => {
      closing[key] = closing[key] || 0;
      current[key] = current[key] || 0;
      closing[key] = opening[key] + current[key];
      
    });
    console.log('333 finish', closing, (lastRecordCheck || {}).closing, new Date().toISOString());
    return { report: { opening, current, closing, date: moment().format('YYYY-MM-DD') }, isRetryable: true }
  },

  monthlyMobilePayTransaction: async (startDate, endDate) => {
    console.log('000 monthlyTransaction', startDate, endDate, new Date().toISOString());
   
    let currentRecords = await RPSummary.getDatastore().manager.collection(RPSummary.tableName).find({ type: "transaction", date: { $gte: moment(startDate).startOf("date").format('YYYY-MM-DD'), $lte: moment(endDate).endOf("date").format('YYYY-MM-DD') } }).toArray();

    if (!currentRecords || !currentRecords.length)
      return null;
    currentRecords.sort((a, b) => a.date < b.date ? -1 : 1);
    let firstRecord = currentRecords[0];
    let opening = firstRecord.opening;

    let current = {}, lastRecordCheck = null;
    currentRecords.forEach(record => {
      let rCurrent = record.current;
      Object.keys(rCurrent).forEach(category => {
        current[category] = current[category] || { cus: 0, tr: 0, amt: 0 };
        current[category].cus += rCurrent[category].cus;
        current[category].tr += rCurrent[category].tr;
        current[category].amt += rCurrent[category].amt;
      });
      lastRecordCheck = record;
    });

    console.log('222 calculate closing', startDate, endDate, new Date().toISOString());
    //calculate closing
    let closing = {};
    Object.keys(opening).forEach(category => {
      closing[category] = closing[category] || { cus: 0, tr: 0, amt: 0 };
      current[category] = current[category] || { cus: 0, tr: 0, amt: 0 };
      closing[category].cus = opening[category].cus + (current[category].cus || 0);
      closing[category].tr = opening[category].tr + (current[category].tr || 0);
      closing[category].amt = opening[category].amt + (current[category].amt || 0);
    });
    //check if closing missing data from current
    Object.keys(current).forEach(category => {
      if (!closing[category])
        closing[category] = current[category];
    });

    console.log('333 counting agent', closing, (lastRecordCheck || {}).closing, new Date().toISOString());

    //find all agent onboarded before startDate
    let openingAgent = await Agent.getDatastore().manager.collection(Agent.tableName).find({ $or: [{ owner: null }, { owner: { $exists: false } }], status: 'active', createdAt: { $lte: moment(startDate).startOf("date").toDate() } }).count();
    let periodAgent = await Agent.getDatastore().manager.collection(Agent.tableName).find({ $or: [{ owner: null }, { owner: { $exists: false } }], status: 'active', createdAt: { $gt: moment(startDate).startOf("date").toDate(), $lte: moment(endDate).endOf("date").toDate() } }).count();
    let closingAgent = openingAgent + periodAgent;
    console.log('444 finish', openingAgent, periodAgent, closingAgent, new Date().toISOString());
    return { report: { opening, current, closing, agent: { opening: openingAgent, current: periodAgent, closing: closingAgent }, date: moment().format('YYYY-MM-DD') }, isRetryable: true }
  },

  gl: async (startDate, endDate) => {
    console.log('000 gl', startDate, endDate, new Date().toISOString());
    
    let currentRecords = await RPSummary.getDatastore().manager.collection(RPSummary.tableName).find({ type: "gl", date: { $gte: moment(startDate).startOf("date").format('YYYY-MM-DD'), $lte: moment(endDate).endOf("date").format('YYYY-MM-DD') } }).toArray();

    if (!currentRecords || !currentRecords.length)
      return null;
    currentRecords.sort((a, b) => a.date < b.date ? -1 : 1);
    let firstRecord = currentRecords[0];
    let opening = firstRecord.opening;

    let current = {}, lastRecordCheck = null;
    currentRecords.forEach(record => {
      let rCurrent = record.current;
      Object.keys(rCurrent).forEach(glCode => {
        current[glCode] = current[glCode] || {};
        Object.keys(rCurrent[glCode]).forEach(currency => {
          current[glCode][currency] = current[glCode][currency] || 0;
          current[glCode][currency] += rCurrent[glCode][currency]
        })
      });
      lastRecordCheck = record;
    });

    console.log('222 gl calculate closing', startDate, endDate, new Date().toISOString());
    //calculate closing
    let closing = {};
    Object.keys(opening).forEach(glCode => {
      closing[glCode] = closing[glCode] || (!current[glCode] ? opening[glCode] : {});
      if (!current[glCode]) return;
      Object.keys(opening[glCode]).forEach(currency => {
        closing[glCode][currency] = opening[glCode][currency] + current[glCode][currency]
      })
    });

    Object.keys(current).forEach(glCode => {
      closing[glCode] = closing[glCode] || current[glCode];
    });

    console.log('333 gl finish', new Date().toISOString());
    return { report: { opening, current, closing, date: moment().format('YYYY-MM-DD') }, isRetryable: true }
  },

};


let getSenderByServiceCategory = function (txt, category, transTrail) {
  switch (category) {
    case 'P2B':
      return txt.sender;
    case 'B2B':
      if (transTrail != null)
        return { phone: transTrail.outputMessage.BANKTRANS.data.FACCTNO || 'NA', name: 'NA' };
      return {};
    case 'B2P':
      return txt.sender;
    case 'P2G':
      return txt.sender;
    case 'G2P':
      return txt.sender || {};
    case 'P2P':
      if (transTrail != null)
        return { phone: transTrail.outputMessage.BANKTRANS.data.FACCTNO || 'NA', name: 'NA' };
      return txt.depositor.phone ? txt.depositor : txt.sender;
    case 'G2G':
      if (transTrail != null)
        return { phone: transTrail.outputMessage.BANKTRANS.data.FACCTNO || 'NA', name: 'NA' };
      return txt.sender;
    default:
      return {};
  }
};

let getReceiverByServiceCategory = function (txt, category, transTrail) {
  switch (category) {
    case 'P2B':
      return txt.sender.client == 'customer' ? txt.sender : { phone: (txt.beneficiary.phone || txt.refFields.CARDNUMBER || txt.refFields.MOBILENUMBER || txt.refFields.REGISTEREDMOBILENO || txt.refFields.USERIDEND || txt.refFields.CONTRACTID || txt.refFields.CUSTOMERPHONE), name: (txt.beneficiary || {}).name || 'NA' };
    case 'B2B':
      if (transTrail != null)
        return { phone: transTrail.outputMessage.BANKTRANS.data.TACCTNO || 'NA', name: 'NA' };
      return txt.receiver;
    case 'B2P':
      return txt.receiver;
    case 'P2G':
      return txt.sender.client == 'customer' ? txt.sender : { phone: (txt.beneficiary.phone || txt.refFields.PHONENO), name: txt.beneficiary.name || 'NA' };
    case 'G2P':
      return {};
    case 'P2P':
      if (transTrail != null)
        return { phone: transTrail.outputMessage.BANKTRANS.data.TACCTNO || 'NA', name: 'NA' };

      return txt.receiver.client == 'customer' ? txt.receiver : txt.beneficiary;
    case 'G2G':
      if (transTrail != null)
        return { phone: transTrail.outputMessage.BANKTRANS.data.TACCTNO || 'NA', name: transTrail.outputMessage.BANKTRANS.data.CRNAME || 'NA' };
      return txt.sender;
    default:
      return {};
  }
};
