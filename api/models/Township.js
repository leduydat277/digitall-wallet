/**
 * Township.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {
  PUBLIC_FIELDS: ['code', 'name', 'name_pt', 'name_tet', 'district'],
  attributes: {
    code: { type: 'string' },
    name: { type: 'string' },
    name_pt: { type: 'string' },
    name_tet: { type: 'string' },
    postcode: { type: 'number', columnType: 'integer' },
    locationCode: { type: 'number', columnType: 'integer' },
    riskLevel: { type: 'number', columnType: 'integer' },

    district: { type: 'string' },
    createdBy: { type: 'json' },
    updatedBy: { type: 'json' }
  },

  validateFields: [
    { field: 'code', fieldMapping: "code", isRequired: true, message: respCode.WRONG_FORMAT_CODE.message },
    { field: 'postcode', fieldMapping: "postcode", dataType: 'number', isRequired: true, message: respCode.WRONG_FORMAT_POSTCODE.message },
    { field: 'locationCode', fieldMapping: "locationCode", dataType: 'number', isRequired: true, message: respCode.WRONG_FORMAT_LOCATION_CODE.message },
    { field: 'riskLevel', fieldMapping: "riskLevel", dataType: 'number', isRequired: true, message: respCode.WRONG_FORMAT_RISK_LEVEL.message },
    { field: 'name', fieldMapping: "name", isRequired: true, regex: 'NAME_RULE', message: respCode.WRONG_FORMAT_NAME_EN.message },
    { field: 'name_pt', fieldMapping: "name_pt", isRequired: false, message: respCode.WRONG_FORMAT_NAME_PT.message },
    { field: 'name_tet', fieldMapping: "name_tet", isRequired: false, message: respCode.WRONG_FORMAT_NAME_TET.message },
    { field: 'district', fieldMapping: "district", isRequired: true, validateDatabase: true, model: "district", where: { 'code': "district" }, message: respCode.WRONG_FORMAT_DISTRICT.message },
  ],
  validateUniqueFields: [
    { field: 'code', message: respCode.ERR_CODE_EXIST.message, model: 'township', fieldsDiff: ['id'], where: 'district' },
    { field: 'name', message: respCode.ERR_NAME_EN_EXIST.message, model: 'township', fieldsDiff: ['id'], where: 'district' }
  ],

  createTownshipGeneral: async (data, createdBy) => {
    try {
      if (!data || !createdBy) return respCode.INVALID_PARAMS

      let validateInput = await validateData.validateInput(Township.validateFields, data);
      if (validateInput.status) return { err: 1, message: validateInput.message };

      let validateUnique = await validateData.validateUnique(Township.validateUniqueFields, data);
      if (validateUnique.status) return { err: 1, message: validateUnique.message };

      let optionCreate = common.mappingDataIntoObject(validateInput.fields);
      optionCreate.createdBy = createdBy

      await Township.create(optionCreate);

      return respCode.OK;
    } catch (err) {
      log.logFile('Township', 'createTownshipGeneral', 'error', err.stack)
      return respCode.INTERNAL_SERVER_ERROR
    }
  },
};

