/**
 * ReportGL.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */
const moment = require('moment')

module.exports = {

  attributes: {
    accountId: { type: 'string', defaultsTo: '', allowNull: true },
    account: { type: 'string', required: true },
    openBalance: { type: 'number', defaultsTo: 0, columnType: 'float' },
    credit: { type: 'number', defaultsTo: 0, columnType: 'float' },
    debit: { type: 'number', defaultsTo: 0, columnType: 'float' },
    balance: { type: 'number', defaultsTo: 0, columnType: 'float' },
    totalCredit: { type: 'number', defaultsTo: 0, columnType: 'float' },
    totalDebit: { type: 'number', defaultsTo: 0, columnType: 'float' },
    date: { type: 'ref', columnType: 'datetime' },
    currency: { type: 'string', required: true },
    status: { type: 'number', defaultsTo: 0, columnType: 'integer' },
    service: { type: 'json' }, // {"serviceId":{"debit":20,"credit":100}}

  },
  bootstrap: async () => {
  
  },
  autoCreateGl: async function (date, accounts) {
    try {
      date = date ? date : moment(new Date()).format('YYYY-MM-DD 00:00:00');
      let prevDate = date ? moment(new Date(date)).subtract(1, "days").format('YYYY-MM-DD 00:00:00') : moment(new Date()).subtract(1, "days").format('YYYY-MM-DD 00:00:00');
      if (!accounts) {
        accounts = await Account.find();
      }
      let gls = await ReportGL.find({ date: date });
      let prevs = await ReportGL.find({ data: prevDate });
      let arr = [];
      for (let i = 0; i < accounts.length; i++) {
        let check = gls.filter(gl => gl.account == accounts[i].code && gl.currency == accounts[i].currency)[0];
        let checkPrev = prevs.filter(prev => prev.account == accounts[i].code && prev.currency == accounts[i].currency)[0];
        if (!check && accounts[i].currency && accounts[i].code) {
          arr.push({
            accountId: accounts[i].id,
            account: accounts[i].code,
            openBalance: checkPrev && checkPrev.balance ? checkPrev.balance : 0,
            credit: 0,
            debit: 0,
            balance: checkPrev && checkPrev.balance ? checkPrev.balance : 0,
            currency: accounts[i].currency,
            totalCredit: 0,
            totalDebit: 0,
            date: date
          })

        }
      }

      let cr = await ReportGL.create(arr);
      return true;

    }
    catch (err) {
      return false;

    }

  },
  createReportGl: async function () {
    console.log('cronjob create gl report running...', new Date().toLocaleString())
    try {

      let query = {
        status: ['done'],
        or:
          [{ isSync: constant.IS_SYNC.PENDING },
          { isSync: null }
          ]
      }
      let dts = await JournalEntry.find(query).sort("createdAt ASC").limit(500);
      console.log('journal entry to process: ', dts.length);
      if (dts && dts.length > 0) {
        console.log('lock journal entry to process...')
        let upt = await updateJournal(dts);
        if (upt) {
          console.log('processing journal entries...')
          let process = await processArray(upt);
          console.log('cronjob create gl report finish !', new Date().toLocaleString())
          return process;
        }
        else {
          log.logFile('CronJob createReportGl', 'False ', dts);

          return false;
        }
      }

      console.log('cronjob create gl report totally finish !', new Date().toLocaleString())
      return true;

    } catch (err) {
      log.logFile('CronJob createReportGl', 'False ', err.message);
      return (respCode.INTERNAL_SERVER_ERROR)

    };
  },

  /**
   * @author Dev01 04-11-2019
   * @returns {Promise<void>}
   */
  createGLReport: async function () {

    // while(true) {
    console.log('cronjob create gl report running 1...', new Date().toLocaleString())
    try {
      const numberRowsProcessed = 5000;
      //findout 500 row to process
      let query = {
        status: ['done', 'reversed'],
        or: [
          { isSync: constant.IS_SYNC.PENDING },
          { isSync: constant.IS_SYNC.PROCESS }
        ]
      }

      let entriesUnsync = await JournalEntry.find(query).sort("createdAt ASC").limit(numberRowsProcessed);
      // let entriesUnsync = await JournalEntry.update(query, {isSync: constant.IS_SYNC.PROCESS});
      if (!entriesUnsync || entriesUnsync.length == 0)
        return true;
      //update them to status processing
      let ids = [];
      entriesUnsync.forEach(d => {
        ids.push(d.id)
      });
      let entriesToSync = await JournalEntry.update({ id: ids, ...query }, { isSync: constant.IS_SYNC.PROCESS });
      console.log('Number of Entries processed: ', entriesToSync.length, new Date().toLocaleString());
      //process to make report
      let glRecords = {};//{date: {accountCode: {account, debit, credit, currency, date, }}}
      let dateSorted = [];
      entriesToSync.forEach(entry => {
        let transDate = moment(new Date(entry.createdAt)).startOf('date');
        if (dateSorted.indexOf(transDate) == -1)
          dateSorted.push(transDate)
        entry.glSteps.forEach(step => {
          glRecords[transDate] = glRecords[transDate] || {};

          let glDebitWithCurrency = step.debit.target + '' + entry.transaction.currency;
          glRecords[transDate][glDebitWithCurrency] = glRecords[transDate][glDebitWithCurrency] || {
            account: step.debit.target,
            debit: 0,
            credit: 0,
            service: {},
            currency: entry.transaction.currency,
            date: transDate
          };
          glRecords[transDate][glDebitWithCurrency].debit += step.amount;
          glRecords[transDate][glDebitWithCurrency]['service'][entry.transaction.service] = glRecords[transDate][glDebitWithCurrency]['service'][entry.transaction.service] || {
            debit: 0,
            credit: 0
          };
          glRecords[transDate][glDebitWithCurrency]['service'][entry.transaction.service].debit += step.amount

          let glCreditWithCurrency = step.credit.target + '' + entry.transaction.currency;
          glRecords[transDate][glCreditWithCurrency] = glRecords[transDate][glCreditWithCurrency] || {
            account: step.credit.target,
            debit: 0,
            credit: 0,
            service: {},
            currency: entry.transaction.currency,
            date: transDate
          };
          glRecords[transDate][glCreditWithCurrency].credit += step.amount;
          glRecords[transDate][glCreditWithCurrency]['service'][entry.transaction.service] = glRecords[transDate][glCreditWithCurrency]['service'][entry.transaction.service] || {
            debit: 0,
            credit: 0
          };
          glRecords[transDate][glCreditWithCurrency]['service'][entry.transaction.service].credit += step.amount
        })
      })

      // console.log('glRecords: ', glRecords)
      dateSorted.sort((a, b) => {
        return a < b ? -1 : 1;
      })
      // console.log('00000');
      for (let i = 0; i < dateSorted.length; i++) {
        let date = dateSorted[i];
        await createGLReportByDate(date, glRecords[date]);
      }
      // console.log('111111');

      await JournalEntry.update({ id: ids, isSync: constant.IS_SYNC.PROCESS }, { isSync: constant.IS_SYNC.DONE });
      console.log('cronjob create gl report finish !', new Date().toLocaleString());
      return true;
    } catch (e) {
      console.log(e);
      return false;
    }
    
  },

  /**
   * updating - not use yet
   * @returns {Promise<boolean>}
   */
  cronjobCreateGLReport: async function () {
    console.log('cronjob create gl report running v1...', new Date().toLocaleString())

    let allGLAccount = await Account.find({ currency: Config.data.LOCAL_CURRENCY.value || "USD", parent: { '!=': '' } });

    //find the first journalentry not be sync;
    let journalEntry = await JournalEntry.find({
      or: [
        { isSync: constant.IS_SYNC.PENDING },
        { isSync: constant.IS_SYNC.PROCESS }
      ]
    }).limit(1);
    if (journalEntry.length == 0) return true;
    journalEntry = journalEntry[0];

    let dateNeedSync = journalEntry.createdAt;
    let startOfDate = moment(dateNeedSync).startOf('date');
    let endOfDate = moment(dateNeedSync).endOf('date');

    let lastDate = moment(dateNeedSync).subtract(1, 'days').startOf('date');
    let lastReports = await ReportGL.find({ date: lastDate });
    let lastReportsMapped = {};
    lastReports.forEach(r => {
      lastReportsMapped[r.account] = r;
    })

    // await JournalEntry.update({createdAt: dateNeedSync}, {inSync: constant.IS_SYNC.PROCESS});

    let db = sails.getDatastore(sails.config.models.datastore).manager;

    // let rs = await db.collection('customer').update({ _id: { $in: userIds.map(id => new ObjectId(id)) } }, { $unset: valueToSet }, { multi: true })
    let sumResult = await db.getCollection("journalentry").aggregate([
      { "$match": { createdAt: { createdAt: { "$gte": startOfDate, "$lte": endOfDate } } } },
      { $unwind: "$glSteps" },
      {
        $group: {
          "_id": { "credit": "$glSteps.credit.target", "debit": "$glSteps.debit.target", "service": "$transaction.service" },
          amount: { $sum: "$glSteps.amount" }
        }
      }
    ])

    let newReports = {};
    allGLAccount.forEach(account => {
      let credit = (creditMapped[account.code] || { amount: 0 }).amount;
      let debit = (debitMapped[account.code] || { amount: 0 }).amount;
      newReports.push({
        openBalance: (lastReportsMapped[account.code] || { balance: 0 }).balance,
        credit: credit,
        debit: debit,
        totalCredit: (lastReportsMapped[account.code] || { totalCredit: 0 }).totalCredit + credit,
        totalDebit: (lastReportsMapped[account.code] || { totalDebit: 0 }).totalDebit + debit,
        balance: (lastReportsMapped[account.code] || { balance: 0 }).balance + credit - debit,
        account: account.code,
        currency: account.currency,
        date: startOfDate,
        service: {}
      })
    })

    db

  },

  findProfitLossDetail: async function (body, info, res) {
    let { start, number, account, currency, preriod, year } = body;
    let { user, client } = info;
    let month = 2;
    if (preriod == 2) {
      month = 5
    }
    if (preriod == 3) {
      month = 8
    }
    if (preriod == 4) {
      month = 11
    }
    let startDate = moment(new Date(year, month - 2, 1)).format('YYYY-MM-DD 00:00:00');
    let endDate = moment(common.lastDate(year, month)).format('YYYY-MM-DD 00:00:00');
    try {

      let services = await Service.find();
      let accounts = await Account.find();
      // let total = await ReportGL.count(query);
      let data = [];

      let queries = [
        {
          $match:
          {
            date:
            {
              $gte: new Date(startDate),
              $lte: new Date(endDate)
            },
            account: account ? account : null,
            currency: currency ? currency : null

          }
        },
        {
          $group: {
            _id: "$account",
            service: { $push: "$service" },
          }
        },

      ]

      queries.forEach(function (query, index) {
        Object.keys(query).forEach(key => {
          query[key] === null && delete query[key];
          if (typeof (query[key]) == 'object') {
            Object.keys(query[key]).forEach(item => {
              query[key][item] === null && delete query[key][item];

            })

            if (Object.keys(query[key]).length === 0)
              delete query[key];
          }
        })
        if (Object.keys(queries[index]).length === 0)
          queries.splice(index, 1);


      })

      let trans = await groupData(queries);
      trans.forEach(item => {
        // item.year = year,
        //   item.preriod = preriod;
        item.currency = currency;
        let check = accounts.filter(el => el.code == item._id)[0];
        if (check) {
          item.accountName = check.name;
          item.accountId = check.id;
          item.account = check.code
        }
        services.forEach(function (ser, index) {
          if (item.service && item.account) {
            let balance = 0;
            item.service.forEach(it => {
              if (it[ser.id]) {
                balance += it[ser.id].credit ? it[ser.id].credit : 0;
                balance -= it[ser.id].debit ? it[ser.id].debit : 0

              }
            })
            data.push({
              index: index + 1,
              accountId: item.accountId,
              accountName: item.accountName,
              account: item.account,
              balance: balance,
              currency: currency,
              serviceName: ser.name,
              year: year,
              preriod: preriod
            });

          }
        })

      })
      return ({
        data: data
      })


    } catch (err) {
      return respCode.get(res, respCode.INTERNAL_SERVER_ERROR);

    }

  },

};

