/**
 * DataSet.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

const moment = require("moment/moment");
const ObjectId = require('mongodb').ObjectId;

module.exports = {
  attributes: {
    code: { type: "string", required: true },
    name: { type: "string", required: true },
    collectionName: { type: "string", required: true },
    /*
    fields: [
      {name: 'sid', required: true, type: 'string', length: 16},
      {name: 'name', required: true, type: 'string'},
      {name: 'feeType', required: true, type: 'string'},
      {name: 'value', required: true, type: 'integer'},
      {name: 'flowId', required: true, type: 'string'}
      {name: 'stepId', required: false, type: 'string'},
      {name: 'userId', required: false, type: 'string'}
    ]
    * */
    fields: { type: "json", columnType: "array" },
    // configViewers: { type: "json", columnType: "array" },

    /* datasource: {
      type: 'external',
      endpointURL: 'http://157.245.152.21:2223/'
      params: {
        {field: 'name': fieldQuery: 'name', rule: 'mapping', source: 'params', variable: 'fields.name', type: 'string'},
        {field: 'type', fieldQuery: 'feeType', rule: 'mapping', source: 'params', variable: 'fields.feeType', type: 'string'},
        {field: 'value', fieldQuery: 'value', rule: 'mapping', source: 'params', variable: 'fields.value', type: 'integer'}

      },
      output: {
        type: 'array/object'
        mapping: [
          {field: 'sid', rule: 'auto', source: null, variable: '', type: 'string'},
          {field: 'name', rule: 'mapping', source: 'output', variable: 'name', type: 'string'},
          {field: 'feeType', rule: 'mapping', source: 'output', variable: 'type', type: 'string'},
          {field: 'value', rule: 'mapping', source: 'output', variable: 'value', type: 'integer'}
        ]
      }
    }*/
    datasource: { type: "json" },
    trigger: { type: "string" }, //'onStepLoad', onFlowInit
    backup: {
      type: "string",
      isIn: ["mem", "database"],
      defaultsTo: "database",
    },
    backupStrategy: {
      type: "string",
      isIn: ["insert", "insertOrUpdate"],
      defaultsTo: "insertOrUpdate",
    },
    foreignKey: { type: "string" }, // key map with source field
    valueKey: { type: "string" }, // key map with source field, indicate which field will be used to truly exe function
    /*
    access: {
      scope: 'global',
      scope: 'process', items: [processId],
      scope: 'user', items: [userid]
    }
     */
    access: { type: "json" }, //global access, process access, initiator access
    retention: { type: "string", defaultsTo: "permanent" }, //flowEnd, permanent, stepEnd
    /*
    {
      auth: {
        method: "BASIC|TOKEN",
        configs: 
          `BASIC`{ userSid: ""}
          `TOKEN`{ token: ""}
      },
      actions: ["find|findOne|create|update|delete", ""],
    }
    */
    openApi: { type: "json" },
    createdBy: { type: "json" },
    updatedBy: { type: "json" },
  },

  triggerPageManagement: async (data, mode) => {
    try {
      let rs = {};
      if (data) {
        if (mode === "created") {
          rs = await PageManagement.createPage(data);
        } else if (mode === "updated") {
          rs = await PageManagement.updatePage(data);
        } else {
          rs = await PageManagement.destroyPage(data);
        }
        return rs;
      }
    } catch (error) {
      console.log(error);
      return;
    }
  },


  /**
   * validate inputData format by schema config, used in update cases, just validate format of updated fields
   * @param schema {field: schema}
   * @param fields {field: value}
   * @returns {Promise<void>}
   */
  validateDataInput: (schema, inputData) => {
    try {
      let copiedInputData = JSON.parse(JSON.stringify(inputData));
      let fieldNames = Object.keys(copiedInputData);
      // check if has nested object - convert parent.child format to parent: {child}
      fieldNames.forEach(key => {
        let keyParts = key.split('.');
        if (keyParts.length > 1) {
          let source = copiedInputData;
          while (keyParts.length > 1) {
            let parentField = keyParts.shift();
            source[parentField] = source[parentField] || {};//assign if existed
            source = source[parentField];
          }
          let leafField = keyParts.shift();
          source[leafField] = copiedInputData[key];
          delete copiedInputData[key];
        }
      })

      for (let i = 0; i < fieldNames.length; i++) {
        let fn = fieldNames[i];
        let fv = copiedInputData[fn];
        let fc = schema[fn];
        if (!fc) {
          delete copiedInputData[fn];
          continue;
        }
        console.log('validate field: ', fn, fv, typeof fv, fc?.type);
        let rs = validateFieldValue(fv, fc, 'validateDataInput');
        if (rs.err != 0)
          return rs;
      }
      return { err: 0, message: 'Success' }
    } catch (e) {
      console.log(e);
      return { ...respCode.INTERNAL_SERVER_ERROR, message: e.message };
    }
  },

  /**
   * validate inputData format by schema config, used in insert cases, validate all required fields
   * @param schema {field: schema}
   * @param fields {field: value}
   * @returns {Promise<void>}
   */
  validateDataSetFields: (schema, inputData) => {
    try {
      let fieldNames = Object.keys(schema);
      for (let i = 0; i < fieldNames.length; i++) {
        let fn = fieldNames[i];
        let fv = inputData[fn];
        let fc = schema[fn];

        console.log('validate field: ', fn, fv, typeof fv, fc?.type);
        let rs = validateFieldValue(fv, fc, 'validateDataSetFields');
        if (rs.err != 0)
          return rs;
      }
      return { err: 0, message: 'Success' }
    } catch (e) {
      console.log(e);
      return { ...respCode.INTERNAL_SERVER_ERROR, message: e.message };
    }
  },

  validateFieldDataset: async (dataset, data, sid) => {
    let fields = dataset.fields ? JSON.parse(JSON.stringify(dataset.fields)) : dataset.fields;
    let result = { err: 0, message: '', fields }
    try {

      for (const property in result.fields) {
        let field = result.fields[property];
        field.fieldValue = common.mappingField(data, property) || field.defaultValue;
        if (field.type == "array" && field.fieldValue) {
          let check = validateArray(field.items, field.fieldValue)
          if (check.err === respCode.INVALID_PARAMS.err) {
            result.err = 1
            if (field.items.type == 'number') {
              result.message = !result.message ? result.message.concat(`${field.title} must be number!`) : result.message.concat(', ', `${field.title} must be number!`)
            } else {
              result.message = !result.message ? result.message.concat(`${field.title} has invalid data type`) : result.message.concat(', ', `${field.title} has invalid data type`)
            }
          }
          if (field.items.unique) {
            let query = { [property]: { $in: field.fieldValue } }
            if (sid) {
              query._id = { $ne: ObjectId(sid) }
            }
            let checkUniqueItem = await mongoConnector.getCollection(data.collectionName).find(query).toArray();
            if (checkUniqueItem.length || field.fieldValue.length !== new Set(field.fieldValue).size) {
              result.err = 1
              result.message = !result.message ? result.message.concat(`The ${field.title} is already exist.`) : result.message.concat(', ', `The ${field.title} is already exist.`)
            }
          }
        }
        if (field.type !== "json") {
          if (field.fieldValue && !common.validateDatatype(field.fieldValue, field.type)) {
            result.err = 1
            if (field.type == 'number') {
              result.message = !result.message ? result.message.concat(`${field.title} must be number!`) : result.message.concat(', ', `${field.title} must be number!`)
            } else {
              result.message = !result.message ? result.message.concat(`${field.title} has invalid data type`) : result.message.concat(', ', `${field.title} has invalid data type`)
            }
          }
          if (field.required && !field.fieldValue) {
            result.err = 1
            result.message = !result.message ? result.message.concat(`${field.title} is required`) : result.message.concat(', ', `${field.title} is required`)
          }
          // default fields
          if (!field.fieldValue && field.default) {
            field.fieldValue = field.default
          }
          //regex
          if (field.regExpPattern && field.fieldValue && !validateData.validateRegex(field.fieldValue, field.regExpPattern)) {
            result.err = 1
            result.message = !result.message ? result.message.concat(`Value ${field.title} not match regex config`) : result.message.concat(', ', `Value ${field.title} not match regex config`)
          }
          //check length
          if (field.maximumLength && field.fieldValue && field.fieldValue.length > field.maximumLength) {
            let message = `The number of characters ${field.label} is more than the maximum length (${field.maximumLength})`
            result.err = 1
            result.message = !result.message ? result.message.concat(message) : result.message.concat(', ', message)
          }
          if (field.minimumLength && field.fieldValue && field.fieldValue.length < field.minimumLength) {
            let message = `The number of characters ${field.label} is less than the minimum length (${field.minimumLength})`
            result.err = 1
            result.message = !result.message ? result.message.concat(message) : result.message.concat(', ', message)
          }
          //unique field
          if (field.unique && field.fieldValue && !(await common.validateUnique(property, field.fieldValue, dataset.collectionName, sid))) {
            let message = `The ${field.title} is already exist.`;
            result.err = 1
            result.message = !result.message ? result.message.concat(message) : result.message.concat(', ', message)
          }
        } else {
          if (field.schema) {
            common.nestedFieldConverting(field.schema, field.fieldValue)
            for (let key in common.objValid) {
              if (common.objValid[key] === 'error') {
                let findKeyPath = common.findPathNestedField(field.fieldValue, key)
                if (findKeyPath) {
                  let message = `${findKeyPath}.${key} in ${field.field} is error`;
                  // temp[field.field] = false
                  result.err = 1
                  result.message = !result.message ? result.message.concat(message) : result.message.concat(', ', message)
                }
              }
            }
          }
        }
      }
      return result;
    } catch (error) {
      result.err = 1
      result.message = error.message
      return result;
    }
  }

};

