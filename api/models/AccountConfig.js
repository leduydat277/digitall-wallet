/**
 * AccountConfig.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {

    key: {type: "string", required: true},
    value: {type: "string", required: true},
    datatype: {type: "string", required: true} //string, integer, number, boolean...

  },

};

