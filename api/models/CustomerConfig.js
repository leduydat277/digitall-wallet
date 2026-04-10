/**
 * CustomerConfig.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {
    PUBLIC_FIELDS: ['isOTPOn', 'appTimeout', 'lang', 'limitAmt', 'phone'],
    attributes: {
        user: {type: 'string', required: true},
        phone: {type: 'string', required: true},
        transPwd: {type: 'string'},
        isOTPOn: {type: 'boolean', defaultsTo: true},
        limitAmt: {type: 'json', defaultsTo: {'VND': 5000000}}, //{usd: {value, crcName, crcId}}
        appTimeout: {type: 'number', defaultsTo: 1, columnType: 'integer'}, //minutes
        lang: {type: 'string', defaultsTo: 'vi'},
    },

    bootstrap: () => {
    }
};



