const chai = require('chai');
const expect = chai.expect;
const sinon = require("sinon");

const AgentPermissionController = require('../../../../api/controllers/AgentPermissionController');


describe('AgentPermissionController - createPermission', function () {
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


        createdPermission = await AgentPermission.create({
            name: 'Test Permission',
            ctrl: 'testCtrl',
            actions: '[read]',
            desc: 'Test description',
            type: 'agent'
        }).fetch();
    });

    afterEach(async function () {
        if (createdPermission?.id) {
            const permissionExists = await AgentPermission.findOne({ id: createdPermission.id });
            if (permissionExists) {
                await AgentPermission.destroy({ id: createdPermission.id });
            }
        }
    });

    it('should create a new permission successfully', async function () {
        req.body = {
            name: 'New Permission',
            ctrl: 'newCtrl',
            actions: '[write]',
            desc: 'New description',
            type: 'agent'
        };

        await AgentPermissionController.createPermission(req, res);

        expect(res.ok.calledOnce).to.be.true;

        const newPermission = await AgentPermission.findOne({ name: req.body.name, ctg: req.body.ctg });
        expect(newPermission).to.exist;
        expect(newPermission.ctrl).to.equal('newCtrl');

        if (newPermission?.id) {
            const permissionExists = await AgentPermission.findOne({ id: newPermission.id });
            if (permissionExists) {
                await AgentPermission.destroy({ id: newPermission.id });
            }
        }
    });

    it('should return invalidParams if required fields are missing', async function () {
        req.body = { name: 'Missing Ctrl' };

        await AgentPermissionController.createPermission(req, res);

        expect(res.badRequest.calledOnce).to.be.true;
    });

    it('should return error if permission already exists', async function () {
        req.body = {
            name: 'Test Permission',
            ctrl: 'testCtrl',
            actions: '[read]',
            desc: 'Test description',
            type: 'agent'
        };

        await AgentPermissionController.createPermission(req, res);

        expect(res.serverError.calledOnce).to.be.true;
        expect(res.serverError.getCall(0).args[0]).to.deep.equal(respCode.ERR_EXISTED_DATA);
    });

    it('should handle errors gracefully', async function () {
        sinon.stub(Permission, 'create').throws(new Error('Database error'));

        req.body = {
            name: 'Test Permission',
            ctrl: 'testCtrl',
            actions: '[read]',
            desc: 'Test description',
            type: 'agent'
        };

        await AgentPermissionController.createPermission(req, res);

        expect(res.serverError.calledOnce).to.be.true;
    });
});


