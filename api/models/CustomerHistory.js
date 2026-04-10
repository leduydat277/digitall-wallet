/**
 * CustomerHistory.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {
  ACTION: {
    UPDATE: 'update',
    CHANGE_STATUS: 'changeStatus',
    CHANGE_OFFER: "changOffer"
  },
  attributes: {
    action: { type: 'string', required: true },
    refId: { type: 'string', required: true },
    data: { type: 'json' },
    note: { type: 'string', defaultsTo: '' }, //this field is only for officer
    createdBy: { type: 'json', defaultsTo: {} }
  },
  bootstrap: () => {
    pubsub.subscribe('CUSTOMER_UPDATED', handleDataUpdated)

  },

};
let handleDataUpdated = (msg, data) => {
  if (data && data.data) {
    CustomerHistory.create(data.data).then(dt => {
      log.logFile('CustomerHistory', 'handleCustomerUpdated', 'SUCCESS !!!', { data: dt });
    }, err => {
      log.logFile('CustomerHistory', 'handleCustomerUpdated', 'Failed !!!', { err: err.stack });
    })
  }
};

