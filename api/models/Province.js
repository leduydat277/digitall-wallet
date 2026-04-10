/**
 * Province.js
 *
 * @description :: A model definition.  Represents a database table/collection/etc.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {
  PUBLIC_FIELDS: ['code', 'name','name_pt','name_tet', 'type'],
  attributes: {
    code: { type: 'string' },
    name: { type: 'string' },
    name_pt: { type: 'string' },
    name_tet: { type: 'string' },
    type: { type: 'string', isIn: ['division', 'state'] },
    country: { type: 'string' },
    createdBy: { type: 'json' },
    updatedBy: { type: 'json' }
  },
  validateFields: [
    { field: 'code', fieldMapping: "code", isRequired: true, message: respCode.WRONG_FORMAT_CODE.message },
    { field: 'name', fieldMapping: "name", regex: 'ADDRESS_NAME_RULE', isRequired: true, message: respCode.WRONG_FORMAT_NAME_EN.message },
    { field: 'name_pt', fieldMapping: "name_pt", isRequired: false, regex: 'ADDRESS_NAME_RULE', message: respCode.WRONG_FORMAT_NAME_PT.message },
    { field: 'name_tet', fieldMapping: "name_tet", isRequired: false, regex: 'ADDRESS_NAME_RULE', message: respCode.WRONG_FORMAT_NAME_TET.message },
    { field: 'country', fieldMapping: "country", isRequired: true, validateDatabase: true, model: "country", where: 'code', message: respCode.WRONG_FORMAT_COUNTRY.message },
  ],
  validateUniqueFields: [
    { field: 'code', message: respCode.ERR_CODE_EXIST.message, model: 'province', fieldsDiff: ['id'], where: 'country' },
    { field: 'name', message: respCode.ERR_NAME_EN_EXIST.message, model: 'province', fieldsDiff: ['id'], where: 'country' }
  ],

  createProvinceGeneral: async (data, createdBy) => {
    try {
      if (!data || !createdBy) return respCode.INVALID_PARAMS

      let validateInput = await validateData.validateInput(Province.validateFields, data);
      if (validateInput.status) return { err: 1, message: validateInput.message };

      let validateUnique = await validateData.validateUnique(Province.validateUniqueFields, data);
      if (validateUnique.status) return { err: 1, message: validateUnique.message };

      let optionCreate = common.mappingDataIntoObject(validateInput.fields);
      optionCreate.createdBy = createdBy

      await Province.create(optionCreate);

      return respCode.OK;
    } catch (err) {
      log.logFile('Province', 'createProvinceGeneral', 'error', err.stack)
      return respCode.INTERNAL_SERVER_ERROR
    }
  },


};

