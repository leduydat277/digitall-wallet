const chai = require("chai");
const expect = chai.expect;
const sinon = require("sinon");

const TaxController = require("../../../../api/controllers/TaxController");

describe('TaxController - findTaxs (Real DB)', function () {
    let req, res, testTax1, testTax2;

    beforeEach(async function () {
        res = createMockResponse();
        req = { body: { search: '', start: 0, number: 10 } };

        testTax1 = await Tax.create({ code: 'TAX001', name: 'VAT 10%', currency: 'USD', tiers: [], createdBy: { id: 'admin' } }).fetch();
        testTax2 = await Tax.create({ code: 'TAX002', name: 'Service Tax', currency: 'USD', tiers: [], createdBy: { id: 'admin' } }).fetch();
    });

    afterEach(async function () {
        const taxIds = [testTax1?.id, testTax2?.id];

        for (const id of taxIds) {
            if (id) {
                const exists = await Tax.findOne({ id });
                if (exists) {
                    await Tax.destroy({ id });
                }
            }
        }

    });

    it('should return all tax records when no search term is provided', async function () {
        await TaxController.findTaxs(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const result = res.ok.firstCall.args[0];

        expect(result.data.length).to.be.greaterThan(1);
        expect(result.total).to.be.greaterThan(1);
    });

    it('should filter tax records by name', async function () {
        req.body.search = 'VAT';
        await TaxController.findTaxs(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const result = res.ok.firstCall.args[0];

        expect(result.data.length).to.equal(1);
        expect(result.data[0].name).to.equal('VAT 10%');
    });

    it('should filter tax records by code', async function () {
        req.body.search = 'TAX002';
        await TaxController.findTaxs(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const result = res.ok.firstCall.args[0];

        expect(result.data.length).to.equal(1);
        expect(result.data[0].code).to.equal('TAX002');
    });

    it('should return paginated results', async function () {
        req.body.start = 1;
        req.body.number = 1;
        await TaxController.findTaxs(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const result = res.ok.firstCall.args[0];

        expect(result.data.length).to.equal(1);
        expect(result.total).to.be.greaterThan(1);
    });

    it('should return empty array if no match is found', async function () {
        req.body.search = 'UNKNOWN';
        await TaxController.findTaxs(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const result = res.ok.firstCall.args[0];

        expect(result.data).to.be.an('array').that.is.empty;
        expect(result.total).to.equal(0);
    });

    it('should handle server errors gracefully', async function () {
        sinon.stub(Tax, 'getDatastore').throws(new Error('DB Error'));

        await TaxController.findTaxs(req, res);
        expect(res.serverError.calledOnce).to.be.true;

        Tax.getDatastore.restore();
    });
});



describe('TaxController - activateTax (Real DB)', function () {
    let req, res, testTax;

    beforeEach(async function () {
        res = createMockResponse();
        req = {
            body: { fid: '', note: 'Activate test tax' },
            info: { user: { id: 'admin1', name: 'Admin', roles: ['admin'] } },
            headers: {},
            id: 'req123',
            ip: '127.0.0.1',
            ipSource: '127.0.0.1',
            connection: { remoteAddress: '127.0.0.1' }
        };

        testTax = await Tax.create({ code: 'TAX003', name: 'GST', currency: 'USD', tiers: [], createdBy: { id: 'admin' } }).fetch();
    });

    afterEach(async function () {
        if (testTax?.id) {
            const exists = await Tax.findOne({ id: testTax.id });
            if (exists) {
                await Tax.destroy({ id: testTax.id });
            }
        }

        sinon.restore();
    });

    it('should return invalidParams if fid is missing', async function () {
        req.body.fid = null;
        await TaxController.activateTax(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return notFound if tax ID does not exist', async function () {
        req.body.fid = 'nonexistent-id';
        await TaxController.activateTax(req, res);
        expect(res.notFound.calledOnce).to.be.true;
    });

    it('should activate the tax successfully', async function () {
        req.body.fid = testTax.id;

        const pubsubSpy = sinon.spy(pubsub, 'publish');

        await TaxController.activateTax(req, res);

        expect(res.ok.calledOnce).to.be.true;

        const updatedTax = await Tax.findOne({ id: testTax.id });
        expect(updatedTax.status).to.equal(constant.STATUS_INT.ACTIVE);

        expect(pubsubSpy.calledOnce).to.be.true;
        expect(pubsubSpy.calledWith('TAX_ACTIVATED')).to.be.true;
    });

    it('should handle server errors gracefully', async function () {
        sinon.stub(Tax, 'findOne').throws(new Error('DB Error'));

        req.body.fid = testTax.id;
        await TaxController.activateTax(req, res);

        expect(res.serverError.calledOnce).to.be.true;
    });
});


describe('TaxController - lockTax (Real DB)', function () {
    let req, res, testTax;

    beforeEach(async function () {
        res = createMockResponse();
        req = {
            body: { fid: '', note: 'Lock test tax' },
            info: { user: { id: 'admin1', name: 'Admin', roles: ['admin'] } },
            headers: {},
            id: 'req123',
            ip: '127.0.0.1',
            ipSource: '127.0.0.1',
            connection: { remoteAddress: '127.0.0.1' }
        };

        testTax = await Tax.create({ code: 'TAX004', name: 'VAT', currency: 'USD', tiers: [], createdBy: { id: 'admin' } }).fetch();
    });

    afterEach(async function () {
        if (testTax?.id) {
            const exists = await Tax.findOne({ id: testTax.id });
            if (exists) {
                await Tax.destroy({ id: testTax.id });
            }
        }

        sinon.restore();
    });

    it('should return invalidParams if fid is missing', async function () {
        req.body.fid = null;
        await TaxController.lockTax(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return notFound if tax ID does not exist', async function () {
        req.body.fid = 'nonexistent-id';
        await TaxController.lockTax(req, res);
        expect(res.notFound.calledOnce).to.be.true;
    });

    it('should lock the tax successfully', async function () {
        req.body.fid = testTax.id;

        const pubsubSpy = sinon.spy(pubsub, 'publish');

        await TaxController.lockTax(req, res);

        expect(res.ok.calledOnce).to.be.true;

        const updatedTax = await Tax.findOne({ id: testTax.id });
        expect(updatedTax.status).to.equal(constant.STATUS_INT.INACTIVE);

        expect(pubsubSpy.calledOnce).to.be.true;
        expect(pubsubSpy.calledWith('TAX_LOCKED')).to.be.true;
    });

    it('should handle server errors gracefully', async function () {
        sinon.stub(Tax, 'findOne').throws(new Error('DB Error'));

        req.body.fid = testTax.id;
        await TaxController.lockTax(req, res);

        expect(res.serverError.calledOnce).to.be.true;
    });
});


describe('TaxController - deleteTax (Real DB)', function () {
    let req, res, testTax;

    beforeEach(async function () {
        res = createMockResponse();
        req = {
            body: { fid: '' },
            info: { user: { id: 'admin1', name: 'Admin', roles: ['admin'] }, client: { code: 'client1' } },
            headers: {},
            id: 'req123',
            ip: '127.0.0.1',
            ipSource: '127.0.0.1',
            connection: { remoteAddress: '127.0.0.1' }
        };

        testTax = await Tax.create({
            code: 'TAX004', name: 'VAT', currency: 'USD', tiers: [],
            createdBy: { id: 'admin' }, status: 0
        }).fetch();
    });

    afterEach(async function () {
        if (testTax?.id) {
            const exists = await Tax.findOne({ id: testTax.id });
            if (exists) {
                await Tax.destroy({ id: testTax.id });
            }
        }

        sinon.restore();
    });

    it('should return invalidParams if fid is missing', async function () {
        req.body.fid = null;
        await TaxController.deleteTax(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return notFound if tax ID does not exist', async function () {
        req.body.fid = 'nonexistent-id';
        await TaxController.deleteTax(req, res);
        expect(res.notFound.calledOnce).to.be.true;
    });

    it('should return error if tax is active (status = 1)', async function () {
        await Tax.update({ id: testTax.id }, { status: 1 });

        req.body.fid = testTax.id;
        await TaxController.deleteTax(req, res);

        expect(res.error.calledOnce).to.be.true;
        expect(res.error.calledWith({ message: 'Cannot delete this tax.' })).to.be.true;
    });

    it('should delete the tax successfully', async function () {
        req.body.fid = testTax.id;

        const pubsubSpy = sinon.spy(pubsub, 'publish');

        await TaxController.deleteTax(req, res);

        expect(res.ok.calledOnce).to.be.true;

        const deletedTax = await Tax.findOne({ id: testTax.id });
        expect(deletedTax).to.be.undefined;

        expect(pubsubSpy.calledOnce).to.be.true;
        expect(pubsubSpy.calledWith('TAX_DELETED')).to.be.true;
    });

    it('should handle server errors gracefully', async function () {
        sinon.stub(Tax, 'findOne').throws(new Error('DB Error'));

        req.body.fid = testTax.id;
        await TaxController.deleteTax(req, res);

        expect(res.serverError.calledOnce).to.be.true;
    });
});



describe('TaxController - updateTax (Real DB)', function () {
    let req, res, testTax;

    beforeEach(async function () {
        res = createMockResponse();
        req = {
            body: { id: '', name: '', glTarget: '', currency: '', tiers: [] },
            info: { user: { id: 'admin1', name: 'Admin', roles: ['admin'] }, client: { code: 'client1' } },
            headers: {},
            id: 'req123',
            ip: '127.0.0.1',
            ipSource: '127.0.0.1',
            connection: { remoteAddress: '127.0.0.1' }
        };

        testTax = await Tax.create({
            code: 'TAX005', name: 'Service Tax', currency: 'USD', tiers: [],
            createdBy: { id: 'admin' }, status: 0
        }).fetch();
    });

    afterEach(async function () {
        if (testTax?.id) {
            const exists = await Tax.findOne({ id: testTax.id });
            if (exists) {
                await Tax.destroy({ id: testTax.id });
            }
        }

        sinon.restore();
    });

    it('should return badRequest if missing required parameters', async function () {
        req.body = { id: testTax.id, name: '', glTarget: '', currency: '', tiers: [] };
        await TaxController.updateTax(req, res);
        expect(res.badRequest.calledOnce).to.be.true;
    });

    it('should return badRequest if tiers array is empty', async function () {
        req.body = { id: testTax.id, name: 'New Name', glTarget: 'GL123', currency: 'USD', tiers: [] };
        await TaxController.updateTax(req, res);
        expect(res.badRequest.calledOnce).to.be.true;
    });

    it('should return badRequest if a tier is missing required fields', async function () {
        req.body = {
            id: testTax.id,
            name: 'New Name',
            glTarget: 'GL123',
            currency: 'USD',
            tiers: [{ type: 'STANDARD', condition: '>=100', debit: {}, credit: {} }]
        };
        await TaxController.updateTax(req, res);
        expect(res.badRequest.calledOnce).to.be.true;
    });

    it('should update the tax successfully', async function () {
        req.body = {
            id: testTax.id,
            name: 'Updated Tax',
            glTarget: 'GL456',
            currency: 'EUR',
            tiers: [{
                type: 'standard',
                condition: '>=100',
                debit: { fixed: 10, max: 100 },
                credit: { fixed: 5, max: 50 }
            }]
        };

        const pubsubSpy = sinon.spy(pubsub, 'publish');

        await TaxController.updateTax(req, res);

        expect(res.ok.calledOnce).to.be.true;

        const updatedTax = await Tax.findOne({ id: testTax.id });
        expect(updatedTax.name).to.equal('Updated Tax');
        expect(updatedTax.currency).to.equal('EUR');

        expect(pubsubSpy.calledOnce).to.be.true;
        expect(pubsubSpy.calledWith('TAX_UPDATED')).to.be.true;
    });

    it('should handle server errors gracefully', async function () {
        sinon.stub(Tax, 'update').throws(new Error('DB Error'));

        req.body = { id: testTax.id, name: 'Updated Tax', glTarget: 'GL456', currency: 'EUR', tiers: [] };
        await TaxController.updateTax(req, res);

        expect(res.badRequest.calledOnce).to.be.true;
    });
});



describe('TaxController - createTax (Real DB)', function () {
    let req, res, createCodeStub;

    beforeEach(function () {
        res = createMockResponse();
        req = {
            body: { name: '', glTarget: '', currency: '', tiers: [] },
            info: { user: { id: 'admin1', name: 'Admin', roles: ['admin'] }, client: { code: 'client1' } },
            headers: {},
            id: 'req123',
            ip: '127.0.0.1',
            ipSource: '127.0.0.1',
            connection: { remoteAddress: '127.0.0.1' }
        };

        createCodeStub = sinon.stub(common, 'createCode').resolves('TAX001');
    });

    afterEach(async function () {
        const exists = await Tax.findOne({ code: 'TAX001' });
        if (exists) {
            await Tax.destroy({ code: 'TAX001' });
        }
        sinon.restore();
    });

    it('should return invalidParams if missing required parameters', async function () {
        req.body = { name: '', glTarget: '', currency: '', tiers: [] };
        await TaxController.createTax(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return invalidParams if tiers array is empty', async function () {
        req.body = { name: 'Service Tax', glTarget: 'GL001', currency: 'USD', tiers: [] };
        await TaxController.createTax(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return invalidParams if a tier is missing required fields', async function () {
        req.body = {
            name: 'Service Tax',
            glTarget: 'GL001',
            currency: 'USD',
            tiers: [{ type: 'STANDARD', condition: '>=100', debit: {}, credit: {} }]
        };
        await TaxController.createTax(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should create a new tax successfully', async function () {
        req.body = {
            name: 'Service Tax',
            glTarget: 'GL001',
            currency: 'USD',
            tiers: [{
                type: 'standard',
                condition: '>=100',
                debit: { fixed: 10, max: 100 },
                credit: { fixed: 5, max: 50 }
            }]
        };

        const pubsubSpy = sinon.spy(pubsub, 'publish');

        await TaxController.createTax(req, res);

        expect(res.ok.calledOnce).to.be.true;

        const createdTax = await Tax.findOne({ code: 'TAX001' });
        expect(createdTax).to.not.be.null;
        expect(createdTax.name).to.equal('Service Tax');

        expect(pubsubSpy.calledOnce).to.be.true;
        expect(pubsubSpy.calledWith('TAX_CREATED')).to.be.true;
    });

    it('should handle server errors gracefully', async function () {
        sinon.stub(Tax, 'create').throws(new Error('DB Error'));

        req.body = { name: 'Service Tax', glTarget: 'GL001', currency: 'USD', tiers: [] };
        await TaxController.createTax(req, res);

        expect(res.badRequest.calledOnce).to.be.true;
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
