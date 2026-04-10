/**
 * Pocket.js
 * Moi pocket chi co 1 currency
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

const ObjectId = require('mongodb').ObjectId;
const moment = require('moment');
const Decimal128 = require('mongodb').Decimal128;

module.exports = {
  BALANCE_FIELDS: ['user', 'id', 'balance', 'currency'],
  PUBLIC_FIELDS: ['user', 'client', 'name', 'category', 'type', 'isDefault', 'balance', 'currency'],
  TRANSACTION_FIELDS: ['user', 'phone', 'code', 'citizenId', 'client', 'name', 'type', 'balance', 'currency', 'status', 'transDate', 'checksum'],
  TYPE: {
    PRIMARY: 'prim',
    SECONDARY: '2nd'
  },
  STATUS: {
    PENDING: 'pending',// initial state when create user on database
    INIT: 'init',// initial state when create user on database
    ACTIVE: 'active',// status of active user, after finish all registration
    INACTIVE: 'inactive',// status of active user, after finish all registration
    LOCKED: 'locked',// status when user's locked by admin
    // DEACTIVATED: 'deleted',// user is deleted by admin
    CLOSED: 'closed',// user is deleted by admin
    SUSPEND: 'suspend',
    CFR6: 'CFR6',
    CFR7: 'CFR7',
    BLACKLIST: 'blacklist', GENERAL_FRAUD: "generalFraud",
  },
  attributes: {
    code: { type: 'string', required: false }, // walletId
    citizenId: { type: 'string', required: false }, // citizenId
    user: { type: 'string', required: true },//{customerId || agentId || merchantId}
    phone: { type: 'string', required: true },
    client: { type: 'string', required: true }, //  customer/agent/merchant

    name: { type: 'string', required: true },

    category: { type: 'string', isIn: ['bank', 'wallet', 'card'], defaultsTo: 'wallet' },

    type: { type: 'string', isIn: ['prim', '2nd'], defaultsTo: '2nd' },
    isDefault: { type: 'boolean', defaultsTo: false },//pocket use to pay default ( is pocket default of system)

    balance: { type: 'ref', columnType: 'decimal' }, // {currency: value}
    suspend: { type: 'number', defaultsTo: 0, columnType: 'integer' }, // {currency: value} - khi user tao voucher, phai tam giu 1 so tien = amount, luu vao day

    /**
     * {serviceId: {period: {date: {currency: {amount, numTrs}}}}} - daily, weekly, monthly, lifetime
     *
     */
    recordTradings: { type: 'json', defaultsTo: {} },

    currency: { type: 'string', required: true },

    status: { type: 'string', defaultsTo: 'active' },//active, pending, inactive

    transDate: { type: 'ref', columnType: 'datetime' },

    /**
     * @description to prevent edit balance manually (not processed)
     */
    checksum: { type: 'string', required: true },//md5(balance + user + phone + client)
    devGrp: { type: 'number', defaultsTo: 0, columnType: 'integer' },//for only dev

    settlement: { type: 'string', isIn: ['immediately', 'T-n'], defaultsTo: 'immediately' },
    n: { type: 'number', columnType: 'integer', defaultsTo: 1 }
  },

  debit: async function (pocketId, amount, dbSession) {
    try {
      const pocketCollection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('pocket');
      let increaseAmount = -amount;

      let pocket = await calculateChecksum(pocketId, increaseAmount, dbSession);

      await pocketCollection.updateOne({ _id: ObjectId(pocketId) }, {
        $set: {
          updatedAt: new Date(),
          transDate: pocket.transDate,
          checksum: pocket.checksum
        },
        $inc: {
          balance: increaseAmount
        }
      }, { session: dbSession });

    } catch (e) {
      sails.log(e);
      throw e;
    }
  },

  credit: async function (pocketId, amount, dbSession) {
    try {
      const pocketCollection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('pocket');
      let increaseAmount = amount;

      let pocket = await calculateChecksum(pocketId, increaseAmount, dbSession);

      await pocketCollection.updateOne({ _id: ObjectId(pocketId) }, {
        $set: {
          updatedAt: new Date(),
          transDate: pocket.transDate,
          checksum: pocket.checksum
        },
        $inc: {
          balance: increaseAmount
        }
      }, { session: dbSession });
      return { status: 0, errorMsg: 'Success' }
    } catch (e) {
      sails.log(e);
      throw e;
    }
  },

  /**
 * case only sender or receiver
 * case normal (both sender and receiver)
 * case internal account, need validate balance ??? => should not
 * need to validate aggregate/agent balance (other actor receiving commission from transaction) ???
 * @param {*} input 
 * @returns 
 */
  validateLimitBalance: async function (input, actors = [], dbSession) {
    let result = { errorCode: 0, errorMsg: 'No Error', detail: {} }

    const getBalanceLimits = (actor, input, offers) => {

      let minBalance = Number(input[`configMin${actor}Balance`]), maxBalance = Number(input[`configMax${actor}Balance`])
      if (input[`${actor}OfferId`] && (minBalance == null || maxBalance == null)) {
        let offer = offers.find(o => o._id.toString() == input[`${actor}OfferId`]);

        minBalance = Number(offer.primPocketConfig?.[input.Currency || Config.data.LOCAL_CURRENCY.value]?.min)
        maxBalance = Number(offer.primPocketConfig?.[input.Currency || Config.data.LOCAL_CURRENCY.value]?.max)
      } 
      return { minBalance, maxBalance }
    }

    try {

      const offerIds = [], pocketIds = [];
      actors.forEach(actor => {
        if (input[`${actor}Id`]) {
          pocketIds.push(ObjectId(input[`${actor}Id`]));
        }
        if (input[`${actor}OfferId`]) {
          offerIds.push(ObjectId(input[`${actor}OfferId`]));
        }
      })
      const pocketCollection = mongoConnector.getCollection(Pocket.tableName);
      const offerCollection = mongoConnector.getCollection(Pocket.tableName);

      const pockets = await pocketCollection.find({ _id: { $in: pocketIds } }, { session: dbSession }).toArray();
      const offers = await offerCollection.find({ _id: { $in: offerIds } }, { session: dbSession }).toArray();

      for (const actor of actors) {
        if (input[`${actor}Id`] && input[`${actor}Settlements`] !== 'immediately') {

          let { minBalance, maxBalance } = getBalanceLimits(actor, input, offers)

          let pocket = pockets.find(p => p._id.toString() == input[`${actor}Id`])
          pocket.balance = Number(pocket.balance.toString());
          result.detail[actor] = { minBalance, maxBalance, balance: pocket.balance }

          if (minBalance > pocket.balance || maxBalance < pocket.balance) {
            result.errorCode = 1;
            result.errorMsg = `Balance ${pocket.balance} is not in range ${minBalance} - ${maxBalance}`;
            break;
          }
        }
      }
    } catch (e) {
      log.logFile('Pocket', 'validateLimitBalance', 'error', e);
      result.errorCode = 1;
      result.errorMsg = 'Validate user balance was failed';
    }

    return result
  },


  isValidPocket: (pocket) => {
    let checksum = generateChecksum(pocket);
    return checksum === pocket.checksum;
  },
  getChecksumData: pocket => {
    if (!pocket) return null;
    if (typeof pocket.balance !== 'number')
      pocket.balance = Number(pocket.balance.toString());

    return pocket.balance + '~' +
      pocket.user + '-' +
      pocket.phone + '|' +
      pocket.phone + ':' +
      pocket.client + '-' +
      (pocket.code || '') + '|' +
      (pocket.citizenId || '') + ':' + '$' +
      pocket.currency + '~' +
      moment(pocket.transDate).toISOString()
  },

  getBalances: async (opts, selectFields) => {
    opts = opts || {};
    let pockets = selectFields ? await Pocket.find(opts).select(selectFields) : await Pocket.find(opts);
    let pocketIds = pockets.map(p => p.id);
    let balanceDiff = await Pocket.getDiffBalance(pocketIds);
    pockets.forEach(p => {
      if (typeof p.balance !== 'number')
        p.balance = Number(p.balance.toString());
      p.balance += balanceDiff[p.id] || 0;
    });

    return pockets;
  },

  getBalance: async (opts, selectFields) => {
    opts = opts || {};
    let pocketObject = selectFields ? await Pocket.findOne(opts).select(selectFields) : await Pocket.findOne(opts);
    if (typeof pocketObject.balance !== 'number')
      pocketObject.balance = Number(pocketObject.balance.toString());
    let pocketIds = [ObjectId(pocketObject.id)];
    let balanceDiff = await Pocket.getDiffBalance(pocketIds);
    if (balanceDiff && pocketObject) {
      pocketObject.balance += balanceDiff[pocketObject.id] || 0;
    }
    return pocketObject;
  },

  getDiffBalance: async (pocketIds) => {
    let balanceSummary = await PocketEntry.getDatastore().manager.collection(PocketEntry.tableName).aggregate(
      [
        { $match: { $or: [{ debit: { $in: pocketIds }, statusDebit: 'pending' }, { credit: { $in: pocketIds }, statusCredit: 'pending' }] } },
        {
          $group: {
            _id: { debit: "$debit", debitN: "$debitN", statusDebit: "$statusDebit", date: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, credit: "$credit", creditN: "$creditN", statusCredit: "$statusCredit" },
            amount: { $sum: "$amount" },
            count: { $sum: 1 }
          }
        }
      ]
    ).toArray();

    let balanceDiff = {};
    balanceSummary.forEach(group => {
      if (group._id.debit && group._id.statusDebit == 'pending') {
        balanceDiff[group._id.debit] = balanceDiff[group._id.debit] || 0;
        balanceDiff[group._id.debit] -= group.amount;
      }

      if (group._id.credit && group._id.statusCredit == 'pending') {
        balanceDiff[group._id.credit] = balanceDiff[group._id.credit] || 0;
        balanceDiff[group._id.credit] += group.amount;
      }
    })
    return balanceDiff

  },

  checkCreatingChecksumFailed: () => {
    const FAILED_CHECKSUM = 'D41D8CD98F00B204E9800998ECF8427E';//MD5(undefined)
    Pocket.find({ where: { checksum: FAILED_CHECKSUM }, limit: 1 }).then(found => {
      if (found.length == 1) {
        Task.create({
          name: 'Correct pocket from generating wrong checksum',
          cronType: Task.CRON_TYPE.DATE,
          taskType: Task.TASK_TYPE.CRONJOB,
          date: moment().startOf('date').add(2, 'minutes').add(24, 'hours').toDate(),//new Date(2019,10,18,14,40,0,0).toISOString(),
          meta: {},
          model: 'Pocket',
          action: 'correctFailedChecksums',
          status: Task.STATUS.ACTIVE
        }).then(rs => { console.log('task checksum created') })
        return console.log('found');
      }
      console.log('not found');
    })
  },

  correctFailedChecksums: () => {
    console.log('task checksum executing...')
    // const FAILED_CHECKSUM = 'D41D8CD98F00B204E9800998ECF8427E';//MD5(undefined)
    Pocket.find(/*{where: {checksum: FAILED_CHECKSUM}}*/).then(failedPockets => {
      console.log('failed checksum: ', failedPockets.length)
      if (failedPockets.length == 0) {
        return;
      }
      failedPockets.forEach((p, i) => {
        setTimeout(() => {
          console.log('fix checksum: ', p.id, generateChecksum(p))
          Pocket.updateOne({ id: p.id }, { checksum: generateChecksum(p) }).then(rs => { });
        }, i * 30)
      })
    })
  },

  createPocket: async function (userId, userPhone, userClient, pocketType, pocketCurrency, pocketName, settlement, n, isDefault) {
    if (!userId || !userPhone || userClient || !pocketCurrency || !pocketType)
      return null;
    let transDate = new Date();
    return await Pocket.create({
      user: userId, phone: userPhone, client: userClient,
      name: pocketName || '', type: pocketType,
      currency: pocketCurrency, isDefault: isDefault || false,
      transDate: transDate,
      settlement, n,
      balance: Decimal128.fromString('0'),
      checksum: generateChecksum({
        user: userId, phone: userPhone, client: userClient,
        balance: 0,
        currency: pocketCurrency,
        transDate: transDate
      })
    });
  },

  createPrimaryPocket: async (user, client) => {
    try {
      let transDate = new Date();
      log.logFile('Pocket', 'handleUserCreated', 'Event User created !!!', { user });
      if (!user.id || !user.phone || !client) {
        return null;
      }
      let poc = await Pocket.findOne({ user: user.id, phone: user.phone, client: client, type: 'prim' });
      if (!poc) {
        poc = await Pocket.create({
          user: user.id, phone: user.phone, client: client,
          name: 'Primary Pocket', type: 'prim',
          currency: Config.data.LOCAL_CURRENCY.value, isDefault: true,
          transDate: transDate,
          balance: Decimal128.fromString('0'),
          checksum: generateChecksum({
            user: user.id, phone: user.phone, client: client,
            balance: 0,
            currency: Config.data.LOCAL_CURRENCY.value,
            transDate: transDate
          })
        });
      }
      return poc;
    } catch (err) {
      log.logFile('Pocket', 'createPrimaryPocket', 'FAIL !!!', { err: err.stack, user: user.id });
      return null;
    }
  },

  cronjobInternalPocketSettlementImpl: async function (meta) {
    let { pocketId, amount, eventId } = meta;

    let dbSession = mongoConnector.getSession();
    try {
      await dbSession.withTransaction(async function () {
        //const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(Pocket.tableName);
        await Pocket.credit(pocketId, amount, dbSession);

        const eventColl = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(MessageEvent.tableName);
        await eventColl.updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'done', finishedAt: new Date() } }, { session: dbSession });
      })
    } catch (e) {
      console.log('cronjobInternalPocketSettlementImpl FAILED: ', e);
      await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'failed', errorMsg: e.message, finishedAt: new Date() } });
    }
  },
  createPrimaryPocketACID: async (params) => {
    const dbSession = mongoConnector.getSession();
    const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(Pocket.tableName);
    try {
      let { user, phone, citizenId, walletId, client } = params;
      if (!user || !phone || !citizenId || !walletId || !client) return respCode.INVALID_PARAMS;

      let valueToCreate = {
        ...common.getDefaultFieldValue('pocket'),
        user, phone, client,
        code: walletId, citizenId,
        name: 'Primary Pocket', type: 'prim',
        currency: Config.data.LOCAL_CURRENCY.value, isDefault: true,
        transDate: new Date(),
        balance: Decimal128.fromString('0'),
        status: Pocket.STATUS.ACTIVE,
        createdAt: new Date()
      }
      valueToCreate.checksum = generateChecksum({ ...valueToCreate, balance: 0 });

      await dbSession.withTransaction(async function () {
        let poc = await collection.findOne({ user: user, client: client, code: walletId, type: 'prim' }, { session: dbSession });
        if (!poc) await collection.insertOne(valueToCreate, { session: dbSession });
      })

      return { err: 0 }
    } catch (err) {
      log.logFile('Pocket', 'createPrimaryPocketACID', 'ERROR', err);
      return respCode.INTERNAL_SERVER_ERROR;
    } finally {
      dbSession.endSession();
    }
  },

  bootstrap: () => {
    //    pubsub.subscribe('CUSTOMER_CREATED', handleCustomerCreated);
    // pubsub.subscribe('AGENT_CREATED', handleAgentCreated);
    // pubsub.subscribe('MERCHANT_CREATED', handleMerchantCreated);
    pubsub.subscribe('USER_CREATED', handleUserCreated);

    // pubsub.subscribe('TRANSACTION_SUCCESS', handleTransactionSuccess);

    // Pocket.checkCreatingChecksumFailed();
  },
  getChecksum: (pocket) => generateChecksum(pocket)
};

