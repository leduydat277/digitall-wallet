/**
 * Core/Auth.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

const moment = require('moment');
let ObjectId = require('mongodb').ObjectId;

module.exports = {
  STATUS: {
    PENDING: 'pending',// initial state when create user on database
    INIT: 'init',// initial state when create user on database
    ACTIVE: 'active',// status of active user, after finish all registration
    INACTIVE: 'inactive',// status of active user, after finish all registration
    LOCKED: 'locked',// status when user's locked by admin
    //DEACTIVATED: 'deleted',// user is deleted by admin
    CLOSED: 'closed',// user is deleted by admin
    SUSPEND: 'suspend',
    CFR6: 'CFR6',
    CFR7: 'CFR7',
    BLACKLIST: 'blacklist', GENERAL_FRAUD: "generalFraud",
  },
  attributes: {
    user: { type: 'string', required: true },// refer to user id
    code: { type: 'string', required: true, unique: true },// walletId
    citizenId: { type: 'string', required: false },
    phone: { type: 'string', required: true }, // phone of user
    // citizenId: { type: 'string', required: false }, // phone of user
    password: { type: 'string', required: false }, // MPIN of user
    pin: { type: 'string', allowNull: true }, //password of user
    longpassword: { type: 'string', allowNull: true, defaultsTo: '' }, //password of user
    askChangePwd: { type: 'boolean', defaultsTo: false }, // ask to change the password when logging in for the first time.
    client: { type: 'string', required: true },// customer/agent/officer
    status: { type: 'string', isIn: ['active', 'pending', 'locked', 'closed', 'inactive', 'suspend', 'CFR6', 'CFR7', 'blacklist', 'generalFraud'], defaultsTo: 'active' },
    lockedAt: { type: 'ref', columnType: 'datetime' }, //  locked at => user is locked at time
    lockedUntil: { type: 'ref', columnType: 'datetime' },// locked Until => time to open account
    // lockedEvents: { type: 'json', columnType: 'array', defaultsTo: [] },  //[{event: is url of event, lockedUntil:time is locked until, lockedAt: Time is locked}]
    unLockedAt: { type: 'ref', columnType: 'datetime' }, //  locked at => user is locked at time
    // lockedDevices: { type: 'json', columnType: 'array', defaultsTo: [] },//[{deviceId, lockedUntil,lockedAt, deviceId,events:[{event, lockedUntil, lockedAt,status}]}]
    language: { type: 'string', defaultsTo: 'en', allowNull: true },
    lockedEvents: { type: 'json', defaultsTo: {} },  //[{event: is url of event, lockedUntil:time is locked until, lockedAt: Time is locked}]
    lockedDevices: { type: 'json', defaultsTo: {} },//[{deviceId, lockedUntil,lockedAt, deviceId,events:[{event, lockedUntil, lockedAt,status}]}]
    owner: { type: 'json' }, //if this is sub user, it's  who manager the user - {id, code}
    organizationName: { type: 'string', allowNull: true },
    organizationId: { type: 'string', unique: true, allowNull: true },//format= 40+2(type corporate)+ 000001  (4002000001)
    updatedBy: { type: 'json', defaultsTo: {} }, //{id, name, phone,code},

    checksum: { type: 'string', required: false },
    lastPass: { type: 'json', defaultsTo: [] },
    securityQuestion: { type: 'json', defaultsTo: {} },
    changedSecurityQuestionAt: { type: 'ref', columnType: 'datetime' },
    expiredAt: { type: 'ref', columnType: 'datetime' },
  },

  checkAuthExisted: async (params) => {
    let { citizenId, phone, client } = params;
    if (!citizenId || !phone || !client) return respCode.INVALID_PARAMS;

    try {
      let auth = await Auth.find({ client, status: { '!=': Auth.STATUS.CLOSED }, or: [{ citizenId }, { phone }] }).limit(2);
      if (!auth.length) return respCode.ERR_NOEXISTED_ACCOUNT;

      return { err: 0, message: 'Success', data: { isValid: auth.length === 1 && auth[0].citizenId === citizenId && auth[0].phone === phone && auth[0].status === Auth.STATUS.ACTIVE, } };
    } catch (e) {
      log.logFile('Auth', 'checkAuthExisted', 'error', e);
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },

  createAuth: (opts) => {
    return new Promise((resolve, reject) => {
      let { user, code, phone, password, client, status, pin, longpassword } = opts;
      if (!user || !code || !phone || !password || !client)
        return reject();
      
      opts.askChangePwd = true
      opts.password = auth.hashPassword(opts.password);
      if (pin) opts.pin = crypto.encryptAdvance(pin, configEnv.ENCRYPT_PASSWORD);
      if (longpassword) opts.longpassword = crypto.encryptAdvance(longpassword, configEnv.ENCRYPT_PASSWORD);
      opts.checksum = crypto.GenerateSignature({ input: Auth.getChecksumData(opts), key: configEnv.RSA_CHECKSUM_KEY })
      Auth.create(opts).then(auth => {
        resolve(auth);
      }, err => {
        reject(err)
      });
    });
  },

  createAuthACID: async (otps) => {
    const dbSession = mongoConnector.getSession();
    try {
      let { password, userId, client, userStatus = Auth.STATUS.INIT } = otps
      if (!password || !userId || !client) return respCode.INVALID_PARAMS;

      let result = { err: 0, message: 'Success' }
      await dbSession.withTransaction(async function () {
        const userColl = mongoConnector.getCollection(client.toLowerCase());
        const autlColl = mongoConnector.getCollection(Auth.tableName);

        let user = await userColl.find({ _id: ObjectId(userId), status: userStatus }, { limit: 1, session: dbSession }).toArray();
        user = user[0]
        if (!user) result.err = 7010
        else {
          let valueToCreate = {
            ...common.getDefaultFieldValue('auth'),
            createdAt: new Date(),
            updatedAt: new Date(),
            password: sails.services.auth.hashPassword(password),
            user: userId,
            phone: user.phone,
            citizenId: user.citizenId,
            code: user.code,
            client: client,
            status: Auth.STATUS.ACTIVE
          }

          let auth = await autlColl.find({ user: userId, status: { '$ne': Auth.STATUS.CLOSED } }, { limit: 1, session: dbSession }).toArray();
          if (auth.length) {
            result = respCode.ERR_EXISTED_DATA;
          } else {
            valueToCreate.checksum = crypto.GenerateSignature({ input: Auth.getChecksumData(valueToCreate), key: configEnv.RSA_CHECKSUM_KEY })
            let rs = await autlColl.insertOne(valueToCreate, { session: dbSession });

            rs = rs.ops[0];
            rs.id = rs._id.toString();
            delete rs._id;

            result.data = rs
          }
        }
      })

      return result
    } catch (error) {
      log.logFile('Auth', 'createAuthACID', 'ERROR', error.stack);
      return respCode.INTERNAL_SERVER_ERROR
    } finally {
      dbSession.endSession();
    }
  },

  updateAuth: (opts) => {
    return new Promise((resolve, reject) => {
      let { user, code, phone, password } = opts;
      if (!user || !code || !phone || !password)
        return reject();
      password = auth.hashPassword(password);
      let checksum = crypto.GenerateSignature({ input: Auth.getChecksumData({ ...opts, password }), key: configEnv.RSA_CHECKSUM_KEY })
      Auth.update({ user, code }, { password, checksum }).then(rs => {
        resolve(rs);
      }, err => {
        reject(err)
      });
    });
  },
  // Dev01 edit 28/10 with input add variable for PIN, Auth securiy

  VerifyPINAsync: async function (opts) {
    let { user, PIN, transRefId, url, deviceId, ip } = opts;
    let pinObj = await Auth.findOne({ 'user': user.id });
    if (!PIN || !pinObj || !auth.comparePassword(PIN, pinObj.password)) {
  
      
      let authenFailureLogs = await AuthHistory.handleAuthorizationFailure({
        user: user.id, phone: user.phone, client: user.client, lockEvent: url, type: constant.AUTH_METHOD.PIN, deviceId, ip, createdBy: user, transRefId
      })
      return { errorCode: 9074, errorMsg: 'Transaction PIN not match', status: 1, authenFailureLogs: authenFailureLogs };
    } else {
      if (pinObj.checksum && !Auth.isValidAuth(pinObj)) {
             
        let authenFailureLogs = await AuthHistory.handleAuthorizationFailure({
          user: user.id, phone: user.phone, client: user.client, lockEvent: url, type: constant.AUTH_METHOD.PIN, deviceId, ip, createdBy: user, transRefId
        })
        return { errorCode: 9074, errorMsg: 'Transaction PIN not match', status: 1, authenFailureLogs: authenFailureLogs };
      }
      pubsub.publish('RESET_PIN_OTP_FAILED', {
        user: user.id, phone: user.phone, client: user.client, lockEvent: url, type: constant.AUTH_METHOD.PIN, deviceId, ip, createdBy: user, transRefId
      });
      return { errorCode: 0, errorMsg: '', status: 0 };
    }
  },

 

  bootstrap: async () => {
    pubsub.subscribe('BANK_CREATE_ADMIN', handleBankCreated);
  },
  getChecksumData: (auth = {}) => {
    auth.securityQuestion = auth.securityQuestion || {}
    auth.lastPass = auth.lastPass || []
    return auth.user + '-' +
      auth.phone + '-' +
      auth.client + '-' +
      auth.password + '-' +
      auth.code + '-' +
      (auth.pin || '') + '-' +
      (auth.longpassword || '') + '-' +
      (auth.organizationId || '') + '-' +
      (auth.status || 'active') + '-' +
      JSON.stringify(auth.lastPass) + '-' +
      JSON.stringify(auth.securityQuestion) + '-' +
      (auth.changedSecurityQuestionAt ? auth.changedSecurityQuestionAt.toISOString() : '') + '-' +
      (auth.expiredAt ? auth.expiredAt.toISOString() : '');
    // auth.createdAt.toISOString();
  },
  isValidAuth: (auth) => {
    let input = Auth.getChecksumData(auth);
    let checksum = crypto.GenerateSignature({ input: input, key: configEnv.RSA_CHECKSUM_KEY });
    return checksum === auth.checksum;
  },
  initChecksumForExisted: async () => {
    try {
      const limitRecord = 500;
      let skip = 0;

      while (true) {
        const auths = await Auth.find({ where: { or: [{ checksum: '' }, { checksum: null }], client: { '!=': 'officer' } } }).skip(skip).limit(limitRecord);

        auths.forEach(auth => {
          eventStream.publishEvent(eventStream.EVENT_TYPE.PARALLEL, {
            className: 'auth',
            funcName: 'initChecksum',
            metadata: { auth: auth }
          });
        })

        skip += auths.length;
        if (auths.length < limitRecord) break;
      }

      console.log('auth-initChecksumForExisted finished')
    } catch (e) { }
  },
  initChecksum: async (meta) => {
    try {
      let { auth } = meta;
      if (!auth) return;

      auth.createdAt = moment(auth.createdAt)
      auth.changedSecurityQuestionAt = auth.changedSecurityQuestionAt ? moment(auth.changedSecurityQuestionAt) : ''
      let checksum = crypto.GenerateSignature({ input: Auth.getChecksumData(auth), key: configEnv.RSA_CHECKSUM_KEY });
      return await Auth.getDatastore().manager.collection(Auth.tableName).updateOne({ _id: ObjectId(auth.id) }, { $set: { checksum, updatedAt: new Date() } });
    } catch (e) {
      console.log('auth - initChecksum error ', e.message);
    }
  },
 
  
  updateDevice: async (opts) => {
    try {
      const { userId, phone, firebaseToken, client, deviceId, deviceStatus, citizenId } = opts;
      if (!client || !deviceId || !userId || !citizenId) return respCode.INVALID_PARAMS;
      let result = await Device.updateDevice({ id: userId, phone, client, citizenId }, firebaseToken, client, deviceId, deviceStatus);

      const needVerify = (!result || result.status != Device.STATUS.ACTIVE) ? 1 : 0;

      return { err: 0, needVerify, device: result }
    } catch (err) {
      log.logFile('Auth', 'updateDevice', 'error', err);
      return respCode.INTERNAL_SERVER_ERROR;
    }
  }
};

let handleBankCreated = async function (msg, data) {
  let account = data.data
  let code = await common.createCode('bank', 10);
  if (account) {
    let value = {
      password: auth.hashPassword(Config.data.BANK_CONFIG.subConfigs.PASSWORD_DEFAULT.value),
      user: account.id,
      code: code,
      phone: account.phone,
      client: 'bank'
    }

    await Auth.create(value)

  }
}
