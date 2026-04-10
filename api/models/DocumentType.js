/**
 * DocumentType.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    documentId: { type: 'string', required: true }, // 80000001
    code: { type: 'string', required: true },// PASSPORT, NEWNRIC, OLDNRIC
    name: { type: 'string', required: true },
    basicConfig: { type: 'json', defaultsTo: {} }, //
    additional: { type: 'json', defaultsTo: {} },



  },

};