let handleCustomerCreated = (msg, data) => {
  let customer = (data.user) ? data.user : data.customer;

  let transDate = new Date();
  log.logFile('Pocket', 'handleCustomerCreated', 'Event Customer created !!!', { customer });
  Pocket.findOne({ user: customer.id, phone: customer.phone, client: 'customer', type: 'prim' }).then(poc => {
    if (!poc) {
      Pocket.create({
        user: customer.id, phone: customer.phone, client: 'customer',
        name: 'Primary Pocket', type: 'prim',
        currency: Config.data.LOCAL_CURRENCY.value, isDefault: true,
        // transDate: transDate.toISOString(),
        transDate: transDate,
        balance: Decimal128.fromString('0'),
        checksum: generateChecksum({
          user: customer.id, phone: customer.phone, client: 'customer',
          balance: 0,
          currency: Config.data.LOCAL_CURRENCY.value,
          transDate: transDate
        })
      }).then(pocket => {
        log.logFile('Pocket', 'handleCustomerCreated', 'SUCCESS !!!', { customer: customer.id, pocket });
      }, err => {
        log.logFile('Pocket', 'handleCustomerCreated', 'FAIL !!!', { err: err.message, customer: customer.id });
      })
    }
  }, err => {
    log.logFile('Pocket', 'handleCustomerCreated', 'FAIL !!!', { err: err.stack, customer: customer.id });

  })
};

