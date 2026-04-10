/**
 * RankConfigController
 *
 * @description :: Server-side logic for managing rankconfigs
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {
    createRank: (req, res) => {
        let { name, longName, earnFactor, icon, upcycle, downcycle, conditions, associating } = req.body;
        let { user, client } = req.info;

        if (!name || !earnFactor || Number(earnFactor) === NaN || Number(upcycle) === NaN || Number(downcycle) === NaN)
            return res.badRequest();
        try {
            if (conditions) {
                conditions = typeof conditions === 'string' ? JSON.parse(conditions) : conditions;
                let isValid = true;
                conditions.forEach(c => {
                    if (!c.name || !c.type || !c.max || Number(c.min) === NaN || Number(c.max) === NaN || !c.cycle || (c.cycle === 'custom' && (!c.value || Number(c.value) === NaN || !c.period)))
                        isValid = false;
                })

                if (!isValid)
                    return res.badRequest();
            }
        } catch (e) {
            return res.badRequest();
        }

        let query = {
            name, longName, earnFactor, icon, upcycle, downcycle, conditions, associating,
            createdBy: {
                id: user.id, name: user.name, roles: user.roles, client: client.code
            }
        }
        Object.keys(query).forEach(key => { !query[key] && delete query[key] });

        RankConfig.create(query).then(rs => {
            res.ok({ data: rs });
        }, err => {
            res.serverError({ message: err.message });
        })
    },

    
    findRanks: async (req, res) => {
        let { stringFilter } = req.body;
        let { user, client } = req.info;

        let options = { where: {} };
        if (stringFilter) {
            options.where.or = [
                {
                    name: { contains: stringFilter }
                },
                {
                    longName: { contains: stringFilter }
                }
            ]
        }

        let result = await RankConfig.find(options)
        res.ok({ data: rs })

    },

    updateRank: (req, res) => {
        let { rid, name, longName, earnFactor, icon, upcycle, downcycle, conditions, associating } = req.body;
        let { user, client } = req.info;

        if (!rid || earnFactor === 0 || upcycle === 0 || downcycle === 0) return res.badRequest();
        try {
            if (conditions) {
                let isValid = true;
                conditions = typeof conditions === 'string' ? JSON.parse(conditions) : conditions;
                conditions.forEach(c => {
                    if (!c.type || !c.max || !c.cycle || (c.cycle === 'up_rank' && (!c.value || !c.period)))
                        isValid = false;
                })

                if (!isValid)
                    return res.badRequest();
            }
        } catch (e) {
            return res.badRequest();
        }

        console.log('000')

        let valueToSet = {
            name, longName, earnFactor, icon, upcycle, downcycle, conditions, associating,
            updatedBy: {
                id: user.id, name: user.name, roles: user.roles, client: client.code
            }
        }

        Object.keys(valueToSet).forEach(key => { !valueToSet[key] && delete valueToSet[key] });

        RankConfig.update({ id: rid }, valueToSet).then(rs => {
            res.ok();
        }, err => {
            res.serverError({ message: err.message });
        })
    },

    deleteRank: (req, res) => {
        let { rid } = req.body;
        let { user, client } = req.info;

        if (!rid) return res.badRequest();

        RankConfig.delete({ id: rid }, {
            deletedBy: { id: user.id, name: user.name, roles: user.roles },
            deletedAt: new Date()
        }).then(rs => {
            res.ok();
        }, err => {
            res.serverError({ message: err.message });
        })
    }

};

