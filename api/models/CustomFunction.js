/**
 * CustomFunction.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {
  TYPE: {
    TNX_VAL: 'tnx_val',
    SRV_ACT: 'srv_act',
    CUSTOM: 'custom'
  },
  attributes: {
    name: { type: 'string', required: true },
    type: { type: 'string', defaultsTo: '' }, // in config service, need more option for soft function
    description: { type: 'string', defaultsTo: '' },
    funcStr: { type: 'string', required: true },
    status: { type: 'string', isIn: ['pending', 'active', 'inactive', 'deleted'], required: true },
    updatedBy: { type: 'json', defaultsTo: {} },
  },

  bootstrap: async function () {
    await loadCustomFunctions();
    if (redis.status == 1) {
      redis.subscribe('CUSTOM_FUNCTION_ACTIVE', onFunctionActive);
      redis.subscribe('CUSTOM_FUNCTION_INACTIVE', onFunctionInactive);
    }
  },

  /**
   * inputJson
   *  - single param or non param   :  null|value|object|one element array of an array
   *  - multi param                 :  [param1, param2, ...] - param in any datatype
   */
  testFunction: async function (funcStr, inputJson) {
    if (!funcStr)
      return respCode.INVALID_PARAMS;
    try {
      let funcScript = eval("() => " + funcStr)();
      let output = inputJson && Array.isArray(inputJson) ? (await funcScript(...inputJson)) : (await funcScript(inputJson));
      return { err: respCode.SUCCESS.err, data: output };
    } catch (e) {
      return { err: respCode.BAD_REQUEST.err, message: respCode.BAD_REQUEST.message + " (" + e.message + ")" };
    }
  },

  /**
   * Validate actual output with expected output when user test their function during editing
   * actualOutput: {
   *     err: 0,
   *     data: {
   *         id,
   *         phone,
   *         ...
   *     }
   * }
   * expectedOutput: [
   *     {
   *         field: 'data.id',
   *         operator: '!=', // ==, !=, >, >=, <, <=, contains, exists, type
   *         value: 'null'
   *     }
   * ]

   */
  validateOutput: function (actualOutput, expectedOutput) {
    if (!actualOutput || !expectedOutput) return { err: 400, message: 'Param is missing' };
    try {
      for (let eOutput of expectedOutput) {
        let field = eOutput.field;
        let aValue = common.getField(actualOutput, field);
        let expr = `${aValue} ${eOutput.operator} ${eOutput.value}`;
        console.log("validateOutput.check expr: ", expr);
        let rs = expression.parse(expr).evaluate();
        console.log("validateOutput.check expr: ", expr, rs);
        if (!rs) return { err: 400, message: 'Result is not match with expected: ' + field + ' = ' + aValue, output: actualOutput };
      }
      return { err: 200, message: 'Result is match with expected', output: actualOutput };
    } catch (e) {
      console.error(e);
      return { err: respCode.INTERNAL_SERVER_ERROR.err, message: respCode.INTERNAL_SERVER_ERROR.message + " (" + e.message + ")" };
    }
  }

};

let loadCustomFunctions = async function () {
  let functions = await CustomFunction.find({ status: constant.STATUS.ACTIVE });
  console.log("functions: ", functions.length);
  for (let func of functions) {
    initFunction(func);
  }
}

let initFunction = function (func) {
  let funcScript = eval("() => " + func.funcStr)();
  if (func.type != CustomFunction.TYPE.CUSTOM) {
    sails.config.globals[func.type] = sails.config.globals[func.type] || {};
    sails.config.globals[func.type][func.name] = funcScript;
  } else {
    customFn[func.name] = funcScript;
  }
}

let onFunctionActive = async function (msg, data) {
  console.log('onFunctionActive: ', msg, data);
  let func = await CustomFunction.findOne({ name: msg });
  if (func.status !== constant.STATUS.ACTIVE)
    return;
  initFunction(func);
}

let onFunctionInactive = async function (msg, data) {
  console.log('onFunctionInactive: ', msg, data);
  let func = await CustomFunction.findOne({ name: msg });
  if (func.status === constant.STATUS.ACTIVE)
    return;
  if (func.type != CustomFunction.TYPE.CUSTOM) {
    if (sails.config.globals[func.type])
      delete sails.config.globals[func.type][func.name];
  } else {
    delete customFn[func.name];
  }
}

