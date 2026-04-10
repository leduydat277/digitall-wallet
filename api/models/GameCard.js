/**
 * GameCard.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

    attributes: {
        user: {type: 'string', required: true},
        client: {type: 'string', required: true},
        code: {type: 'string', required: true},
        serial: {type: 'string', required: true},
        expiredAt: {type: 'string', required: true},
        amount: {type: 'number', required: true, columnType: 'float'},
        currency: {type: 'string', required: true}
    },

    dataSample: () => {
        return [
            {
                user: '5ba9fcdab1d53b46ca5c94b7',
                code: 'WHR0FPFPWHIW',
                serial: '74203402-89275925',
                expiredAt: '10-10-2018',
                createdAt: '10-10-2018',
                amount: 50000,
                currency: 'VND'
            },
            {
                user: '5ba9fcdab1d53b46ca5c94b7',
                code: 'WHR0FPFPRRERWRQWERW',
                serial: '742034242423423475925',
                expiredAt: '10-12-2018',
                createdAt: '10-10-2018',
                amount: 100000,
                currency: 'VND'
            },
            {
                user: '5ba9fcdab1d53b46ca5c94b7',
                code: 'WHR05RSRTSERTEHIW',
                serial: '74203404324243925',
                expiredAt: '10-13-2018',
                createdAt: '10-10-2018',
                status: 'exp',
                amount: 150000,
                currency: 'VND'
            },
        ]
    }
};