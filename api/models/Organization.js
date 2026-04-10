/**
 * Organization.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    code: {type: 'string', required: true},
    name: {type: 'string', required: true},
    type: {type: 'string', isIn: ['bank', 'mnos', 'org'], defaultsTo: 'org'},
    logo: {type: 'string', defaultsTo: ''},
    address: {type: 'string', defaultsTo: ''},
    city: {type: 'string', required: true},//city name
  }
};

