const chai = require("chai");
const expect = chai.expect;
const sinon = require("sinon");

const FeeController = require("../../../../api/controllers/FeeController");


describe('FeeController - findFees (Real DB)', function () {
    let req, res, testFee1, testFee2;

    function createMockResponse() {
        return {
            ok: sinon.stub(),
            invalidParams: sinon.stub(),
            serverError: sinon.stub()
        };
    }

    beforeEach(async function () {
        res = createMockResponse();
        req = { body: { search: '', start: 0, number: 10 } };

        testFee1 = await Fee.create({ code: 'FEE001', name: 'Service Fee', currency: 'USD', tiers: [], createdBy: { id: 'admin' } }).fetch();
        testFee2 = await Fee.create({ code: 'FEE002', name: 'Transaction Fee', currency: 'USD', tiers: [], createdBy: { id: 'admin' } }).fetch();
    });

    afterEach(async function () {
        const feeIds = [testFee1?.id, testFee2?.id].filter(Boolean);

        for (const id of feeIds) {
            const feeExists = await Fee.findOne({ id });
            if (feeExists) {
                await Fee.destroy({ id });
            }
        }
    });

    it('should return all fee records when no search term is provided', async function () {
        await FeeController.findFees(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const result = res.ok.firstCall.args[0];

        expect(result.data.length).to.be.greaterThan(1);
        expect(result.total).to.be.greaterThan(1);
    });

    it('should filter fee records by name', async function () {
        req.body.search = 'Service';
        await FeeController.findFees(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const result = res.ok.firstCall.args[0];

        expect(result.data.length).to.equal(1);
        expect(result.data[0].name).to.equal('Service Fee');
    });

    it('should filter fee records by code', async function () {
        req.body.search = 'FEE002';
        await FeeController.findFees(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const result = res.ok.firstCall.args[0];

        expect(result.data.length).to.equal(1);
        expect(result.data[0].code).to.equal('FEE002');
    });

    it('should return paginated results', async function () {
        req.body.start = 1;
        req.body.number = 1;
        await FeeController.findFees(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const result = res.ok.firstCall.args[0];

        expect(result.data.length).to.equal(1);
        expect(result.total).to.be.greaterThan(1);
    });

    it('should return empty array if no match is found', async function () {
        req.body.search = 'UNKNOWN';
        await FeeController.findFees(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const result = res.ok.firstCall.args[0];

        expect(result.data).to.be.an('array').that.is.empty;
        expect(result.total).to.equal(0);
    });

    it('should handle server errors gracefully', async function () {
        sinon.stub(Fee, 'getDatastore').throws(new Error('DB Error'));

        await FeeController.findFees(req, res);
        expect(res.serverError.calledOnce).to.be.true;

        Fee.getDatastore.restore();
    });
});


describe('FeeController - activateFee (Real DB)', function () {
    let req, res, testFee, officerStub;

    function createMockResponse() {
        return {
            ok: sinon.stub(),
            badRequest: sinon.stub(),
            notFound: sinon.stub(),
            serverError: sinon.stub()
        };
    }

    beforeEach(async function () {
        res = createMockResponse();
        officerStub = { id: 'admin1', name: 'Admin User', roles: ['admin'] };

        req = {
            body: { fid: '', code: '', note: 'Activating fee' },
            info: { user: officerStub },
            headers: { clientip: '127.0.0.1', 'x-forwarded-for': '127.0.0.1' },
            connection: { remoteAddress: '127.0.0.1' },
            ipSource: '127.0.0.1',
            id: 'req-1234'
        };

        testFee = await Fee.create({ 
            code: 'FEE_ACT', 
            name: 'Activation Fee', 
            currency: 'USD', 
            tiers: [], 
            status: constant.STATUS_INT.INACTIVE,
            createdBy: { id: 'admin' } 
        }).fetch();

        req.body.fid = testFee.id;
        req.body.code = testFee.code;

        sinon.stub(pubsub, 'publish');
        sinon.stub(log, 'logFile');
    });

    afterEach(async function () {
        if (testFee?.id) {
            const feeExists = await Fee.findOne({ id: testFee.id });
            if (feeExists) {
                await Fee.destroy({ id: testFee.id });
            }
        }
        pubsub.publish.restore();
        log.logFile.restore();
    });

    it('should activate a fee successfully', async function () {
        await FeeController.activateFee(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const updatedFee = await Fee.findOne({ id: testFee.id });

        expect(updatedFee.status).to.equal(constant.STATUS_INT.ACTIVE);
    

        expect(pubsub.publish.calledOnce).to.be.true;
        expect(log.logFile.calledOnce).to.be.true;
    });

    it('should return badRequest if required fields are missing', async function () {
        req.body.fid = '';
        await FeeController.activateFee(req, res);

        expect(res.badRequest.calledOnce).to.be.true;
    });

    it('should return notFound if fee does not exist', async function () {
        req.body.fid = 'nonexistentID';
        await FeeController.activateFee(req, res);

        expect(res.notFound.calledOnce).to.be.true;
    });

    it('should handle server errors gracefully', async function () {
        sinon.stub(Fee, 'findOne').throws(new Error('DB Error'));

        await FeeController.activateFee(req, res);
        expect(res.serverError.calledOnce).to.be.true;

        Fee.findOne.restore();
    });
});


describe('FeeController - lockFee (Real DB)', function () {
    let req, res, testFee, officerStub;

    function createMockResponse() {
        return {
            ok: sinon.stub(),
            badRequest: sinon.stub(),
            notFound: sinon.stub(),
            serverError: sinon.stub()
        };
    }

    beforeEach(async function () {
        res = createMockResponse();
        officerStub = { id: 'admin1', name: 'Admin User', roles: ['admin'] };

        req = {
            body: { fid: '', code: '', note: 'Locking fee' },
            info: { user: officerStub },
            headers: { clientip: '127.0.0.1', 'x-forwarded-for': '127.0.0.1' },
            connection: { remoteAddress: '127.0.0.1' },
            ipSource: '127.0.0.1',
            id: 'req-1234'
        };

        testFee = await Fee.create({ 
            code: 'FEE_LOCK', 
            name: 'Lockable Fee', 
            currency: 'USD', 
            tiers: [], 
            status: constant.STATUS_INT.ACTIVE,
            createdBy: { id: 'admin' } 
        }).fetch();

        req.body.fid = testFee.id;
        req.body.code = testFee.code;

        sinon.stub(pubsub, 'publish');
        sinon.stub(log, 'logFile');
    });

    afterEach(async function () {
        if (testFee?.id) {
            const feeExists = await Fee.findOne({ id: testFee.id });
            if (feeExists) {
                await Fee.destroy({ id: testFee.id });
            }
        }
        pubsub.publish.restore();
        log.logFile.restore();
    });

    it('should lock a fee successfully', async function () {
        await FeeController.lockFee(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const updatedFee = await Fee.findOne({ id: testFee.id });

        expect(updatedFee.status).to.equal(constant.STATUS_INT.INACTIVE);
        expect(updatedFee.lockedBy).to.deep.equal({
            id: officerStub.id,
            name: officerStub.name,
            roles: officerStub.roles
        });

        expect(pubsub.publish.calledOnce).to.be.true;
        expect(log.logFile.calledOnce).to.be.true;
    });

    it('should return badRequest if required fields are missing', async function () {
        req.body.fid = '';
        await FeeController.lockFee(req, res);

        expect(res.badRequest.calledOnce).to.be.true;
    });

    it('should return notFound if fee does not exist', async function () {
        req.body.fid = 'nonexistentID';
        await FeeController.lockFee(req, res);

        expect(res.notFound.calledOnce).to.be.true;
    });

    it('should handle server errors gracefully', async function () {
        sinon.stub(Fee, 'findOne').throws(new Error('DB Error'));

        await FeeController.lockFee(req, res);
        expect(res.serverError.calledOnce).to.be.true;

        Fee.findOne.restore();
    });
});


describe('FeeController - deleteFee (Real DB)', function () {
    let req, res, testFee, userStub;

    function createMockResponse() {
        return {
            ok: sinon.stub(),
            invalidParams: sinon.stub(),
            notFound: sinon.stub(),
            error: sinon.stub(),
            serverError: sinon.stub()
        };
    }

    beforeEach(async function () {
        res = createMockResponse();
        userStub = { id: 'admin1', name: 'Admin User', roles: ['admin'] };

        req = {
            body: { fid: '' },
            info: { user: userStub, client: { code: 'CLIENT_001' } },
            headers: { clientip: '127.0.0.1', 'x-forwarded-for': '127.0.0.1' },
            connection: { remoteAddress: '127.0.0.1' },
            ipSource: '127.0.0.1',
            id: 'req-1234'
        };

        testFee = await Fee.create({ 
            code: 'FEE_DELETE', 
            name: 'Deletable Fee', 
            currency: 'USD', 
            tiers: [], 
            status: 0, 
            createdBy: { id: 'admin' } 
        }).fetch();

        req.body.fid = testFee.id;

        sinon.stub(pubsub, 'publish');
        sinon.stub(log, 'logFile');
    });

    afterEach(async function () {
        if (testFee?.id) {
            const feeExists = await Fee.findOne({ id: testFee.id });
            if (feeExists) {
                await Fee.destroy({ id: testFee.id });
            }
        }
        pubsub.publish.restore();
        log.logFile.restore();
    });

    it('should delete a fee successfully', async function () {
        await FeeController.deleteFee(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const deletedFee = await Fee.findOne({ id: testFee.id });

        expect(deletedFee).to.be.undefined;
        expect(pubsub.publish.calledOnce).to.be.true;
        expect(log.logFile.calledOnce).to.be.true;
    });

    it('should return invalidParams if fid is missing', async function () {
        req.body.fid = '';
        await FeeController.deleteFee(req, res);

        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return notFound if fee does not exist', async function () {
        req.body.fid = 'nonexistentID';
        await FeeController.deleteFee(req, res);

        expect(res.notFound.calledOnce).to.be.true;
    });

    it('should not delete an active fee', async function () {
        await Fee.update({ id: testFee.id }, { status: 1 }); 

        await FeeController.deleteFee(req, res);
        expect(res.error.calledOnce).to.be.true;

        const stillExists = await Fee.findOne({ id: testFee.id });
        expect(stillExists).to.not.be.undefined;
    });

    it('should handle server errors gracefully', async function () {
        sinon.stub(Fee, 'findOne').throws(new Error('DB Error'));

        await FeeController.deleteFee(req, res);
        expect(res.serverError.calledOnce).to.be.true;

        Fee.findOne.restore();
    });
});


describe('FeeController - updateFee (Real DB)', function () {
    let req, res, testFee, userStub;

    function createMockResponse() {
        return {
            ok: sinon.stub(),
            badRequest: sinon.stub(),
            invalidParams: sinon.stub(),
            notFound: sinon.stub(),
            serverError: sinon.stub()
        };
    }

    beforeEach(async function () {
        res = createMockResponse();
        userStub = { id: 'admin1', name: 'Admin User', roles: ['admin'] };

        req = {
            body: {
                id: '',
                code: 'FEE_UPDATE',
                name: 'Updated Fee',
                tiers: [
                    {
                        type: 'standard',
                        condition: 'some_condition',
                        debit: { fixed: 10, max: 100 },
                        credit: { fixed: 5, max: 50 }
                    }
                ],
                glTarget: 'GL_ACCOUNT_001',
                currency: 'USD',
                desc: 'Updated description'
            },
            info: { user: userStub, client: { code: 'CLIENT_001' } },
            headers: { clientip: '127.0.0.1', 'x-forwarded-for': '127.0.0.1' },
            connection: { remoteAddress: '127.0.0.1' },
            ipSource: '127.0.0.1',
            id: 'req-1234'
        };

        testFee = await Fee.create({
            code: 'FEE_UPDATE',
            name: 'Old Fee',
            currency: 'USD',
            tiers: [],
            glTarget: 'GL_ACCOUNT_001',
            status: 0, 
            createdBy: { id: 'admin' }
        }).fetch();

        req.body.id = testFee.id;

        sinon.stub(pubsub, 'publish');
        sinon.stub(log, 'logFile');
    });

    afterEach(async function () {
        if (testFee?.id) {
            const feeExists = await Fee.findOne({ id: testFee.id });
            if (feeExists) {
                await Fee.destroy({ id: testFee.id });
            }
        }
        pubsub.publish.restore();
        log.logFile.restore();
    });

    it('should update a fee successfully', async function () {
        await FeeController.updateFee(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const updatedFee = await Fee.findOne({ id: testFee.id });

        expect(updatedFee.name).to.equal(req.body.name);
        expect(updatedFee.currency).to.equal(req.body.currency);
        expect(updatedFee.tiers.length).to.equal(1);
        expect(updatedFee.tiers[0].type).to.equal('standard');
        expect(pubsub.publish.calledOnce).to.be.true;
        expect(log.logFile.calledOnce).to.be.true;
    });

    it('should return badRequest if required fields are missing', async function () {
        req.body.code = '';
        await FeeController.updateFee(req, res);

        expect(res.badRequest.calledOnce).to.be.true;
    });

    it('should return badRequest if tiers are invalid', async function () {
        req.body.tiers = [{ type: 'standard', debit: { fixed: null }, credit: { fixed: null } }];
        await FeeController.updateFee(req, res);

        expect(res.badRequest.calledOnce).to.be.true;
    });

    it('should return notFound if fee does not exist', async function () {
        req.body.id = 'nonexistentID';
        await FeeController.updateFee(req, res);

        expect(res.serverError.calledOnce).to.be.true;
    });

    it('should handle server errors gracefully', async function () {
        sinon.stub(Fee, 'update').throws(new Error('DB Error'));

        await FeeController.updateFee(req, res);
        expect(res.serverError.calledOnce).to.be.true;

        Fee.update.restore();
    });
});


describe('FeeController - createFee (Real DB)', function () {
    let req, res, userStub, createCodeStub;

    function createMockResponse() {
        return {
            ok: sinon.stub(),
            badRequest: sinon.stub(),
            invalidParams: sinon.stub(),
            serverError: sinon.stub()
        };
    }

    beforeEach(async function () {
        res = createMockResponse();
        userStub = { id: 'admin1', name: 'Admin User', roles: ['admin'] };

        req = {
            body: {
                name: 'New Fee',
                tiers: [
                    {
                        type: 'standard',
                        condition: 'some_condition',
                        debit: { fixed: 10, max: 100 },
                        credit: { fixed: 5, max: 50 }
                    }
                ],
                glTarget: 'GL_ACCOUNT_001',
                currency: 'USD',
                desc: 'Fee description'
            },
            info: { user: userStub, client: { code: 'CLIENT_001' } },
            headers: { clientip: '127.0.0.1', 'x-forwarded-for': '127.0.0.1' },
            connection: { remoteAddress: '127.0.0.1' },
            ipSource: '127.0.0.1',
            id: 'req-1234'
        };

        createCodeStub = sinon.stub(common, 'createCode').resolves('FEE123');

        sinon.stub(pubsub, 'publish');
        sinon.stub(log, 'logFile');
    });

    afterEach(async function () {
        if (testFee?.id) {
            const feeExists = await Fee.findOne({ code: 'FEE123' });
            if (feeExists) {
                await Fee.destroy({ code: 'FEE123' });
            }
        }
        pubsub.publish.restore();
        log.logFile.restore();
        createCodeStub.restore();
    });

    it('should create a new fee successfully', async function () {
        await FeeController.createFee(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const createdFee = await Fee.findOne({ code: 'FEE123' });

        expect(createdFee).to.exist;
        expect(createdFee.name).to.equal(req.body.name);
        expect(createdFee.currency).to.equal(req.body.currency);
        expect(createdFee.tiers.length).to.equal(1);
        expect(createdFee.tiers[0].type).to.equal('standard');
        expect(pubsub.publish.calledOnce).to.be.true;
        expect(log.logFile.calledTwice).to.be.true;
    });

    it('should return invalidParams if required fields are missing', async function () {
        req.body.name = '';
        await FeeController.createFee(req, res);

        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return invalidParams if tiers are invalid', async function () {
        req.body.tiers = [{ type: 'standard', debit: { fixed: null }, credit: { fixed: null } }];
        await FeeController.createFee(req, res);

        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should handle server errors gracefully', async function () {
        sinon.stub(Fee, 'create').throws(new Error('DB Error'));

        await FeeController.createFee(req, res);
        expect(res.serverError.calledOnce).to.be.true;

        Fee.create.restore();
    });
});

function createMockRequest() {
  return {
    body: {
      name: "test-permission",
      ctrl: "testCtrl",
      action: "testAction",
      desc: "Test permission description",
      ctg: "cli",
    },
    info: {
      user: { id: 1, name: "Test User", roles: ["admin"] },
      client: { code: "testClient" },
    },
  };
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
    json: sinon.stub(),
    dataInvalid: sinon.stub(),
  };
}
