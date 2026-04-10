/**
 * District.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {
  PUBLIC_FIELDS: ['id', 'code', 'name','name_pt','name_tet', 'province'],
  attributes: {
    code: { type: 'string' },
    name: { type: 'string' },
    name_pt: { type: 'string' },
    name_tet: { type: 'string' },
    province: { type: 'string' }, // is code of province
    createdBy: { type: 'json' },
    updatedBy: { type: 'json' }

  },

  validateFields: [
    { field: 'code', fieldMapping: "code", isRequired: true, message: respCode.WRONG_FORMAT_CODE.message },
    { field: 'name', fieldMapping: "name", isRequired: true, regex: 'NAME_RULE', message: respCode.WRONG_FORMAT_NAME_EN.message },
    { field: 'name_pt', fieldMapping: "name_pt", isRequired: false, message: respCode.WRONG_FORMAT_NAME_PT.message },
    { field: 'name_tet', fieldMapping: "name_tet", isRequired: false, message: respCode.WRONG_FORMAT_NAME_TET.message },
    { field: 'province', fieldMapping: "province", isRequired: true, validateDatabase: true, model: "province", where: 'code', message: respCode.WRONG_FORMAT_PROVINCE.message },
  ],
  validateUniqueFields: [
    { field: 'code', message: respCode.ERR_CODE_EXIST.message, model: 'district', fieldsDiff: ['id'], where: 'province' },
    { field: 'name', message: respCode.ERR_NAME_EN_EXIST.message, model: 'district', fieldsDiff: ['id'], where: 'province' }
  ],

  createDistrictGeneral: async (data, createdBy) => {
    try {
      if (!data || !createdBy) return respCode.INVALID_PARAMS

      let validateInput = await validateData.validateInput(District.validateFields, data);
      if (validateInput.status) return { err: 1, message: validateInput.message };

      let validateUnique = await validateData.validateUnique(District.validateUniqueFields, data);
      if (validateUnique.status) return { err: 1, message: validateUnique.message };

      let optionCreate = common.mappingDataIntoObject(validateInput.fields);
      optionCreate.createdBy = createdBy

      await District.create(optionCreate);

      return respCode.OK;
    } catch (err) {
      log.logFile('District', 'createDistrictGeneral', 'error', err.stack)
      return respCode.INTERNAL_SERVER_ERROR
    }
  },
};

