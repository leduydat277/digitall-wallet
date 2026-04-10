/**
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

 const moment = require('moment');
const ObjectId = require('mongodb').ObjectId;

 module.exports = {
 
   attributes: {
     transRefId: {type: 'string', required: true},
     service: {type: 'string', required: true},
     serviceName: {type: 'string', defaultsTo: '', allowNull: true},
 
     amount: {type: 'number', columnType: 'float', defaultsTo: 0},
     currency: {type: 'string'},
     desc: {type: 'string', defaultsTo: '', allowNull: true},
 
     debit: {type: 'string', required: true},
     credit: {type: 'string', required: true},
 
     status: {type: 'string', isIn: ["pending", "settled"], defaultsTo: "pending"},
     transType: {type: 'string', isIn: ['normal', 'reversal'], defaultsTo: 'normal'},
     originTransRefId: {type: 'string', allowNull: true},
     stepOrder: {type: 'number', columnType: "integer", defaultsTo: 0}
   },
 
   createJournalEntries: async (journalEntry, dbSession) => {
     let entries = [], transDate = new Date();
     journalEntry.glSteps.forEach(step => {
       entries.push({
         transRefId: journalEntry.transaction.id || '_',
         service: journalEntry.transaction.service || '_',
         serviceName: journalEntry.transaction.name,
 
         amount: step.amount,
         currency: journalEntry.transaction.currency,
         debit: step.debit.target,
         credit: step.credit.target,
         desc: step.desc,
 
         status: "pending",
         transType: journalEntry.status == 'done' ? 'normal' : 'reversal',
         originTransRefId: journalEntry.transaction.originTransRefId,
         stepOrder: step.stepOrder,
         createdAt: transDate, updatedAt: transDate
       })
     });
 
     if(entries.length == 0)
       return null;
 
     const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(JournalEntryNew.tableName);
     return collection.insertMany(entries, {session: dbSession});
   },

   cronjobGLSummaryImpl: async (meta) => {
     let {eventId, glcode, currency, settlementDates, currentDate} = meta;
     console.log('handle event: ', glcode, settlementDates, new Date().toLocaleString());
     try{
       let reportDate = moment(currentDate).subtract(settlementDates, "days");
       let startTime = moment(currentDate).subtract(settlementDates, "days").startOf('date');
       let endTime = moment(currentDate).subtract(settlementDates, "days").endOf('date');
       console.log('0000: ', new Date().toLocaleString())
       await RPSummary.getDatastore().manager.collection('rpsummary').remove({ type: 'gl', extraId: glcode, reportDate: startTime.toDate() });
       console.log('1111: ', new Date().toLocaleString())
       let openingReport = null, currentReport = null, closingReport = null;
       let lastReport = await RPSummary.getDatastore().manager.collection('rpsummary').findOne({ type: 'gl', extraId: glcode, reportDate: moment(currentDate).subtract(settlementDates + 1, 'days').startOf('date').toDate() });
       if (!lastReport) {
         console.log('2222: ', new Date().toLocaleString())
         openingReport = await summaryGLImpl(glcode, null, startTime);
       } else {
         openingReport = lastReport.closing;
       }

       console.log('3333: ', new Date().toLocaleString())

       currentReport = await summaryGLImpl(glcode, startTime, endTime);

       console.log('4444: ', new Date().toLocaleString())

       //calculate closing
       closingReport = {balance: 0, debit: 0};

       closingReport.balance = openingReport.balance + currentReport.balance;
       closingReport.debit = openingReport.debit + currentReport.debit;
       closingReport.credit = openingReport.credit + currentReport.credit;

       let reportObject = {
         name: 'GL summary ' + startTime.format('YYYY-MM-DD'),
         type: 'gl',
         reportDate: startTime.toDate(),
         date: startTime.format('YYYY-MM-DD'),
         owner: 'bank',
         opening: openingReport,
         current: currentReport,
         closing: closingReport,
         createdAt: new Date(),
         updatedAt: new Date(),
         extraId: glcode
       };

       await RPSummary.getDatastore().manager.collection(RPSummary.tableName).insertOne(reportObject);

       await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({_id: ObjectId(eventId)}, {$set: {status: 'done', finishedAt: new Date()}});
       console.log('finish event: ', glcode, new Date().toLocaleString());
     }catch (e) {
       sails.log(e);
       await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({_id: ObjectId(eventId)}, {$set: {status: 'failed', errorMsg: e.message, finishedAt: new Date()}});
       console.log('finish event: ', glcode, new Date().toLocaleString());
     }
   },

   /**
    * version 1.0.0 batch management
    * @param meta
    */
   jobGLSummary: async (meta) => {
     let {glcode, currency, settlementDates} = meta;
     if(!settlementDates) {
       settlementDates = await AccountConfig.findOne({key: 'SETTLEMENT_DATES'});
       settlementDates = common.castData(settlementDates.value, settlementDates.datatype);
     }
     let currentDate = moment().format('YYYY-MM-DD');
     console.log('handle event: ', glcode, settlementDates, new Date().toLocaleString());
     try{
       let reportDate = moment(currentDate).subtract(settlementDates, "days");
       let startTime = moment(currentDate).subtract(settlementDates, "days").startOf('date');
       let endTime = moment(currentDate).subtract(settlementDates, "days").endOf('date');
       console.log('handle event: ', glcode, settlementDates, currentDate, reportDate.toDate(), startTime.toDate(), startTime.format('YYYY-MM-DD'), endTime.toDate());
       console.log('0000: ', new Date().toLocaleString())
       await RPSummary.getDatastore().manager.collection('rpsummary').remove({ type: 'gl', extraId: glcode, reportDate: startTime.toDate() });
       console.log('1111: ', new Date().toLocaleString())
       let openingReport = null, currentReport = null, closingReport = null;
       let lastReport = await RPSummary.getDatastore().manager.collection('rpsummary').findOne({ type: 'gl', extraId: glcode, reportDate: moment(currentDate).subtract(settlementDates + 1, 'days').startOf('date').toDate() });
       if (!lastReport) {
         console.log('2222: ', new Date().toLocaleString())
         openingReport = await summaryGLImpl(glcode, null, startTime);
       } else {
         openingReport = lastReport.closing;
       }

       console.log('3333: ', new Date().toLocaleString())

       currentReport = await summaryGLImpl(glcode, startTime, endTime);

       console.log('4444: ', new Date().toLocaleString())

       //calculate closing
       closingReport = {balance: 0, debit: 0, debit: 0};

       closingReport.balance = openingReport.balance + currentReport.balance;
       closingReport.debit = openingReport.debit + currentReport.debit;
       closingReport.credit = openingReport.credit + currentReport.credit;

       let reportObject = {
         name: 'GL summary ' + startTime.format('YYYY-MM-DD'),
         type: 'gl',
         reportDate: startTime.toDate(),
         owner: 'bank',
         opening: openingReport,
         current: currentReport,
         closing: closingReport,
         createdAt: new Date(),
         updatedAt: new Date(),
         extraId: glcode
       };

       await RPSummary.getDatastore().manager.collection(RPSummary.tableName).insertOne(reportObject);

       console.log('finish event: ', glcode, new Date().toLocaleString());
     }catch (e) {
       sails.log(e);
       console.log('finish event: ', glcode, new Date().toLocaleString());
     }
   },

   /**
    * version 1.0.0 batch management
    * @param meta
    */
   jobGLsSummary: async (meta) => {
     console.log('check meta: ', meta)
     let {settlementDates, extra} = meta;
     if(!settlementDates) {
       settlementDates = await AccountConfig.findOne({key: 'SETTLEMENT_DATES'});
       settlementDates = common.castData(settlementDates.value, settlementDates.datatype);
     }

     for(let glcode of extra){
       await JournalEntryNew.jobGLSummary({glcode, settlementDates});
     }
     console.log('ALL DONE');
   },

   /**
    * version 1.0.0 batch management
    * @param meta
    */
   jobGLSummaryForExisted: async (meta) => {
     console.log('check meta: ', meta)
     let {settlementDates, glCode} = meta;
     settlementDates = settlementDates || 2;
     do{
       await JournalEntryNew.jobGLSummary({settlementDates: settlementDates, glcode: glCode});
       console.log('done: ', settlementDates, glCode);
       settlementDates -= 1
     }while (settlementDates > 0);
     console.log('ALL DONE');
   }


 };

let summaryGLImpl = async function (glcode, startTime, endTime) {
  let result = {balance: 0, debit: 0, credit: 0};

  let query = {$or: [{debit: glcode}, {credit: glcode}], createdAt: {}};
  if (startTime) query.createdAt['$gte'] = startTime.toDate();
  if (endTime) query.createdAt['$lt'] = endTime.toDate();

  let balanceSummary = await JournalEntryNew.getDatastore().manager.collection(JournalEntryNew.tableName).aggregate(
      [
        {$match: query},
        {
          $group: {
            _id: {
              debit: "$debit", date: {$dateToString: {format: "%Y-%m-%d", date: "$createdAt"}}, credit: "$credit", currency: '$currency'
            },
            amount: {$sum: "$amount"},
            count: {$sum: 1}
          }
        }
      ], mongoConnector.aggregateOpts
  ).toArray();

  balanceSummary.forEach(group => {
    if (group._id.debit == glcode) {
      result.balance -= group.amount;
      result.debit += group.amount;
    }

    if (group._id.credit == glcode) {
      result.balance += group.amount;
      result.credit += group.amount;
    }
  });

  return result;

};

 