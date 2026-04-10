/**
 * Feedback.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

    attributes: {
        /**
         * @description type of feedback
         */
        type: { type: 'string', isIn: ['issue', 'suggestion'], defaultsTo: 'issue' },
        /**
         * @description if feedback about issue of system, this field is type of issue e.g. topup, transfer... or other
         */
        issueType: { type: 'string', defaultsTo: 'other' },
        /**
         * @description content of the feedback
         */
        feedback: { type: 'string', allowNull: true },
        /**
         * @description images about bug, or something needs to be improved
         */
        images: { type: 'json', defaultsTo: [], columnType: 'array' },
        /**
         * @description email of user who give feedback
         */
        email: { type: 'string', defaultsTo: '' },
        user: { type: 'json', defaultsTo: {} }
    }
};