let handleAgentCreated = (msg, data) => {
  let agent = data.user;
  let transDate = new Date();

  log.logFile('Pocket', 'handleAgentCreated', 'Event Agent created !!!', { agent });
  Pocket.findOne({ user: agent.id, phone: agent.phone, client: 'agent', type: 'prim' }).then(poc => {
    if (!poc) {
      Pocket.create({
        user: agent.id, phone: agent.phone, client: 'agent',
        name: 'Primary Pocket', type: 'prim',
        currency: Config.data.LOCAL_CURRENCY.value, isDefault: true,
        // transDate: transDate.toISOString(),
        transDate: transDate,
        balance: Decimal128.fromString('0'),
        checksum: generateChecksum({
          user: agent.id, phone: agent.phone, client: 'agent',
          balance: 0,
          currency: Config.data.LOCAL_CURRENCY.value,
          transDate: transDate
        })
      }).then(pocket => {
        log.logFile('Balance', 'handleAgentCreated', 'SUCCESS !!!', { agent: agent.id, pocket });
      }, err => {
        log.logFile('Balance', 'handleAgentCreated', 'FAIL !!!', { err: err.message, agent: agent.id });
      })
    }
  }, err => {
    log.logFile('Pocket', 'handleAgentCreated', 'FAIL !!!', { err: err.stack, agent: agent.id });

  })

}

