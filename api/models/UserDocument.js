/**
 * UserDocument - store updating information of user (customer, agent), these information need to be approved by admin
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

const ObjectId = require('mongodb').ObjectId
const moment = require('moment');

module.exports = {

  STATUS: {
    PENDING: 'pending',
    APPROVED: 'approved',
    REFUSED: 'refused',
    CANCELLED: 'cancelled',
    RETURNED: 'returned',
    CLOSED: 'closed',
    LOCKED: 'locked',
    SUSPEND: 'suspend'
  },
  STATE: {
    NONBIZ: 'nonBiz',
    DOPA: 'dopa',
    PROHIBIT: 'prohibit',
    LED: 'led',
    AGE: 'age',
    COMPLIANCE: 'compliance',
    VERIFICATION: 'verification',
    APPROVAL: 'approval',
    SANCTION_LIST: 'sanction',
    SANCTION: 'sanction'
  },
  WORKING_STATE: {
    pending_kyc: 'Submit KYC',
    pending_kym: 'Submit KYM',
    pending_location: 'Pending location',
    pending_doc_l3: 'Pending doc L3',
    pending_dipchip: 'Pending DIPCHIP',
    pending_compliance: 'Waiting for Compliance',
    pending_verification: 'Waiting for Oper verify',
    pending_approval: 'Waiting for Oper approve',
    approved_approval: 'Approved KYM',
    refused_age: 'Reject age',
    refused_sanction: 'Reject sanction',
    refused_led: 'Reject LED',
    refused_dopa: 'Reject Thai ID',
    returned_document: 'Return doc L3',
    returned_verification: 'Return doc',
    returned_approval: 'Return for Oper verify',
    refused_country_source_income: `Reject country's source of income`,
    refused_prohibit: 'Reject prohibit biz',
    refused_nonBiz: 'Reject non-merchant',
    refused_compliance: 'Reject compliance',
    refused_verification: 'Reject Oper',
    refused_approval: 'Reject Oper'
  },
  triggerAction: ['history'],//history',
  PUBLIC_FIELDS: ['name', 'phone', 'gender', 'birth', 'email', 'kycType', 'oldNric', 'passportInfo', 'nric', 'nricImages', 'photo', 'status', 'reason', 'address', 'portrait', 'livePhoto'],
  attributes: {
    name: { type: 'string', defaultsTo: '', allowNull: true },
    phone: { type: 'string', defaultsTo: '', allowNull: true },
    gender: { type: 'string', defaultsTo: '', allowNull: true },
    birth: { type: 'ref', columnType: 'datetime' },
    email: { type: 'string', defaultsTo: '', allowNull: true },
    user: { type: 'string', required: true }, // id of user (customer/agent/merchant)
    kycType: { type: 'string', isIn: ['idCard', 'electoral', 'passport'], defaultsTo: '', allowNull: true },
    oldNric: { type: 'string', allowNull: true },
    passportInfo: { type: 'json', defaultsTo: {} },//{countryCode:"MM",passportNo:"xxxxxxxxxxxx",expireDate: "2020-12-02", image:"path/filename.jpg"}

    nric: { type: 'json' }, // nric number, submitted by user 
    nricImages: { type: 'json', columnType: 'array' }, // nric image url, submitted by user
    electoral: { type: 'json' }, // electoral number, submitted by user. Election card information
    electoralImages: { type: 'json', columnType: 'array' }, // electoral image url, submitted by user
    client: { type: 'string', isIn: ['customer', 'agent', 'merchant'], defaultsTo: 'customer' }, //indicate user target
    photo: { type: 'string', defaultsTo: '', allowNull: true },
    status: { type: 'string', isIn: ['pending', 'approved', 'refused', 'cancelled', 'locked', 'closed'], defaultsTo: 'pending' },
    statusChangedAt: { type: 'ref', columnType: 'datetime', defaultsTo: '' },
    offerOld: { type: 'string', defaultsTo: '', allowNull: true }, // level old
    offerNew: { type: 'string', defaultsTo: '', allowNull: true }, //  level new
    statusChangedBy: { type: 'json' }, //{id, name, roles, client} - admin user who change status of the user's document
    address: { type: 'string', defaultsTo: '', allowNull: true },
    portrait: { type: 'string', allowNull: true }, //add by Dev03 30/9 - portrait front
    livePhoto: { type: 'string', allowNull: true },
    portraitRight: { type: 'string', allowNull: true }, // added 31/03/2022 - portrait right
    portraitLeft: { type: 'string', allowNull: true }, // added 31/03/2022 - portrait left
    infoOld: { type: 'json', defaultsTo: {} },
    lat: { type: 'number', defaultsTo: 0, columnType: 'float' },
    long: { type: 'number', defaultsTo: 0, columnType: 'float' },
    type: { type: 'string', isIn: ['kyc', 'location', 'info'], defaultsTo: 'kyc' },
    township: { type: 'json', defaultsTo: {} }, // {code:1, name: "abg"}
    province: { type: 'json', defaultsTo: {} },
    district: { type: 'json', defaultsTo: {} },
    country: { type: 'json', defaultsTo: {} },
    remark: { type: 'string', allowNull: true },// reason|remark for refuse
    reason: { type: 'string', allowNull: true },  //spend for customer
    createdBy: { type: 'json', defaultsTo: {} }, //{id, name, roles, client} - admin user who change status of the user's document
    typeApproval: { type: 'string', isIn: ['auto', 'manual'], defaultsTo: 'manual' },
    walletId: { type: 'string', required: false, defaultsTo: '' }, // for feature fraud
  },

  validateUpdateFields: [
    { field: 'email', fieldMapping: "email", isRequired: false, type: 'email', message: respCode.INVALID_FORMAT_EMAIL.message },
    { field: 'phone', fieldMapping: "phone", isRequired: true, regex: "PHONE_NO_RULE", message: respCode.WRONG_FORMAT_PHONE.message },
    { field: 'shopName', type: "string", fieldMapping: "shopName", isRequired: true, regex: "SHOPNAME_RULE", message: respCode.WRONG_SHOPNAME_FORMAT.message },
  ],

  createDocumentAuto: async (data, user, oldData) => {
    let result = "";
    if (data && data.kycType && (data.nric || data.oldNric || data.passportInfo)) {
      let documentData = {
        name: data.name,
        phone: data.phone,
        email: data.email,
        user: data.id,
        gender: data.gender,
        kycType: data.kycType,
        birth: data.birth,
        nric: data.nric,
        electoral: data.electoral,
        oldNric: data.oldNric,
        nricImages: data.nricImages,
        electoralImages: data.electoralImages,
        passportInfo: data.passportInfo,
        client: data.client,
        status: constant.STATUS.PENDING,
        portrait: data.avatar,
        portraitRight: data.portraitRight,
        portraitLeft: data.portraitLeft,
        photo: data.portrait,
        livePhoto: data.livePhoto,
        createdBy: user,
        country: data.country,
        province: data.province,
        district: data.district,
        township: data.township,
        typeApproval: "manual",
        offerNew: data.offer,
        offerOld: oldData ? oldData.offer : "",
        address : data.address,
        infoOld: oldData ? {
          email: oldData.email,
          nric: oldData.nric,
          nricImages: oldData.nricImages,
          address: oldData.address,
          name: oldData.name,
          gender: oldData.gender,
          birth: oldData.birth,
          portrait: oldData.portrait,
          livePhoto: oldData.livePhoto,
          portraitRight: oldData.portraitRight,
          portraitLeft: oldData.portraitLeft,
          avatar: oldData.avatar,
          oldNric: oldData.oldNric ? oldData.oldNric : '',
          passportInfo: oldData.passportInfo ? oldData.passportInfo : '',
          kycType: oldData.kycType ? oldData.kycType : "",
          electoral: oldData.electoral,
          electoralImages: oldData.electoralImages,
          country: oldData.country,
          province: oldData.province,
          district: oldData.district,
          township: oldData.township,
        } : {}
      };
      result = await UserDocument.create(documentData);
    }
    return result;
  },
  disablePreUserDocument: async (opts) => {
    try {
      let { documentId, state, status } = opts;
      if (!documentId || !state || !status) return respCode.INVALID_PARAMS

      let updated = await UserDocument.updateOne({ id: documentId, status: status, state }).set({ status: UserDocument.STATUS.CANCELLED, workingState: 'Cancel' });
      if (!updated) return respCode.BAD_REQUEST;

      return { err: 0, message: 'Success', data: updated }
    } catch (error) {
      log.logFile('UserDocument', 'disabledPreUserDocuments', 'ERROR', error.stack);
      return { ...respCode.INTERNAL_SERVER_ERROR }
    }
  },
  userSubmitDocument: async (params = {}, valueToSet = {}) => {
    let { user, status, type } = params;
    if (!user || !status || !type || !valueToSet.state) return respCode.INVALID_PARAMS;
    valueToSet = common.convertToNestedFromFlat(valueToSet);
    if (valueToSet.selfieLocation) valueToSet.selfieLocationUploadedDate = new Date()

    try {
      let userDocument = await UserDocument.findOne({ user, status, type });
      if (!userDocument) {
        valueToSet = { user, status, type, ...valueToSet }
        Object.keys(valueToSet).forEach(k => (!valueToSet[k] || (typeof valueToSet[k] == 'object' && !Object.keys(valueToSet[k]).length)) && delete valueToSet[k])

        if (UserDocument.WORKING_STATE[`${valueToSet.status}_${valueToSet.state}`]) valueToSet.workingState = UserDocument.WORKING_STATE[`${valueToSet.status}_${valueToSet.state}`]

        userDocument = await UserDocument.create(valueToSet);
      } else {
        Object.keys(valueToSet).forEach(k => (!valueToSet[k] || (typeof valueToSet[k] == 'object' && !Object.keys(valueToSet[k]).length)) && delete valueToSet[k])

        if (UserDocument.WORKING_STATE[`${valueToSet.status || status}_${valueToSet.state}`]) valueToSet.workingState = UserDocument.WORKING_STATE[`${valueToSet.status || status}_${valueToSet.state}`]
        userDocument = await UserDocument.updateOne({ id: userDocument.id }).set(valueToSet);
      }
      if (!userDocument.kymDate && userDocument.state === 'kym') {
        userDocument = await UserDocument.updateOne({ id: userDocument.id }).set({ kymDate: new Date(), regAt: new Date() });
      }
      if (userDocument.status === 'pending' && userDocument.state === 'dipchip') {
        await UserDocument.updateOne({ id: userDocument.id }).set({ regAt: new Date() });
      }

      return { err: 0, message: 'Success', data: userDocument }
    } catch (e) {
      log.logFile('UserDocument', 'userSubmitDocument', 'ERROR', e);
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  submitNewUserDocument: async (params, valueToSet) => {
    try {
      let { documentId } = params;
      if (!documentId || !valueToSet) return respCode.INVALID_PARAMS;

      valueToSet = common.convertToNestedFromFlat(valueToSet);
      Object.keys(valueToSet).forEach(k => (!valueToSet[k] || (typeof valueToSet[k] == 'object' && !Object.keys(valueToSet[k]).length)) && delete valueToSet[k])
      if (valueToSet.selfieLocation) valueToSet.selfieLocationUploadedDate = new Date()

      let oldDocument = await UserDocument.findOne({ id: documentId });
      if (!oldDocument) return respCode.BAD_REQUEST;

      delete oldDocument.infoOld
      let newDocument = Object.assign({}, oldDocument, { ...valueToSet, status: 'pending', state: oldDocument.state });
      newDocument.infoOld = oldDocument
      delete newDocument.createdAt
      delete newDocument.updatedAt
      delete newDocument.reason
      delete newDocument.reasonDetail
      delete newDocument.id
      if (UserDocument.WORKING_STATE[`${newDocument.status}_${newDocument.state}`]) newDocument.workingState = UserDocument.WORKING_STATE[`${newDocument.status}_${newDocument.state}`]

      let result = await UserDocument.create(newDocument);
      return { err: 0, message: 'Success', data: result }
    } catch (error) {
      log.logFile('UserDocument', 'submitNewUserDocument', 'ERROR', error);
      return { ...respCode.INTERNAL_SERVER_ERROR }
    }
  },
  //! officer approve UserDocument approveUserDocument
  approveUserDocument: async (params, valueToSet) => {
    try {
      let { USERDOCID } = params
      // chuyển về dạng object để dùng ORM update
      let valuesConvert = common.convertToNestedFromFlat(valueToSet)
      if (!USERDOCID) {
        return respCode.INVALID_PARAMS
      }

      let valueUpdate = {
        ...valuesConvert,
        status: UserDocument.STATUS.APPROVED,
        statusChangedAt: new Date(),
      }


      let result = await UserDocument.updateOne({ id: USERDOCID }, valueUpdate)
      return { ...respCode.OK, data: { ...result } }
    } catch (error) {
      log.logFile('UserDocument', 'updateStatusUserDocument', 'ERROR', error.stack);
      return { ...respCode.INTERNAL_SERVER_ERROR }
    }
  },
  updateInfoUser: async (params, valueToSet) => {
    try {
      let { USERID, CLIENT, USERDOCID, } = params
      if (!USERID || !CLIENT || !USERDOCID) return respCode.INVALID_PARAMS
      let valuesConvert = common.convertToNestedFromFlat(valueToSet)
      let user = await sails.models[CLIENT].findOne({ id: USERID })
      if (!user?.id) return respCode.NOT_FOUND

      let valueToUpdate = {
        ...valuesConvert
      }

      let result = await sails.models[CLIENT].updateOne({ id: user.id }, { ...valueToUpdate })
      return { ...respCode.OK, data: { ...result } }

    } catch (error) {
      log.logFile('UserDocument', 'updateStatusUserDocument', 'ERROR', error.stack);
      return { ...respCode.INTERNAL_SERVER_ERROR }
    }
  },
  updateUserDocument: async (params, valueToSet) => {
    let { documentId, isReturnDocument } = params;
    if (!documentId || !valueToSet) return respCode.INVALID_PARAMS;

    try {
      Object.keys(valueToSet).forEach(k => !valueToSet[k] && delete valueToSet[k])

      if (valueToSet.riskState) {
        valueToSet.state = UserDocument.STATE[valueToSet.riskState.toUpperCase()]
        delete valueToSet.riskState
      }
      if (UserDocument.WORKING_STATE[`${valueToSet.status}_${valueToSet.state}`]) valueToSet.workingState = UserDocument.WORKING_STATE[`${valueToSet.status}_${valueToSet.state}`]
      if (valueToSet.status === 'returned' && valueToSet.state !== 'approval') {
        if (valueToSet.state === 'compliance') valueToSet.workingState = 'Return doc L3'
        else if (valueToSet.reason && valueToSet.reason.code !== 'H') valueToSet.workingState = 'Return Doc'
        else valueToSet.workingState = 'Return location'
      }

      valueToSet.updatedAt = new Date()
      if (valueToSet.status === 'returned') valueToSet.returnedAt = new Date()
      if (valueToSet.status === 'refused') valueToSet.rejectedAt = new Date()
      if (valueToSet.status === 'approved') valueToSet.approvedAt = new Date()
      let collection = UserDocument.getDatastore().manager.collection(UserDocument.tableName);
      let updated = await collection.updateOne({ _id: ObjectId(documentId) }, { $set: valueToSet })
      if (!updated || !updated.modifiedCount)
        return respCode.BAD_REQUEST;

      isReturnDocument = isReturnDocument && JSON.parse(isReturnDocument) || false;
      if (isReturnDocument) {
        updated = await collection.findOne({ _id: ObjectId(documentId) });
        updated.id = updated._id.toString()
      }
      if (!updated.kycDate) {
        await collection.updateOne({ _id: ObjectId(documentId) }, { $set: { kycDate: new Date(), kycStatus: updated.customerRiskLogs.status } })
      }

      return { err: 0, message: 'Success', data: isReturnDocument ? updated : {} };
    } catch (e) {
      log.logFile('UserDocument', 'updateUserDocument', 'error', e);
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },
  saveDipchipInfo: async (params, valueToSet = {}) => {
    let { documentId, dipchipInfo, agentId, agentEmail, lat, long, signatureImage } = params;
    if (!documentId || !dipchipInfo || !agentId || !signatureImage) return respCode.INVALID_PARAMS;
    valueToSet = common.convertToNestedFromFlat(valueToSet)
    Object.keys(valueToSet).forEach(k => (!valueToSet[k] || (typeof valueToSet[k] == 'object' && !Object.keys(valueToSet[k]).length)) && delete valueToSet[k])
    try {
      const provinceChecked = await validateData.getThaiAddress('PROVINCE', dipchipInfo.province, {}, { country: 1, code: 1, name: 1, name_en: 1 });
      if (provinceChecked.status === 1) return respCode.BAD_REQUEST;
      const districtChecked = await validateData.getThaiAddress('DISTRICT', dipchipInfo.district, { province: provinceChecked.data.code }, { province: 1, code: 1, name: 1, name_en: 1 });
      if (districtChecked.status === 1) return respCode.BAD_REQUEST;
      const townshipChecked = await validateData.getThaiAddress('TOWNSHIP', dipchipInfo.township, { district: districtChecked.data.code }, { district: 1, code: 1, name: 1, name_en: 1, postcode: 1, locationCode: 1, riskLevel: 1 });
      if (townshipChecked.status === 1) return respCode.BAD_REQUEST;

      let updated = await UserDocument
        .updateOne({ id: documentId })
        .set({
          unitNo: dipchipInfo.unitNo,
          street: dipchipInfo.street,
          soi: dipchipInfo.soi,
          moo: dipchipInfo.moo,
          province: provinceChecked.data,
          district: districtChecked.data,
          township: townshipChecked.data,
          birth: moment(dipchipInfo.birthDateE, 'DD MMM. YYYY').format('YYYY-MM-DD'),
          dipchipInfo,
          agent: { id: agentId, email: agentEmail, lat, long },
          signatureImage,
          ...valueToSet
        })
      if (!updated) return respCode.BAD_REQUEST;

      return { err: 0, data: updated }
    } catch (e) {
      log.logFile('UserDocument', 'saveDipchipInfo', 'error', e);
      return respCode.INTERNAL_SERVER_ERROR;
    }
  },

  getLatestDocumentByCitizenId: async (params) => {
    try {
      const { citizenId } = params;
      if (!citizenId) return respCode.INVALID_PARAMS;

      let userDocument = await UserDocument.find({ citizenId }).sort('createdAt DESC').limit(1);
      if (userDocument.length) {
        userDocument[0].link = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value

        if (userDocument[0].email) {
          userDocument[0].isEmailVerified = !!(await EmailVerification.findOne({ email: userDocument[0].email, status: 'verified', 'user.id': userDocument[0].user }).meta({ enableExperimentalDeepTargets: true }))
        }
        userDocument[0].previewURLs = {}
        if (userDocument[0].documents && Object.values(userDocument[0].documents).some(i => i)) {
          Object.keys(userDocument[0].documents).forEach(k => {
            if (userDocument[0].documents[k]) userDocument[0].previewURLs[k] = common.requestTempLink({ fileName: userDocument[0].documents[k] })?.url
          })
        }
        if (userDocument[0].productImage) userDocument[0].previewURLs.productImage = common.requestTempLink({ fileName: userDocument[0].productImage })?.url
        if (userDocument[0].shopImage) userDocument[0].previewURLs.shopImage = common.requestTempLink({ fileName: userDocument[0].shopImage })?.url
        if (userDocument[0].selfieLocation) userDocument[0].previewURLs.selfieLocation = common.requestTempLink({ fileName: userDocument[0].selfieLocation })?.url
      }
      return { err: 0, data: userDocument[0] }
    } catch (e) {
      log.logFile('UserDocument', 'getLatestDocumentByCitizenId', 'error', e)
      return { err: 0, data: {} }
    }
  },

  jobProcessUserDocument: async (meta) => {
    const { status = 'returned', state = 'compliance', dateFactor = 3, implFunction, jobName } = meta;

    let skip = 0;
    while (true) {
      let documents = await UserDocument.find({
        where: {
          status, state,
          returnedAt: {
            '>=': moment().subtract(dateFactor, 'days').startOf('day').toDate(),
            '<=': moment().subtract(dateFactor, 'days').endOf('day').toDate()
          }
        },
        select: ['user', 'client']
      }).skip(skip).limit(100);
      if (!documents.length) break;

      let events = [], cronjobDate = new Date();
      documents.map(document => {
        events.push({
          name: jobName || 'Job remind user to revise document',
          className: 'userdocument',
          funcName: implFunction || 'jobRemindUserToReviseDocumentImpl',
          type: eventStream.EVENT_TYPE.PARALLEL,
          status: 'pending',
          metadata: { ...meta, user: document.user, client: document.client },
          createdAt: cronjobDate,
          updatedAt: cronjobDate
        })
      })

      let insertEvent = await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).insertMany(events);
      events = insertEvent.ops;
      events.forEach(el => {
        el.metadata.eventId = el._id.toString();
        eventStream.publishEvent(eventStream.EVENT_TYPE.PARALLEL, el);
      })

      skip += documents.length
    }

    return
  },

  jobRemindUserToReviseDocumentImpl: async (meta) => {
    const { user, client, notificationCode, eventId } = meta;
    if (!user || !client || !notificationCode || !eventId) return;
    try {
      let userObj = await sails.models[client.toLowerCase()].find({ id: user, status: [constant.STATUS.ACTIVE, constant.STATUS.PENDING] }).limit(1);
      if (!userObj[0]) {
        await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'failed', errorMsg: "User is invalid", finishedAt: new Date() } });
        return
      }
      let notification = await Notification.findOne({ code: notificationCode });
      if (!notification) {
        await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'failed', errorMsg: "Notification code is invalid", finishedAt: new Date() } });
        return
      }

      await Notification.pushTemplateToSingleUser({ templateId: notification.id, user: { id: userObj[0].id, name: userObj[0].firstName + ' ' + userObj[0].lastName, phone: userObj[0].phone, email: userObj[0].email, client }, data: {} });

      await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'done', errorMsg: "Reminded successfully", finishedAt: new Date() } });
      return;
    } catch (e) {
      await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'failed', errorMsg: e.message, finishedAt: new Date() } });
      return
    }
  },

  jobCleanUserDocumentImpl: async (meta) => {
    const { user, client, eventId } = meta;
    if (!user || !client || !eventId) return;
    try {
      await UserDocument.destroy({ user, client, status: [UserDocument.STATUS.RETURNED, UserDocument.STATUS.CANCELLED] })
      await Customer.updateOne({ id: user }).set({ status: constant.STATUS.INIT })
      await Auth.destroy({ user })
      await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'done', errorMsg: "Cleaned successfully", finishedAt: new Date() } });
      return;
    } catch (e) {
      await MessageEvent.getDatastore().manager.collection(MessageEvent.tableName).updateOne({ _id: ObjectId(eventId) }, { $set: { status: 'failed', errorMsg: e.message, finishedAt: new Date() } });
      return
    }
  },

};

