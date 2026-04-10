/**
 * EmailVerification.js
 *
 * @description :: A model definition represents a database table/collection.
 * @docs        :: https://sailsjs.com/docs/concepts/models-and-orm/models
 */

module.exports = {

        attributes: {
                phone: { type: 'string', required: true },
                status: { type: 'string', isIn: ['pending', 'verified', 'cancelled'], defaultsTo: 'pending' },
                citizenId: { type: 'string', required: false },
                client: { type: 'string', required: true },
                user: { type: 'json', required: true },
                email: { type: 'string', required: true },
                deviceId: { type: 'string', defaultsTo: '' },
                verifiedAt: { type: 'json' },
                description: { type: 'string', required: false },
                isDeleted: { type: 'boolean', defaultsTo: false },
                createdBy: { type: 'json' },
                updatedBy: { type: 'json' },
                deletedBy: { type: 'json' }
        },


};