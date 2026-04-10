/**
 * CashCode.js
 *
 * @description ::
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

let moment = require('moment');
let ObjectId = require('mongodb').ObjectId;

module.exports = {
  PUBLIC_FIELDS: ['code', 'sender', 'desc', 'beneficiary', 'depositor', 'amount', 'currency', 'type', 'message'],
  TRANSACTION_FIELDS: ['id', 'code', 'transRefId', 'transId', 'expiredAt'],

  STATUS: {
    PENDING: 'pending',// status for pennding
    AUTHRIZED: 'done',// status for auth
    EXPIRED: 'expired', //status for expired,
    CANCEL: 'cancelled',
    RENEWED: 'renewed',// delete when renew 1 cashcode
    REVERSED: 'reversed', // use for reversed
    LOCKED: 'locked', //operation lock for some sensitive cases
  },
  STATE: {
    INPROGRESS: 'inProgress',
    RELEASED: 'released'
  },
  TYPE: {
    TRANSFER_MOBILE: 'transferMobile',
    TRANSFER_NRIC: 'transferNRIC',
    ATM: 'atm',
    NRIC_TO_NRIC: 'NRICtoNRIC',
    PHONE_NRIC: 'phoneNric'
  },

  attributes: {
    code: { type: 'string', required: true },
    /**
     * @description id of customer who create cashcode
     */

    transId: { type: 'string', allowNull: true }, //only have on transaction  nric to nric
    originTransId: { type: 'string', allowNull: true }, //
    sender: { type: 'json', required: true }, //{id, phone, nric, client}
    // user: {type: 'string', required: true},
    // /**
    //  * @description phone of sender (customer)
    //  */
    // senderPhone: {type: 'string', required: true},
    // /**
    //  * @description feature for only customer, client of both sender and receiver
    //  */
    // client: {type: 'string', enum: ['customer'], required: true},
    desc: { type: 'string', defaultsTo: '' },
    /**
     * @description phone of receiver (customer
     */
    //receiverPhone: {type: 'string', required: true},
    beneficiary: { type: 'json', required: true }, //{phone, nric, images: []}

    depositor: { type: 'json' },

    amount: { type: 'number', required: true, columnType: 'integer' },
    currency: { type: 'string', required: true },

    status: { type: 'string', isIn: ['pending', 'expired', 'done', 'cancelled', 'renewed', 'reversed'], defaultsTo: 'pending' },

    expiredAt: { type: 'ref', required: true, columnType: 'datetime' },

    transRefId: { type: 'string', required: true },// id transactionTrail

    type: { type: 'string', isIn: ['transferNRIC', 'transferMobile', 'NRICtoNRIC', 'atm', 'phoneNric'], allowNull: true },
    message: { type: 'string', allowNull: true }, // message of customer note in the app
    processedBy: { type: 'json' },
    processedAt: { type: 'ref', columnType: 'datetime' },
    isRenew: { type: 'boolean', defaultsTo: false }, // for transaction NRIC to NRIC
    oldStatus: { type: 'string' },// old status of transaction in case revert transation.
    state: { type: 'string', isIn: ['released', 'inProgress'], defaultsTo: 'released', allowNull: true },
    redeemChannel: { type: 'json', columnType: 'array' }, // channel is allow to cash out
    generateChannel: { type: 'string', defaultsTo: '' },//channel generate cash code
    channel: { type: 'string', defaultsTo: '' }, // channel do transaction cash out
    tryCount: { type: 'number', defaultsTo: 0 }, //amount times  check cashcode
    user: { type: 'json' }, //// user create cashcode {id, phone,code, client}
    reversedBy: { type: 'json' },
    reversedAt: { type: 'ref', columnType: 'datetime' },
    extTransId: { type: 'string', allowNull: true },
    extOriginTransId: { type: 'string', allowNull: true },
    pin: { type: 'string', allowNull: true },
    checksum: { type: 'string', required: true }

  },
  /****
            * @author  Dev03
            * @function: createCashCode
            * @creator  : Dev03: init function
            * @editor1: Dev02: fix Loop create cashcode (19/3/2020)
             * @editor1: Dev02: remove create task (20/5/2020)
         */
  createCashCode: async function (input) {
    input = common.convertToNestedFromFlat(input);
    let { TRANSREFID, MESSAGE, PIN, USERID, SENDERPHONE, SENDERCLIENT, BENEFICIARYPHONE, BENEFICIARYNRIC, DEPOSITORPHONE, DEPOSITORNRIC, AMOUNT, CURRENCY, OFFERID, ACTIONPARAMS, BENEFICIARYKYCTYPE, DEPOSITORKYCTYPE } = input;
    let transactionId = '';
    let transId = '';
    if (!ACTIONPARAMS.type || !ACTIONPARAMS.formatCashcode || !ACTIONPARAMS.expired) {
      return { cashcode: null, err: 0, message: 'Error param', status: 1 }
    }
    if (ACTIONPARAMS.type === CashCode.TYPE.NRIC_TO_NRIC) {
      if (!ACTIONPARAMS.expired || !ACTIONPARAMS.formatCashcode || !ACTIONPARAMS.formatTransId) {
        return { cashcode: null, err: 0, message: 'Error param', status: 1 }
      } else {
        transactionId = common.randomFormattedString(ACTIONPARAMS.formatTransId).toString();
        transId = crypto.encrypt(transactionId)
      }
    }
    if (ACTIONPARAMS.pin && !PIN) {
      return { cashcode: null, err: 0, message: 'Error param', status: 1 }
    }

    let cash = await generateCashCode(ACTIONPARAMS);
    if (!cash)
      return { cashcode: null, err: respCode.ERR_GENERATE_CASHCODE.err, message: respCode.ERR_GENERATE_CASHCODE.message, status: 1 };

    let code = crypto.encrypt(cash);

    let expiredAt = moment().add(ACTIONPARAMS.expired, 'minutes').toDate();
    let beneficiary = {};
    if (ACTIONPARAMS.type === CashCode.TYPE.ATM) {
      beneficiary = { id: USERID, phone: SENDERPHONE, client: SENDERCLIENT }
    } else {
      beneficiary = { phone: BENEFICIARYPHONE, nric: BENEFICIARYNRIC, kycType: BENEFICIARYKYCTYPE }
    }

    let cashcode = {
      code: code,
      sender: { id: USERID, phone: SENDERPHONE, client: SENDERCLIENT },
      beneficiary: beneficiary,
      depositor: { phone: DEPOSITORPHONE, nric: DEPOSITORNRIC, kycType: DEPOSITORKYCTYPE },
      amount: AMOUNT,
      currency: CURRENCY,
      status: CashCode.STATUS.PENDING,
      state: CashCode.STATE.RELEASED,
      expiredAt: expiredAt,
      type: ACTIONPARAMS.type,
      transRefId: TRANSREFID,
      transId: transId, // for transaction NRIC to NRIC
      message: MESSAGE,
      pin: PIN ? PIN : ''
    };
    cashcode.checksum = crypto.GenerateSignature({ input: CashCode.getChecksumData(cashcode), key: configEnv.RSA_CHECKSUM_KEY });
    let cashcodeCreated = await CashCode.create(cashcode);
    if (ACTIONPARAMS.type === CashCode.TYPE.ATM) {
      let service = await Service.findOne({ where: { code: constant.SERVICES.SUBSCRIBER_WITHDRAW_AT_ATM } });
      let serviceConfig = await ServiceConfig.findOne({ service: service.id, offer: OFFERID });
      if (serviceConfig && serviceConfig.authentication && serviceConfig.authentication.method == ServiceConfig.TRANS_AUTH_METHODS.OTP) {
        let otp = auth.generateOTPatATM(ACTIONPARAMS.formatOTP.length);
        let expired = moment().add(ACTIONPARAMS.expiredOTP, 'minutes').toDate();
        let createdOTP = await OTP.createOtpAsync({ otp: otp, type: OTP.TYPE.CASH_OUT_ATM, phone: SENDERPHONE, client: SENDERCLIENT, expired: expired, deviceId: DEVICEID, meta: cashcodeCreated.id });
        if (createdOTP && Config.data.NOTIFICATION && Config.data.NOTIFICATION.subConfigs && Config.data.NOTIFICATION.subConfigs.OTP_CASH_OUT_ATM) {
          let notif = await Notification.findOne({
            where: {
              code: Config.data.NOTIFICATION.subConfigs.OTP_CASH_OUT_ATM.value
            }
          });
          if (notif) {
            Notification.pushTemplateToSingleUser({ templateId: notif.id, user: cashcodeCreated.sender, data: { otp: otp } })
          }
        }
      }


    }

    cashcodeCreated = common.filterPublicFields('CashCode', cashcodeCreated, false, 'TRANSACTION_FIELDS');
    return { cashcode: cashcodeCreated, err: 0, message: '', status: 0 }
  },

  updateRedeemedCashcode: async function (transBody) {
    let cashcodes = await CashCode.find({ code: crypto.encrypt(transBody.CASHCODE), type: transBody.CASHCODETYPE, status: CashCode.STATUS.PENDING });
    let { BENEFICIARYPHONE, BENEFICIARYNRIC, PIN, AMOUNT, TRANSID, DEPOSITORPHONE, BENEFICIARYKYCTYPE } = transBody;

    //filter phone/nrc
    //cashcode to phone/atm: amount + phone
    //cashcode to nric/nric-nric: amount + nric
    if (BENEFICIARYPHONE && BENEFICIARYNRIC) {
      cashcodes = cashcodes.filter(cc => cc.beneficiary.phone == BENEFICIARYPHONE && cc.beneficiary.nric == BENEFICIARYNRIC && cc.beneficiary.kycType == BENEFICIARYKYCTYPE);
    } else
      if (BENEFICIARYPHONE) {//phone/atm
        cashcodes = cashcodes.filter(cc => cc.beneficiary.phone == BENEFICIARYPHONE);
      } else if (BENEFICIARYNRIC) {//nric/nric-nric
        cashcodes = cashcodes.filter(cc => cc.beneficiary.nric == BENEFICIARYNRIC && cc.beneficiary.kycType == BENEFICIARYKYCTYPE);
      }

    //filter amount
    cashcodes = cashcodes.filter(cc => cc.amount == AMOUNT);

    if (TRANSID) {//nric-nric
      cashcodes = cashcodes.filter(cc => cc.transId == crypto.encrypt(TRANSID));
      if (DEPOSITORPHONE)
        cashcodes = cashcodes.filter(cc => cc.depositor.phone == DEPOSITORPHONE);
    } else {
      if (DEPOSITORPHONE)
        cashcodes = cashcodes.filter(cc => cc.sender.phone == DEPOSITORPHONE);
      if (PIN)//atm
        cashcodes = cashcodes.filter(cc => cc.pin == PIN);
    }

    //if case phone/nric, and has more than one cashcode have the same phone/nric and amount, return any cashcode in array cashcodes
    let cashcode = cashcodes[0];

    if (cashcode) {
      if (!CashCode.isValidCashCode(cashcode)) {
        return { cashcode: null, err: 9069, message: "CashCode is invalid", status: 1 }
      }
      const dbSession = mongoConnector.getSession();
      try {
        await dbSession.withTransaction(async function () {
          const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('cashcode');

          let rs = await collection.updateOne({ _id: ObjectId(cashcode.id), status: CashCode.STATUS.PENDING, state: CashCode.STATE.RELEASED }, {
            $set: {
              updatedAt: new Date(),
              status: CashCode.STATUS.AUTHRIZED
            }
          }, { session: dbSession });

          if (rs.result.nModified == 0)
            throw new Error('No CashCode found');
        });

        await Transaction.getDatastore().manager.collection("transaction").updateOne({ transRefId: cashcode.transRefId }, {
          $set: {
            codeStatus: CashCode.STATUS.AUTHRIZED,
            codeTransRefId: transBody.TRANSREFID
          }
        });
        return {
          cashcode: Object.assign({}, common.filterPublicFields('cashcode', cashcode, false, 'TRANSACTION_FIELDS'), {
            updatedAt: new Date(),
            status: CashCode.STATUS.AUTHRIZED
          }), err: 0, message: '', status: 0
        }
      } catch (e) {
        return { cashcode: null, err: 9069, message: "CashCode is invalid", status: 1 }
      }

    }
    return { cashcode: null, err: 9069, message: "CashCode is invalid", status: 1 }
  },

  cronjobReversingExpiredCashCodeImpl: async function (opts) {
    let { ccid, status, eventId } = opts
    try {
      let reversedCashcode = await CashCode.getDatastore().manager.collection('cashcode').findOne({ _id: ObjectId(ccid) });
      console.log('check reversed cashcode: ', ccid, (reversedCashcode || {})._id)
      if (!reversedCashcode) {
        await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'failed', errorMsg: 'Cashcode not found', finishedAt: new Date() } });
        return false;
      }

      reversedCashcode.id = reversedCashcode.id || reversedCashcode._id.toString();
      let transaction = await Transaction.updateOne({ where: { transRefId: reversedCashcode.transRefId } }, { codeStatus: status || CashCode.STATUS.EXPIRED });
      if (reversedCashcode.type !== CashCode.TYPE.NRIC_TO_NRIC) {
        let revert = await Transaction.reverseTransaction(reversedCashcode.transRefId);
        console.log('check revert: ', revert.err, revert.message)
        if (revert.err === 200) {
          try {
            await updateCashcodeExpired(reversedCashcode, transaction, status);
          } catch (e) { sails.log(e) }
        } else {
          if (revert.err == respCode.ERR_TRANS_INTERRUPTED.err)
            throw new Error(respCode.ERR_TRANS_INTERRUPTED.message)
          // reverse transaction error
          await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'unknown', finishedAt: new Date() } });
          return;
        }
      } else {
        await updateCashcodeExpired(reversedCashcode, transaction, status);
      }

      await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'done', finishedAt: new Date() } });
    } catch (e) {
      sails.log(e)
      await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'failed', errorMsg: e.message, finishedAt: new Date() } });
    }
  },

  /**
   * version 1.0.0 batch management
   * @param meta
   * @returns {Promise<void>}
   */
  jobReverseExpiredCashCodes: async function (meta) {
    let { start, limit, extra } = meta;
    try {
      const dbSession = mongoConnector.getSession();
      let listCashcodeExpired = [];
      try {
        await dbSession.withTransaction(async function () {
          const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('cashcode');

          let ids = [];
          extra.forEach(ccid => {
            ids.push(ObjectId(ccid));
          })
          let buffer = await collection.find({
            _id: { $in: ids }, status: CashCode.STATUS.PENDING, expiredAt: { '$lte': moment().toDate() }, state: { '$ne': CashCode.STATE.INPROGRESS }
          },
            { session: dbSession }).toArray();

          if (buffer.length == 0)
            return;

          buffer.forEach(b => { b.id = b._id.toString(); });

          let rs = await collection.updateMany({
            _id: { $in: ids }, status: CashCode.STATUS.PENDING, expiredAt: { '$lte': new Date() }, state: { '$ne': CashCode.STATE.INPROGRESS }
          }, {
            $set: {
              state: CashCode.STATE.INPROGRESS
            },
          }, { session: dbSession });

          console.log('cancelExpiredCashcode 22222: ', rs.result.nModified);

          if (rs.result.nModified !== buffer.length) {
            dbSession.abortTransaction();
          } else
            listCashcodeExpired = buffer;
        });
      } catch (e) {
        log.logFile('cronjob', 'cancelExpiredCashcode', e.stack, new Date());
      } finally {
        dbSession.endSession();
      }
      //if transaction has updating, return listCashcodeExpired is not empty array,
      //else if transaction has no updating, return emty array

      for (let item of listCashcodeExpired) {
        let transaction = await Transaction.updateOne({ where: { transRefId: item.transRefId } }, { codeStatus: CashCode.STATUS.EXPIRED });

        if (item.type !== CashCode.TYPE.NRIC_TO_NRIC) {
          let revert = await Transaction.reverseTransaction(item.transRefId);
          if (revert.err === 200) {
            await updateCashcodeExpired(item, transaction);
          } else {
            console.log('can not reverse cashcode !!!!!!!!!!!!!!!!!!!!!!!!!!!!: ', item.id || item._id, item.transRefId, revert)
          }
        } else {
          await updateCashcodeExpired(item, transaction);
        }
      }

    } catch (e) {

    }
  },

  /**
   * api version 1.0.0
   */
  disableCashCode: async function (opts) {
    let { transRefId, expiredTime, note } = opts;

    if (expiredTime && new Date(expiredTime) == constant.NOT_A_DATE) {
      return { err: 400, message: "Bad parameters" }
    }

    if (note && typeof note != 'string') {
      return { err: 400, message: "Bad parameters" }
    }
    let cashcode = await CashCode.findOne({ transRefId: transRefId, status: 'pending' });
    if (!cashcode) {
      return { err: 400, message: "CashCode not found or has been processed" }
    }
    let valueToSet = { expiredAt: expiredTime ? new Date(expiredTime) : new Date(), desc: note || "Operator makes change" }
    valueToSet.checksum = crypto.GenerateSignature({ input: CashCode.getChecksumData({ ...cashcode, ...valueToSet }), key: configEnv.RSA_CHECKSUM_KEY });
    let rs = await CashCode.getDatastore().manager.collection('cashcode').updateOne({ transRefId: transRefId, status: 'pending' }, { $set: valueToSet });
    if (rs.result.nModified == 0) {
      return { err: 400, message: "CashCode not found or has been processed" }
    }
    return { err: 200, message: "Success" }
  },

  /**
   * api to change status of cashcode to locked or release a locked cashcode
   * locking: only lock pending cashcode, status change to locked
   * unlocking: change status back to pending
   */
  lockCashCode: async function (opts) {
    let { transRefId, note } = opts;

    if (!note && typeof note != 'string') {
      return { err: 400, message: "Bad parameters" }
    }

    const dbSession = mongoConnector.getSession();
    try {
      await dbSession.withTransaction(async function () {
        const collection = mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('cashcode');

        let rs = await collection.updateOne({
          transRefId: transRefId, status: CashCode.STATUS.PENDING, state: CashCode.STATE.RELEASED
        }, {
          $set: {
            updatedAt: new Date(), status: CashCode.STATUS.LOCKED, desc: note || 'Operator makes change'
          }
        }, { session: dbSession });

        if (rs.result.nModified == 0) {
          throw new Error('CashCode not found or has been processed');
        } else {
          await mongoConnector.getClient().db(mongoConnector.getClient().s.options.dbName).collection('transaction')
            .updateOne({
              transRefId: transRefId, codeStatus: CashCode.STATUS.PENDING
            }, {
              $set: { updatedAt: new Date(), codeStatus: CashCode.STATUS.LOCKED }
            })
        }
      });
    } catch (e) {
      return { err: 404, message: e.message };
    }
    return { err: 200, message: "Success" }
  },

  /**
   * just change status to pending, if expired, it will be auto reversed by cronjob
   * if not expired, it should be redeemed normally
   */
  unlockCashCode: async (opts) => {
    let { transRefId, note } = opts;

    if (note && typeof note != 'string') {
      return { err: 400, message: "Bad parameters" }
    }

    let rs = await CashCode.getDatastore().manager.collection('cashcode').updateOne({ transRefId: transRefId, status: CashCode.STATUS.LOCKED }, { $set: { status: CashCode.STATUS.PENDING, desc: note || "Operator makes change" } });
    if (rs.result.nModified == 0) {
      return { err: 400, message: "CashCode not found or has been processed" }
    } else {
      await Transaction.getDatastore().manager.collection('transaction').updateOne({ transRefId: transRefId, codeStatus: CashCode.STATUS.LOCKED }, { $set: { updatedAt: new Date(), codeStatus: CashCode.STATUS.PENDING } });
    }
    return { err: 200, message: "Success" }
  },


  reverseExpiredCashCode: async function (ccid) {
    console.log('reverseExpiredCashCode 0000: ', ccid);
    let expiredCC = await CashCode.updateOne({
      where: {
        id: ccid,
        status: CashCode.STATUS.PENDING,
        expiredAt: { '<': new Date() },
        state: { '!=': CashCode.STATE.INPROGRESS }
      }
    }, { state: CashCode.STATE.INPROGRESS });
    console.log('reverseExpiredCashCode 1111: ', ccid, expiredCC ? expiredCC.state : null);
    if (!expiredCC)
      return false;

    let transaction = await Transaction.updateOne({ where: { transRefId: expiredCC.transRefId } }, { codeStatus: CashCode.STATUS.EXPIRED });
    console.log('reverseExpiredCashCode 2222: ', ccid, transaction.codeStatus);
    if (expiredCC.type !== CashCode.TYPE.NRIC_TO_NRIC) {
      console.log('reverseExpiredCashCode 3333: ', ccid);
      let revert = await Transaction.reverseTransaction(expiredCC.transRefId);
      console.log('reverseExpiredCashCode 4444: ', ccid, revert.err);
      if (revert.err === 200) {
        try {
          let cashcodeUpdated = await updateCashcodeExpired(expiredCC, transaction);
          console.log('reverseExpiredCashCode 5555: ', ccid, cashcodeUpdated.status);
        } catch (e) { }
      } else {
        await CashCode.updateOne({
          where: {
            id: ccid,
            status: CashCode.STATUS.PENDING,
            expiredAt: { '<': new Date() },
            state: CashCode.STATE.INPROGRESS
          }
        }, { state: CashCode.STATE.RELEASED });
        console.log('reverseExpiredCashCode 66666: ', ccid);
        return false;
      }
    } else {
      console.log('reverseExpiredCashCode 7777: ', ccid);
      let cashcodeUpdated = await updateCashcodeExpired(expiredCC, transaction);
      console.log('reverseExpiredCashCode 8888: ', ccid, cashcodeUpdated.status);
    }

    return true;
  },

  bootstrap: () => {
    pubsub.subscribe('TRANSACTION_SUCCESS', handleRedeemCashcode);
    pubsub.subscribe('CASHCODE_FAILED', handleCheckCashCodeFailure);
    pubsub.subscribe('REVERSAL_CASHCODE', handleReversalCashCode);


  },


  /**
   * Dev01
   * @param opts
   * @returns {Promise<{err: number, message: string}|{err: number, data: *}>}
   *       * @editor2  : Dev02: Dev01 edit transRefId to transId,, nric: BENEFICIARYNRIC  (15/10/2020)

   */
  checkCashCode: async (opts) => {
    let { phone, type, status, amount, code, nric, currency, senderPhone, transId, kycType } = opts;

    let cashcodes = await CashCode.find({
      where: {
        code: crypto.encrypt(code),
        type,
        status: CashCode.STATUS.PENDING
      }, select: ['id', 'code', 'sender', 'depositor', 'beneficiary', 'transRefId', 'pin', 'amount', 'transId', 'checksum', 'expiredAt', 'type', 'status', 'state', 'user']
    }).meta({ enableExperimentalDeepTargets: true });

    //filter phone/nrc
    //cashcode to phone/atm: amount + phone
    //cashcode to nric/nric-nric: amount + nric
    if (phone && nric) {
      cashcodes = cashcodes.filter(cc => cc.beneficiary.phone == phone && cc.beneficiary.nric == nric && cc.beneficiary.kycType == kycType);
    } else
      if (phone) {//phone/atm
        cashcodes = cashcodes.filter(cc => cc.beneficiary.phone == phone);
      } else if (nric) {//nric/nric-nric
        cashcodes = cashcodes.filter(cc => cc.beneficiary.nric == nric && cc.beneficiary.kycType == kycType);
      }

    //filter amount
    cashcodes = cashcodes.filter(cc => cc.amount == amount);

    //if is case nric-nric, filter by transId
    //if result is empty return any cashcode in cashcodes array, that means wrong transId
    //if result has one, return first element, that is correct cashcode
    //if result has more one, return any element. case sensitive !!!
    if (type == CashCode.TYPE.NRIC_TO_NRIC) {//nric-nric
      cashcodes = cashcodes.filter(cc => cc.transId == crypto.encrypt(transId || ''));
      if (senderPhone)
        cashcodes = cashcodes.filter(cc => cc.depositor.phone == senderPhone);
    } else {
      if (senderPhone)
        cashcodes = cashcodes.filter(cc => cc.sender.phone == senderPhone);

      //if is case ATM, filter by pin
      //if result is empty return any cashcode in cashcodes array, that means wrong pin
      //if result has one, return first element, that is correct cashcode
      //if result has more one, return any element. case sensitive !!!
      if (type == CashCode.TYPE.ATM) {//atm
        cashcodes = cashcodes.filter(cc => cc.pin == pin);
      }
    }

    if (cashcodes.length === 0)//invalid code
      return (respCode.ERR_NOEXISTED_CODE);

    //check expiry
    cashcodes = cashcodes.filter(cc => { console.log(moment().toDate().toLocaleString(), cc.expiredAt, moment(cc.expiredAt).toDate().toLocaleString()); return moment().diff(moment(cc.expiredAt), 'seconds') < 0 });

    if (cashcodes.length === 0 || (cashcodes[0].checksum && !CashCode.isValidCashCode(cashcodes[0])))//invalid code
      return (respCode.ERR_EXPIRED_CODE);
    else {
      return ({ err: 200, data: cashcodes[0] });
    }
  },

  // add by Dev03
  renewCashcode: async function (res, transRefId, params) {
    try {
      let oldCashcode = await CashCode.findOne({ where: { transRefId: transRefId, status: ['pending', 'expired'] } });
      if (!oldCashcode || (oldCashcode.checksum && !CashCode.isValidCashCode(oldCashcode))) {
        return (respCode.ERR_TRANS_NO_HAVE_CASHCODE)
      }
      if (oldCashcode.status === CashCode.STATUS.AUTHRIZED || oldCashcode.status == CashCode.STATUS.CANCEL) {
        return (respCode.ERR_CASHCODE_USED)
      }
      // limit time renew
      if (Config.data.CONFIG_CASHCODE.subConfigs.TYPE_RENEW.value == 'limit') {
        let countRevert = await CashCode.count({ where: { transRefId: transRefId, isRenew: 1 } });
        if (countRevert == Config.data.CONFIG_CASHCODE.subConfigs.TIME_RENEW.value) {
          return (respCode.ERR_CASHCODE_LIMIT_TIME)
        }
      }

      //update status renewed for old cashcode.

      let updated = await CashCode.update({ where: { id: oldCashcode.id } }, { status: CashCode.STATUS.RENEWED });


      // create new cashcode and send result
      if (!params.type || !params.formatCashcode || !params.expired || !params.formatTransId) {
        return respCode.ERR_NOEXISTED_CODE
      }

      let cash = common.randomFormattedString(params.formatCashcode).toString();
      let code = crypto.encrypt(cash);

      // let startdate = new Date()
      // let expiredAt = moment(startdate, "DD-MM-YYYY").add(params.expired, 'minutes').toDate()
      let expiredAt = moment().add(params.expired, 'minutes').toDate();
      let cashcode = {
        code: code,
        sender: oldCashcode.sender,
        beneficiary: oldCashcode.beneficiary,
        depositor: oldCashcode.depositor,
        amount: oldCashcode.amount,
        currency: oldCashcode.currency,
        status: CashCode.STATUS.PENDING,
        state: CashCode.STATE.RELEASED,
        expiredAt: expiredAt,
        type: oldCashcode.type,
        transRefId: oldCashcode.transRefId,
        transId: oldCashcode.transId,
        message: oldCashcode.message,
        isRenew: true,
        oldStatus: oldCashcode.status
      };
      cashcode.checksum = crypto.GenerateSignature({ input: CashCode.getChecksumData(cashcode), key: configEnv.RSA_CHECKSUM_KEY });
      let cashcodeCreated = await CashCode.create(cashcode);
      console.log('cashcodeCreated', cash);
      return { cashcode: cashcodeCreated, err: 0, message: '', status: 0 }
    } catch (err) {
      return { message: err.message, status: 1 }
    }

  },

  cancelCashcode: async function (transRefId, reversedBy) {
    let cashcodes = await CashCode.findOne({ where: { transRefId: transRefId } }).limit(1).sort('created DESC');
    let cashcode = cashcodes && cashcodes[0] ? cashcodes[0] : '';

    if (!cashcode || (cashcode.checksum && !CashCode.isValidCashCode(cashcode))) {
      return { err: 1, message: 'Transaction not found' }
    }
    if (cashcode && cashcode.status == 'pending') {

      let revert = await Transaction.reverseTransaction(transRefId, reversedBy);
      if (revert) {
        let cashcodeUpdated = await CashCode.update({ where: { id: cashcode.id } }, { status: 'cancelled' });
        return respCode.CANCEL_CASHCODE_SUCCESS
      } else {
        return respCode.ERR_CANCEL_CASHCODE_FAIL
      }

    } else {
      return { err: 1, message: 'Transaction already ' + cashcode.status + '' }
    }
  },
  getChecksumData: (cashcode = {}) => {
    cashcode.sender = cashcode.sender || {}
    cashcode.beneficiary = cashcode.beneficiary || {}
    cashcode.depositor = cashcode.depositor || {}
    cashcode.user = cashcode.user || {}
    return cashcode.code + '-' +
      cashcode.transId + '-' +
      cashcode.transRefId + '-' +
      cashcode.pin + '-' +
      cashcode.state + '-' +
      cashcode.status + '-' +
      cashcode.type + '-' +
      cashcode.amount + '-' +
      cashcode.sender.phone + '-' +
      cashcode.beneficiary.phone + '-' +
      cashcode.depositor.phone + '-' +
      cashcode.user.phone + '-' +
      cashcode.user.client + '-' +
      cashcode.expiredAt.toISOString();
  },
  isValidCashCode: (cashcode = {}) => {
    let checksum = crypto.GenerateSignature({ input: CashCode.getChecksumData(cashcode), key: configEnv.RSA_CHECKSUM_KEY });
    return checksum == cashcode.checksum;
  },

  initChecksumForExisted: async () => {
    try {
      const limitRecord = 500;
      let skip = 0;

      while (true) {
        const cashcodes = await CashCode.find({ where: { or: [{ checksum: '' }, { checksum: null }] } }).skip(skip).limit(limitRecord);

        cashcodes.forEach(cc => {
          eventStream.publishEvent(eventStream.EVENT_TYPE.PARALLEL, {
            className: 'cashcode',
            funcName: 'initChecksum',
            metadata: { cashcode: cc }
          });
        })

        skip += cashcodes.length;
        if (cashcodes.length < limitRecord) break;
      }

      console.log('otp-initChecksumForExisted finished')
    } catch (e) { }
  },
  initChecksum: async (meta) => {
    try {
      let { cashcode } = meta;
      if (!cashcode) return;

      cashcode.expiredAt = moment(cashcode.expiredAt)
      let checksum = crypto.GenerateSignature({ input: CashCode.getChecksumData(cashcode), key: configEnv.RSA_CHECKSUM_KEY });
      return await CashCode.getDatastore().manager.collection(CashCode.tableName).updateOne({ _id: ObjectId(cashcode.id) }, { $set: { checksum, updatedAt: new Date() } });
    } catch (e) {
      console.log('cashcode - initChecksum error ', e.message);
    }
  }

};

