/**
 * QA.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {
  PUBLIC_FIELDS:['question','answer','type'],

  attributes: {
    question: {type: 'string', required: true},
    answer: {type: 'string', required: true},
    /**
     * @description id of QAType
     */
    type: {type: 'string', required: true},
  }
};

