/**
 * Core/Card.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  PUBLIC_FIELDS: ['name', 'brand', 'cardScheme', 'number', 'type', 'expiryMonth', 'expiryYear', 'issueDate'],

  TYPE: {
    DOMES: 'domes',//domestic
    INTER: 'inter'//international
  },
  attributes: {
    user: { type: 'string', required: true }, //id customer
    client: { type: 'string', required: true },

    name: { type: 'string', defaultsTo: '' },
    brand: { type: 'string', required: true },
    number: { type: 'string', required: true },
    cardScheme: { type: 'string', required: true },

    expiryMonth: { type: 'string' },
    expiryYear: { type: 'string' },
    issueDate: { type: 'string' },

    token: { type: 'string', required: true },
    status3ds: { type: 'string', defaultsTo: 'false' },
    type: { type: 'string', defaultsTo: 'domes', isIn: ['domes', 'inter'] }
  }
};

