const chai = require('chai');
const expect = chai.expect;
const sinon = require("sinon");

const PermissionController = require('../../../../api/controllers/PermissionController');


describe('PermissionController - createPermission', function () {
    let req, res, createdPermission;

    beforeEach(async function () {
        req = {
            body: {},
            info: {
                user: { id: 'user123', name: 'Test User', roles: ['admin'] },
                client: { code: 'testClient' }
            }
        };
        res = createMockResponse();

        
        createdPermission = await Permission.create({
            name: 'Test Permission',
            ctrl: 'testCtrl',
            action: 'read',
            desc: 'Test description',
            ctg: 'cli'
        }).fetch();
    });

    afterEach(async function () {
        const permissionExists = await Permission.findOne({ name: 'Test Permission' });
        if (permissionExists?.id) {
            await Permission.destroy({ id: permissionExists.id });
        }
    });

    it('should create a new permission successfully', async function () {
        req.body = {
            name: 'New Permission',
            ctrl: 'newCtrl',
            action: 'write',
            desc: 'New description',
            ctg: 'cli'
        };

        await PermissionController.createPermission(req, res);

        expect(res.ok.calledOnce).to.be.true;


        const newPermission = await Permission.findOne({ name: req.body.name,ctg: req.body.ctg });
        expect(newPermission).to.exist;
        expect(newPermission.ctrl).to.equal('newctrl'); 
        expect(newPermission.action).to.equal('write');


        if (newPermission?.id) {
            const permissionExists = await Permission.findOne({ id: newPermission.id });
            if (permissionExists) {
                await Permission.destroy({ id: newPermission.id });
            }
        }
    });

    it('should return invalidParams if required fields are missing', async function () {
        req.body = { name: 'Missing Ctrl' }; 

        await PermissionController.createPermission(req, res);

        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return error if permission already exists', async function () {
        req.body = {
            name: 'Test Permission', 
            action: 'read',
            ctrl: 'testCtrl',
        };

        await PermissionController.createPermission(req, res);

        expect(res.json.calledOnce).to.be.true;
        expect(res.json.getCall(0).args[0]).to.deep.equal(respCode.ERR_EXISTED_DATA);
    });

    it('should handle errors gracefully', async function () {
        sinon.stub(Permission, 'create').throws(new Error('Database error'));

        req.body = {
            name: 'New Error Permission',
            ctrl: 'errorCtrl',
            action: 'execute'
        };

        await PermissionController.createPermission(req, res);

        expect(res.serverError.calledOnce).to.be.true;

        Permission.create.restore();
    });
});



describe('PermissionController - findAllPermissions', function () {
    let req, res;
    before(async function () {
        req = {};
        res = createMockResponse();
    });
    
    after(async function () {
      sinon.restore()
    });

    it('should return all permissions', async function () {
        await PermissionController.findAllPermissions(req, res);
        expect(res.ok.calledOnce).to.be.true;
        const responseData = res.ok.getCall(0).args[0];
        expect(responseData).to.have.property('data').that.is.an('array')
    });

    it('should handle errors gracefully', async function () {
        sinon.stub(Permission, 'find').throws(new Error('Database error'));
        await PermissionController.findAllPermissions(req, res);
        expect(res.serverError.calledOnce).to.be.true;
        Permission.find.restore();
    });
});


