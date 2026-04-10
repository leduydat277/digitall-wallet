/**
 * AgentConfigController
 *
 * @description :: Server-side logic for managing Agentconfigs
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {
    getConfig: (req, res) => {
        let agent = req.info.user;

        AgentConfig.findOne({where: {user: agent.id}, select: AgentConfig.PUBLIC_FIELDS})
        .then(config => {
            if(!config)
                return res.serverError();
            res.ok({data: config});
        })
    },

    updateConfig: (req, res) => {
        let {isOTPOn, limitAmt, currency, appTimeout} = req.body;
        let agent = req.info.user;

        if(!agent)
            return res.badRequest();

        let valueToSet = {
            isOTPOn, appTimeout
        };
        valueToSet[`limitAmt.${currency}`] = limitAmt;

        Object.keys(valueToSet).keys(key => {valueToSet[key] === null || valueToSet[key] === undefined && delete valueToSet[key]});

        AgentConfig.update({user: agent.id}, valueToSet)
        .then(rs => {
            res.ok();
        }, err => {
            res.serverError({message: err.message});
        })
    },

    updateTransPass: (req, res) => {
        let {trsPwd} = req.body;
        let agent = req.info.user;

        if(trsPwd === null)
            return res.badRequest();

        let hash = sails.services.auth.hashPassword(trsPwd);

        AgentConfig.update({user: agent.id}, {transPwd: hash}).then(rs => {
            res.ok();
        }, err => {
            res.serverError({message: err.message});
        })

    }
};

