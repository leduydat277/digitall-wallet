/**
 * BiometrichistoryController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

module.exports = {

    attributes: {
        action: { type: 'string', required: true },
        refId: { type: 'string', required: true },
        data: { type: 'json' },
    }
};

