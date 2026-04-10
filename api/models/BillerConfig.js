/**
 * BillerConfig.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    biller: {type: 'string', required: true},
    reference: {type: 'json', defaultsTo: {}},//{ReferenceFieldName: {ReferenceFieldValue, ReferenceFieldMask}}
    buyPrice: {type: 'number', defaultsTo: 0, columnType: 'float'},
    sellPrice: {type: 'number', defaultsTo: 0, columnType: 'float'},
    requestReferenceInfoUrl: {type: 'string', defaultsTo: ''},//Middleware Input Url, submit reference json objects as input, return full reference json objects with data return from biller api
    submitPayBillUrl: {type: 'string', defaultsTo: ''},//Middleware Input Url
    isOnline: {type: 'boolean', defaultsTo: false},
    incomeGL: {type: 'string', defaultsTo: ''},
    expenseGL: {type: 'string', defaultsTo: ''},
    category: {type: 'json', defaultsTo: [], columnType: 'array'},//tag
  },

  bootstrap: () => {
    pubsub.subscribe('BILLER_CREATED', handleBillerCreated);
  }
};

let handleBillerCreated = (msg, data) => {
  let {biller} = data;
  BillerConfig.create({
    biller: biller.id,
  }).then(rs => {})
}

