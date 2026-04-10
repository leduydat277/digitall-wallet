/**
 * OfferConditionController
 *
 * @description :: Server-side logic for managing offerconditions
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {
	createOfferCondition: (req, res) => {
	    let {name, reaches, client} = req.body;
	    let {user} = req.info;

	    if(!name || !reaches || !client)
	        return res.badRequest();

	    try{
            reaches = typeof reaches === 'string' ? JSON.parse(reaches) : reaches;
            let isValid = true;
            reaches.forEach(r => {
                if(!r.value || !r.mask)
                    isValid = false;
            })
            if(!isValid)
                return res.badRequest();
        }catch(err){
	        return res.badRequest({message: err.message});
        }
        OfferCondition.create({
            code: common.createCode('offercondition', 9),
            name, reaches, client,
            createdBy: {
                id: user.id, name: user.name, roles: user.roles, client: req.info.client.code
            }
        }).then(rs => {
            res.ok({data: rs})
        }, err => {
            res.serverError({message: err.message});
        })
	},

    findOfferConditions: (req, res) => {
        let {cid, name, client} = req.body;
        let {user} = req.info;

        let query = {
            cid: cid || null,
            name: name ? {constains: name} : null,
            client: client || null
        }

        Object.keys(query).forEach(key => {!query[key] && delete query[key]});

        OfferCondition.find(query).then(rs => {
            res.ok({data: rs})
        }, err => {
            res.serverError({message: err.message()});
        })
    },

    updateOfferCondition: (req, res) => {
        let {cid, name, reaches, client} = req.body;
        let {user} = req.info;

        if(!cid)
            return res.badRequest();

        try{
            if(reaches){
                reaches = typeof reaches === 'string' ? JSON.parse(reaches) : reaches;
                let isValid = true;
                reaches.forEach(r => {
                    if(!r.value || !r.mask)
                        isValid = false;
                })

                if(!isValid)
                    return res.badRequest();
            }

        }catch(err){
            return res.badRequest({message: err.message});
        }

        let valueToSet = {
            name, reaches: reaches && reaches.length > 0 ? reaches: null, client,
            updatedBy: {
                id: user.id, name: user.name, roles: user.roles, client: req.info.client.code
            }
        }
        Object.keys(valueToSet).forEach(key => {!valueToSet[key] && delete valueToSet[key]})

        OfferCondition.update({
            id: cid
        }, valueToSet).then(rs => {
            res.ok({data: rs})
        }, err => {
            res.serverError({message: err.message});
        })
    },

    deleteOfferCondition: (req, res) => {
        let {cid} = req.body;
        let {user, client} = req.info;

        if(!cid)
            return res.badRequest();

        OfferCondition.delete({id: cid},{
            deletedAt: new Date(),
            deletedBy: {
                id: user.id, name: user.name, roles: user.roles, client: client.code
            }
        }).then(rs => {
            res.ok({data: rs})
        }, err => {
            res.serverError({message: err.message});
        })
    }
};

