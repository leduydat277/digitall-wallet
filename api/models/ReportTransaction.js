/**
 * ReportTransaction.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

const moment = require('moment')
const ObjectId = require('mongodb').ObjectId;

module.exports = {

  attributes: {
    key: { type: 'string', required: true }, // serviceId
    value: { type: 'json', required: true },
    date: { type: 'ref', columnType: 'datetime' },
    status: { type: 'number', defaultsTo: 0, columnType: 'integer' },//0,1

  },
  bootstrap: () => {
    pubsub.subscribe('TRANSACTION_TRAIL_CREATED', handleTransactionTrailCreated);//not called anymore
    pubsub.subscribe('TRANSACTION_INITIATED', handleTransactionTrailCreated);
    pubsub.subscribe('TRANSACTION_SUCCESS', handleTransactionSuccess);
    pubsub.subscribe('TRANSACTION_CANCELLED', handleTransactionCancelled);
    pubsub.subscribe('TRANSACTION_FAILED', handleTransactionTrailFailed);
    pubsub.subscribe('TRANSACTION_REVERSED', handleTransactionReversed);


  },
  runReport: async () => {
    try {
      const number = 1;
      let start = 0;
      console.log('report start ...', new Date().toLocaleString())
      let count = await TransactionTrail.count({});
      let next = 1;
      while (start < count && next) {
        console.log('report start ...' + start, new Date().toLocaleString())
        next = 0;
        let list = await TransactionTrail.find({ status: "pending" }).sort("createdAt ASC").skip(start).limit(number);
        start++;
        if (!list || list.length == 0) {
          return true;
        }
        else {
          if (list[0].status == 'init' || list[0].status == 'pending') {
            await handleTransactionTrailCreated('', { transTrail: list[0] });
          }

        }
        next = 1;

      }
    } catch (err) {
      console.log('report error...', err.msg, new Date().toLocaleString())

    }
  },

  runReportDone: async () => {
    console.log('report start ...', new Date().toLocaleString())
    try {
      const number = 1;
      let start = 0;
      console.log('report start ...', new Date().toLocaleString())
      let count = await Transaction.count({});
      let next = 1;
      while (start < count && next) {
        console.log('report start ...' + start, new Date().toLocaleString())
        next = 0;
        let list = await Transaction.find({}).sort("createdAt ASC").skip(start).limit(number);
        start++;
        if (!list || list.length == 0) {
          return true;
        }
        else {
          let t = await handleTransactionTrailSuccesOrFailed('', { transaction: list[0] });
        }
        next = 1;

      }
    } catch (err) {
      console.log('report error...', err.msg, new Date().toLocaleString())

    }
  }


};
let handleTransactionTrailCreated = (msg, data) => {
  return new Promise((resolve, reject) => {
    try {
      let transaction = data.transTrail;
      let date = new Date(moment(transaction.createdAt).startOf('day').format());

      if (transaction) {
        let fee = transaction.outputMessage ? transaction.outputMessage.CREDITFEE + transaction.outputMessage.DEBITFEE : 0;
        let amount = transaction.outputMessage && transaction.outputMessage.AMOUNT ? transaction.outputMessage.AMOUNT : 0;
        let reportTransInc = {
        };
        let valueSet = {
          key: transaction.serviceId,
          date
        }

        let value = {
          "pending": {
            "amount": amount,
            "numTransaction": 1,
            "fee": fee
          },
          "success": {
            "amount": 0,
            "numTransaction": 0,
            "fee": 0
          },
          "failed": {
            "amount": 0,
            "numTransaction": 0,
            "fee": 0
          },
          "reversed": {
            "amount": 0,
            "numTransaction": 0,
            "fee": 0
          },

          "cannceled": {
            "amount": 0,
            "numTransaction": 0,
            "fee": 0
          },
          "total": {
            "amount": amount,
            "numTransaction": 1,
            "fee": fee

          }
        };
        reportTransInc[`value.pending.amount`] = amount;
        reportTransInc[`value.pending.numTransaction`] = 1;
        reportTransInc[`value.pending.fee`] = fee;
        reportTransInc[`value.total.amount`] = amount;
        reportTransInc[`value.total.numTransaction`] = 1;
        reportTransInc[`value.total.fee`] = fee;

        let db = ReportTransaction.getDatastore().manager;
        let collection = db.collection(ReportTransaction.tableName);
        collection.findOne({
          key: transaction.serviceId,
          date
        }).then(rp => {

          if (!rp) {
            collection.insertOne({
              key: transaction.serviceId,
              date,
              value
            }).then(rs => {
              resolve()
            }, err => {
              resolve()
            })
          } else {
            collection.updateOne({
              _id: rp._id
            }, {
              $inc: reportTransInc

            }).then(rs => {
              resolve()
            }, err => {
              resolve()
            })

          }
        }, err => {
          resolve()
        })

      }
    } catch (err) {
      resolve()

    }
  })
}




let handleTransactionTrailFailed = (msg, data) => {
  return new Promise((resolve, reject) => {
    let transaction = data.transTrail;
    if (transaction) {
      let fee = transaction.outputMessage ? transaction.outputMessage.CREDITFEE + transaction.outputMessage.DEBITFEE : 0;
      let amount = transaction.outputMessage && transaction.outputMessage.AMOUNT ? transaction.outputMessage.AMOUNT : 0;
      let valueSet = {
        key: transaction.serviceId,
        date: new Date(moment(transaction.createdAt).startOf('day').format()),
      }
      let reportTransInc = {
      };

      reportTransInc[`value.failed.amount`] = amount;
      reportTransInc[`value.failed.numTransaction`] = 1;
      reportTransInc[`value.failed.fee`] = fee;
      reportTransInc[`value.pending.amount`] = -amount;
      reportTransInc[`value.pending.numTransaction`] = -1;
      reportTransInc[`value.pending.fee`] = -fee;

      let db = ReportTransaction.getDatastore().manager;
      let collection = db.collection(ReportTransaction.tableName);

      collection.updateOne(
        valueSet
        , {
          $inc: reportTransInc

        }).then(rs => {
          resolve()
        }, err => {
          resolve()
        })

    }
  })
}



let handleTransactionSuccess = (msg, data) => {
  return new Promise((resolve, reject) => {
    let { transaction } = data;
    if (transaction) {
      let fee = transaction.fees ? transaction.fees.creditFee + transaction.fees.debitFee : 0;
      let amount = transaction ? transaction.origAmount : 0;
      let valueSet = {
        key: transaction.service,
        date: new Date(moment(transaction.createdAt).startOf('day').format()),
      }
      let reportTransInc = {
      };

      reportTransInc[`value.success.amount`] = amount;
      reportTransInc[`value.success.numTransaction`] = 1;
      reportTransInc[`value.success.fee`] = fee;
      reportTransInc[`value.pending.amount`] = -amount;
      reportTransInc[`value.pending.numTransaction`] = -1;
      reportTransInc[`value.pending.fee`] = -fee;

      let db = ReportTransaction.getDatastore().manager;
      let collection = db.collection(ReportTransaction.tableName);

      collection.updateOne(
        valueSet
        , {
          $inc: reportTransInc

        }).then(rs => {
          resolve()
        }, err => {
          resolve()
        })

    }
  })
}

let handleTransactionReversed = (msg, data) => {
  return new Promise((resolve, reject) => {
    let { transaction } = data;
    if (transaction) {
      let fee = transaction.fees ? transaction.fees.creditFee + transaction.fees.debitFee : 0;
      let amount = transaction ? transaction.origAmount : 0;
      let valueSet = {
        key: transaction.service,
        date: new Date(moment(transaction.createdAt).startOf('day').format()),
      }
      let reportTransInc = {
      };

      reportTransInc[`value.reversed.amount`] = amount;
      reportTransInc[`value.reversed.numTransaction`] = 1;
      reportTransInc[`value.reversed.fee`] = fee;
      reportTransInc[`value.success.amount`] = -amount;
      reportTransInc[`value.success.numTransaction`] = -1;
      reportTransInc[`value.success.fee`] = -fee;

      let db = ReportTransaction.getDatastore().manager;
      let collection = db.collection(ReportTransaction.tableName);

      collection.updateOne(
        valueSet
        , {
          $inc: reportTransInc

        }).then(rs => {
          resolve()
        }, err => {
          resolve()
        })

    }
  })
}


// use for re-create report
let handleTransactionTrailSuccesOrFailed = (msg, data) => {
  return new Promise((resolve, reject) => {
    let { transaction } = data;
    if (transaction) {
      let fee = transaction.fees ? transaction.fees.creditFee + transaction.fees.debitFee : 0;
      let amount = transaction ? transaction.origAmount : 0;
      let valueSet = {
        key: transaction.service,
        date: new Date(moment(transaction.createdAt).startOf('day').format()),
      }
      let reportTransInc = {
      };
      let value = {
        "success": {
          "amount": transaction.status == 'done' ? amount : 0,
          "numTransaction": transaction.status == 'done' ? 1 : 0,
          "fee": transaction.status == 'done' ? fee : 0,
        },
        "pending": {
          "amount": 0,
          "numTransaction": 0,
          "fee": 0
        },
        "failed": {
          "amount": transaction.status == 'failed' ? amount : 0,
          "numTransaction": transaction.status == 'failed' ? 1 : 0,
          "fee": transaction.status == 'failed' ? fee : 0,
        },
        "reversed": {
          "amount": transaction.status == 'reversed' ? amount : 0,
          "numTransaction": transaction.status == 'reversed' ? 1 : 0,
          "fee": transaction.status == 'reversed' ? fee : 0,
        },
        "cannceled": {
          "amount": 0,
          "numTransaction": 0,
          "fee": 0
        },
        "total": {
          "amount": amount,
          "numTransaction": 1,
          "fee": fee

        }
      };
      if (transaction.status == 'done') {
        reportTransInc[`value.success.amount`] = amount;
        reportTransInc[`value.success.numTransaction`] = 1;
        reportTransInc[`value.success.fee`] = fee;
      }
      if (transaction.status == 'failed') {
        reportTransInc[`value.failed.amount`] = amount;
        reportTransInc[`value.failed.numTransaction`] = 1;
        reportTransInc[`value.failed.fee`] = fee;
      }
      if (transaction.status == 'reversed') {
        reportTransInc[`value.reversed.amount`] = amount;
        reportTransInc[`value.reversed.numTransaction`] = 1;
        reportTransInc[`value.reversed.fee`] = fee;
      }
      if (transaction.status == 'done' || transaction.status == 'failed' || transaction.status == 'reversed') {
        reportTransInc[`value.total.amount`] = amount;
        reportTransInc[`value.total.numTransaction`] = 1;
        reportTransInc[`value.total.fee`] = fee;
      }


      let db = ReportTransaction.getDatastore().manager;
      let collection = db.collection(ReportTransaction.tableName);
      collection.findOne(valueSet).then(rp => {
        if (!rp) {
          collection.insertOne({
            key: transaction.service,
            date: new Date(moment(transaction.createdAt).startOf('day').format()),
            value
          }).then(rs => {
            resolve()
          }, err => {
            resolve()
          })
        } else {
          collection.updateOne({
            _id: rp._id
          }, {
            $inc: reportTransInc

          }).then(rs => {
            resolve()
          }, err => {
            resolve()
          })

        }
      })

    }
  })
}






let handleTransactionCancelled = (msg, data) => {
  return new Promise((resolve, reject) => {
    let { transaction } = data;
    if (transaction) {
      let fee = transaction.fees ? transaction.fees.creditFee + transaction.fees.debitFee : 0;
      let amount = transaction ? transaction.origAmount : 0;
      let valueSet = {
        key: transaction.serviceId,
        date: new Date(moment(transaction.createdAt).startOf('day').format()),
      }
      let reportTransInc = {
      };

      reportTransInc[`value.failed.amount`] = amount;
      reportTransInc[`value.failed.numTransaction`] = 1;
      reportTransInc[`value.failed.fee`] = fee;
      reportTransInc[`value.pending.amount`] = -amount;
      reportTransInc[`value.pending.numTransaction`] = -1;
      reportTransInc[`value.pending.fee`] = -fee;

      let db = ReportTransaction.getDatastore().manager;
      let collection = db.collection(ReportTransaction.tableName);
      collection.updateOne({
        valueSet
      }, {
        $inc: reportTransInc

      }).then(rs => {
        resolve()
      }, err => {
        resolve()
      })


    }
  })
}