describe('PermissionController - getPermissionIdList', function () {
    let req, res, createdPermissions;

    beforeEach(async function () {
        req = { params: {  ctrl: 'ctrl1' } };
        res = createMockResponse();
        const perms = await Permission.createEach([
            { name: 'perm1', ctrl: 'ctrl1', action: 'action1', desc: 'desc1', ctg: 'cli' },
            { name: 'perm2', ctrl: 'ctrl1', action: 'action2', desc: 'desc2', ctg: 'cli' }
        ]).fetch();
        createdPermissions = perms.map(p => p.id);
    });

    afterEach(async function () {
        if (Array.isArray(createdPermissions) && createdPermissions.length > 0) {
            for (const permissionId of createdPermissions) {
                if (permissionId) {
                    const exists = await Permission.findOne({ id: permissionId });
                    if (exists) {
                        await Permission.destroy({ id: permissionId });
                    }
                }
            }
        }
    });

    it('should return filtered permissions based on action and ctrl', async function () {
        req.params.search = 'action1';
        await PermissionController.getPermissionIdList(res, req.params);
        expect(res.ok.calledOnce).to.be.true;
        const responseData = res.ok.getCall(0).args[0];
        expect(responseData).to.have.property('filterPermissions').that.is.an('array');
    });


    it('should return filtered permissions based on action and ctrl', async function () {
        req.params.search = 'action1,action2';
        await PermissionController.getPermissionIdList(res, req.params);
        expect(res.ok.calledOnce).to.be.true;
        const responseData = res.ok.getCall(0).args[0];
        expect(responseData).to.have.property('filterPermissions').that.is.an('array');
    });

    it('should handle errors gracefully', async function () {
        sinon.stub(Permission, 'find').throws(new Error('Database error'));
        await PermissionController.getPermissionIdList(res, req.params);
        expect(res.serverError.calledOnce).to.be.true;
        Permission.find.restore();
    });
});

