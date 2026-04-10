/**
 * Document.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    code: { type: 'string' },
    name: { type: 'string', required: true },
    format: { type: 'string' }, // html
    type: { type: 'string', required: true }
  },

};

