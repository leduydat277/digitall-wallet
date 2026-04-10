/**
 * DocumentFormat.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    name: { type: 'string', required: true },
    format: { type: 'string', isIn: ['number', 'boolean', 'integer', 'float', 'double', 'string', 'json', 'array', 'datetime'], defaultsTo: 'string' },
    minLength: { type: 'number', defaultsTo: 0, columnType: 'integer' },
    maxLength: { type: 'number', defaultsTo: 0, columnType: 'integer' },
    regex: { type: 'string', defaultsTo: '' },

  }



};

