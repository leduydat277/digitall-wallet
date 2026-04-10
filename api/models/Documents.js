/**
 * Document.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    code: { type: 'string', required: true },
    name: { type: 'string', required: true },
    data: { type: 'json', defaultsTo: {} }, // html
    documentId: { type: 'string', required: true },
    documentType: { type: 'string', required: true }, //passport
  },

};

