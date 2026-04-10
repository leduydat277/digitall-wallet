/**
 * OfferCondition.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    code: {type: 'string', required: true},
    name: {type: 'string', required: true},
    reaches: {type: 'json', defaultsTo: [], columnType: 'array'},//[{value: expression, mask: a value/expression to compare}]
    client: {type: 'string', isIn: ['agent', 'customer', 'biller'], defaultsTo: 'customer'}
  }
};