let handleMerchantCreated = (msg, data) => {
  let merchant = data.user;

  log.logFile('Pocket', 'handleMerchantCreated', 'Event Merchant created !!!', { merchant });
  let transDate = new Date();
  Pocket.findOne({ user: merchant.id, phone: merchant.phone, client: 'merchant', type: 'prim' }).then(poc => {
    if (!poc) {
      Pocket.create({
        user: merchant.id, phone: merchant.phone, client: 'merchant',
        name: 'Primary Pocket', type: 'prim',
        currency: Config.data.LOCAL_CURRENCY.value, isDefault: true,
        // transDate: transDate.toISOString(),
        transDate: transDate,
        balance: Decimal128.fromString('0'),
        checksum: generateChecksum({
          user: merchant.id, phone: merchant.phone, client: 'merchant',
          balance: 0,
          currency: Config.data.LOCAL_CURRENCY.value,
          transDate: transDate
        })
      }).then(pocket => {
        log.logFile('Balance', 'handleMerchantCreated', 'SUCCESS !!!', { merchant: merchant.id, pocket });
      }, err => {
        log.logFile('Balance', 'handleMerchantCreated', 'FAIL !!!', { err: err.message, merchant: merchant.id });
      })
    }
  }, err => {
    log.logFile('Pocket', 'handleMerchantCreated', 'FAIL !!!', { err: err.stack, merchant: merchant.id });

  })
}

