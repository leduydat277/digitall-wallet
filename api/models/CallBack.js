/**
 * Callback.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    name: { type: 'string', required: true }, //
    user: { type: 'string', required: true },
    url: { type: 'string', required: true }, //
    client: { type: 'string', required: true }, // agent, merchant, customer
    data: { type: 'json' },
    status: { type: 'string', isIn: ['sent', 'success', 'failed'], defaultsTo: 'sent' },
    result: { type: 'json' },

  },

};

