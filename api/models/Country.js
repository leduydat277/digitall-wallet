/**
 * Country.js
 *
 * @description :: A model definition.  Represents a database table/collection/etc.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

let fs = require('fs')

module.exports = {

  attributes: {
    name: { type: 'string', allowNull: true },
    code: { type: 'string', allowNull: true },
    createdBy: { type: 'json' },
    updatedBy: { type: 'json' }

  },

  validateFields: [
    { field: 'code', fieldMapping: "code", isRequired: true, message: respCode.WRONG_FORMAT_CODE.message },
    { field: 'name', fieldMapping: "name", isRequired: true, regex: 'NAME_RULE', message: respCode.WRONG_FORMAT_NAME.message }
  ],
  validateUniqueFields: [
    { field: 'code', message: respCode.ERR_CODE_EXIST.message, model: 'country', fieldsDiff: ['id'] },
    { field: 'name', message: respCode.ERR_NAME_EXIST.message, model: 'country', fieldsDiff: ['id'] }
  ],

  createCountryGeneral: async (data, createdBy) => {
    try {
      if (!data || !createdBy) return respCode.INVALID_PARAMS

      let validateInput = await validateData.validateInput(Country.validateFields, data);
      if (validateInput.status) return { err: 1, message: validateInput.message };

      let validateUnique = await validateData.validateUnique(Country.validateUniqueFields, data);
      if (validateUnique.status) return { err: 1, message: validateUnique.message };

      let optionCreate = common.mappingDataIntoObject(validateInput.fields);
      optionCreate.createdBy = createdBy

      await Country.create(optionCreate);

      return respCode.OK;
    } catch (err) {
      log.logFile('Country', 'createCountryGeneral', 'error' ,err.stack)
      return respCode.INTERNAL_SERVER_ERROR
    }
  },


};

