/**
 * TestHistory.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    action: {type: 'string', required: true},
    refId: {type: 'string', required: true},
    data: {type: 'json', required: true},
  }
};

