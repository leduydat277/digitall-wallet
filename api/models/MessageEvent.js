/**
 * MessageEvent.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {

    name: {type: 'string', required: true},
    finishedAt: {type: 'ref', columnType: 'datetime'},// publishedAt is createdAt
    type: {type: 'string', defaultsTo: 'parallel'}, // sequence/parallel
    status: {type: 'string', isIn: ['pending', 'done', 'failed', 'unknown'], defaultsTo: 'pending'},
    className: { type: 'string', required: true },
    funcName: { type: 'string', required: true },
    metadata: {type: 'json'},
    errorMsg: {type: 'string'}

  },

};