/**
 *
 * @param fv any
 * @param fc object
 * @returns {{err: number, message: string}|(*&{message: string})}
 */
let validateFieldValue = (fieldValue, fieldConfig, mode) => {
  //check datatype
  if (!common.validateDatatype(fieldValue, fieldConfig.type)) {
    return { ...respCode.INVALID_PARAMS, message: `"${fieldConfig.title}" datatype is invalid` };
  }

  //check nested
  if (fieldConfig.type == 'object') {
    let rs = DataSet[mode || 'validateDataSetFields'](fieldConfig.properties, fieldValue);
    if (rs.err != 0) {
      return { ...respCode.INVALID_PARAMS, message: `"${fieldConfig.title}".${rs.message}` };
    }
  } else if (fieldConfig.type == 'array') {
    let rs = validateArray(fieldConfig.items, fieldValue, mode);
    if (rs.err != 0) {
      return { ...respCode.INVALID_PARAMS, message: `"${fieldConfig.title}".${rs.message}` };
    }
  }

  //regex
  let strValue = `${fieldValue || ''}`
  //check required field
  if (fieldConfig.required && !strValue) {
    return { ...respCode.INVALID_PARAMS, message: `"${fieldConfig.title}" is required` };
  }
  //regex
  if (fieldConfig.regExpPattern && strValue && !common.validateInput(strValue, fieldConfig.regExpPattern)) {
    return { ...respCode.INVALID_PARAMS, message: `"${fieldConfig.title}" is incorrect format` };
  }
  //check length
  if (strValue && ((fieldConfig.maximumLength && strValue.length > fieldConfig.maximumLength) || (fieldConfig.minimumLength && strValue.length < fieldConfig.minimumLength))) {
    return { ...respCode.INVALID_PARAMS, message: `"${fieldConfig.title}" length is invalid` };
  }

  return { err: 0, message: 'Success' }
}

