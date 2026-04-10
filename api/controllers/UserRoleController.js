/**
 * UserRoleController
 *
 * @description :: Server-side logic for managing userroles
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const _ = require('lodash');

module.exports = {
   

    createUserRole: async (req, res) => {
        try {
            let { code, name, desc, menus, permissions, ctg } = req.body;
            let { user, client } = req.info;

            code = common.removeSpecialCharacters(code);

            if (!code || !name)
                return res.invalidParams();

            let checkDuplicate = await UserRole.find({ 'or': [{ code: code }, { name: name }] });
            if (checkDuplicate.length > 0) {
                return res.error(res.get(res, respCode.ERR_EXISTED_DATA));
            }

            let rs = await UserRole.create({
                code, name, desc: desc || '', menus, permissions, ctg: ctg || 'cli',
                createdBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                }
            })


            log.logFile('officer', 'createUserRole', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Create User Role',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer createUserRole",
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

            res.ok()
            // }, err => {
            //     res.serverError({ message: err.message });
            // })
        } catch (err) {
            res.serverError();

        }
    },

    /**
     * for admin user to manage roles
     * @param req
     * @param res
     */
   

    findUserRoles: async (req, res) => {
        try {
            let userRoles = await UserRole.find();
            let menuIds = [];
            userRoles.forEach(role => {
                let menuIdList = role.menus.filter(item => !!item)
                menuIds = _.union(menuIds, menuIdList);
            })
            let menus = await Menu.find({ id: menuIds });
            let perms = await Permission.find({ isCommon: false });
            menus.forEach(menu => {
                menu.stlPerms = perms.filter(p => { return _.includes(menu.stlPerms, p.id) });

            })

            userRoles.forEach(role => {
                role.menus = menus.filter(menu => { return _.includes(role.menus, menu.id) });
            })

            let roles = [];
            if (userRoles) {
                userRoles.map(objRoles => {
                    let temp = {};
                    temp.id = objRoles.id;
                    temp.code = objRoles.code;
                    temp.name = objRoles.name;

                    let tmpMenu = [];
                    if (objRoles.menus) {
                        objRoles.menus.map(objMenus => {
                            let tmpMn = {};
                            tmpMn.id = objMenus.id;
                            tmpMn.code = objMenus.code;
                            tmpMn.name = objMenus.name;
                            tmpMn.state = objMenus.state;
                            tmpMn.parent = objMenus.parent;
                            tmpMn.sltPerms = objMenus.sltPerms;
                            tmpMn.ctg = objMenus.ctg;
                            tmpMn.status = objMenus.status;
                            tmpMn.priority = objMenus.priority;
                            tmpMenu.push(tmpMn);
                        })
                    }
                    temp.menus = tmpMenu;
                    roles.push(temp);
                })
            }

            return res.ok({ data: roles });
            // })


            //})
            // }, err => {
            //     res.serverError();
            // })
        } catch (err) {
            res.serverError(err.message);

        }
    },
   

    updateUserRole: async (req, res) => {
        try {
            let { rid, code, name, desc, menus, permissions, ctg } = req.body;
            let { user, client } = req.info;

            if (!rid || !code || !name)
                return res.invalidParams();
            try {
                if (menus) menus = typeof menus === 'string' ? JSON.stringify(menus) : menus
                if (permissions) permissions = typeof permissions === 'string' ? JSON.stringify(permissions) : permissions
            } catch (err) {
                return res.badRequest();
            }

            let checkDuplicate = await UserRole.find({
                id: { '!=': rid },
                'or': [{ code: code }, { name: name }]
            });
            if (checkDuplicate.length > 0) {
                return res.json(respCode.ERR_EXISTED_DATA);
            }

            let valueToSet = {
                code, name, desc, menus, permissions, ctg: ctg || 'cli',
                updatedBy: {
                    id: user.id, name: user.name, roles: user.roles, client: client.code
                }
            };
            Object.keys(valueToSet).forEach(key => { valueToSet[key] === null && delete valueToSet[key] });

            let rs = await UserRole.update({ id: rid }, valueToSet);


            log.logFile('officer', 'updateUserRole', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Update User Role',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer updateUserRole",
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

            pubsub.publish('MAKE_EXPIRED_INVALID_ROLE_TOKEN', { userRole: code, client: 'officer' });
            res.ok();

        } catch (err) {
            res.serverError();

        }
    },
   

    deleteUserRole: async (req, res) => {
        try {
            let { rid } = req.body;
            let { user, client } = req.info;

            if (!rid)
                return res.badRequest();
            let roleUser = await UserRole.find({ code: user.roles, id: rid });
            if (roleUser && roleUser.length)
                return res.error(respCode.get(res, respCode.THIS_ROLE_IS_BEING_USED));

            let del = await UserRole.delete({ id: rid }, {
                deletedBy: { id: user.id, name: user.name, roles: user.roles, client: client.code },
                deletedAt: new Date()
            });

            log.logFile('officer', 'deleteUserRole', 'SUCCESS', {
                "reqId": req.id,
                "type": "admin",
                "category": "operation",
                "action": 'Delete User Role',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": "officer deleteUserRole",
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

            res.ok()
    
        } catch (err) {
            res.serverError();

        }
    },
   

    clientFindUserRoles: async (req, res) => {
        try {
            let userRoles = await UserRole.find({ where: { ctg: 'cli' }, select: UserRole.PUBLIC_FIELDS });
            

            res.ok({ data: userRoles });

        } catch (err) {
            res.serverError();

        }
    },

    adminFindUserRoles: async (req, res) => {
        try {
            let userRoles = await UserRole.find({ select: UserRole.PUBLIC_FIELDS });

            let roles = [];
            if (userRoles) {
                userRoles.map(objRole => {
                    let temp = {};
                    temp.id = objRole.id;
                    temp.code = objRole.code;
                    temp.name = objRole.name;
                    temp.menus = objRole.menus.filter(item => !!item);
                    temp.permissions = objRole.permissions;
                    roles.push(temp);
                });
            }

            res.ok({ data: roles });
        } catch (err) {
            res.serverError();

        }
    },

    /**
     * for
     * @param req
     * @param res
     */
   

    findOwnUserRole: async (req, res) => {
        try {
            let { user, client } = req.info;

            let roles = await UserRole.find({ id: user.roles });
            let menuIds = [];
            roles.forEach(role => {
                menuIds = _.union(menuIds, role.menus);
            })
            let menus = await Menu.find({ id: menuIds });
            roles.forEach(role => {
                role.menus = menus.filter(menu => { return _.includes(role.menu, menu.id) });
            })

            let comnPerms = await Permission.find({ isCommon: true });
            let commonPermissions = [];
            comnPerms.forEach(p => {
                commonPermissions.push(p.ctrl + '.' + p.action);
            })
            res.ok({ data: { roles, comnPerms: commonPermissions } });
           
        } catch (err) {
            res.serverError();

        }
    }
};