let updateCashcodeExpired_deprecated = async function (cashcode, transaction) {
  await CashCode.update({ where: { id: cashcode.id } }, { status: CashCode.STATUS.EXPIRED, state: CashCode.STATE.RELEASED });
  let notifEnable = true;
  try {
    notifEnable = Config.data['CRONJOB'].subConfigs['NOTIFICATION'].value;
  } catch (e) { }
  if (!notifEnable) return { status: 0 };
  let notification = '';
  if (cashcode.type == CashCode.TYPE.TRANSFER_MOBILE) {
    notification = await Notification.findOne({ where: { code: Config.data.NOTIFICATION.subConfigs.REVERT_CASHCODE_TRANSFER_MOBILE.value } });
    if (notification) {
      await Notification.pushTemplateToSingleUser({ templateId: notification.id, user: cashcode.sender, data: transaction })
    }

    return { status: 0 }
  } else if (cashcode.type == CashCode.TYPE.TRANSFER_NRIC) {
    notification = await Notification.findOne({ where: { code: Config.data.NOTIFICATION.subConfigs.REVERT_CASHCODE_TRANSFER_NRIC.value } });
    if (notification) {
      await Notification.pushTemplateToSingleUser({ templateId: notification.id, user: cashcode.sender, data: transaction })
    }
    return { status: 0 }
  } else if (cashcode.type == CashCode.TYPE.NRIC_TO_NRIC) {
    notification = await Notification.findOne({ where: { code: Config.data.NOTIFICATION.subConfigs.REVERT_CASHCODE_NRIC_TO_NRIC.value } });
    if (notification) {
      await Notification.pushTemplateToSingleUser({ templateId: notification.id, user: cashcode.depositor, data: transaction })
    }
    return { status: 0 }
  } else if (cashcode.type == CashCode.TYPE.ATM) {
    notification = await Notification.findOne({ where: { code: Config.data.NOTIFICATION.subConfigs.REVERT_CASHCODE_ATM.value } });
    if (notification) {
      await Notification.pushTemplateToSingleUser({ templateId: notification.id, user: cashcode.sender, data: transaction })
    }
    return { status: 0 }
  }
  return { status: 0 }
};

