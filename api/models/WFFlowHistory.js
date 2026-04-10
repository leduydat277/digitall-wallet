/**
 * WFFlowHistory.js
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
    createdBy: { type: 'json', defaultsTo: {} },
    createdAt: { type: 'ref', columnType: 'datetime' }, // date when status of customer change
  },

  bootstrap: () => {
    pubsub.subscribe('FLOW_UPDATED_HISTORY', handleDataUpdated)

  },

};
let handleDataUpdated = (msg, data) => {
  if (data && data.data) {
    WFFlowHistory.create(data.data).then(dt => {
      log.logFile('WFFlowHistory', 'handleDataUpdated', 'SUCCESS !!!', { data: dt });
    }, err => {
      log.logFile('WFFlowHistory', 'handleDataUpdated', 'Failed !!!', { err: err.stack });
    })
  }
};
