/**
 * Bootstrap
 * (sails.config.bootstrap)
 *
 * An asynchronous bootstrap function that runs before your Sails app gets lifted.
 * This gives you an opportunity to set up your data model, run jobs, or perform some special logic.
 *
 * For more information on bootstrapping your app, check out:
 * http://sailsjs.org/#!/documentation/reference/sails.config/sails.config.bootstrap.html
 */

// const keycloakService = require('../api/services/keycloakService')

module.exports.bootstrap = function (cb) {
  // console.log('Check session: ', sails.config.session);
  // keycloakService.initKeycloak(sails.config.session.store);

  // It's very important to trigger this callback method when you are finished
  // with the bootstrap!  (otherwise your server will never lift, since it's waiting on the bootstrap)
  // return cb();
  mongoConnector.connect().then(() => {
    redis.connect(rs => {
      if (rs !== 1) return;
      mongoConnector.overrideMongoOperation();
      if (process.argv.indexOf('migration') != -1) {
        return executeMigration().then(() => {
          bootstrapAllModels().then(() => {
            console.log('Server is ready now.')
            cb();
          })
        })
      }

      bootstrapAllModels().then(() => {
        console.log('Server is ready now.');
        eventStream.initEventQueue();
        cb()
      })
    })

  })

};

let executeMigration = () => {
  return new Promise((resolve, reject) => {
    let migrationTasks = [];
    migrationTasks.push(migrate(require('../migration/account')));
    migrationTasks.push(migrate(require('../migration/acquirer')));
    migrationTasks.push(migrate(require('../migration/agentpermission')));//
    migrationTasks.push(migrate(require('../migration/agentrole')));
    migrationTasks.push(migrate(require('../migration/atm')));
    migrationTasks.push(migrate(require('../migration/auth')));
    migrationTasks.push(migrate(require('../migration/bank')));
    migrationTasks.push(migrate(require('../migration/biller')));
    migrationTasks.push(migrate(require('../migration/branch')));
    migrationTasks.push(migrate(require('../migration/client')));
    migrationTasks.push(migrate(require('../migration/config')));
    migrationTasks.push(migrate(require('../migration/country')));
    migrationTasks.push(migrate(require('../migration/currency')));
    migrationTasks.push(migrate(require('../migration/distribution')));
    migrationTasks.push(migrate(require('../migration/fee')));
    migrationTasks.push(migrate(require('../migration/language')));
    migrationTasks.push(migrate(require('../migration/menu')));
    migrationTasks.push(migrate(require('../migration/merchantcategory')));
    migrationTasks.push(migrate(require('../migration/notification')));
    migrationTasks.push(migrate(require('../migration/nrcprefix')));
    migrationTasks.push(migrate(require('../migration/offerfactory')));
    migrationTasks.push(migrate(require('../migration/offerrole')));
    migrationTasks.push(migrate(require('../migration/organization')));
    migrationTasks.push(migrate(require('../migration/permission')));
    migrationTasks.push(migrate(require('../migration/pockettype')));
    migrationTasks.push(migrate(require('../migration/province')));
    migrationTasks.push(migrate(require('../migration/service')));
    migrationTasks.push(migrate(require('../migration/serviceconfig')));
    migrationTasks.push(migrate(require('../migration/task')));
    migrationTasks.push(migrate(require('../migration/township')));
    migrationTasks.push(migrate(require('../migration/transdefinition')));
    migrationTasks.push(migrate(require('../migration/transfield')));
    migrationTasks.push(migrate(require('../migration/transvalidation')));
    migrationTasks.push(migrate(require('../migration/userrole')));

    Promise.all(migrationTasks).then(rs => {
      resolve();
    })
  })
}

let migrate = (config) => {
  return new Promise((resolve, reject) => {
    sails.models[config.model].destroy().then(() => {
      sails.models[config.model].create(config.initDatas).then(rs => {
        console.log('Migrated ', rs.length, ' rows of Account');
        resolve()
      }, err => { resolve() })
    }, err => { resolve() })
  })
}

let bootstrapAllModels = () => {
  return new Promise((resolve, reject) => {
    let promises = [];
    for (let index in sails.models) {
      let model = sails.models[index];
      // console.log('model: ' + model.globalId);
      model.bootstrap && promises.push(model.bootstrap());

      try {
        model.delete = (criteria, beforeDestroy) => {
          return new Promise((resolve, reject) => {
            model.update(criteria, beforeDestroy || {}).meta({ enableExperimentalDeepTargets: true }).then(rs => {
              model.destroy(criteria).meta({ enableExperimentalDeepTargets: true }).then(rs => {
                resolve(rs);
              }, err => {
                reject(err)
              })
            }, err => {
              reject(err)
            })
          })
        }

        model._adapter.delete = model.delete;//model.adapter.dictionary.delete = model.delete;
      } catch (err) {
        sails.log(err)
      }

      //define updateOne function
      // model.updateOne = async function(criteria, valuesToSet) {
      //   let updatedArray = await model.update(criteria, valuesToSet);
      //   return updatedArray && updatedArray.length ? updatedArray[0] : null;
      // }
      //
      // model.adapter.dictionary.updateOne = model.updateOne;


      model.afterUpdate = (updatedRecord, proceed) => {
        if (model.triggerAction && model.triggerAction.indexOf('history') !== -1)
          log.logDatabase(model.globalId.toLowerCase(), 'update', updatedRecord);

        proceed();
      }
      // model._callbacks.afterUpdate.push(model.afterUpdate);
      model._callbacks.afterUpdate = model.afterUpdate;

      model.afterCreate = (newlyCreatedRecord, proceed) => {
        if (model.triggerAction && model.triggerAction.indexOf('history') !== -1)
          log.logDatabase(model.globalId.toLowerCase(), 'create', newlyCreatedRecord);

        proceed();
      }
      model._callbacks.afterCreate = model.afterCreate;

      model.afterDestroy = (destroyedRecord, proceed) => {
        // destroyedRecord.forEach(element => {//sails v0.12
        //   if (model.triggerAction && model.triggerAction.indexOf('history') !== -1)
        //     log.logDatabase(model.globalId.toLowerCase(), 'delete', element);
        // });

        if (model.triggerAction && model.triggerAction.indexOf('history') !== -1) //sails v1.0
          log.logDatabase(model.globalId.toLowerCase(), 'delete', destroyedRecord);
        proceed();
      }
      model._callbacks.afterDestroy = model.afterDestroy;
    };

    Promise.all(promises).then(rs => {
      resolve()
    }, err => {
      reject(err);
    })
  })
}
