/**
 * CommissionController
 *
 * @description :: Server-side logic for managing commissions
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {
	createCommission: (req, res) => {
        let {name, setlement, baseOn, onbrdAgent, transAgent, merchant, system, desc} = req.body;
        let officer = req.info.user;
        
        if(!name || !setlement || !baseOn)
            return res.badRequest();

        let code = common.createCode('commission', 6);
        Commission.create({
            code, name, setlement, baseOn, onbrdAgent, transAgent, merchant, system, desc,
            createdBy: {
                id: officer.id, name: officer.name, roles: officer.roles
            }
        }).then(commission => {
            pubsub.publish('COMMISSION_CREATED', {commission, createdBy: officer});
            res.ok();
        }, err => {
            res.serverError({message: err.message});
        })
    },

    updateCommission: (req, res) => {
        let {cid, code, name, setlement, baseOn, onbrdAgent, transAgent, merchant, system, desc, note} = req.body;
        let officer = req.info.user;
        
        if(!cid || !code)
            return res.badRequest();

        let valueToSet = {
            name, setlement, baseOn, onbrdAgent, transAgent, merchant, system, desc, note,
            updatedBy: {
                id: officer.id, name: officer.name, roles: officer.roles
            }
        }

        Object.keys(valueToSet).forEach(key => {valueToSet[key] === null && delete valueToSet[key]});

        Commission.update({id: cid, code}, valueToSet).then(rs => {
            pubsub.publish('COMMISSION_UPDATED', {commission: rs.length ? rs[0]: null, updatedBy: officer});
            res.ok();
        }, err => {
            res.serverError({message: err.message});
        })
    },

    findCommissions: (req, res) => {
        let commissions = [];
        Object.keys(Commission.cache).forEach(code => {commissions.push(Commission.cache[code])});
        res.ok({data: commissions})
    },

    activateCommission: (req, res) => {
        let {cid, code, note} = req.body;
        let officer = req.info.user;

        if(!cid || !code)
            return res.badRequest();

        let valueToSet = {
            status: 1, statusChangedAt: new Date(),
            statusChangedBy: {
                id: officer.id, name: officer.name, roles: officer.roles
            }
        }
        if(note) 
            valueToSet.note = note;
        Commission.update({id: cid, code}, valueToSet).then(rs => {
            pubsub.publish('COMMISSION_ACTIVATED', {commission: rs.length? rs[0] : null, actedBy: officer});
            res.ok();
        }, err => {
            res.serverError({message: err.message});
        })
    },

    lockCommission: (req, res) => {
        let {cid, code, note} = req.body;
        let officer = req.info.user;

        if(!cid || !code)
            return res.badRequest();

        let valueToSet = {
            status: 0, statusChangedAt: new Date(),
            lockedBy: {
                id: officer.id, name: officer.name, roles: officer.roles
            }
        }
        if(note) 
            valueToSet.note = note;
        Commission.update({id: cid, code}, valueToSet).then(rs => {
            pubsub.publish('COMMISSION_LOCKED', {commission: rs.length? rs[0] : null, lockedBy: officer});
            res.ok();
        }, err => {
            res.serverError({message: err.message});
        })
    },

    deleteCommission: (req, res) => {
        let {cid} = req.body;
        let {user, client} = req.info;

        if(!cid)
            return res.badRequest();

        Commission.delete({id: cid}, {
            deletedBy: {id: user.id, name: user.name, roles: user.roles, client: client.code},
            deletedAt: new Date()
        }).then(rs => {
            pubsub.publish('COMMISSION_DELETED', {commission: rs.length ? rs[0]: null, deletedBy: user});
            res.ok();
        }, err => {
            res.serverError({message: err.message});
        })
    }
};

