/**
 * Core/Config.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  data: {},
  attributes: {
    code: { type: 'string', required: true },
    name: { type: 'string', required: true },
    value: { type: 'string', defaultsTo: '' },
    type: { type: 'string', isIn: ['number', 'string', 'boolean', 'datetime', 'integer', 'float', 'double', 'array'], defaultsTo: 'string' },
    subConfigs: { type: 'json', defaultsTo: {} }, //{scode: {name, value, type}}
    desc: { type: 'string', defaultsTo: '' },
    createdBy: { type: 'json' }, // {id, name, roles}
    updatedBy: { type: 'json' }, // {id, name, roles}
  },
 

  bootstrap: () => {

    if (redis.status == 1) {
      redis.subscribe('CONFIG_CREATED', refreshConfigs);
      redis.subscribe('CONFIG_UPDATED', refreshConfigs);
      redis.subscribe('CONFIG_DELETED', refreshConfigs);
    }

    refreshConfigs();
  
  },
};

let refreshConfigs = (msg, data) => {
  try {
    Config.find().then(configs => {
      configs.forEach(cnf => {
        if (cnf.value)
          cnf.value = common.castData(cnf.value, cnf.type);
        Object.keys(cnf.subConfigs).forEach(cnfCode => {
          cnf.subConfigs[cnfCode].value = common.castData(cnf.subConfigs[cnfCode].value, cnf.subConfigs[cnfCode].type);

        });
        Config.data[cnf.code] = cnf;
      });

    })
  } catch (err) {
    sails.log(err);
    log.logFile('Config', 'refreshConfigs', err.stack)
  }

  setTimeout(() => {
    refreshConfigs(msg, data);
  }, 1000 * 60 * 1);
};


