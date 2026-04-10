/**
 * BillerUpdating.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    biller: {type: 'string', required: true},
    data: {type: 'json', required: true},
    update: {type: 'json', required: true},

    status: {type: 'string', isIn: ['pending', 'approved'], defaultsTo: 'pending'},
    lockedBy: {type: 'json', defaultsTo: {}},//{id, name, roles}
    activatedBy: {type: 'json', defaultsTo: {}},//{id, name, roles}
    statusChangedAt: {type: 'ref', columnType: 'datetime'},
  },

  requestUpdate: (biller, update) => {
    return new Promise((resolve, reject) => {
      new Promise((resolve1, reject1) => {
        BillerUpdating.findOne({biller: biller.id}).then(request => {
          resolve1(request);
        })
      }).then(request => {
        if(!request){
          BillerUpdating.create({biller: biller.id, data: biller, update}).then(rs => {
            resolve(rs);
          })
        }else{
          BillerUpdating.update({biller: biller.id}, update).then(rs => {
            resolve(rs);
          })
        }
      })
    })
  }
};