/**
 * support ATM - can be reversed from both cronjob (expired case) and ATM (reverse case)
 * @param cashcode
 * @param transaction
 * @param status
 * @returns {Promise<{status: number}>}
 */
let updateCashcodeExpired = async function (cashcode, transaction, status) {
  await CashCode.updateOne({ where: { id: cashcode.id } }, { status: status || CashCode.STATUS.EXPIRED, state: CashCode.STATE.RELEASED });
  let notifEnable = true;
  try {
    notifEnable = Config.data['CRONJOB'].subConfigs['NOTIFICATION'].value;
  } catch (e) { }
  if (!notifEnable) return { status: 0 };
  let notification = '';
  if (cashcode.type == CashCode.TYPE.TRANSFER_MOBILE) {
    notification = await Notification.findOne({ where: { code: Config.data.NOTIFICATION.subConfigs.REVERT_CASHCODE_TRANSFER_MOBILE.value } });
    if (notification) {
      await Notification.pushTemplateToSingleUser({ templateId: notification.id, user: cashcode.sender, data: transaction })
    }

    return { status: 0 }
  } else if (cashcode.type == CashCode.TYPE.TRANSFER_NRIC) {
    notification = await Notification.findOne({ where: { code: Config.data.NOTIFICATION.subConfigs.REVERT_CASHCODE_TRANSFER_NRIC.value } });
    if (notification) {
      await Notification.pushTemplateToSingleUser({ templateId: notification.id, user: cashcode.sender, data: transaction })
    }
    return { status: 0 }
  } else if (cashcode.type == CashCode.TYPE.NRIC_TO_NRIC) {
    notification = await Notification.findOne({ where: { code: Config.data.NOTIFICATION.subConfigs.REVERT_CASHCODE_NRIC_TO_NRIC.value } });
    if (notification) {
      await Notification.pushTemplateToSingleUser({ templateId: notification.id, user: cashcode.depositor, data: transaction })
    }
    return { status: 0 }
  } else if (cashcode.type == CashCode.TYPE.ATM) {
    notification = await Notification.findOne({ where: { code: Config.data.NOTIFICATION.subConfigs.REVERT_CASHCODE_ATM.value } });
    if (notification) {
      await Notification.pushTemplateToSingleUser({ templateId: notification.id, user: cashcode.sender, data: transaction })
    }
    return { status: 0 }
  }
  return { status: 0 }
};


