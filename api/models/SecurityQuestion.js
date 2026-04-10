/**
 * SecurityQuestion.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    question: { type: 'json', required: true, unique: true }, // {en: '', my: ''}
    status: { type: 'string', isIn: ['active', 'inactive'], defaultsTo: 'active' },
    isDeleted: { type: 'boolean', defaultsTo: false },
    note: { type: 'string', defaultsTo: '' },
    createdBy: { type: 'json', defaultsTo: {} },
    updatedBy: { type: 'json', defaultsTo: {} }
  },

  encryptSecurityQuestion: function (answer) {
    return crypto.GenerateSignature({ input: answer, key: configEnv.RSA_SECURITY_QUESTION_KEY });
  }

};

