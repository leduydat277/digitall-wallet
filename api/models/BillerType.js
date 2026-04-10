/**
 * BillerType.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    /**
     * @description code of biller's type
     */
    code: {type: 'string', required: true},
    /**
     * @description name of biller's type
     */
    name: {type: 'string', required: true},

    logo: {type: 'string', defaultsTo: ''}
  }
};