let groupData = (query) => {
  return new Promise((resolve, reject) => {
    try {
      let db = ReportGL.getDatastore().manager;

      let collection = db.collection(ReportGL.tableName);


      collection.aggregate(query).toArray(function (err, results) {
        if (err) resolve({});
        resolve(results);

      })
      // })
    } catch (err) {
      resolve();
    }
  })

}

let createAccount = async (options) => {

  try {
    let dt = ReportGL.create(options);
    return dt;

  } catch (err) {
    log.logFile('CronJob createReportGl', 'Create New Account', err);
    return false;
  }
}

let updateJournal = async (data) => {
  try {
    let j = 0;
    for (let i = 0; i < data.length; i++) {
      data[i].isSync = constant.IS_SYNC.PROCESS;
      let upt = await JournalEntry.update({ id: data[i].id }, { isSync: data[i].isSync });
      j++;
    }
    if (j == data.length) {
      return data;
    }
  }
  catch (err) {
    return false;
  }

}


let processArray = async (array) => {
  try {
    for (let i = 0; i < array.length; i++) {

      let res = await processOneArray(array[i]);
    }
    return true;

  } catch (err) {
    log.logFile('CronJob createReportGl', 'Create ProcessArray', err);
    return false;

  }

}
let processOneArray = async (dt) => {
  try {
    if (dt.isSync == constant.IS_SYNC.PROCESS) {
      let temp = [];

      let date = new Date(moment(new Date(dt.createdAt)).format('YYYY-MM-DD 00:00:00'));
      let prevDate = new Date(moment(new Date(dt.createdAt)).subtract(1, "days").format('YYYY-MM-DD 00:00:00'));
      let push = 0;
      for (let i = 0; i < dt.glSteps.length; i++) {

        if (dt.glSteps[i] && dt.glSteps[i].debit) {

          let push = 0;
          temp.forEach(function (te, index) {
            if (te.account == dt.glSteps[i].debit.target) {
              te.debit += dt.glSteps[i].amount;
              push = 1;
            }
          })
          if (!push) {
            temp.push({
              account: dt.glSteps[i].debit.target,
              debit: dt.glSteps[i].amount,
              credit: 0,
              currency: dt.transaction.currency,
              date: date
            })
          }

        }
        if (dt.glSteps[i] && dt.glSteps[i].credit) {
          push = 0;
          temp.forEach(function (te, index) {
            if (te.account == dt.glSteps[i].credit.target) {
              te.credit += dt.glSteps[i].amount;
              push = 1;
            }
          })
          if (!push) {
            temp.push({
              account: dt.glSteps[i].credit.target,
              credit: dt.glSteps[i].amount,
              debit: 0,
              currency: dt.transaction.currency,
              date: date
            })
          }

        }
      }
      let trans = await TransactionTrail.findOne({ where: { id: dt.transaction.id }, select: ['serviceId', 'id'] });
      if (trans && trans.serviceId) {
        let prevGl = await findPrevGl(dt.refGLs, dt.transaction.currency, date);
        let gl = await ReportGL.find({ account: dt.refGLs, currency: dt.transaction.currency, date: date });
        let process = await processSub(temp, gl, prevGl, date, trans.serviceId);
        dt.isSync = process ? constant.IS_SYNC.DONE : constant.IS_SYNC.FAILD;
      }
      else {
        dt.isSync = constant.IS_SYNC.FAILED;
      }
      await JournalEntry.update({ id: dt.id }, { isSync: dt.isSync });
      return true;


    }
    return false;
  } catch (err) {
    log.logFile('CronJob createReportGl', 'processOneArray', err.message);

    console.log('err processArray', err.message);
    return;
  }

}
let findPrevGl = async (refGLs, currency, date) => {
  let prevGl = [];

  try {
    let t = 0;
    if (refGLs) {
      for (let i = 0; i < refGLs.length; i++) {
        let prev = await ReportGL.find({ account: refGLs[i], currency: currency, date: { "<": date } }).limit(1).sort('date desc');
        if (prev && prev.length > 0) {
          prevGl.push(prev[0])
        }
        t++;
      }
    }
    if (t == refGLs.length) {
      return prevGl;

    }
  } catch (err) {
    return prevGl;
  }

}

