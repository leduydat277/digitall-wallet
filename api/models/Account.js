/**
 * Chart of Account
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {
  ACCOUNTING: {
    ASSETS: 'assets',
    INCOME: 'income',
    LIABILITY: 'liability',
    EQUITY: 'equity',
    EXPENSE: 'expense',
  },
  ACCOUNTS: {
  },
  ACCOUNT_CODE: {

  },
  // triggerAction: ['history'],//history',
  attributes: {
    code: { type: 'string', required: true }, // code = gl_code-currency
    name: { type: 'string', required: true },
    type: { type: 'string', isIn: ['assets', 'income', 'liability', 'equity', 'expense'], required: true },
    desc: { type: 'string', defaultsTo: '', allowNull: true },
    balance: { type: 'number', defaultsTo: 0 },//close balance
    openBalance: { type: 'number', defaultsTo: 0 },//open balance
    currency: { type: 'string', defaultsTo: '', allowNull: true },
    currencyGLCode: { type: 'string', defaultsTo: '', allowNull: true },
    parent: { type: 'string', defaultsTo: '', allowNull: true },
    level: { type: 'string', isIn: ['GL Level', 'Product Level'], allowNull: true },
    createdBy: { type: 'json' },
    updatedBy: { type: 'json' },
  },

  /**
   * @description for sails 0.12, has no supported transaction to lock model yet
   * @param glAccountCode
   * @param amount
   * @returns {Promise<void>}
   */
  debit_nontransaction: function (glAccountCode, currency, amount) {
    return new Promise((resolve, reject) => {
      let accountToDebit = Account.ACCOUNTS[glAccountCode];
      //console.log('debit account Code: ', glAccountCode)
      let increaseAmount = accountToDebit.type === 'assets' || accountToDebit.type === 'expense' ? amount : -amount

      Account.native((err, collection) => {
        collection.updateOne(
          { code: glAccountCode, currency },
          {
            $set: { updatedAt: new Date() },
            $inc: {
              balance: increaseAmount
            }
          }
        ).then((rs) => {
          resolve({ status: 0, errorMsg: 'Success' });
        }, err => {
          resolve({ status: 1, errorMsg: err.message });
        });
      });
    })
  },

  debit: async function (glAccountCode, currency, amount, dbSession) {
    try {

      let increaseAmount = glAccountCode.startsWith('A') || glAccountCode.startsWith('E') ? amount : -amount

      const accountCollection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('account');
      await accountCollection.updateOne({ code: glAccountCode, currency }, {

        $inc: {
          balance: increaseAmount
        }
      }, { session: dbSession });
      return { status: 0, errorMsg: 'Success' }
    } catch (e) {
      sails.log(e)
      throw e;
    }
  },

  /**
   * @description for sails 0.12, has no supported transaction to lock model yet
   * @param glAccountCode
   * @param amount
   * @returns {Promise<void>}
   */
  credit_nontransaction: function (glAccountCode, currency, amount) {
    return new Promise((resolve, reject) => {
      let accountToCredit = Account.ACCOUNTS[glAccountCode];
      //console.log('credit account Code: ', glAccountCode)
      let increaseAmount = accountToCredit.type === 'assets' || accountToCredit.type === 'expense' ? -amount : amount

      Account.native((err, collection) => {
        collection.updateOne(
          { code: glAccountCode, currency },
          {
            $set: { updatedAt: new Date() },
            $inc: {
              balance: increaseAmount
            }
          }
        ).then((rs) => {
          resolve({ status: 0, errorMsg: 'Success' });
        }, err => {
          resolve({ status: 1, errorMsg: err.message });
        });
      });
    })
  },

  credit: async function (glAccountCode, currency, amount, dbSession) {
    try {

      let increaseAmount = glAccountCode.startsWith('A') || glAccountCode.startsWith('E') ? -amount : amount

      const accountCollection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('account');
      await accountCollection.updateOne({ code: glAccountCode, currency }, {
        //$set: { updatedAt: new Date() },
        $inc: {
          balance: increaseAmount
        }
      }, { session: dbSession });
      return { status: 0, errorMsg: 'Success' }
    } catch (e) {
      sails.log(e)
      throw e;
    }
  },

  bootstrap: () => {
    pubsub.subscribe('ACCOUNT_CREATED', handleAccountCreated);
    pubsub.subscribe('ACCOUNT_UPDATED', handleAccountUpdated);
    pubsub.subscribe('ACCOUNT_DELETED', handleAccountDeleted);

    pubsub.subscribe('CURRENCY_CREATED', handleCurrencyCreated);
    pubsub.subscribe('CURRENCY_DELETED', handleCurrencyDeleted);

    refreshAccounts();
  }
};

let refreshAccounts = (msg, data) => {
  Account.find({ where: {}, select: ['code', 'name', 'desc', 'currency', 'level', 'parent', 'type', 'balance'] }).then(accounts => {
    accounts.forEach(account => {
      Account.ACCOUNTS[account.code] = account;
    });
  })
}

let handleAccountCreated = (msg, data) => {
  let account = data.account;
  Currency.find({ code: { '!=': account.currency } }).then(currencies => {
    currencies.forEach(c => {
      Account.create({
        code: `${account.code}`,
        name: account.name, type: account.type, level: account.level, desc: account.desc, parent: account.parent,
        currency: c.code,
        currencyGLCode: c.glCode
      }).then(rs => {
      }, err => { log.logFile('Account', 'handleAccountCreated', 'FAIL - Creating GL Account error', { message: err.message, account, currency: c }) })

    })
  })
}

let handleAccountUpdated = (msg, data) => {
  let account = data.account;
  Account.update({ code: account.code, id: { '!=': account.id } }, {
    name: account.name, type: account.type, desc: account.desc, parent: account.parent, level: account.level
  }).then(rs => {

  }, err => {
    log.logFile('Account', 'handleAccountUpdated', 'FAIL - Updating GL Account error', { message: err.message, account })
  })
}

let handleAccountDeleted = (msg, data) => {
  let account = data.account;

  Account.delete({ code: account.code }).then(rs => {

  }, err => {
    log.logFile('Account', 'handleAccountDeleted', 'FAIL - Deleting GL Account error', { message: err.message, account })
  })
}

let handleCurrencyCreated = (msg, data) => {
  let currency = data.currency;
  Account.find({ currency: ['', null] }).then(accounts => {
    accounts.forEach(act => {
      Account.create({
        code: `${act.code}`,
        name: act.name, type: act.type, desc: act.desc, parent: act.parent, level: act.level,
        currency: currency.code,
        currencyGLCode: currency.glCode
      }).then(rs => {
      }, err => { log.logFile('Account', 'handleCurrencyCreated', 'FAIL - Creating GL Account error', { message: err.message, account: act, currency }) })
    });
  })
}

let handleCurrencyDeleted = (msg, data) => {
  let currency = data.currency;
  Account.delete({ currency: currency.code }).then(accounts => {

  }, err => {
    log.logFile('Account', 'handleCurrencyDeleted', 'FAIL - Deleting GL Account error', { message: err.message, currency })
  })
}

