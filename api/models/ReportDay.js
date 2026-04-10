/**
 * ReportDay.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */
const moment = require('moment')



const ObjectId = require('mongodb').ObjectId;

module.exports = {
  attributes: {
    key: { type: 'string', required: true }, // customer or transaction
    value: { type: 'json', required: true },
    date: { type: 'ref', columnType: 'datetime' },
    status: { type: 'number', defaultsTo: 1, columnType: 'integer' },//0,1
    total: { type: 'number', defaultsTo: 0, columnType: 'float' },

  },
  bootstrap: () => {
    pubsub.subscribe('REPORT_ONBOARDING_CUSTOMER', createData);
    pubsub.subscribe('CUSTOMER_CREATED', createData);


  },
  runReportDay: async () => {
    try {
      const number = 1;
      let start = 0;
      console.log('report start ...', new Date().toLocaleString())
      let count = await Customer.count({});
      let next = 1;
      while (start < count && next) {
        next = 0;
        let list = await Customer.find({ status: { '!=': 'init' } }).sort("createdAt ASC").skip(start).limit(number);
        if (!list || list.length == 0) {
          return true;
        }
        else {
          await createData('', { user: list[0] });


        }
        start++;
        next = 1;

      }
    } catch (err) {
      console.log('report error...', err.msg, new Date().toLocaleString())

    }
  },



};

let createData = async (msg, data) => {
  try {
    let dt = (data.user) ? data.user : data.customer;
    dt.client = 'customer';
    // let date = moment(new Date(dt.createdAt)).format('YYYY-MM-DD 00:00:00');
    let date = moment(new Date(dt.createdAt)).format('YYYY-MM-DD');
    console.log('report start ...' + dt.createdAt, date, moment(new Date(dt.createdAt)).format('YYYY-MM-DD HH:MM:ss'))

    dt.gender = dt.gender.toLowerCase();
    if (dt.gender) {
      let reportTransInc = {
      };
      let value = {
        male: {},
        female: {}
      };
      value[dt.gender][dt.offer] = 1;

      reportTransInc[`value.${dt.gender}.${dt.offer}`] = 1;
      reportTransInc[`total`] = 1;

      let rp = await ReportDay.findOne({ key: dt.client, date: date });
      if (rp) {
        let db = ReportDay.getDatastore().manager;
        let collection = db.collection(ReportDay.tableName);

        collection.updateOne(
          {
            _id: ObjectId(rp.id)
          }
          , {
            $inc: reportTransInc

          }).then(rs => {
            return ({});
          }, err => {
            return ({});

          })

      }
      else {
        let crt = await ReportDay.create({
          key: dt.client,
          date,
          value,
          total: 1

        })
      }
    }
  } catch (err) {
    log.logFile('CronJob ReportDay', 'createdData', err);

  }




}