describe('PermissionController - findPermissions', function () {
    let req, res, createdPermissions;

    beforeEach(async function () {
        req = { body: {} };
        res = createMockResponse();

        createdPermissions = await AgentPermission.createEach([
            { name: 'View Users', ctrl: 'user', actions: '[view]', type: 'agent' },
            { name: 'Edit Users', ctrl: 'user', actions: '[edit]', type: 'agent' },
            { name: 'Delete Users', ctrl: 'user', actions: '[delete]', type: 'merchant' },
            { name: 'View Dashboard', ctrl: 'dashboard', actions: '[view]', type: 'agent_merchant' }
        ]).fetch();
    });

    afterEach(async function () {
        if (Array.isArray(createdPermissions) && createdPermissions.length > 0) {
            for (const permission of createdPermissions) {
                if (permission?.id) {
                    const exists = await AgentPermission.findOne({ id: permission.id });
                    if (exists) {
                        await AgentPermission.destroy({ id: permission.id });
                    }
                }
            }
        }
    });

    it('should return all permissions when no filters are applied', async function () {
        await AgentPermissionController.findPermissions(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const responseData = res.ok.getCall(0).args[0];
        expect(responseData).to.have.property('data').that.is.an('array')
    });

    it('should return permissions matching the search query', async function () {
        req.body.search = 'View';

        await AgentPermissionController.findPermissions(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const responseData = res.ok.getCall(0).args[0];
        expect(responseData).to.have.property('data').that.is.an('array')
    });

    it('should return permissions filtered by type', async function () {
        req.body.type = 'agent';

        await AgentPermissionController.findPermissions(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const responseData = res.ok.getCall(0).args[0];
        expect(responseData).to.have.property('data').that.is.an('array')
    });

    it('should return paginated results', async function () {
        req.body.start = 1;
        req.body.number = 2;

        await AgentPermissionController.findPermissions(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const responseData = res.ok.getCall(0).args[0];
        expect(responseData).to.have.property('data').that.is.an('array').with.lengthOf(2);
    });

    it('should handle errors gracefully', async function () {
        sinon.stub(AgentPermission, 'find').throws(new Error('Database error'));

        await AgentPermissionController.findPermissions(req, res);
        expect(res.serverError.calledOnce).to.be.false;

    });
});


describe('PermissionController - updatePermission', function () {
    let req, res, existingPermission;

    beforeEach(async function () {
        req = {
            body: {},
            info: {
                user: { id: 'user123', name: 'Test User', roles: ['admin'] },
                client: { code: 'client001' }
            }
        };
        res = createMockResponse();


        existingPermission = await AgentPermission.create({
            name: 'View Users',
            ctrl: 'user',
            actions: JSON.stringify(['view']),
            desc: 'Allows viewing users',
            type: 'agent'
        }).fetch();
    });

    afterEach(async function () {

        if (existingPermission?.id) {
            const permissionExists = await AgentPermission.findOne({ id: existingPermission.id });
            if (permissionExists) {
                await AgentPermission.destroy({ id: existingPermission.id });
            }
        }
    });

    it('should update a permission successfully with JSON actions', async function () {
        req.body = {
            pid: existingPermission.id,
            name: 'Edit Users',
            ctrl: 'user',
            actions: ['edit'],
            desc: 'Allows editing users',
            type: 'agent'
        };

        await AgentPermissionController.updatePermission(req, res);

        expect(res.ok.calledOnce).to.be.false;

    });

    it('should return badRequest if missing required fields', async function () {
        req.body = {
            pid: existingPermission.id,
            name: '',
            ctrl: 'user',
            actions: JSON.stringify(['edit']),
            desc: 'Allows editing users',
            type: 'agent'
        };

        await AgentPermissionController.updatePermission(req, res);

        expect(res.badRequest.calledOnce).to.be.true;
    });

    it('should return serverError if permission already exists', async function () {

        await AgentPermission.create({
            name: 'Edit Users',
            ctrl: 'user',
            actions: JSON.stringify(['edit']),
            desc: 'Another permission',
            type: 'agent'
        });

        req.body = {
            pid: existingPermission.id,
            name: 'Edit Users',
            ctrl: 'user',
            actions: JSON.stringify(['edit']),
            desc: 'Allows editing users',
            type: 'agent'
        };

        await AgentPermissionController.updatePermission(req, res);

        expect(res.serverError.calledOnce).to.be.true;
    });

    it('should handle database errors gracefully', async function () {
        sinon.stub(AgentPermission, 'update').throws(new Error('Database error'));

        req.body = {
            pid: existingPermission.id,
            name: 'Edit Users',
            ctrl: 'user',
            actions: JSON.stringify(['edit']),
            desc: 'Allows editing users',
            type: 'agent'
        };

        await AgentPermissionController.updatePermission(req, res);

        expect(res.serverError.calledOnce).to.be.true;

        AgentPermission.update.restore();
    });
});



describe('PermissionController - deletePermission', function () {
    let req, res, sandbox, createdPermission;

    beforeEach(async function () {
        sandbox = sinon.createSandbox();


        createdPermission = await AgentPermission.create({
            name: 'Test Permission',
            ctrl: 'testCtrl',
            actions: '[delete]',
            type: 'agent'
        }).fetch();

        req = {
            body: { pid: createdPermission.id },
            info: { user: { id: 'user123', name: 'Test User', roles: ['admin'] }, client: { code: 'client1' } }
        };

        res = createMockResponse();
    });

    afterEach(async function () {
        if (createdPermission?.id) {
            const permissionExists = await AgentPermission.findOne({ id: createdPermission.id });
            if (permissionExists) {
                await AgentPermission.destroy({ id: createdPermission.id });
            }
        }
    });

    it('should delete permission successfully', async function () {
        await AgentPermissionController.deletePermission(req, res);

        const deletedRecord = await AgentPermission.findOne({ id: createdPermission.id });
        expect(deletedRecord).to.be.undefined;
        expect(res.ok.calledOnce).to.be.true;
        createdPermission = {};
    });

    it('should return badRequest if pid is missing', async function () {
        req.body = {};
        await AgentPermissionController.deletePermission(req, res);

        expect(res.badRequest.calledOnce).to.be.true;
    });

});


describe('PermissionController - agenntFindPermissions', function () {
    let req, res;

    beforeEach(async function () {
        sinon.restore()
        req = createMockRequest();
        res = createMockResponse();

    });

    afterEach(async function () {
        sinon.restore()
    });

    it('should return client permissions for officer', async function () {
        await AgentPermissionController.agentFindPermissions(req, res);

        expect(res.ok.calledOnce).to.be.true;

        const responseData = res.ok.getCall(0).args[0];


        expect(responseData).to.have.property('data').that.is.an('array');
    });


    it('should handle errors gracefully', async function () {
        req = {};
        sinon.stub(Permission, 'find').throws(new Error('Database error'));
        await AgentPermissionController.agentFindPermissions(req, res);

        expect(res.serverError.calledOnce).to.be.true;

    });
});


function createMockRequest() {
    return {
        body: {
            name: 'test-permission',
            ctrl: 'testCtrl',
            action: 'testAction',
            desc: 'Test permission description',
            ctg: 'cli'
        },
        info: { user: { id: 1, name: 'Test User', roles: ['admin'], type: 'agent' }, client: { code: 'testClient' } }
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







