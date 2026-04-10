/**
 * Core/AuthHistory.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */
const moment = require('moment')

module.exports = {

  attributes: {
    // code: { type: 'string', required: true },
    user: { type: 'string', allowNull: true }, //id  of user
    phone: { type: 'string' }, //phone  of user
    client: { type: 'string', required: true },// customer or agent or merchant or officer
    lockEvent: { type: 'string', defaultsTo: '' },// is url of request ( Ex:api/user/login)
    transRefId: { type: 'string', required: false, allowNull: true }, //refer to transactionTrail, id of transactionTrail
    status: { type: 'string', isIn: ['active', 'expired'], defaultsTo: 'active' },
    type: { type: 'string', isIn: ['otp', 'pin', 'resetPin'], defaultsTo: 'pin' },
    deviceId: { type: 'string', required: true },
    deviceName: { type: 'string', allowNull: true },
    ip: { type: 'string', required: false, allowNull: true },
    createdBy: { type: 'json', required: true }, //id of user
  },

  bootstrap: () => {

    pubsub.subscribe('PIN_OTP_FAILED', handleAuthorizationFailure)
    pubsub.subscribe('RESET_PIN_OTP_FAILED', handleResetAuthorizationFailure)

  },

  handleAuthorizationFailure: (data) => handleAuthorizationFailure('', data)
};

let handleAuthorizationFailure = async (msg, data) => {
  let { phone, user, client, lockEvent, transRefId, status, type, deviceId, ip, createdBy } = data;
  try {
    //record one time getting failure
    let deviceInfo = deviceId && phone && client ? await Device.find({ deviceId, client }).select(['deviceName']).limit(1) : '';
    data.deviceName = deviceInfo && deviceInfo.length > 0 ? deviceInfo[0].deviceName : "";
    await AuthHistory.create(data);
    //get bruteforce setting
    let bruteForce = BruteForce.cache[lockEvent + '-' + client + '-' + constant.STATUS.ACTIVE];
    if (!bruteForce || moment().diff(moment(bruteForce.timeout), 'minutes') >= 0) {
      bruteForce = await BruteForce.findOne({ lockEvent, client, status: constant.STATUS.ACTIVE });
      if (bruteForce) {
        bruteForce.timeout = moment().add(5, 'minutes').toDate();//minutes
        BruteForce.cache[lockEvent + '-' + client + '-' + constant.STATUS.ACTIVE] = bruteForce;
      }
    }
    if (!bruteForce) return;
    bruteForce.blockRule = ''

    let maxResetBlockInputTime = 0, arrayInputIndex = [];
    bruteForce.blockInputs.forEach(block => {
      arrayInputIndex.push(block.inputIndex)
      maxResetBlockInputTime = Math.max(maxResetBlockInputTime, Number(block.resetBlockInputTime));
    })
    let query = {
      user, client, lockEvent,
      createdAt: {
        ">=": new Date(moment().subtract(maxResetBlockInputTime, 'minutes')),
        "<=": new Date(),
      },
      status: constant.STATUS.ACTIVE, deviceId: bruteForce.limitBy == 'device' ? deviceId : null
    }
    Object.keys(query).forEach(key => { !query[key] && delete query[key] });

    let failureAuthLogs = await AuthHistory.find(query);
    let totalFailureAuth = failureAuthLogs.length
    // let blockInputLen = bruteForce.blockInputs.length;
    console.log('failuresInBlock', bruteForce)
    console.log('failureAuthLogs', failureAuthLogs)

    let lockoutIndex = 0
    arrayInputIndex = arrayInputIndex.filter(i => Number(i) >= totalFailureAuth)
    for (const i = 0; i < arrayInputIndex.length; i++) {
      lockoutIndex = Math.max(totalFailureAuth, Number(arrayInputIndex[i]))
      if (lockoutIndex >= Number(arrayInputIndex[i])) break;
    }
    // let failuresInBlock = [], currentBlockIndex = 0
    // for (let i = 0; i < blockInputLen; i++) {
    //   let block = bruteForce.blockInputs[i];
    //   failuresInBlock = failureAuthLogs.filter(log => moment().diff(moment(log.createdAt), 'minutes') <= Number(block.resetBlockInputTime));
    //   if (failuresInBlock.length >= Number(block.inputIndex)) {
    //     console.log('lock', failuresInBlock.length, Number(block.inputIndex))
    //     bruteForce.blockRule = block;
    //     break;
    //   }
    // }
    let blockRule = bruteForce.blockInputs.find(i => i.inputIndex == lockoutIndex)
    let remainingIncorrectTimes = Number(blockRule.inputIndex) - totalFailureAuth
    if (remainingIncorrectTimes === 0) bruteForce.blockRule = blockRule
    mapToBlockFunction({ user, client, lockEvent, transRefId, status, type, deviceId, ip, createdBy, bruteForce });
    return { remainingIncorrectTimes, lockTime: bruteForce.blockRule?.lockTime }
    // let handlers = { 'device': handleBlockOnDevice, 'account': handleBlockOnAccount, 'accountOnDevice': handleBlockAccountOnDevice };
    // if (bruteForce.blockRule && handlers[bruteForce.lockType]) {//handle lock
    //   await handlers[bruteForce.lockType]({ user, client, lockEvent, transRefId, status, type, deviceId, ip, createdBy, bruteForce })
    // }

  } catch (err) {
    log.logFile('AuthHistoryController', 'handleBlockOnDevice', err.stack);
    sails.log(err);
    return -1;
  }
}