let handleCurrencyCreated = (msg, data) => {
  let currency = data.currency;

  let query = {};
  query[`balances.${currency.code}`] = null;
  let valueToSet = {};

  valueToSet[`balances.${currency.code}`] = 0;
  valueToSet[`suspends.${currency.code}`] = 0;

  Pocket.update(query, valueToSet).then(rs => {
    log.logFile('Pocket', 'handleCurrencyCreated', 'SUCCESS !!!', { currency });
  }, err => {
    log.logFile('Pocket', 'handleCurrencyCreated', 'FAIL !!!', { err: err.message, currency });
  })
}

let generateChecksum = (pocket) => {
  let checksum = crypto.GenerateSignature({ input: Pocket.getChecksumData(pocket), key: configEnv.RSA_CHECKSUM_KEY });
  return checksum;
}

let calculateChecksum = async function (pocketId, incAmt, dbSession) {
  const pocketColl = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('pocket');
  let pocket = await pocketColl.findOne({ _id: ObjectId(pocketId) }, { session: dbSession });
  pocket.balance = parseFloat(pocket.balance);
  let balanceParts = String(pocket.balance).split('.');
  let digitLength = balanceParts.length > 1 ? balanceParts[1].length : 0

  let decimalDigits = 5;
  try {
    decimalDigits = Config.data.MONEY_SETTING.subConfigs[`${pocket.currency}_DECIMAL_DIGITS`].value;
  } catch (e) {
  }

  decimalDigits = Math.max(decimalDigits, digitLength);
  pocket.balance = common.roundMoneyUp(pocket.balance + incAmt, decimalDigits);
  pocket.transDate = new Date();
  pocket.checksum = generateChecksum(pocket);
  return pocket;
}