/**
  * @author  Dev03
  * @function: update codeStatus for transation have cashcode and transaction redeem
*/

let handleRedeemCashcode = async function (msg, data) {
  let transaction = data.transaction;
  if (transaction.redeemedCashcode) { // if transaction is redeemCashcode

    return;
  }
  if (transaction.cashcode) { // for transaction is generate cashcode
    await Transaction.updateOne({
      where: {
        transRefId: transaction.cashcode.cashcode.transRefId
      }
    }, {
      codeStatus: CashCode.STATUS.PENDING
    })
  }
};

/****
          * @author  Dev02
          * @function: generateCashCode
          * @creator  : Dev02: init function (19/3/2020)

       */
let generateCashCode = async function (params) {
  let checkCashCodeExisted = true;
  let count = 0;
  let max = Config.data.CONFIG_CASHCODE.subConfigs.TRY_GENERATE && Config.data.CONFIG_CASHCODE.subConfigs.TRY_GENERATE.value ? Config.data.CONFIG_CASHCODE.subConfigs.TRY_GENERATE.value : constant.CASHCODE.TRY_GENERATE;

  let cash = '';
  if ((sails.config.environment === constant.ENV.DEV || sails.config.environment === constant.ENV.SIT || sails.config.environment === constant.ENV.MOCHA || sails.config.environment === constant.ENV.LOCAL)) {
    cash = common.randomFormattedString(params.formatCashcode).toString();
    return cash;
  } else {
    while (checkCashCodeExisted) {
      cash = await common.randomFormattedString(params.formatCashcode).toString();
      checkCashCodeExisted = await CashCode.find({ code: crypto.encrypt(cash), type: params.type }).limit(1);
      checkCashCodeExisted = checkCashCodeExisted && checkCashCodeExisted.length > 0 ? true : false;
      count++;
      if (count == max) {
        cash = '';
        checkCashCodeExisted = false;
        break;
      }
    }
    if (!checkCashCodeExisted) {
      return cash;
    }
  }
};

