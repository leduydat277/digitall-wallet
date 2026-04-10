/**
 * Core/ApiKey.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    name: { type: 'string', required: true }, // name of apikey
    key: { type: 'string', required: true }, // key 
    client: { type: 'string', required: true },// agent, merchant, customer
    user: { type: 'string', required: true }, //userId
    restrictType: { type: 'string', defaultsTo: 'none', allowNull: true },// none, ip
    restrictApi: { type: 'boolean', defaultsTo: false },//false: none, true: api
    ip: { type: 'json', defaultsTo: [], columnType: 'array' },
    permissions: { type: 'json', defaultsTo: [], columnType: 'array' },
    status: { type: 'number', defaultsTo: 1, columnType: 'integer' },//0: pending, 1: access, 
    createdBy: { type: 'json', defaultsTo: {} }, //{id, name, phone,code}
    updatedBy: { type: 'json', defaultsTo: {} }, //{id, name, phone,code},
  },

};