let processSub = async (temp, gl, prevGl, date, service) => {
  let t = 0;
  for (let i = 0; i < temp.length; i++) {
    try {
      let check = gl.filter(el => el.account == temp[i].account)[0];
      let prev = prevGl.filter(el => el.account == temp[i].account)[0];
      if (check) {
        check.service[service] = check.service[service] ? check.service[service] : {};
        check.service[service].debit = check.service[service] && check.service[service].debit ? check.service[service].debit + temp[i].debit : temp[i].debit;
        check.service[service].credit = check.service[service] && check.service[service].credit ? check.service[service].credit + temp[i].credit : temp[i].credit;
        let upt = await ReportGL.update({ id: check.id }, {
          openBalance: prev ? prev.balance : 0,
          credit: check.credit + temp[i].credit,
          debit: check.debit + temp[i].debit,
          balance: check.balance + temp[i].credit - temp[i].debit,
          currency: temp[i].currency,
          totalCredit: check.totalCredit + temp[i].credit,
          totalDebit: check.totalDebit + temp[i].debit,
          service: check.service
        });


      } else {

        let serv = {};
        serv[service] = { debit: temp[i].debit, credit: temp[i].credit };

        let createNew = await createAccount({
          account: temp[i].account,
          openBalance: prev ? prev.balance : 0,
          credit: temp[i].credit,
          debit: temp[i].debit,
          balance: prev ? prev.balance + temp[i].credit - temp[i].debit : temp[i].credit - temp[i].debit,
          currency: temp[i].currency,
          totalCredit: prev ? prev.totalCredit + temp[i].credit : temp[i].credit,
          totalDebit: prev ? prev.totalDebit + temp[i].debit : temp[i].debit,
          date: date,
          service: serv
        })
        gl.push(createNew);

      }
      t++;

    } catch (err) {
      t++;

      console.log('err', err);
      return false;

    }
  }
  if (t == temp.length) {
    return true;

  }
}

