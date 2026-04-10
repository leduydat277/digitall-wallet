/**
 * ShopHistory.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {
  ACTION: {
    UPDATE: 'update',
    CHANGE_STATUS: 'changeStatus',
    INIT: 'init',
    DELETE: 'delete'
  },

  attributes: {

    action: { type: 'string', required: true },
    refId: { type: 'string', required: true },
    data: { type: 'json' },
    note: { type: 'string', defaultsTo: '' }, //this field is only for officer
    createdBy: { type: 'json', defaultsTo: {} },
    createdAt: { type: 'ref', columnType: 'datetime' }, // date when status of customer change
  },

  bootstrap: () => {
    pubsub.subscribe('SHOP_UPDATED_HISTORY', handleDataUpdated)

  },

};
let handleDataUpdated = (msg, data) => {
  if (data && data.data) {
    ShopHistory.create(data.data).then(dt => {
      log.logFile('ShopHistory', 'handleDataUpdated', 'SUCCESS !!!', { data: dt });
    }, err => {
      log.logFile('ShopHistory', 'handleDataUpdated', 'Failed !!!', { err: err.stack });
    })
  }
};


