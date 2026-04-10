/**
 * Officer - admin user,
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

const ObjectId = require('mongodb').ObjectId;

module.exports = {
  triggerAction: ['history'],//history',
  attributes: {
    code: { type: 'string', required: true, unique: true }, // code of officer
    name: { type: 'string', required: true },
    phone: { type: 'string', required: true, unique: true },
    email: { type: 'string', required: true, unique: true },
    roles: { type: 'json', columnType: 'array', required: true },
    avatar: { type: 'string', defaultsTo: '', allowNull: true },


    status: { type: 'string', defaultsTo: 'active', allowNull: true },//active, pending, inactive

    lockedBy: { type: 'json', defaultsTo: {} },
    activatedBy: { type: 'json', defaultsTo: {} },
    statusChangedAt: { type: 'ref', columnType: 'datetime' },
    firebaseToken: { type: 'string', allowNull: true }, // firebase token frontend submit to push notification to customer. change by Dev03 30/10/2019 add allowNull:true
    deviceId: { type: 'string', allowNull: true }, // deviceid of current device user is being online
    /**
     * @description indecated user is doing transaction or not, if doing transaction then lock user
     */
    state: { type: 'string', isIn: ['released', 'inProgress'], defaultsTo: 'released' },
    stateChangedAt: { type: 'ref', columnType: 'datetime' }, // date when status of customer change

    createdBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    updatedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}

    devGrp: { type: 'number', defaultsTo: 0, columnType: 'integer' },//for only dev
    offer: { type: 'string', defaultsTo: '' },//id of offer factory, indicate level of customer
    gender: { type: 'string', defaultsTo: '' },
    address: { type: 'string' },
    numNewNotification: { type: 'number', defaultsTo: 0, columnType: 'integer' },
    orgStruct: { type: 'json', defaultsTo: '' },//{branch, department}
    department: { type: 'string', defaultsTo: '' },//code of department
  },

  validateFields: [
    { field: 'code', fieldMapping: "code", isRequired: true, regex: 'ONLY_NUM', message: respCode.ERR_WRONG_FORMAT_EMPLOYEEID.message },
    { field: 'name', fieldMapping: "name", minLength: 1, maxLength: 46, isRequired: true, message: respCode.WRONG_FORMAT_NAME.message },
    { field: 'phone', fieldMapping: "phone", isRequired: true, regex: 'PHONE_NO_RULE', validateDatabase: true, message: respCode.WRONG_FORMAT_PHONE_NO.message },
    { field: 'email', fieldMapping: "email", type: 'email', isRequired: true, message: respCode.WRONG_EMAIL_FORMAT.message },
    { field: 'roles', fieldMapping: "roles", isRequired: true, validateDatabase: true, message: respCode.WRONG_ROLE.message },
    { field: 'orgStruct', fieldMapping: "orgStruct", isRequired: true, message: respCode.WRONG_ORGSTRUCT_FORMAT.message },
    { field: 'department', fieldMapping: "department", isRequired: true, message: respCode.WRONG_DEPARTMENT_FORMAT.message },
  ],
  validateUniqueFields: [
    { field: 'code', message: respCode.ERR_EMPLOYEE_EXIST.message, model: 'officer', fieldsDiff: ['id'] },
    { field: 'phone', message: respCode.ERR_PHONE_EXIST.message, model: 'officer', fieldsDiff: ['id'] },
    { field: 'email', message: respCode.ERR_EMAIL_EXIST.message, model: 'officer', fieldsDiff: ['id'] },
  ],

  createOfficer: async (data, createdBy) => {
    try {
      if (!data || !createdBy) return respCode.INVALID_PARAMS
      let validateInput = await validateData.validateInput(Officer.validateFields, data);
      if (validateInput.status) return { err: 1, message: validateInput.message };

      let checkExist = await Officer.findOne({ phone: data.phone, email: data.email, code: data.code });
      if (checkExist)
        return respCode.ERR_EXISTED_DATA;

      let validateUnique = await validateData.validateUnique(Officer.validateUniqueFields, data);
      if (validateUnique.status) return { err: 1, message: validateUnique.message };

      let optionCreate = data;
      optionCreate.createdBy = createdBy

      const rs = await Officer.create(optionCreate);

      return rs;
    } catch (err) {
      log.logFile('Officer', 'createOfficer', 'error', err.stack)
      return respCode.INTERNAL_SERVER_ERROR
    }
  },
  /****
           * @author  Dev01
           * @function: validateStateAndLock
           * @creator  : Dev01: init function
           * @editor1 : Dev02: check with account != CLOSED (22/3/2020)
        */
  validateStateAndLock: async function (phone) {
    let sender = await Officer.findOne({ phone: phone, status: constant.STATUS.ACTIVE });
    // let agent = !!sender.owner && !!sender.owner.phone ? (await Agent.findOne({ phone: sender.owner.phone, status: { '!=': constant.STATUS.CLOSED } })) : sender;
    if (sender.state === 'inProgress')
      return { status: 1, errorCode: 9078, errorMsg: 'Account is being in progress' };

    //lock user account
    await Officer.update({ phone: phone, status: constant.STATUS.ACTIVE }, { state: 'inProgress', stateChangedAt: new Date() });
    return { status: 0, errorCode: 0, errorMsg: '' };
  },

  /****
        * @author  Dev01
        * @function: releaseAccount
        * @creator  : Dev01: init function
        * @editor1 : Dev02: check with account != CLOSED (22/3/2020)
     */
  releaseAccount: async function (phone) {
    // let sender = await Officer.findOne({ phone: phone, status: constant.STATUS.ACTIVE });
    // let agent = !!sender.owner && !!sender.owner.phone ? (await Agent.findOne({ phone: sender.owner.phone, status: { '!=': constant.STATUS.CLOSED } })) : sender;
    await Officer.update({ phone: phone, status: constant.STATUS.ACTIVE }, { state: 'released', stateChangedAt: new Date() });
  },

  bootstrap: () => {
    pubsub.subscribe('TRANSACTION_SUCCESS', handleTransactionSuccess);
  }
};

