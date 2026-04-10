/**
 * WFFlowConfigController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

module.exports = {

    /**
     * @author Dev02
     * @created 16/03/2021
     */
    getFlowConfig: async (req, res) => {
        try {
            let { flowId } = req.body;
            if (!flowId) return res.invalidParams();

            let config = await WFFlowConfig.findOne({ flowId });

            return res.ok({ data: config });
        } catch (error) {
            log.logFile('WFFlowConfigController', 'getFlowConfig', 'ERROR', error.stack);
            return res.serverError();
        }
    },

    /**
     * @author Dev02
     * @created 16/03/2021
     * @function create or update flow config
     */
    createOrUpdateFlowConfig: async (req, res) => {
        try {
            let { flowId, name, checker, maker, limitInTransaction, limitInPeriod, limitInterval, authentication, notifications } = req.body;
            let { user, client } = req.info;
            if (!flowId || !name) return res.invalidParams();

            let options = {
                checker, maker, limitInTransaction: limitInTransaction ? limitInTransaction : {},
                limitInPeriod: limitInPeriod ? limitInPeriod : {}, limitInterval: limitInterval ? limitInterval : 0,
                authentication, notifications
            }

            let flowConfig = await WFFlowConfig.findOne({ flowId });
            if (!flowConfig) {
                options = {
                    ...options,
                    flowId, name,
                    createdBy: {
                        id: user.id, name: user.name, phone: user.phone,
                        email: user.email, roles: user.roles,
                        client: client.code
                    },
                    code: common.createCode('wfflowconfig', 15)
                }

                await WFFlowConfig.create(options);
            } else {
                options = {
                    ...options,
                    updatedBy: {
                        id: user.id, name: user.name, phone: user.phone,
                        email: user.email, roles: user.roles,
                        client: client.code
                    }
                }

                await WFFlowConfig.updateOne({ id: flowConfig.id }).set(options);
            }

            return res.ok();
        } catch (error) {
            log.logFile('WFFlowConfigController', 'createOrUpdateFlowConfig', 'ERROR', error.stack);
            return res.serverError();
        }
    }
};

