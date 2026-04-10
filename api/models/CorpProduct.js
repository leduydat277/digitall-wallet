/**
 * CorpProduct.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    name: { type: 'string', required: true },
    user: { type: 'string', required: true }, // corporate id
    service: { type: 'string', required: true }, // service id
    fee: { type: 'string', allowNull: true }, // fee id
    status: { type: 'string', isIn: ['inactive', 'active'], defaultsTo: 'active' },
    createdBy: { type: 'json', defaultsTo: {} },
    updatedBy: { type: 'json', defaultsTo: {} }
  },

};

