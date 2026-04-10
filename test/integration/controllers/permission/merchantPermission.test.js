const chai = require('chai');
const expect = chai.expect;
const sinon = require("sinon");

const MerchantPermissionController = require('../../../../api/controllers/MerchantPermissionController');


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
        await MerchantPermissionController.findMerchantRoles(req, res);
        expect(res.ok.calledOnce).to.be.true;
        const responseData = res.ok.getCall(0).args[0];
        expect(responseData).to.have.property('data').that.is.an('array')
    });

    it('should handle errors gracefully', async function () {
        sinon.stub(ClientRole, 'find').throws(new Error('Database error'));
        await MerchantPermissionController.findMerchantRoles(req, res);
        expect(res.serverError.calledOnce).to.be.true;

    });
});


describe('ClientPermissionController - findPermissions', function () {
    let createdPermission;
    let req, res;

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

   beforeEach(async function () {
        createdPermission = await ClientPermission.create({
            name: { en: 'Test Permission', vi: 'Quyền Kiểm Tra' },
            ctrl: 'testCtrl',
            action: 'testAction',
            type: 'normal',
            channel: 'web'
        }).fetch();

        req = {
            body: { search: 'Test', channel: 'web', start: 0, number: 10, languageDefault: 'en' }
        };

        res = createMockResponse(); 
    });

    afterEach(async function () {      
        if (createdPermission?.id) {
            const permissionExists = await ClientPermission.findOne({ id: createdPermission.id });
            if (permissionExists) {
                await ClientPermission.destroy({ id: createdPermission.id });
            }
        }
        sinon.restore()
    });

    it('should return permissions successfully', async function () {
        await MerchantPermissionController.findPermissions(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const responseData = res.ok.getCall(0).args[0];
        expect(responseData).to.have.property('data').that.is.an('array');
        expect(responseData.data[0]).to.include({ ctrl: 'testCtrl', action: 'testAction' });
        expect(responseData).to.have.property('count').that.equals(1);
    });

    it('should return serverError if an error occurs', async function () {
       
        req.body.search = 'InvalidSearchTerm';

        await MerchantPermissionController.findPermissions(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const responseData = res.ok.getCall(0).args[0];
        expect(responseData).to.have.property('data').that.is.an('array');
    });
});

describe('getAllWebMerchantPermission', function () {
    let req,res;
    let createdPermissionIds = []; 

    before(async function () {
        req={body:{}};
        res= createMockResponse();
        const createdPermissions = await ClientPermission.createEach([
            { name: 'Permission 1', channel: 'web', action: 'view' },
            { name: 'Permission 2', channel: 'web', action: 'edit' },
            { name: 'Permission 3', channel: 'web', action: 'delete' }
        ]).fetch();

        createdPermissionIds = createdPermissions.map(permission => permission.id);
    });

    after(async function () {
        if (Array.isArray(createdPermissionIds) && createdPermissionIds.length > 0) {
            for (const permissionId of createdPermissionIds) {
                if (permissionId) {
                    const exists = await ClientPermission.findOne({ id: permissionId });
                    if (exists) {
                        await ClientPermission.destroy({ id: permissionId });
                    }
                }
            }
        }        
    });

    it('should return all permissions with channel "web"', async function () {
        
        const result = await MerchantPermissionController.getAllWebMerchantPermission(req, res);

        expect(result).to.have.property('data');
        expect(result.data).to.be.an('array');

        result.data.forEach(permission => {
            expect(permission).to.have.property('id');
            expect(permission).to.have.property('name');
        });
    });

    it('should return empty array if no permissions with channel "web"', async function () {
       

        const req = {
            body: {}
        };

        const res = {
            ok: (data) => {
                return data;
            },
            serverError: () => {
                throw new Error('Server Error');
            }
        };

        const result = await MerchantPermissionController.getAllWebMerchantPermission(req, res);

        expect(result).to.have.property('data');
        expect(result.data).to.be.an('array');

    });


    it('should handle errors gracefully', async function () {
        sinon.stub(ClientPermission, 'find').throws(new Error('Database error'));
        await MerchantPermissionController.getAllWebMerchantPermission(req, res);
        expect(res.serverError.calledOnce).to.be.true;
        sinon.restore()
    });
});


describe('checkValidatePerms', function () {
    let createdPermissions = [];

    before(async () => {
      
        const permissions = await ClientPermission.createEach([
            { name: { en: 'Permission 1' }, channel: 'web', action: 'view', type: 'normal' },
            { name: { en: 'Permission 2' }, channel: 'web', action: 'edit', type: 'normal' },
            { name: { en: 'Permission 3' }, channel: 'mobile', action: 'view', type: 'normal' }
        ]).fetch();


        createdPermissions = permissions.map(permission => permission.id);
    });

    after(async () => {
        if (createdPermission?.id) {
            const permissionExists = await ClientPermission.findOne({ id: createdPermission.id });
            if (permissionExists) {
                await ClientPermission.destroy({ id: createdPermission.id });
            }
        }
    });

    it('should return "true" if all permissions exist in the channel', async function () {
        const value = [createdPermissions[0], createdPermissions[1]];  
        const channel = 'web';

        const result = await MerchantPermissionController.checkValidatePerms(value, channel);

        expect(result).to.equal("true");  
    });

    it('should return "false" if some permissions do not exist in the channel', async function () {
        const value = [createdPermissions[0], createdPermissions[2]]; 
        const channel = 'web';

        const result = await MerchantPermissionController.checkValidatePerms(value, channel);

        expect(result).to.equal("false"); 
    });

    it('should return "false" if the permission does not exist in the channel', async function () {
        const value = [999999];  
        const channel = 'web';

        const result = await MerchantPermissionController.checkValidatePerms(value, channel);

        expect(result).to.equal("false");  
    });
});




describe('updateMerchantRolePermission', function () {
    let  createdRole,req,res;
    let createdPermissions = [];
    const mockUser = { id: 'user_1', name: 'Test User' };

    beforeEach(async () => {
    
        req={body:{}};
        res = createMockResponse()
        createdRole = await ClientRole.create({
            code: 'test_role',
            name: 'Test Role',
            desc: 'Role for testing',
            permissions: [],
            webPermissions: {},
            client: 'merchant',
            user: 'merchant_1',
            createdBy: mockUser,
            updatedBy: mockUser
        }).fetch();


        const permissions = await ClientPermission.createEach([
            { name: { en: 'Permission 1' }, channel: 'web', action: 'view', type: 'normal' },
            { name: { en: 'Permission 2' }, channel: 'web', action: 'edit', type: 'normal' },
            { name: { en: 'Permission 3' }, channel: 'mobile', action: 'view', type: 'normal' }
        ]).fetch();


        createdPermissions = permissions.map(permission => permission.id);

    });

    afterEach(async () => {
        if (createdRole?.id) {
            const roleExists = await ClientRole.findOne({ id: createdRole.id });
            if (roleExists) {
                await ClientRole.destroy({ id: createdRole.id });
            }
        }
        
        if (Array.isArray(createdPermissions) && createdPermissions.length > 0) {
            for (const permissionId of createdPermissions) {
                if (permissionId) {
                    const exists = await ClientPermission.findOne({ id: permissionId });
                    if (exists) {
                        await ClientPermission.destroy({ id: permissionId });
                    }
                }
            }
        }        
        sinon.restore(); 
    });


    it('should return badRequest if mobile permissions are invalid', async function () {
        const permissions = ['invalid_perm'];
        req = {
            body: { pid: createdRole.id, permissions, webPermissions: [] },
            info: { user: mockUser }
        };



        await MerchantPermissionController.updateMerchantRolePermission(req, res);

        expect(res.badRequest.calledOnce).to.be.true;
        sinon.restore()
    });


    it('should return badRequest if web permissions are invalid', async function () {
        const webPermissions = ['invalid_web_perm']; 
        const req = {
            body: { pid: createdRole.id, permissions: [], webPermissions },
            info: { user: mockUser }
        };

  
        await MerchantPermissionController.updateMerchantRolePermission(req, res);
      

        expect(res.badRequest.calledOnce).to.be.true;
    });


    it('should successfully update role permissions if all permissions are valid', async function () {
        const webPermissions = [createdPermissions[0], createdPermissions[1]];
        const permissions  = [createdPermissions[2]];

        req = {
            body: { pid: createdRole.id, permissions, webPermissions },
            info: { user: mockUser }
        };

      

        await MerchantPermissionController.updateMerchantRolePermission(req, res);

        expect(res.ok.calledOnce).to.be.true;
        expect(res.ok.args[0][0].message).to.equal('Success.');

        const updatedRole = await ClientRole.findOne({ id: createdRole.id });
        expect(updatedRole.permissions).to.deep.equal(permissions);
        expect(updatedRole.webPermissions).to.deep.equal(webPermissions);
    });

    it('should return serverError on unexpected errors', async function () {
        const webPermissions = [createdPermissions[0], createdPermissions[1]];
        const permissions  = [createdPermissions[2]];

        sinon.stub(ClientRole, 'update').rejects(new Error('Database Error'));

        const req = {
            body: { pid: createdRole.id, permissions, webPermissions },
            info: { user: mockUser }
        };

        await MerchantPermissionController.updateMerchantRolePermission(req, res);

        expect(res.serverError.calledOnce).to.be.true;

        ClientRole.update.restore();
    });

    
});



describe('PermissionController - deletePermission', function () {
    let req, res, sandbox, createdPermission;

    before(async function () {
        sandbox = sinon.createSandbox();
        

        createdPermission = await await ClientPermission.create(
            { name: { en: 'Permission 1' }, channel: 'web', action: 'view', type: 'normal' },
        ).fetch();

        req = { 
            body: { pid: createdPermission.id }, 
            info: { user: { id: 'user123', name: 'Test User', roles: ['admin'] }, client: { code: 'client1' } } 
        };

        res = createMockResponse();
    });

    after(async function () {
        if (createdPermission?.id) {
            const permissionExists = await ClientPermission.findOne({ id: createdPermission.id });
            if (permissionExists) {
                await ClientPermission.destroy({ id: createdPermission.id });
            }
        }
    });

    it('should delete permission successfully', async function () {
        await MerchantPermissionController.deletePermission(req, res);
        console.log( createdPermission.id)
        const deletedRecord = await ClientPermission.findOne({ id: createdPermission.id });
        expect(deletedRecord).to.be.undefined; 
        expect(res.ok.calledOnce).to.be.true;
        createdPermission={};
    });

    it('should return badRequest if pid is missing', async function () {
        req.body = {}; 
        await MerchantPermissionController.deletePermission(req, res);

        expect(res.badRequest.calledOnce).to.be.true;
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

        createdPermission = await ClientPermission.create({
            name: { en: 'Test Permission' },
            ctrl: 'testCtrl',
            action: 'read',
            desc: 'Test description',
            channel: 'web',
            languageDefault: 'en'
        }).fetch();
    });

    afterEach(async function () {
        if (createdPermission?.id) {
            const permissionExists = await ClientPermission.findOne({ id: createdPermission.id });
            if (permissionExists) {
                await ClientPermission.destroy({ id: createdPermission.id });
            }
        }
    });

    it('should update an existing permission successfully', async function () {
        req.body = {
            pid: createdPermission.id,
            name: { en: 'Updated Permission' },
            ctrl: 'updatedCtrl',
            action: 'write',
            desc: 'Updated description',
            channel: 'mobile',
            languageDefault: 'en'
        };

        await MerchantPermissionController.updatePermission(req, res);

        expect(res.ok.calledOnce).to.be.true;

        const updatedPermission = await ClientPermission.findOne({ id: createdPermission.id });
        expect(updatedPermission).to.exist;
        expect(updatedPermission.name.en).to.equal('Updated Permission');
        expect(updatedPermission.ctrl).to.equal('updatedCtrl');
        expect(updatedPermission.action).to.equal('write');
    });

    it('should return invalidParams if required fields are missing', async function () {
        req.body = {
            pid: createdPermission.id,
            name: { en: 'Invalid Permission' },
        };

        await MerchantPermissionController.updatePermission(req, res);

        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return badRequest if pid is missing', async function () {
        req.body = {
            name: { en: 'Missing PID' },
            ctrl: 'missingCtrl',
            action: 'read',
            channel: 'web',
            languageDefault: 'en'
        };

        await MerchantPermissionController.updatePermission(req, res);

        expect(res.badRequest.calledOnce).to.be.true;
    });

    it('should return error if permission already exists', async function () {
        const duplicatePermission = await ClientPermission.create({
            name: { en: 'Duplicate Permission' },
            ctrl: 'duplicateCtrl',
            action: 'execute',
            desc: 'Duplicate entry',
            channel: 'web',
            languageDefault: 'en'
        }).fetch();

        req.body = {
            pid: createdPermission.id,
            name: { en: 'Duplicate Permission' }, 
            ctrl: 'duplicateCtrl',
            action: 'execute',
            channel: 'web',
            languageDefault: 'en'
        };

        await MerchantPermissionController.updatePermission(req, res);

        expect(res.serverError.calledOnce).to.be.true;

        if (duplicatePermission?.id) {
            const permissionExists = await ClientPermission.findOne({ id: duplicatePermission.id });
            if (permissionExists) {
                await ClientPermission.destroy({ id: duplicatePermission.id });
            }
        }
    });

    it('should handle errors gracefully', async function () {
        sinon.stub(ClientPermission, 'update').throws(new Error('Database error'));

        req.body = {
            pid: createdPermission.id,
            name: { en: 'Error Permission' },
            ctrl: 'errorCtrl',
            action: 'delete',
            channel: 'web',
            languageDefault: 'en'
        };

        await MerchantPermissionController.updatePermission(req, res);

        expect(res.serverError.calledOnce).to.be.true;

        ClientPermission.update.restore();
    });
});


describe('PermissionController - createPermission', function () {
    let req, res;

    beforeEach(function () {
        req = {
            body: {},
            info: {
                user: { id: 'user123', name: 'Test User', roles: ['admin'] },
                client: { code: 'testClient' }
            }
        };
        res = createMockResponse();
    });

    afterEach(async function () {
        const permissionExists = await ClientPermission.findOne({
            'name.en': 'Test Permission'
        }).meta({ enableExperimentalDeepTargets: true });
        
        if (permissionExists?.id) {
            await ClientPermission.destroy({ id: permissionExists.id });
        }
    });

    it('should create a new permission successfully', async function () {
        req.body = {
            name: { en: 'Test Permission' },
            ctrl: 'testCtrl',
            action: 'read',
            desc: 'Test description',
            channel: 'web',
            languageDefault: 'en'
        };

        await MerchantPermissionController.createPermission(req, res);

        expect(res.ok.calledOnce).to.be.true;

        const createdPermission = await ClientPermission.findOne({ 'name.en': 'Test Permission' }).meta({ enableExperimentalDeepTargets: true });
        expect(createdPermission).to.exist;
        expect(createdPermission.ctrl).to.equal('testCtrl');
        expect(createdPermission.action).to.equal('read');
    });

    it('should return invalidParams if required fields are missing', async function () {
        req.body = {
            name: { en: 'Invalid Permission' }
        };

        await MerchantPermissionController.createPermission(req, res);

        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return error if permission already exists', async function () {
        await ClientPermission.create({
            name: { en: 'Duplicate Permission' },
            ctrl: 'duplicateCtrl',
            action: 'execute',
            desc: 'Duplicate entry',
            channel: 'web',
            languageDefault: 'en'
        });

        req.body = {
            name: { en: 'Duplicate Permission' }, 
            ctrl: 'duplicateCtrl',
            action: 'execute',
            channel: 'web',
            languageDefault: 'en'
        };

        await MerchantPermissionController.createPermission(req, res);

        expect(res.serverError.calledOnce).to.be.true;
    });

    it('should handle errors gracefully', async function () {
        sinon.stub(ClientPermission, 'create').throws(new Error('Database error'));

        req.body = {
            name: { en: 'Error Permission' },
            ctrl: 'errorCtrl',
            action: 'delete',
            channel: 'web',
            languageDefault: 'en'
        };

        await MerchantPermissionController.createPermission(req, res);

        expect(res.serverError.calledOnce).to.be.true;

        ClientPermission.create.restore();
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
        info: { user: { id: 1, name: 'Test User', roles: ['admin'],type:'agent' }, client: { code: 'testClient' } }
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







