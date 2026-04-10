/**
 * MerchantHistory.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {
  ACTION: {
    UPDATE: 'update',
    CHANGE_STATUS: 'changeStatus'
  },

  attributes: {
    action: { type: 'string', required: true },
    refId: { type: 'string', required: true },
    data: { type: 'json' },
    note: { type: 'string', defaultsTo: '' }, //this field is only for officer
    createdBy: { type: 'json', defaultsTo: {} }
  },
  bootstrap: () => {
    pubsub.subscribe('MERCHANT_UPDATED_HISTORY', handleDataUpdated);
  },

};
let handleDataUpdated = (msg, data) => {
  if (data && data.data) {
    MerchantHistory.create(data.data).then(dt => {
      log.logFile('MerchantHistory', 'handleMerchantUpdated', 'SUCCESS !!!', { data: dt });
    }, err => {
      log.logFile('MerchantHistory', 'handleMerchantUpdated', 'Failed !!!', { err: err.stack });
    })
  }
};