let handleCheckCashCodeFailure = function (msg, data) {
  let { cashcodeId } = data;
  if (!cashcodeId) {
    return;
  }
  let collection = CashCode.getDatastore().manager.collection(CashCode.tableName);
  collection.updateOne({ "_id": ObjectId(cashcodeId) }, {
    $inc: {
      tryCount: 1
    }
  }
  ).then(rs => {
    // console.log('rs', rs);
  }, err => {
    log.logFile('CashCode', 'handleCheckCashCodeFailure', err.stack);
  })
};

/****
          * @author  Dev02
          * @function: reversalCashCode
          * @creator  : Dev02: init function (30/3/2020)

       */
let handleReversalCashCode = async function (msg, data) {
  try {
    let transaction = data.transaction;
    if (transaction && transaction.redeemedCashcode) {
      let cashcodes = await CashCode.find({
        transRefId: transaction.transRefId,
        channel: transaction.channel,
        status: constant.STATUS.DONE,
        code: transaction.redeemedCashcode
      }).limit(1).sort('id desc');
      let cashcode = cashcodes && cashcodes[0] ? cashcodes[0] : '';
      if (!cashcode || (cashcode.checksum && !CashCode.isValidCashCode(cashcode))) {
        return ({})
      }
      let revert = await Transaction.reverseTransaction(transaction.transRefId, transaction.reversedBy);
      if (revert && revert.err == respCode.OK.err) {
        await CashCode.update({ where: { id: cashcode.id } }, { status: constant.STATUS.REVERSED, reversedBy: transaction.reversedBy, reversedAt: new Date() });
        if (Config.data.NOTIFICATION.subConfigs.REVERSAL_WITHDRAW_ATM && Config.data.NOTIFICATION.subConfigs.REVERSAL_WITHDRAW_ATM.value) {
          let notification = await Notification.findOne({ where: { code: Config.data.NOTIFICATION.subConfigs.REVERSAL_WITHDRAW_ATM.value } });
          if (notification) {
            await Notification.pushTemplateToSingleUser({ templateId: notification.id, user: cashcode.sender, data: revert.data })
          }
          return {}
        }
      }
      else
        log.logFile('Cashcode', 'handleReversalCashCode- Can not reversal', transaction);
      return {}
    }
  } catch (err) {
    log.logFile('CashCode', 'handleReversalCashCode', err.stack);
    return ({})
  }
};
