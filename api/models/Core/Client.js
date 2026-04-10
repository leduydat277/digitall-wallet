/**
 * Core/Client.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  cache: {},

  attributes: {
    code: { type: 'string', required: true },
    name: { type: 'string', required: true },
    token: { type: 'string', required: true },
    model: { type: 'string', defaultsTo: '' }, // agent, merchant, customer, officer, bill, bank
    channel: { type: 'string', defaultsTo: '' }, // mobile, web , admin,intergation
    offer: { type: 'string', }, // id offer factory
  },

  bootstrap: () => {
    refreshClient();
  }
};

let refreshClient = () => {
  Client.find().then(clients => {
    clients.forEach(client => {
      Client.cache[client.code] = client;
    });
  })
}

