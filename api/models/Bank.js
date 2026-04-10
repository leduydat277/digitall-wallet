/**
 * Bank.js
 *
 * @description :: A model definition.  Represents a database table/collection/etc.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {
  PUBLIC_FIELDS: ['bankName', 'bankType', 'address', 'logo', 'status'],
  attributes: {
    code: { type: 'string', unique: true },
    bankName: { type: 'string', required: true },
    phone: { type: 'string', allowNull: true },// username login of bank 
    bankType: { type: 'string', isIn: ['Commercial Banks', 'Co-operative Banks', 'Central Bank', 'Functions of Central Bank', 'Industrial Banks', 'Agricultural Banks', 'Savings Bank', 'Foreign Exchange Banks', 'Exchange Banks', 'Private Bankers', 'Chit Funds'] },
    address: { type: 'string', allowNull: true },
    logo: { type: 'string', allowNull: true },
    trustAccountNumber: { type: 'string', allowNull: true },
    operationAccountNumber: { type: 'string', allowNull: true },
    trustAccountName: { type: 'string', allowNull: true },
    operationAccountName: { type: 'string', allowNull: true },
    incomeGL: { type: 'string', allowNull: true },
    expenseGL: { type: 'string', allowNull: true },
    status: { type: 'string', defaultsTo: 'active', isIn: ['active', 'pending', 'locked'] },//active, pending, inactive
    isDeleted: { type: 'boolean', defaultsTo: false },
    isDefault: { type: 'boolean', defaultsTo: false },
    swiftCode: { type: 'string', required: true },
    createdBy: { type: 'json' },//{id, name, roles, client}
    updatedBy: { type: 'json' }//{id, name, roles, client}
  },
  cache: {},
  bootstrap: () => {
    pubsub.subscribe('BANK_CREATED', refreshBank);
    pubsub.subscribe('BANK_UPDATED', refreshBank);
    pubsub.subscribe('BANK_DELETED', refreshBank);
    pubsub.subscribe('BANK_ACTIVATED', refreshBank);
    pubsub.subscribe('BANK_LOCKED', refreshBank);
    pubsub.subscribe('BANK_CREATE_ADMIN', refreshBank);


    refreshBank();
  },




};
let refreshBank = (msg, data) => {
  Bank.find().then(ls => {
    Bank.cache = {};
    ls.forEach(f => {
      Bank.cache[f.id] = f;
    });


  })
}


