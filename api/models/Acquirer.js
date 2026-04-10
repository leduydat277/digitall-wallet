/**
 * Acquirer.js
 *
 * @description :: A model definition.  Represents a database table/collection/etc.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    code: { type: 'string', required: true },
    name: { type: 'string', required: true },
    type: { type: 'string', required: true },
    logo: { type: 'string', defaultsTo: '' },
    address: { type: 'string', defaultsTo: '' },
    province: { type: 'json', defaultsTo: {} },
    status: {type: 'number', defaultsTo: 0, columnType: 'integer'},//0,1
  },



};

