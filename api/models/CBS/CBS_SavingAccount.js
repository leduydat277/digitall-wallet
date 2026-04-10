/**
 * CBSAccount.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {
  attributes: {
    walletCustomerId: { type: 'string', required: true, }, // customer e-wallet id
    cbsCustomerCode: { type: 'string', required: true }, // customer code in CBS
    amount: { type: 'number' },
    status: {
      type: 'string',
      isIn: ['pending', 'active', 'locked', 'closed'],
      defaultsTo: 'pending',
    },
    cbsAccountNumber: { type: 'string', required: true },
    phone: { type: 'string' },
    phoneCode: { type: 'string' },
    openDate: { type: 'ref', columnType: 'datetime' },
    closedDate: { type: 'ref', columnType: 'datetime' },
    maturityDate: { type: 'ref', columnType: 'datetime' },
    catalogCode: { type: 'string' },
    catalogName: { type: 'string' },
    interestRateString: { type: 'string' },
    interestRate: { type: 'number' },
    estimateInterestRate: { type: 'json', defaultsTo: {} },
    withDraw: { type: 'json' }
  },
  validateFXAccount: async function (accountNumber, user) {
    try {
      if (!accountNumber || !user.phone) {
        return false;
      }
      const query = {phone: user.phone, cbsAccountNumber: accountNumber};
      const [deposits] = await CBS_SavingAccount.find({
        where: query,
        select: ['status'],
      }).limit(1);

      if (!deposits) {
        log.logFile('CBS_SavingAccount', 'validateFXAccount', 'not found saving account', query);
        return false;
      }
      log.logFile('CBS_SavingAccount', 'validateFXAccount', 'found saving account', query);
      return true;
    } catch (error) {
      log.logFile('CBS_SavingAccount', 'validateFXAccount', 'error', error.stack);
    }
  },
};
