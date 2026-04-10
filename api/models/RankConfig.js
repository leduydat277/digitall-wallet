/**
 * RankConfig.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    name: { type: 'string', required: true },
    longName: { type: 'string', defaultsTo: '' },
    earnFactor: { type: 'number', required: true, columnType: 'integer' }, //% amount
    icon: { type: 'string', defaultsTo: '' },
    upcycle: { type: 'number', defaultsTo: 1, columnType: 'integer' },//months
    downcycle: { type: 'number', defaultsTo: 1, columnType: 'integer' }, //months

    conditions: { type: 'json', defaultsTo: [], columnType: 'array' },
    associating: { type: 'string', isIn: ['&&', '||'], defaultsTo: '||' },//operator
  }
};

