/**
 * DataSource.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    name: { type: 'string', required: true },
    collection: { type: 'string', required: true },
    method: { type: 'json', required: true, columnType: 'array' },
    select: { type: 'json', required: true, columnType: 'array' },
    createdBy: { type: 'json' },
    updatedBy: { type: 'json' }
  },

};

