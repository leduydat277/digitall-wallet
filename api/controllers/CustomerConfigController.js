/**
 * CustomerConfigController
 *
 * @description :: Server-side logic for managing Customerconfigs
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {
    getConfig: (req, res) => {
        let customer = req.info.user;

        CustomerConfig.findOne({where: {user: customer.id}, select: CustomerConfig.PUBLIC_FIELDS}).then(config => {
            if(!config)
                return res.serverError();
            res.ok({data: config});
        })
    },

	updateConfig: (req, res) => {
        let {isOTPOn, limitAmt, currency, appTimeout} = req.body;
        let customer = req.info.user;

        if(!customer || !currency)
            return res.badRequest();

        let valueToSet = {
            isOTPOn, appTimeout
        };
        valueToSet[`limitAmt.${currency}`] = limitAmt;

        Object.keys(valueToSet).keys(key => {valueToSet[key] === null || valueToSet[key] === undefined && delete valueToSet[key]});

        CustomerConfig.update({user: customer.id}, valueToSet).then(rs => {
            res.ok();
        }, err => {
            res.serverError({message: err.message});
        })
    },

    updateTransPass: (req, res) => {
        let {trsPwd} = req.body;
        let customer = req.info.user;

        if(trsPwd === null)
            return res.badRequest();
            
        let hash = sails.services.auth.hashPassword(trsPwd);

        CustomerConfig.update({user: customer.id}, {transPwd: hash}).then(rs => {
            res.ok();
        }, err => {
            res.serverError({message: err.message});
        })
        
    }
};

