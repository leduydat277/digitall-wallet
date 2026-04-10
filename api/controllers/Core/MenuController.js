/**
 * Core/MenuController
 *
 * @description :: Server-side logic for managing core/menus
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

let self = module.exports = {

    createMenu: (req, res) => {//super admin role
        let { name, state, parent, sltPerms, priority } = req.body;
        let { user, client } = req.info;

        if (!name || !state)
            return res.invalidParams();


        Menu.findOne({ state }).then(oldMenu => {
            if (oldMenu)
                return res.error(respCode.get(res, respCode.ERR_EXISTED_DATA));
            Menu.create({
                code: common.createCode('menu', 8),
                name, state, parent: parent || '',
                sltPerms: sltPerms ? sltPerms.map(perm => perm.id) : [],
                createdBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                },
                priority: priority || 0
            }).then(menu => {
                log.logFile(client.code, 'createMenu', 'SUCCESS', {
                    "reqId": req.id,
                    "type": 'admin',
                    "category": "operation",
                    "action": 'createMenu',
                    "date": new Date().toISOString(),
                    "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                    "feature": "audit",
                    "message": client.code + ": createMenu",
                    "input": {
                        "headers": {
                            'clientip': req.headers.clientip,
                            'ipSource': req.ipSource,
                            'accept-language': req.headers['accept-language'],
                            'content-length': req.headers['content-length'],
                            'country': req.headers['cloudfront-viewer-country'] || undefined,
                            'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                        },
                        "body": { ...req.body, }
                    },
                    "output": {
                        'statusCode': 200,
                        'data': {}
                    }
                });
                res.ok();
            }, err => {
                res.serverError({ message: err.message });
            })
        })
    },

    updateMenu: (req, res) => {
        let { state, name, parent, sltPerms, ctg, icon, status, priority, id } = req.body;
        let { user, client } = req.info;
        if (!id)
            return res.badRequest();

        let valueToSet = {
            name, parent,
            sltPerms: sltPerms ? sltPerms.map(perm => perm.id) : [],
            ctg, icon, status, state, priority,
            updatedBy: {
                id: user.id, name: user.name, roles: user.roles, client: client.code
            }
        }

        Object.keys(valueToSet).forEach(key => { !valueToSet[key] && delete valueToSet[key] });
        valueToSet.parent = parent || "";
        Menu.update({ id }, valueToSet).then(rs => {
            log.logFile(client.code, 'updateMenu', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'updateMenu',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": client.code + " updateMenu",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });
            res.ok();
        }, err => {
            res.serverError({ message: err.message });
        })
    },

    findMenus: async (req, res) => {
        try {
            let menus = await Menu.find({
                where: {
                    status: constant.STATUS.ACTIVE
                }
            }).sort("priority ASC");
            let permIds = [];
            menus.forEach(menu => {
                permIds = _.union(permIds, menu.sltPerms);
            })
            Object.keys(permIds).forEach(key => { permIds[key] === null && delete permIds[key] });
            let perms = await Permission.find({ id: permIds });
            menus.forEach(menu => {
                menu.sltPerms = perms.filter(perm => { return _.includes(menu.sltPerms, perm.id) });
            })
            res.ok({ data: menus });
        } catch (err) {
            res.serverError({ message: err.message });
        }
    },

    adminFindMenus: async (req, res) => {
        try {
            let menus = await Menu.find({
                where: {
                    status: constant.STATUS.ACTIVE
                },
                select: Menu.PUBLIC_FIELDS
            }).sort("priority ASC");
            res.ok({ data: menus });
        } catch (err) {
            res.serverError({ message: err.message });
        }
    },

    deleteMenu: (req, res) => {
        let { state } = req.body;
        let { user, client } = req.info;

        if (!state)
            return res.badRequest();

        Menu.delete({ state }, {
            deletedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code },
            deletedAt: new Date()
        }).then(rs => {
            log.logFile(client.code, 'deleteMenu', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'deleteMenu',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": client.code + " deleteMenu",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });

            res.ok();

        }, err => {
            res.serverError({ message: err.message });
        })
    },

    clientFindMenus: (req, res) => {
        Menu.find({ where: { ctg: 'cli', status: 'active' }, select: Menu.PUBLIC_FIELDS }).sort("priority ASC").then(menus => {
            res.ok({ data: menus });
        }, err => {
            res.serverError({ message: err.message })
        })
    },

    updateMenuView: async (req, res) => {
        let { menu } = req.body;
        if (!menu)
            return res.badRequest();
        let promises = menu.map(async (arr, i) => { 
            await self.menuUpdateList(menu[i].id, i + 1, '', res, req);

            if (menu[i].children) {
                let parent = menu[i].id;
                let subMenu = menu[i].children;
                let promise2 = menu[i].children.map(async (arr2, j) => {
                    await self.menuUpdateList(subMenu[j].id, j + 1, parent, res, req);
                });
                await Promise.all(promise2);
            }

        })
        await Promise.all(promises);


        res.ok();
    },


    listMenus: (req, res) => {
        Menu.find({
        }).then(menus => {
            return res.ok({
                data: menus
            })
        })
    },
    menuUpdateList: (menuId, priority, parent, res, req) => {
        let { user, client } = req.info;
        let valueToSet = {
            priority,
            parent,
            updatedBy: {
                id: user.id, name: user.name, roles: user.roles, client: client.code
            }
        }
        Menu.findOne({ id: menuId }).then(menu => {
            if (menu) {
                if (menu.priority != priority) {
                    Menu.update({ id: menu.id }, valueToSet).then(rs => {
                        //res.ok({data:rs});
                    }, err => {
                        res.serverError({ message: err.message });
                    })
                }

            }

        });
    },

    activeOrInactiveMenu: async (req, res) => {
        try {
            let { id, status } = req.body;
            if (!id || !status) return res.invalidParams()

            let menu = await Menu.findOne({ id })
            if (!menu) return res.notFound()

            await Menu.updateOne({ id }, { status })

            log.logFile(req.info.client.code, 'activeOrInactiveMenu', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'activeOrInactiveMenu',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": req.info.client.code + " activeOrInactiveMenu",
                "input": {
                    "headers": {
                        'clientip': req.headers.clientip,
                        'ipSource': req.ipSource,
                        'accept-language': req.headers['accept-language'],
                        'content-length': req.headers['content-length'],
                        'country': req.headers['cloudfront-viewer-country'] || undefined,
                        'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                    },
                    "body": { ...req.body, }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });

            return res.ok()
        } catch (err) {
            return res.serverError({ message: err.message })
        }
    }
};


