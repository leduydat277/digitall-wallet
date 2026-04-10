/**
 * ExternalRequest.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {
  TYPE: {
    BANK_CONFIGURATION: 'linkbank',
    SERVICES: 'services'
  },

  attributes: {
    request: { type: 'json', defaultsTo: {} }, //{"url":{url},"body":{body}}
    response: { type: 'json', defaultsTo: {} },//{"url":{url},"body":{body}}
    type: { type: 'string', defaultsTo: '' }, //Type
    refId: { type: 'string', defaultsTo: '' },// transactionTrail or bankAccountId 
    desc: { type: 'string', defaultsTo: '' },
  },

  bootstrap: () => {
    pubsub.subscribe('REQUEST_RESPONSE', updateRequest);

  },




};

let updateRequest = (msg, data) => {
  return new Promise((resolve, reject) => {
    let { response, id } = data;
    ExternalRequest.update({ id: id }, response).then(upt => {
      resolve()
    }, err => {
      log.logFile('ExternalRequest', 'updateRequest', err);
      resolve()
    })

  })
}