let handleTransactionSuccess = (msg, data) => {
  return new Promise((resolve, reject) => {
    let { transaction } = data;
    if (transaction.sender.client !== 'officer') return resolve();
    sails.models[transaction.receiver.client].native((err, collection) => {
      if (err) return resolve();

      let reportTransInc = {}, reportTransSet = { updatedAt: new Date() };

      //{pocketId: {serviceId: {period: {amount, numTrans}}}
      reportTransInc[`reportTrans.${transaction.receiver.pocket}.${transaction.service}.daily.amount`] = transaction.origAmount;
      reportTransInc[`reportTrans.${transaction.receiver.pocket}.${transaction.service}.daily.numTrans`] = 1;
      reportTransInc[`reportTrans.${transaction.receiver.pocket}.${transaction.service}.weekly.amount`] = transaction.origAmount;
      reportTransInc[`reportTrans.${transaction.receiver.pocket}.${transaction.service}.weekly.numTrans`] = 1;
      reportTransInc[`reportTrans.${transaction.receiver.pocket}.${transaction.service}.monthly.amount`] = transaction.origAmount;
      reportTransInc[`reportTrans.${transaction.receiver.pocket}.${transaction.service}.monthly.numTrans`] = 1;
      reportTransInc[`reportTrans.${transaction.receiver.pocket}.${transaction.service}.quarter.amount`] = transaction.origAmount;
      reportTransInc[`reportTrans.${transaction.receiver.pocket}.${transaction.service}.quarter.numTrans`] = 1;
      reportTransInc[`reportTrans.${transaction.receiver.pocket}.${transaction.service}.annually.amount`] = transaction.origAmount;
      reportTransInc[`reportTrans.${transaction.receiver.pocket}.${transaction.service}.annually.numTrans`] = 1;
      reportTransInc[`reportTrans.${transaction.receiver.pocket}.${transaction.service}.lifetime.amount`] = transaction.origAmount;
      reportTransInc[`reportTrans.${transaction.receiver.pocket}.${transaction.service}.lifetime.numTrans`] = 1;

      reportTransSet[`reportTransTime.${transaction.service}.lastTransAt`] = new Date();



      collection.updateOne(
        { _id: ObjectId(transaction.receiver.id) },
        {
          $set: reportTransSet,
          $inc: reportTransInc
        }
      ).then(rs => {
        resolve();
      }, err => {
        resolve();
      });
    })
  })
}