let handleUserCreated = (msg, data) => {
  let user = (data.user) ? data.user : data.user;

  let transDate = new Date();
  log.logFile('Pocket', 'handleUserCreated', 'Event User created !!!', { user });
  Pocket.findOne({ user: user.id, phone: user.phone, client: user.client, type: 'prim' }).then(poc => {
    if (!poc) {
      Pocket.create({
        user: user.id, phone: user.phone, client: user.client,
        name: 'Primary Pocket', type: 'prim',
        currency: Config.data.LOCAL_CURRENCY.value, isDefault: true,
        // transDate: transDate.toISOString(),
        transDate: transDate,
        balance: Decimal128.fromString('0'),
        checksum: generateChecksum({
          user: user.id, phone: user.phone, client: user.client,
          balance: 0,
          currency: Config.data.LOCAL_CURRENCY.value,
          transDate: transDate
        })
      }).then(pocket => {
        log.logFile('Pocket', 'handleUserCreated', 'SUCCESS !!!', { user: user.id, pocket });
      }, err => {
        log.logFile('Pocket', 'handleUserCreated', 'FAIL !!!', { err: err.message, user: user.id });
      })
    }
  }, err => {
    log.logFile('Pocket', 'handleUserCreated', 'FAIL !!!', { err: err.stack, user: user.id });

  })
};