let handleResetAuthorizationFailure = async (msg, data) => {
  let { phone, user, client, lockEvent, transRefId, status, type, deviceId, ip, createdBy } = data;
  try {
    await AuthHistory.update({ user, client, lockEvent, type }).set({ status: 'expired' });
  } catch (e) {
    log.logFile('AuthHistoryController', 'handleResetAuthorizationFailure', 'error', err);
  }
}

const mapToBlockFunction = async ({ user, client, lockEvent, transRefId, status, type, deviceId, ip, createdBy, bruteForce }) => {
  let handlers = { 'device': handleBlockOnDevice, 'account': handleBlockOnAccount, 'accountOnDevice': handleBlockAccountOnDevice };
  if (bruteForce.blockRule && handlers[bruteForce.lockType]) {//handle lock
    await handlers[bruteForce.lockType]({ user, client, lockEvent, transRefId, status, type, deviceId, ip, createdBy, bruteForce })
  }
}

let handleBlockOnDevice = async (data) => {
  try {
    let { user, client, lockEvent, transRefId, status, type, deviceId, ip, createdBy, bruteForce } = data;
    let query = { deviceId, client }
    if (client == 'officer' && user) query['user.id'] = user;

    let dataToSet = {
      lockedUntil: !bruteForce.blockRule.isRequireSupport ? new Date(moment().add(bruteForce.blockRule.lockTime, 'minutes').toDate()) : '',
      lockedAt: new Date(),
      // status: bruteForce.blockRule.isRequireSupport ? constant.STATUS.LOCKED : null
    };
    if (bruteForce.blockRule.isRequireSupport) {
      dataToSet.status = constant.STATUS.LOCKED;
    }

    let valueToSet = null;
    if (bruteForce.isLockedAll)
      valueToSet = { $set: dataToSet }
    else {
      valueToSet = {
        $set: { lockedAt: new Date(), lockedUntil: dataToSet.lockedUntil },
      }
      valueToSet['$set'][`lockedEvents.${lockEvent}`] = dataToSet

    }

    let collection = Device.getDatastore().manager.collection(Device.tableName);
    let updated = await collection.updateOne(query, valueToSet);
    if (updated && updated.result.n == 0) {
      //no Device found => create new Device
      let valueToInitLock = { deviceId, client }
      if (bruteForce.isLockedAll)
        valueToInitLock = Object.assign(valueToInitLock, valueToSet['$set']);
      else {
        let lockEventData = {};
        lockEventData[lockEvent] = valueToSet['$set'][`lockedEvents.${lockEvent}`];
        valueToInitLock = Object.assign(valueToInitLock, { lockedEvents: lockEventData, lockedAt: new Date() });
      }
      valueToInitLock.checksum = crypto.GenerateSignature({ input: Device.getChecksumData(valueToInitLock), key: configEnv.RSA_CHECKSUM_KEY });
      await Device.create(valueToInitLock);
    }
  } catch (err) {
    sails.log(err);
    log.logFile('AuthHistoryController', 'handleBlockOnDevice', err.stack);
  }
}

let handleBlockOnAccount = async (data) => {
  try {
    let { user, client, lockEvent, transRefId, status, type, deviceId, ip, createdBy, bruteForce } = data;

    let dataToSet = {
      lockedUntil: !bruteForce.blockRule.isRequireSupport ? new Date(moment().add(bruteForce.blockRule.lockTime, 'minutes').toDate()) : '',
      lockedAt: new Date(),
      // status: bruteForce.blockRule.isRequireSupport ? constant.STATUS.LOCKED : null
    };
    if (bruteForce.blockRule.isRequireSupport) {
      dataToSet.status = constant.STATUS.LOCKED;
    }
    let query = { user, client }, valueToSet = { $set: dataToSet };
    if (!bruteForce.isLockedAll) {
      valueToSet = { $set: { lockedAt: new Date(), lockedUntil: dataToSet.lockedUntil } }
      valueToSet['$set'][`lockedEvents.${lockEvent}`] = dataToSet;
    }
    let updated = await Auth.getDatastore().manager.collection(Auth.tableName).updateOne(query, valueToSet);
    if (bruteForce.isLockedAll) {
      await sails.models[client].updateOne({ id: user }).set({ status: constant.STATUS.LOCKED })
    }
    pubsub.publish('HANDLE_BLOCK_ACCOUNT', data);

  } catch (err) {
    log.logFile('AuthHistoryController', 'handleBlockOnAccount', err.stack);
    sails.log(err);
  }
}

let handleBlockAccountOnDevice = async (data) => {
  try {
    let { user, client, lockEvent, transRefId, status, type, deviceId, ip, createdBy, bruteForce } = data;

    let query = { user, client };
    let dataToSet = {
      lockedUntil: !bruteForce.blockRule.isRequireSupport ? new Date(moment().add(bruteForce.blockRule.lockTime, 'minutes').toDate()) : '',
      status: bruteForce.blockRule.isRequireSupport ? constant.STATUS.LOCKED : constant.STATUS.ACTIVE,
      lockedAt: new Date()
    }
    let valueToSet = { $set: { lockedAt: new Date() } };
    if (bruteForce.isLockedAll) {
      valueToSet['$set'][`lockedDevices.${deviceId}`] = dataToSet;
    } else {
      valueToSet['$set'][`lockedDevices.${deviceId}.events.${lockEvent}`] = dataToSet;
    }

    let collection = Auth.getDatastore().manager.collection(Auth.tableName);
    let updated = await collection.updateOne(query, valueToSet);
  } catch (err) {
    log.logFile('AuthHistoryController', 'handleBlockAccountOnDevice', err.stack);
    sails.log(err);
  }
}