/**
 * validate array value by schema config
 * @param schema {field: schema}
 * @param arrValue [value]
 * @returns {Promise<void>}
 */
let validateArray = (schema, arrValue, mode) => {
  try {
    if (schema.type == 'object') {
      for (let i = 0; i < arrValue.length; i++) {
        let rs = DataSet[mode || 'validateDataSetFields'](schema.properties, arrValue[i]);
        if (rs.err != 0) {
          return { ...respCode.INVALID_PARAMS, message: `"${i}".${rs.message}` };
        }
      }
    } else if (schema.type == 'array') {
      for (let i = 0; i < arrValue.length; i++) {
        let rs = validateArray(schema.items, arrValue[i], mode);
        if (rs.err != 0) {
          return { ...respCode.INVALID_PARAMS, message: `"${i}".${rs.message}` };
        }
      }
    } else {
      for (let i = 0; i < arrValue.length; i++) {
        let rs = common.validateDatatype(arrValue[i], schema.type);
        if (!rs) {
          return { ...respCode.INVALID_PARAMS, message: `"${i}" datatype is invalid` };
        }

        let strValue = `${arrValue[i] || ''}`
        //check required field
        if (schema.required && !strValue) {
          return { ...respCode.INVALID_PARAMS, message: `"${i}" is required` };
        }
        //regex
        if (schema.regExpPattern && strValue && !common.validateInput(strValue, schema.regExpPattern)) {
          return { ...respCode.INVALID_PARAMS, message: `"${i}" is incorrect format` };
        }
        //check length
        if (strValue && ((schema.maximumLength && strValue.length > schema.maximumLength) || (schema.minimumLength && strValue.length < schema.minimumLength))) {
          return { ...respCode.INVALID_PARAMS, message: `"${i}" length is invalid` };
        }
      }
    }

    return { err: 0, message: 'Success' };
  } catch (e) {
    console.log(e);
    return { ...respCode.INTERNAL_SERVER_ERROR, message: e.message };
  }
}