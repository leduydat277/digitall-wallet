/**
 * All are Agent action
 *
 * @description :: Server-side logic for managing agentroles
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {
	createAgentRole: (req, res) => {
        let {code, name, desc, permissions} = req.body;
        let {user, client} = req.info;

        code = common.removeSpecialCharacters(code);

        if(!code || !name) 
            return res.badRequest();

            try{
                if(permissions) permissions = typeof permissions === 'string' ? JSON.stringify(permissions) : permissions
            }catch(err){
                return res.badRequest();
            }

        AgentRole.create({
            code, name, desc: desc || '', permissions, agent: user.id,
            createdBy: {
                id: user.id, name: user.name, roles: user.roles, client: client.code
            }
        }).then(rs => {
            res.ok()
        }, err => {
            res.serverError({message: err.message});
        })
    },

    findAgentRoles: (req, res) => {
        let {user, client} = req.info;
        AgentRole.find({agent: user.id}).then(agentRoles => {
                AgentPermission.find().then(perms => {

                    agentRoles.forEach(role => {
                        role.permissions = perms.filter(perm => {return _.includes(role.permissions, perm.id)});
                    })
    
                    res.ok({data: agentRoles});
                })
        }, err => {
            res.serverError({message: err.message});
        })
    },

    updateAgentRole: (req, res) => {
        let {rid, code, name, desc, permissions} = req.body;
        let {user, client} = req.info;

        if(!rid)
            return res.badRequest();
        try{
            if(permissions) permissions = typeof permissions === 'string' ? JSON.stringify(permissions) : permissions
        }catch(err){
            return res.badRequest();
        }
        
        let valueToSet = {
            code, name, desc, permissions,
            updatedBy: {
                id: user.id, name: user.name, roles: user.roles, client: client.code
            }
        };
        Object.keys(valueToSet).forEach(key => {valueToSet[key] === null && delete valueToSet[key]});

        AgentRole.update({id: rid, agent: user.id}, valueToSet).then(rs => {
            res.ok();
        }, err => {
            res.serverError({message: err.message});
        })
    },

    deleteAgentRole: (req, res) => {
        let {rid} = req.body;
        let {user, client} = req.info;

        if(!rid)
            return res.badRequest();
        
        AgentRole.delete({id: rid, agent: user.id}, {
            deletedBy: {id: user.id, name: user.name, roles: user.roles, client: client.code},
            deletedAt: new Date()
        }).then(rs => {
            res.ok()
        }, err => {
            res.serverError({message: err.message});
        })
    },

    findOwnAgentRole: (req, res) => {
        let {user, client} = req.info;

        AgentRole.find({agent: user.id}).then(roles => {
            AgentPermission.find().then(perms => {

                roles.forEach(role => {
                    role.permissions = perms.filter(perm => {return _.includes(role.permissions, perm.id)});
                })

                res.ok({data: roles});
            })
        })
    },

    agentFindPermissions: (req, res) => {
        let {user, client} = req.info;
        AgentPermission.find({type: [user.type, 'agent_merchant']}).then(permissions => {
            res.ok({data: permissions});
        }, err => {
            res.serverError({message: err.message});
        })
    }
};