describe('PermissionController - getRolePermissionIdList', function () {
    let req, res, createdRoles;

    beforeEach(async function () {
        req = { 
            body: { 
                roles: ['admin', 'user'] 
            } 
        };
        res = createMockResponse();
       
       
        const perms  = await UserRole.createEach([
            {
                code: 'admin',
                name: 'Admin',
                desc: 'Admin role with full permissions',
                menus: ['dashboard', 'settings'],
                permissions: ['perm1', 'perm2'],
                ctg: 'dev',
                priority: 1,
                createdBy: { id: 1, name: 'system', roles: ['dev'] },
                updatedBy: { id: 1, name: 'system', roles: ['dev'] }
            },
            {
                code: 'user',
                name: 'User',
                desc: 'Standard user role with limited permissions',
                menus: ['dashboard'],
                permissions: ['perm2', 'perm3'],
                ctg: 'cli',
                priority: 2,
                createdBy: { id: 1, name: 'system', roles: ['dev'] },
                updatedBy: { id: 1, name: 'system', roles: ['dev'] }
            }
        ]).fetch();

        createdRoles = perms.map(p => p.id);
    });

    afterEach(async function () {
        if (Array.isArray(createdRoles) && createdRoles.length > 0) {
            for (const roleId of createdRoles) {
                if (roleId) {
                    const exists = await Permission.findOne({ id: roleId });
                    if (exists) {
                        await Permission.destroy({ id: roleId });
                    }
                }
            }
        }        
        sinon.restore()
    });

    it('should return a list of unique role permissions', async function () {
        await PermissionController.getRolePermissionIdList(req, res);
        expect(res.ok.calledOnce).to.be.true;
        const responseData = res.ok.getCall(0).args[0];
        expect(responseData).to.have.property('data').that.is.an('array').that.includes('perm1', 'perm2', 'perm3');
    });

    it('should return an error if roles are missing', async function () {
        req.body = {};
        await PermissionController.getRolePermissionIdList(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should handle errors gracefully', async function () {
        sinon.stub(UserRole, 'find').throws(new Error('Database error'));
        await PermissionController.getRolePermissionIdList(req, res);
        expect(res.serverError.calledOnce).to.be.true;
    });
});



describe('PermissionController - findPermissions', function () {
    let req, res, createdPermissions;

    beforeEach(async function () {
        req = { 
            body: {
                skip: 0,
                limit: 10,
                search: 'perm1',
                ctrl: 'cli'
            } 
        };
        res = createMockResponse();


        const perms = await Permission.createEach([
            { name: 'perm1', ctrl: 'ctrl1', action: 'action1', desc: 'desc1', ctg: 'cli' },
            { name: 'perm2', ctrl: 'ctrl1', action: 'action2', desc: 'desc2', ctg: 'cli' }
        ]).fetch();
        createdPermissions = perms.map(p => p.id);
    });

    afterEach(async function () {
        if (Array.isArray(createdPermissions) && createdPermissions.length > 0) {
            for (const permissionId of createdPermissions) {
                if (permissionId) {
                    const exists = await Permission.findOne({ id: permissionId });
                    if (exists) {
                        await Permission.destroy({ id: permissionId });
                    }
                }
            }
        }        
    });
    

    it('should return permissions with valid search and roles', async function () {
        req.body.search = createdPermissions.name;

        await PermissionController.findPermissions(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const responseData = res.ok.getCall(0).args[0];
        expect(responseData).to.have.property('data').that.is.an('array')
    });

    it('should return an empty list when no permissions match the search criteria', async function () {
        req.body.search = 'nonexistent_permission';

        await PermissionController.findPermissions(req, res);

        const responseData = res.ok.getCall(0).args[0];
        expect(responseData).to.have.property('total', 0);
        expect(responseData).to.have.property('data').that.is.an('array').that.is.empty;
    });

  
    it('should handle search query without roles and controller', async function () {
        req.body.roles = undefined;
        req.body.ctrl = undefined;

        await PermissionController.findPermissions(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const responseData = res.ok.getCall(0).args[0];
        expect(responseData).to.have.property('total').that.is.a('number');
        expect(responseData).to.have.property('data').that.is.an('array');
    });
});


describe('PermissionController - clientFindPermissions', function () {
    let req, res;

    beforeEach(async function () {
        req = {};
        res = createMockResponse();

    });

    afterEach(async function () {
        sinon.restore()
    });

    it('should return client permissions for officer', async function () {
        await PermissionController.clientFindPermissions(req, res);

        expect(res.ok.calledOnce).to.be.true;

        const responseData = res.ok.getCall(0).args[0];

        
        expect(responseData).to.have.property('data').that.is.an('array');
    });

   
    it('should handle errors gracefully', async function () {
        sinon.stub(Permission, 'find').throws(new Error('Database error'));
        await PermissionController.clientFindPermissions(req, res);

        expect(res.serverError.calledOnce).to.be.true;

        Permission.find.restore(); 
    });
});


describe('PermissionController - updatePermission', function () {
    let req, res, createdPermission;

    beforeEach(async function () {
        req = {
            body: {},
            info: {
                user: { id: 'user123', name: 'Test User', roles: ['admin'] },
                client: { code: 'testClient' }
            }
        };
        res = createMockResponse();

        createdPermission = await Permission.create({
            name: 'Old Permission',
            ctrl: 'oldCtrl',
            action: 'view',
            desc: 'Old description',
            ctg: 'cli'
        }).fetch();
    });

    afterEach(async function () {
        if (Array.isArray(createdPermissions) && createdPermissions.length > 0) {
            for (const permissionId of createdPermissions) {
                if (permissionId) {
                    const exists = await Permission.findOne({ id: permissionId });
                    if (exists) {
                        await Permission.destroy({ id: permissionId });
                    }
                }
            }
        }        
    });

    it('should update permission successfully', async function () {
        req.body = {
            pid: createdPermission.id,
            name: 'Updated Permission',
            ctrl: 'updatedCtrl',
            action: 'edit',
            desc: 'Updated description',
            ctg: 'cli'
        };

        await PermissionController.updatePermission(req, res);

        expect(res.ok.calledOnce).to.be.true;

        const updatedPermission = await Permission.findOne({ id: createdPermission.id });

        expect(updatedPermission.name).to.equal('Updated Permission');
        expect(updatedPermission.ctrl).to.equal('updatedctrl'); 
        expect(updatedPermission.action).to.equal('edit');
        expect(updatedPermission.desc).to.equal('Updated description');
        expect(updatedPermission.updatedBy).to.deep.equal({
            id: req.info.user.id,
            name: req.info.user.name,
            roles: req.info.user.roles,
            client: req.info.client.code
        });
    });

    it('should return invalidParams if required fields are missing', async function () {
        req.body = { pid: createdPermission.id, name: 'New Name' };

        await PermissionController.updatePermission(req, res);

        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return error if permission name or (ctrl + action) is duplicated', async function () {
        const duplicatePermission = await Permission.create({
            name: 'Duplicate Permission',
            ctrl: 'duplicateCtrl',
            action: 'edit'
        }).fetch();

        req.body = {
            pid: createdPermission.id,
            name: duplicatePermission.name, // Trùng name
            ctrl: duplicatePermission.ctrl,
            action: duplicatePermission.action
        };

        await PermissionController.updatePermission(req, res);

        expect(res.json.calledOnce).to.be.true;
        expect(res.json.getCall(0).args[0]).to.equal(respCode.ERR_EXISTED_DATA);

        if (duplicatePermission?.id) {
            const exists = await Permission.findOne({ id: duplicatePermission.id });
            if (exists) {
                await Permission.destroy({ id: duplicatePermission.id });
            }
        }
    });

    it('should handle errors gracefully', async function () {
        sinon.stub(Permission, 'update').throws(new Error('Database error'));

        req.body = {
            pid: createdPermission.id,
            name: 'Updated Permission',
            ctrl: 'updatedCtrl',
            action: 'edit'
        };

        await PermissionController.updatePermission(req, res);

        expect(res.serverError.calledOnce).to.be.true;

        Permission.update.restore();
    });
});

describe('PermissionController - deletePermission', function () {
    let req, res, createdPermission;

    beforeEach(async function () {
        req = {
            body: {},
            info: {
                user: { id: 'user123', name: 'Test User', roles: ['admin'] },
                client: { code: 'testClient' }
            }
        };
        res = createMockResponse();

        createdPermission = await Permission.create({
            name: 'Test Permission',
            ctrl: 'testCtrl',
            action: 'delete',
            desc: 'Test description',
            ctg: 'cli'
        }).fetch();
    });

    afterEach(async function () {
        if (createdPermission?.id) {
            const exists = await Permission.findOne({ id: createdPermission.id });
            if (exists) {
                await Permission.destroy({ id: createdPermission.id });
            }
        }
    });

    it('should delete permission successfully', async function () {
        req.body = { pid: createdPermission.id };

        await PermissionController.deletePermission(req, res);

        expect(res.ok.calledOnce).to.be.true;

        const deletedPermission = await Permission.findOne({ id: createdPermission.id });
        expect(deletedPermission).to.be.undefined; 
    });

    it('should return badRequest if pid is missing', async function () {
        req.body = {}; 

        await PermissionController.deletePermission(req, res);

        expect(res.badRequest.calledOnce).to.be.true;
    });

    it('should return ok even if permission does not exist', async function () {
        req.body = { pid: 'nonExistingId' };

        await PermissionController.deletePermission(req, res);

        expect(res.ok.calledOnce).to.be.true;
    });

    it('should handle errors gracefully', async function () {
        sinon.stub(Permission, 'delete').throws(new Error('Database error'));

        req.body = { pid: createdPermission.id };

        await PermissionController.deletePermission(req, res);

        expect(res.serverError.calledOnce).to.be.true;

        Permission.delete.restore();
    });
});




function createMockRequest() {
    return  {
        body: {
            name: 'test-permission',
            ctrl: 'testCtrl',
            action: 'testAction',
            desc: 'Test permission description',
            ctg: 'cli'
        },
        info: { user: { id: 1, name: 'Test User', roles: ['admin'] }, client: { code: 'testClient' } }
    }
}


function createMockResponse() {
    return {
        badRequest: sinon.stub(),
        error: sinon.stub(),
        ok: sinon.stub().callsFake((data) => {
            return data;
        }),
        serverError: sinon.stub(),
        notFound: sinon.stub(),
        invalidParams: sinon.stub(),
        json: sinon.stub()
    };
}