/**
 * @author Dev01 05-12-2019
 * @param date
 * @param glReportOfDate {glCodecurrency: {account, debit, credit, service: {}, currency, date}}
 * @returns {Promise<void>}
 */
let createGLReportByDate = async function (date, glReportOfDate) {
  let glCodes = Object.keys(glReportOfDate);
  for (let i = 0; i < glCodes.length; i++) {
    let glReport = glReportOfDate[glCodes[i]];
    //find previous record;
    let lastRecord = await ReportGL.find({ account: glReport.account, currency: glReport.currency, date: { "<": date } })
      .sort('createdAt DESC').limit(1);
    lastRecord = lastRecord.length ? lastRecord[0] : { openBalance: 0, totalCredit: 0, totalDebit: 0, balance: 0 };

    let record = await ReportGL.findOrCreate({
      account: glReport.account, currency: glReport.currency, date: date
    }, {
      account: glReport.account,
      openBalance: lastRecord.balance,
      credit: 0, debit: 0,
      balance: lastRecord.balance,
      currency: glReport.currency,
      totalCredit: lastRecord.totalCredit, totalDebit: lastRecord.totalDebit,
      date: date,
      service: {}
    })

    //update
    record.debit += glReport.debit;
    record.credit += glReport.credit;
    record.totalCredit += glReport.credit;
    record.totalDebit += glReport.debit;

    record.balance += glReport.credit - glReport.debit;
    Object.keys(glReport.service).forEach(serviceId => {
      record.service[serviceId] = record.service[serviceId] || { debit: 0, credit: 0 };
      record.service[serviceId].debit += glReport.service[serviceId].debit;
      record.service[serviceId].credit += glReport.service[serviceId].credit;
    })

    let reportId = record.id;
    delete record.id;
    await ReportGL.updateOne({ id: reportId }, record);
  }
}




