/**
 * CBS_Customer.js
 *
 * @description :: this model store customer when create account for bank like saving, loan
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

const ObjectId = require('mongodb').ObjectId;

module.exports = {
  STATUS: {
    ACTIVE: 'active',
    LOCKED: 'locked',
    DELETED: 'deleted',
    INIT: 'init',
  },
  attributes: {
    walletCustomerId: {type: 'string'}, // customer e-wallet id
    cbsCustomerCode: {type: 'string'}, // customer code in CBS
    phone: {type: 'string'},
    phoneCode: {type: 'string', allowNull: true},
    status: {
      type: 'string',
      isIn: ['pending', 'active', 'locked', 'deleted'],
      defaultsTo: 'active',
    },
    company: {type: 'string'}, // company ID for Employee loan (From corporate portal),
    gender: {type: 'string'},
    birth: {type: 'ref', columnType: 'datetime'},
    fullName: {type: 'string'},
    paperNumber: {type: 'string'},
    paperType: {type: 'string'},
    customerType: {type: 'string'},
    client: {type: 'string'},
    attemptCIF: {type: 'number', defaultsTo: 0},
    attemptLinkedBank: {type: 'number', defaultsTo: 0},
    messageError: {type: 'string'},
  },

  bootstrap: () => {}
}