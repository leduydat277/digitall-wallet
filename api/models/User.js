/**
 * User.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */
const moment = require('moment');
const ObjectId = require('mongodb').ObjectId;
const { loadSecurityQuestionConfig } = require('../controllers/UserController');
const CustomerController = require('../controllers/CustomerController');
module.exports = {

  attributes: {
    code: { type: 'string', required: true },
    name: { type: 'string', required: true },
    regName: { type: 'string', defaultsTo: '' },

    phone: { type: 'string', required: true },
    email: { type: 'string', defaultsTo: '', allowNull: true },
    birth: { type: 'ref', columnType: 'datetime' },
    gender: { type: 'string', isIn: ['Male', 'Female'], defaultsTo: 'Male' },
    roles: { type: 'json', defaultsTo: [], columnType: 'array' },//roles for subagent
    avatar: { type: 'string', defaultsTo: '', allowNull: true },
    township: { type: 'json', defaultsTo: {} }, // {code:1, name: "abg"}

    province: { type: 'json', defaultsTo: {} },
    country: { type: 'json', defaultsTo: {} },
    acquirer: { type: 'json', defaultsTo: {} },
    ownerInfo: { type: 'json' },
    openHoursType: { type: 'string', defaultsTo: "customHour", allowNull: true },//["24/7", "customHour"]
    openHours: { type: 'json', defaultsTo: [], columnType: 'array' },
    agreementContract: { type: 'json', defaultsTo: [], columnType: 'array' },
    businessDocuments: { type: 'json', defaultsTo: [], columnType: 'array' },
    shopImages: { type: 'json', defaultsTo: [], columnType: 'array' },
    address: { type: 'string', allowNull: true },

    owner: { type: 'json' },// if this is sub agent user, it's agent who manager the user - {id, code, phone, name, regName, roles}

    offer: { type: 'string', defaultsTo: '', allowNull: true },//id offer factory - hang nguoi dung


    status: { type: 'string', defaultsTo: 'pending' },//active, pending, inactive
    lockedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    activatedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    statusChangedAt: { type: 'ref', columnType: 'datetime' },

    /**
     * @description indecated user is doing transaction or not, if doing transaction then lock user
     */
    state: { type: 'string', isIn: ['released', 'inProgress'], defaultsTo: 'released' },

    contract: { type: 'string', defaultsTo: '', allowNull: true },
    contractNo: { type: 'string', defaultsTo: '', allowNull: true },

    createdBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    updatedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}


    typeRegister: { type: 'string', allowNull: true },// customer create on admin protal or register from app
    channel: { type: 'string', defaultsTo: 'customer', allowNull: true },//  officer, customer, agent, merchant  //(officer: admin portal, customer:DIGITAL WALLET, agent:AYA PARTNER, merchant: AYA SHOP)
    type: { type: 'string', defaultsTo: 'retail', allowNull: true }, //[Retail, Corporate]
    qrcode: { type: 'string', defaultsTo: '', allowNull: true },
    portrait: { type: 'string', allowNull: true },
    createdAt: { type: 'ref', columnType: 'datetime' },
    updatedAt: { type: 'ref', columnType: 'datetime' },
    client: { type: 'string', required: true },// customer/agent/officer


  },

  /**
             * @author  Dev02
             * @function: createToken
             * @creator : Dev02 init function
             * @editor1 : Dev02 19/12/2019 : check status( if status != Token.STATUS.ACCESS), change refreshToken
         */

  createToken: async (otps) => {
    try {
      let { user, client, deviceId, status, channel, ip } = otps;
      if (!user || !client)
        throw false;
      let token = await Token.createNewToken({ user, client, deviceId: deviceId || '', status, channel, ip });
      if (token) {
        if (status != null && status != undefined && status != Token.STATUS.ACCESS) {
          return ({
            token: {
              token: token.token,
              expiredAt: token.expiredAt
            }
          })
        }
        else {
          let refreshToken = await RefreshToken.createRefreshToken({ token: token.token, user, client, deviceId });
          if (refreshToken) {
            return ({
              token: {
                token: token.token,
                expiredAt: token.expiredAt
              },
              refreshToken: {
                token: refreshToken.refreshToken,
                expiredAt: refreshToken.expiredAt
              }
            });//client check status to create password or login with password
          }
          else {
            throw false;
          }
        }
      }
      else {
        throw false
      }
    } catch (err) {
      throw err
    }

  },

  /****
           * @author Dev02
           * @function: createTokenV2 (Only create token)
           * @creator  : Dev02: init function
        */
  createTokenV2: async (otps) => {
    try {
      let { user, client, deviceId, status, ip, channel } = otps;
      if (!user || !client)
        throw false;
      let token = await Token.createNewToken({ user, client, deviceId: deviceId || '', status, ip, channel });
      if (token) {
        return ({
          token: {
            token: token.token,
            expiredAt: token.expiredAt
          }
        })

      }
      else {
        throw false
      }
    } catch (err) {
      throw err
    }

  },

  destroyToken: async (opts) => {
    try {
      let { user, client, deviceId, channel } = opts;
      let criteria = { user, client };
      if (deviceId)
        criteria.deviceId = deviceId;
      if (channel) {
        criteria.channel = channel;
      }
      let ls = await Token.find(criteria);
      if (ls && ls.length) {
        let histories = [];
        ls.forEach(token => {
          histories.push({
            action: 'delete',
            refId: token.id,
            data: token
          })
        });
        await TokenHistory.createEach(histories);
      }
      let removed = await Token.destroy(criteria);
      let rs = await RefreshToken.destroy(criteria);
      return ({})
    } catch (err) {
      log.logFile("User", 'destroyToken', err.stack)
      return ({})
    }

  },

  createPasswordV2: async (opts) => {
    try {
      let { password, user, client } = opts;
      let objAuth = await Auth.findOne({ user: user.id });
      if (objAuth) {
        return respCode.ERR_EXISTED_DATA;
      }
      password = auth.hashPassword(password);
      let checksum = crypto.GenerateSignature({ input: Auth.getChecksumData({ user: user.id, client, phone: user.phone, password }), key: configEnv.RSA_CHECKSUM_KEY })
      let authObj = await Auth.create({ user: user.id, code: user.code, phone: user.phone, client: client, password, checksum });
      return { ...respCode.OK, auth: authObj };
    } catch (err) {
      log.logFile('UserCtrl', 'createPasswordV2', err.stack);
      return respCode.INTERNAL_SERVER_ERROR;

    }
  },


  verifyAction: (input) => {
    return new Promise((resolve, reject) => {
      let { otp, pin, user, client, deviceId, url, ip } = input;
      if (Config.data.CONFIG_KYC.subConfigs.TYPE.value == 'OTP' && otp) {
        OTP.checkOTPV2({ phone: user.phone, client: client.code, otp, type: OTP.TYPE.UPDATE_KYC, status: 0, deviceId, url, ip, user }).then(check => {
          if (check.status === 0) {
            resolve(respCode.OK);
          } else {
            resolve(check.message);
          }
        }, err => {
          
          resolve(respCode.ERR_INVALID_OTP);
        })
      }
      else if (Config.data.CONFIG_KYC.subConfigs.TYPE.value == 'PIN' && pin) {
        let authQuery = {
          or: [{
            phone: user.phone
          }, { code: user.phone }], client: client.code
        };
        Auth.findOne(authQuery).then(auths => {
          if (auths) {
            if (!sails.services.auth.comparePassword(pin, auths.password)) {
              // return res.error(respCode.get(res, respCode.ERR_WRONG_PASSWORD));
              reject(respCode.ERR_WRONG_USER_OR_PASSWORD);
            } else {
              if (auths.checksum && !Auth.isValidAuth(auths)) {
                // return res.error(respCode.get(res, respCode.ERR_WRONG_PASSWORD));
                return reject(respCode.ERR_WRONG_USER_OR_PASSWORD);
              }
              resolve(respCode.OK);
            }
          }

        }, err => {
          res.serverError();
        })

      }

      else if (Config.data.CONFIG_KYC.subConfigs.TYPE.value == '2FA' && pin && otp) {
        let authQuery = {
          or: [{
            phone: user.phone
          }, { code: user.phone }], client: client.code
        };
        Auth.findOne(authQuery).then(auths => {
          if (auths) {
            if (!sails.services.auth.comparePassword(pin, auths.password)) {
              pubsub.publish('PIN_OTP_FAILED', {
                phone, client: client, lockEvent: url, type: constant.AUTH_METHOD.PIN, deviceId, ip, createdBy: { phone, client }, user
              });
              return resolve(respCode.ERR_WRONG_USER_OR_PASSWORD)
            } else {
              if ((auths.checksum && !Auth.isValidAuth(auths))) {
                pubsub.publish('PIN_OTP_FAILED', {
                  phone, client: client, lockEvent: url, type: constant.AUTH_METHOD.PIN, deviceId, ip, createdBy: { phone, client }, user
                });
                return resolve(respCode.ERR_WRONG_USER_OR_PASSWORD);
              }
              OTP.checkOTPV2({ phone: user.phone, client: client.code, otp, type: OTP.TYPE.UPDATE_KYC, status: 0, deviceId, url, ip, user }).then(check => {
                if (check.status === 0) {
                  resolve(respCode.OK);
                } else {
                  resolve(check.message);
                }
              }, err => {
                resolve(respCode.ERR_INVALID_OTP);
              })
            }
          }

        }, err => {
          res.serverError();
        })

      }
      else if (Config.data.CONFIG_KYC.subConfigs.TYPE.value == 'NO2FA') {
        resolve(respCode.OK);
      }
      else {
        resolve(respCode.INVALID_PARAMS)
      }

    })
  },

  getTransactionGroupServiceByUser: async (req, res) => {
    try {
      let { serviceType, startDate, endDate, typeTime, user, client } = req.body;


      if (!typeTime || !user || !client) {
        return res.invalidParams();

      }
      if (typeTime == 'daily') {
        startDate = moment().startOf('day').format();
        endDate = moment().endOf('day').format();


      }
      if (typeTime == 'quarter') {
        startDate = moment().startOf('quarter').format();
        endDate = moment().endOf('quarter').format();

      }
      if (typeTime == 'weekly') {
        startDate = moment().startOf('isoWeek').format();;
        endDate = moment().endOf('isoWeek').format();
      }
      if (typeTime == 'monthly') {
        startDate = moment().startOf('month').format();
        endDate = moment().endOf('month').format();
      }
      if (typeTime == 'annually') {
        startDate = moment().startOf('year').format();
        endDate = moment().endOf('year').format();
      }



      if (!startDate || !endDate) {
        return res.invalidParams();
      }

      let query = [
        {
          '$match': {
            'createdAt': {
              "$gte": new Date(moment(startDate).startOf('day').format()),
              "$lte": new Date(moment(endDate).endOf('day').format())
            },
            $or: [{
              "sender.id": user,
              "sender.client": client
            }, {
              "receiver.id": user,
              "receiver.client": client
            }]
          }
        }, {
          '$group': {
            '_id': {
              'name': '$name',
              'currency': '$currency',
              'serviceId': '$service'
            },
            'amount': {
              '$sum': '$amount'
            },
            'numTrans': {
              '$sum': 1
            }
          }
        }
      ]
      Object.keys(query).forEach(key => { (query[key] == null || query[key] == "") && delete query[key] })
      try {
        let db = Transaction.getDatastore().manager;
        let collection = db.collection(Transaction.tableName);


        collection.aggregate(query).toArray(function (err, results) {
          if (err) return res.serverError()
          results.forEach(item => {
            item.serviceId = item._id.serviceId,
              item.name = item._id.name;

          })
          return res.ok({ data: results })
        })
      } catch (err) {
        return res.serverError()
      }

    } catch (err) {
      res.serverError()

    }

  },

  checkExistUser: async (opts) => {
    let { phone, citizenId, client, comparisonDate } = opts;
    if (!phone || !citizenId || !client) return respCode.INVALID_PARAMS;

    try {
      let users = await sails.models[client.toLowerCase()].find({ phone, status: { "!=": constant.STATUS.CLOSED } }).select(['name', 'phone', 'status', 'citizenId', 'createdAt', 'code']).limit(2);
      if (!users.length) return respCode.ERR_NOEXISTED_ACCOUNT;
      if (users.length == 2 || !(users.length === 1 && users[0].citizenId === citizenId && users[0].phone === phone)) return respCode.BAD_REQUEST;

      let user = users[0]
      let userDocument = await UserDocument.getLatestDocumentByCitizenId({ citizenId })
      let merchantInfo = await Merchant.findOne({ code: user.code, status: { '!=': constant.STATUS.CLOSED } });

      delete user.id
      return { err: 0, message: respCode.ERR_EXISTED_ACCOUNT.message, user: { ...user, comparisonDate, isMigrated: !!merchantInfo }, userDocument: userDocument?.data }
    } catch (e) {
      log.logFile('User', 'checkExistUser', 'error', e.stack);
      return respCode.INTERNAL_SERVER_ERROR;
    }

  },

  insertAccountACID: async (opts) => {
    let { phone, client, citizenId } = opts;
    if (!phone || !client || !citizenId) return respCode.INVALID_PARAMS;
    try {
      let valueToCreate = {
        ...common.getDefaultFieldValue(client),
        code: common.createCodeMixData(phone, client), // draft code, will be replaced after approved
        phone: phone,
        citizenId: citizenId,
        createdAt: new Date()
      }

      const dbSession = mongoConnector.getSession();
      const collection = mongoConnector.getCollection(client.toLowerCase());
      let result = { ...respCode.OK }
      await dbSession.withTransaction(async function () {
        let existed = await collection.find({ phone, status: { '$ne': constant.STATUS.CLOSED } }, { limit: 2, session: dbSession }).toArray();
        if (!existed.length) {
          let rs = await collection.insertOne(valueToCreate, { session: dbSession });
          result.data = rs.ops[0];
        } else if (existed.length === 1 && existed[0].citizenId === citizenId && existed[0].phone === phone) {
          result.data = existed[0]
        } else result.err = 7010

        if (result.err == 200) {
          result.data.id = result.data._id.toString();
          delete result.data._id;
        }
      })

      return result;
    } catch (e) {
      log.logFile('User', 'insertAccountACID', 'ERROR', e);
      return respCode.INTERNAL_SERVER_ERROR
    }
  },
  userUpdateDocument: async (criteria, params) => {
    let { phone, nric, client, status } = criteria;
    try {
      let user = await sails.models[client.toLowerCase()].findOne({ phone, nric, status });
      if (!user) return respCode.NOT_FOUND;
    } catch (e) {
      log.logFile('User', 'userUpdateDocument', 'ERROR', e);
      return respCode.INTERNAL_SERVER_ERROR
    }
  },
  generateToken: async (otps) => {
    try {
      let { userId, client, tokenType, deviceId, ip } = otps
      if (!userId || !client || !tokenType || !deviceId) return { ...respCode.INVALID_PARAMS }
      await User.destroyToken({ user: userId, client: client });
      let tokenInfo = await User.createToken({ user: userId, client: client, status: Token.STATUS[tokenType], deviceId: deviceId, ip: ip });
      return { ...respCode.OK, data: { ...tokenInfo } }
    } catch (error) {
      log.logFile('User', 'generateToken', 'ERROR', error.stack);
      return respCode.INTERNAL_SERVER_ERROR
    }
  },

  loadSecurityQuestionConfigs: async (otps) => {
    try {
      // let { tokenInfo } = otps
      let config = loadSecurityQuestionConfig()

      let sqlist = await SecurityQuestion.find({ where: { status: constant.STATUS.ACTIVE, isDeleted: false }, select: ['question'], limit: config.questionCount }).sort('id desc');
      return { ...respCode.OK, data: { sqlist, sqConfig: config } }
    } catch (error) {
      log.logFile('User', 'loadSecurityQuestionConfig', 'ERROR', error.stack);
      return respCode.INTERNAL_SERVER_ERROR
    }
  },
  findUserByUserId: async (otps) => {
    try {
      let { USERID, PHONE, CLIENT, STATUSKEY } = otps
      if (!USERID && !PHONE || !CLIENT) return { ...respCode.INVALID_PARAMS }
      let options = {}
      if (USERID) options.id = USERID
      if (PHONE) options.phone = PHONE
      if (STATUSKEY) options.status = constant.STATUS[STATUSKEY]
      let rs = await sails.models[String(CLIENT).toLowerCase()].findOne(options)
      if (rs) return { ...respCode.OK, data: { ...rs } }
      return { ...respCode.NOT_FOUND }
    } catch (error) {
      log.logFile('User', 'findUserByUserId', 'ERROR', error.stack);
      return respCode.INTERNAL_SERVER_ERROR
    }
  },

  updateProfileUser: async (params, valueToSet) => {
    try {
      let { USERID, CLIENT, OFFERLEVEL } = params

      if (!USERID || !CLIENT) return { ...respCode.INVALID_PARAMS }

      let valuesConvert = common.convertToNestedFromFlat(valueToSet)
      let valueToUpdate = {
        ...valuesConvert,
        regAt: new Date(),
        status: sails.models[CLIENT].STATUS.ACTIVE || 'active',
      }
      if (OFFERLEVEL) {
        let offer = await OfferFactory.findOne({ level: OFFERLEVEL, role: CLIENT, status: 1 })
        if (offer?.id) valueToUpdate.offer = offer.id
      }
      let updated = await sails.models[CLIENT].updateOne({ id: USERID, status: 'init' }, valueToUpdate);
      return { ...respCode.OK, data: { ...common.filterPublicFields(CLIENT, updated), }, user: { ...updated } }
    } catch (error) {
      log.logFile('User', 'createAuthACID', 'ERROR', error.stack);
      return respCode.INTERNAL_SERVER_ERROR
    }
  },
  resetUserAccount: async (otps) => {
    try {
      let { USERID, CLIENT } = otps

      if (!USERID || !CLIENT) return { ...respCode.INVALID_PARAMS }
      await Auth.destroyOne({ user: USERID, client: CLIENT })
      await sails.models[CLIENT].updateOne({ id: USERID }).set({ status: 'init' })
      return { ...respCode.OK, data: {} }
    } catch (error) {
      log.logFile('User', 'resetUserAccount', 'ERROR', error.stack);
      return respCode.INTERNAL_SERVER_ERROR
    }
  },

  updateSecurityQuestion: async (otps) => {
    try {
      let { securityQuestions, KEYDECRYPT, DECRYPT = 'false', USERID, CLIENT } = otps

      if (String(DECRYPT) == 'true') {
        let mObject = await expression.parse('decryptParameters(type, ciphertext)').evaluate({ key: KEYDECRYPT, ciphertext: securityQuestions });

        securityQuestions = mObject.data;
      }
      let authObj = Auth.findOne({ user: USERID, client: CLIENT })
      let valueToSet = { securityQuestion: {}, changedSecurityQuestionAt: new Date() };
      for (let sq of securityQuestions) {
        let questionId = sq.id;
        valueToSet.securityQuestion[questionId] = SecurityQuestion.encryptSecurityQuestion(sq.answer);
      }
      //update to auth
      valueToSet.checksum = crypto.GenerateSignature({ input: Auth.getChecksumData({ ...authObj, ...valueToSet }), key: configEnv.RSA_CHECKSUM_KEY })
      await Auth.updateOne({ user: USERID, client: CLIENT }, valueToSet);
      return { ...respCode.OK, data: {} }
    } catch (error) {
      log.logFile('User', 'updateSecurityQuestion', 'ERROR', error.stack);
      return respCode.INTERNAL_SERVER_ERROR
    }

  },

  publishEvent: async (otps) => {
    try {
      let { eventName, data } = otps

      if (!eventName || !data) return { ...respCode.INVALID_PARAMS }
      if (['CUSTOMER_CREATED', 'APPROVE_KYC'].includes(eventName)) {
        pubsub.publish(eventName, { user: data });
      }
      return { ...respCode.OK, data: {} }
    } catch (error) {
      log.logFile('User', 'publishEvent', 'ERROR', error.stack);
      return respCode.INTERNAL_SERVER_ERROR
    }
  },

  moveKYCImage: async (otps) => {
    try {
      let { USERID, CLIENT, type, nric, nricFront, nricBack, oldNric, passportImage, passport, modelImage } = otps

      if (!USERID || !CLIENT) return respCode.INVALID_PARAMS
      let user = await sails.models[CLIENT].findOne({ id: USERID });
      if (!user?.id) return respCode.NOT_FOUND
      modelImage = modelImage || (CLIENT + '/' + user.code + '/' + common.uuid());// nếu step trước có thì truyền, ko có thì tạo mới
      let result = {
        user: user.id,
        client: CLIENT,
        phone: user.phone,
        modelImage,
        type,
        infoOld: {
          user: user.id,
          email: user.email,
          nric: user.nric,
          nricImages: user.nricImages,
          address: user.address,
          name: user.name,
          gender: user.gender,
          birth: user.birth,
          portrait: user.portrait,
          livePhoto: user.livePhoto,
          oldNric: user.oldNric ? user.oldNric : '',
          passportInfo: user.passportInfo ? user.passportInfo : { countryCode: "", passportNo: "", expireDate: "" },
          kycType: user.kycType ? user.kycType : '',
          offer: user.offer,
        }
      }
      if (type == constant.KYC_TYPE.NEW_NRIC) {
        let linkFront = await common.copyImage(nricFront, '', modelImage, 'nricFront');
        if (!linkFront) { return respCode.WRONG_FRONT_NRIC_IMAGE }
        let linkBack = await common.copyImage(nricBack, '', modelImage, 'nricBack');
        if (!linkBack) { return respCode.WRONG_BACK_NRIC_IMAGE }
        result.nricImages = {
          front: linkFront, back: linkBack
        }
        result.nric = {
          code: nric.code,
          name: nric.name,
          type: nric.type,
          number: nric.number
        }

      } else if (type == constant.KYC_TYPE.OLD_NRIC) {
        let checkKYC = await validateData.validateUniqueKYC(type, CLIENT, { oldNric: oldNric }, user);
        if (!checkKYC) {
          return respCode.ERR_EXISTED_KYC
        }
        let linkFront = await common.copyImage(nricFront, '', modelImage, 'nricFront');
        if (!linkFront)
          return respCode.WRONG_FRONT_NRIC_IMAGE
        let linkBack = await common.copyImage(nricBack, '', modelImage, 'nricBack');
        if (!linkBack)
          return respCode.WRONG_BACK_NRIC_IMAGE
        result.nricImages = {
          front: linkFront, back: linkBack
        }
        result.oldNric = oldNric
      } else if (type == constant.KYC_TYPE.PASSPORT) {
        let linkPassport = await common.copyImage(passportImage, '', modelImage, 'passportImage');
        if (!linkPassport) {
          return respCode.WRONG_PASSPORT_IMAGE
        }
        result.passportInfo = {
          countryCode: passport.countryCode,
          passportNo: passport.passportNo,
          expireDate: passport.expireDate,
          image: linkPassport
        }
      } else {
        return respCode.INVALID_PARAMS
      }

      return { ...respCode.OK, data: { ...result } }

    } catch (error) {
      log.logFile('User', 'moveKYCImage', 'ERROR', error.stack);
      return respCode.INTERNAL_SERVER_ERROR
    }
  },
  movePortraitImage: async (otps) => {
    try {
      let { photo, USERID, CLIENT, modelImage } = otps

      if ((!modelImage && (!USERID || !CLIENT)) || !photo) return respCode.INVALID_PARAMS
      if (!modelImage) {
        let user = await sails.models[CLIENT].findOne({ id: USERID });
        if (!user?.id) return respCode.NOT_FOUND
        modelImage = (CLIENT + '/' + user.code + '/' + common.uuid())
      }
      let linkPhoto = await common.copyImage(photo, '', modelImage, 'portrait');
      if (!linkPhoto)
        return respCode.WRONG_PORTRAIT_PHOTO

      return { ...respCode.OK, data: linkPhoto }

    } catch (error) {
      log.logFile('User', 'movePortraitImage', 'ERROR', error.stack);
      return respCode.INTERNAL_SERVER_ERROR
    }
  },
  changeCustomerInfo: async (opts) => {
    let { walletId, newPhone, requestType, client = 'customer' } = opts;
    if (!walletId || !requestType) return respCode.INVALID_PARAMS;
    if (requestType !== 'update_phone') return { err: 1, message: 'Comming soon' };
    if (!newPhone) return respCode.INVALID_PARAMS;
    try {
      let user = await sails.models[client].findOne({ code: walletId, status: constant.STATUS.ACTIVE });
      if (!user) return { err: 404, message: 'User not found' };
      let statistic = await sails.models[`${client}statistic`].findOne({ user: user.id });
      if (!statistic) return { err: 404, message: 'User not found' };
      let auth = await Auth.findOne({ user: user.id, client, status: constant.STATUS.ACTIVE });
      if (!auth) return { err: 404, message: 'Auth not found' };
      let pocket = await Pocket.findOne({ user: user.id, client, status: constant.STATUS.ACTIVE });
      if (!pocket) return { err: 404, message: 'Pocket not found' };

      const dbSession = mongoConnector.getSession();
      await dbSession.withTransaction(async () => {
        const userCol = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(client);
        const statisticCol = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(`${client}statistic`);
        const authCol = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(`auth`);
        const pocketCol = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(`pocket`);

        let rs = await userCol.updateOne({ _id: ObjectId(user.id) }, { $set: { phone: newPhone } }, { session: dbSession });
        if (rs.result.nModified == 0)
          throw new Error('Update user failed');

        rs = await statisticCol.updateOne({ _id: ObjectId(statistic.id) }, { $set: { phone: newPhone } }, { session: dbSession });
        if (rs.result.nModified == 0)
          throw new Error('Update user failed');

        let authChecksum = crypto.GenerateSignature({ input: Auth.getChecksumData({ ...auth, phone: newPhone }), key: configEnv.RSA_CHECKSUM_KEY });
        rs = await authCol.updateOne({ _id: ObjectId(auth.id) }, { $set: { phone: newPhone, checksum: authChecksum } }, { session: dbSession });
        if (rs.result.nModified == 0)
          throw new Error('Update auth failed');

        let pocChecksum = Pocket.getChecksum({ ...pocket, phone: newPhone });
        rs = await pocketCol.updateOne({ _id: ObjectId(pocket.id) }, { $set: { phone: newPhone, checksum: pocChecksum } }, { session: dbSession });
        if (rs.result.nModified == 0)
          throw new Error('Update pocket failed');

      })

      return respCode.OK;
    } catch (e) {
      log.logFile('User', 'changeCustomerInfo', 'error', e);
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  changeStatusCustomer: async (opts) => {
    let { status, walletId, client = "customer", remark, officer } = opts;
    try {
      if (!officer || !status || !walletId) return resp.BAD_REQUEST;
      let user = await sails.models[client].findOne({ code: walletId });
      if (!user) return { err: 404, message: 'User not found' };
      if (user.status == status) return { err: 9001, message: 'Please choose valid status' }
      if (status == constant.STATUS.CLOSED) {
        return closedCustomer({ user, remark, officer });
      }
      else {
        const dbSession = mongoConnector.getSession();
        await dbSession.withTransaction(async () => {
          const userCol = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection(client);
          const merchant = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection("merchant");
          const shop = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection("shop");
          let modifyUser = { id: officer.id, name: officer.name, roles: officer.roles };
          let valueToSet = {
            status,
            updatedBy: modifyUser,
            prevStatus: user.status,
            statusChangedAt: new Date()
          }
          let rs = await userCol.updateOne({ _id: ObjectId(user.id) }, { $set: valueToSet }, { session: dbSession });
          if (rs.result.nModified == 0)
            throw new Error('Update user failed');
          delete valueToSet.prevStatus;
          await merchant.updateOne({ code: user.code }, { $set: valueToSet }, { session: dbSession });
          await shop.updateOne({ 'owner.code': user.code }, { $set: valueToSet }, { session: dbSession });
        })
        return respCode.OK;
      }
    } catch (error) {
      return respCode.INTERNAL_SERVER_ERROR;
    }
  }




};
let closedCustomer = async (params) => {
  let { user, remark, officer } = params;
  try {

    //check pocket
    let objPockets = await Pocket.find({ user: user.id, client: "customer" });
    if (objPockets.length > 0) {
      let accountBalance = objPockets.reduce(function (sum, obj) { return sum + obj.balance; }, 0);
      if (accountBalance > 0) {
        return respCode.DENIED_CLOSE_ACCOUNT;
      }
    }

    //check pending cashcode
    let cashcodes = await CashCode.getDatastore().manager.collection(CashCode.tableName).find({ 'sender.id': user.id, status: CashCode.STATUS.PENDING }).toArray();
    if (cashcodes && cashcodes.length > 0) {
      return respCode.DENIED_CLOSE_ACCOUNT_CASHCODE;
    }

    let modifyUser = { id: officer.id, name: officer.name, roles: officer.roles };
    let valueToSet = {
      status: Customer.STATUS.CLOSED,
      updatedBy: modifyUser,
      statusChangedAt: new Date(),
      globalStatus: Customer.STATUS.CLOSED + user.id,
      prevStatus: user.status
    }
    let valueToUpdate = {
      status: Customer.STATUS.CLOSED,
      statusChangedAt: new Date()

    }

    let updatedInfo = await Customer.update({ id: user.id }, valueToSet);
    let updated = await Auth.update({ user: user.id, client: 'customer' }, valueToUpdate);
    await Auth.updateOne({ user: user.id, client: 'customer' }).set({ checksum: crypto.GenerateSignature({ input: Auth.getChecksumData(updated[0]), key: configEnv.RSA_CHECKSUM_KEY }) })
    await Pocket.update({ user: user.id, client: 'customer' }, valueToUpdate);

    await CustomerController.recordCustomerHistory(updatedInfo[0], modifyUser, CustomerHistory.ACTION.CHANGE_STATUS, remark);

    await Merchant.updateOne({ code: user.code }, valueToUpdate);

    await Shop.updateOne({ 'owner.code': user.code }, valueToUpdate).meta({ enableExperimentalDeepTargets: true });

    return respCode.OK;
  } catch (err) {
    log.logFile('User', 'closedCustomer', err.message);
    return respCode.INTERNAL_SERVER_ERROR;
  }

}



