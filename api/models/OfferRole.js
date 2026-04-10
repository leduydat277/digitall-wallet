/**
 * OfferRole.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  cache: {},
  attributes: {
    code: { type: 'string', required: true }, //code of offer role, generated automatically
    name: { type: 'string', required: true }, // name of offer role, inputted by admin (creator)
    role: { type: 'string', isIn: ['agent', 'merchant', 'customer', 'biller', 'officer','corporate'], defaultsTo: 'customer' }, //indicate that offer is created for which type of user, e.g offer for customer, offer for agent...

    client: { type: 'string', isIn: ['agent', 'merchant', 'customer', 'biller', 'officer','corporate'], defaultsTo: 'customer' }, // indicates type of user
  },
  bootstrap: () => {
    refreshOfferRole();
  }
};

let refreshOfferRole = (msg, data) => {
  OfferRole.find().then(offerRole => {
    refreshOfferRole.cache = {};
    offerRole.forEach(o => {
      OfferRole.cache[o.code] = o
    })
  })
}

