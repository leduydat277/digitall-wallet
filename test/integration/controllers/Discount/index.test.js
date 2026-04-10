const chai = require("chai");
const expect = chai.expect;
const sinon = require("sinon");

const DiscountController = require("../../../../api/controllers/DiscountController");

describe('DiscountController - findDiscount (Real DB)', function () {
    let req, res, testDiscounts;

    beforeEach(async function () {
        res = createMockResponse();
        req = { body: { search: '', start: 0, number: 10 } };

        testDiscounts = await Discount.createEach([
            {
                code: 'DISC_1',
                name: 'Discount Test 1',
                currency: 'USD',
                tiers: [{ condition: 'A', type: 'standard', debit: {}, credit: {} }]
            },
            {
                code: 'DISC_2',
                name: 'Discount Test 2',
                currency: 'USD',
                tiers: [{ condition: 'B', type: 'standard', debit: {}, credit: {} }]
            }
        ]).fetch();
    });

    afterEach(async function () {
        if (Array.isArray(testDiscounts) && testDiscounts.length > 0) {
            for (const discount of testDiscounts) {
                if (discount?.id) {
                    const discountExists = await Discount.findOne({ id: discount.id });
                    if (discountExists) {
                        await Discount.destroy({ id: discount.id });
                    }
                }
            }
        }
    });

    it('should return a list of discounts', async function () {
        await DiscountController.findDiscount(req, res);
        expect(res.ok.calledOnce).to.be.true;

        const responseData = res.ok.getCall(0).args[0];
        expect(responseData).to.have.property('data');
        expect(responseData.data).to.be.an('array');
        expect(responseData.data.length).to.be.at.least(2);
    });

    it('should return discounts matching search query', async function () {
        req.body.search = 'Test 1'; 
        await DiscountController.findDiscount(req, res);

        const responseData = res.ok.getCall(0).args[0];
        expect(responseData.data.length).to.equal(1);
        expect(responseData.data[0].name).to.equal('Discount Test 1');
    });

    it('should handle server error', async function () {
        sinon.stub(Discount, 'getDatastore').throws(new Error('DB Error'));
        await DiscountController.findDiscount(req, res);

        expect(res.serverError.calledOnce).to.be.true;
        Discount.getDatastore.restore();
    });
});



describe('DiscountController - activateDiscount (Real DB)', function () {
    let req, res, testDiscount;

    beforeEach(async function () {
        res = createMockResponse();
        req = {
            body: { fid: null, code: null, note: 'Activated by admin' },
            info: { user: { id: 'admin123', name: 'Admin User', roles: ['admin'] } }
        };

        testDiscount = await Discount.create({
            code: 'DISC_123',
            name: 'Discount Test',
            currency: 'USD',
            tiers: [{ condition: 'A', type: 'standard', debit: {}, credit: {} }],
            status: 0 
        }).fetch();

        req.body.fid = testDiscount.id;
        req.body.code = testDiscount.code;
    });

    afterEach(async function () {
        if (testDiscount?.id) {
            const discountExists = await Discount.findOne({ id: testDiscount.id });
            if (discountExists) {
                await Discount.destroy({ id: testDiscount.id });
            }
        }
    });

    it('should activate discount successfully', async function () {
        await DiscountController.activateDiscount(req, res);

        expect(res.ok.calledOnce).to.be.true;

        let updatedDiscount = await Discount.findOne({ id: testDiscount.id });
        console.log(updatedDiscount);
        expect(updatedDiscount.status).to.equal(1);
        expect(updatedDiscount.note).to.equal('Activated by admin');
    });

    it('should return badRequest if fid or code is missing', async function () {
        req.body.fid = null; 
        await DiscountController.activateDiscount(req, res);
        expect(res.badRequest.calledOnce).to.be.true;

        req.body.fid = testDiscount.id;
        req.body.code = null;
        await DiscountController.activateDiscount(req, res);
        expect(res.badRequest.calledTwice).to.be.true;
    });

    it('should handle server error', async function () {
        sinon.stub(Discount, 'update').throws(new Error('DB Error'));

        await DiscountController.activateDiscount(req, res);
        expect(res.serverError.calledOnce).to.be.true;

        Discount.update.restore();
    });
});


describe('DiscountController - lockDiscount (Real DB)', function () {
    let req, res, testDiscount;

    beforeEach(async function () {
        res = createMockResponse();
        req = {
            body: { fid: null, code: null, note: 'Locked by admin' },
            info: { user: { id: 'admin123', name: 'Admin User', roles: ['admin'] } }
        };

        testDiscount = await Discount.create({
            code: 'DISC_123',
            name: 'Discount Test',
            currency: 'USD',
            tiers: [{ condition: 'A', type: 'standard', debit: {}, credit: {} }],
            status: 1 
        }).fetch();

        req.body.fid = testDiscount.id;
        req.body.code = testDiscount.code;
    });

    afterEach(async function () {
        if (testDiscount?.id) {
            const discountExists = await Discount.findOne({ id: testDiscount.id });
            if (discountExists) {
                await Discount.destroy({ id: testDiscount.id });
            }
        }
    });

    it('should lock discount successfully', async function () {
        await DiscountController.lockDiscount(req, res);

        expect(res.ok.calledOnce).to.be.true;

        let updatedDiscount = await Discount.findOne({ id: testDiscount.id });
        expect(updatedDiscount.status).to.equal(0);
        expect(updatedDiscount.lockedBy.id).to.equal('admin123');
        expect(updatedDiscount.note).to.equal('Locked by admin');
    });

    it('should return badRequest if fid or code is missing', async function () {
        req.body.fid = null; 
        await DiscountController.lockDiscount(req, res);
        expect(res.badRequest.calledOnce).to.be.true;

        req.body.fid = testDiscount.id;
        req.body.code = null;
        await DiscountController.lockDiscount(req, res);
        expect(res.badRequest.calledTwice).to.be.true;
    });

    it('should handle server error', async function () {
        sinon.stub(Discount, 'update').throws(new Error('DB Error'));

        await DiscountController.lockDiscount(req, res);
        expect(res.serverError.calledOnce).to.be.true;

        Discount.update.restore();
    });
});


describe('DiscountController - deleteDiscount (Real DB)', function () {
    let req, res, testDiscount;

    beforeEach(async function () {
        res = createMockResponse();
        req = {
            body: { fid: null },
            info: { user: { id: 'admin123', name: 'Admin User', roles: ['admin'] }, client: { code: 'CLIENT_001' } }
        };

        testDiscount = await Discount.create({
            code: 'DISC_123',
            name: 'Discount Test',
            currency: 'USD',
            tiers: [{ condition: 'A', type: 'standard', debit: {}, credit: {} }],
            status: constant.STATUS_INT.INACTIVE 
        }).fetch();

        req.body.fid = testDiscount.id;
    });

    afterEach(async function () {
        if (testDiscount?.id) {
            const discountExists = await Discount.findOne({ id: testDiscount.id });
            if (discountExists) {
                await Discount.destroy({ id: testDiscount.id });
            }
        }
    });

    it('should delete discount successfully', async function () {
        await DiscountController.deleteDiscount(req, res);

        expect(res.ok.calledOnce).to.be.true;

        let deletedDiscount = await Discount.findOne({ id: testDiscount.id });
        expect(deletedDiscount).to.be.undefined;
    });

    it('should return error if discount is active', async function () {
        await Discount.update({ id: testDiscount.id }, { status: constant.STATUS_INT.ACTIVE });

        await DiscountController.deleteDiscount(req, res);
        expect(res.error.calledOnce).to.be.true;
        expect(res.error.args[0][0].message).to.equal('Cannot delete this discount!');
    });

    it('should return badRequest if fid is missing', async function () {
        req.body.fid = null;
        await DiscountController.deleteDiscount(req, res);
        expect(res.badRequest.calledOnce).to.be.true;
    });

    it('should return notFound if discount does not exist', async function () {
        req.body.fid = 'non_existing_id';
        await DiscountController.deleteDiscount(req, res);
        expect(res.notFound.calledOnce).to.be.true;
    });

    it('should handle server error', async function () {
        sinon.stub(Discount, 'delete').throws(new Error('DB Error'));

        await DiscountController.deleteDiscount(req, res);
        expect(res.serverError.calledOnce).to.be.true;

        Discount.delete.restore();
    });
});

describe('DiscountController - updateDiscount ', function () {
    let req, res, testDiscount;

    beforeEach(async function () {
        res = createMockResponse();
        req = {
            body: {
                id: null, code: 'DISC_001', name: 'Updated Discount',
                glTarget: 'GL_123', currency: 'USD', desc: 'Updated description',
                tiers: [{ type: 'standard', condition: 'A', debit: { fixed: 10, percentage: 5 }, credit: { fixed: 10, percentage: 5 } }]
            },
            info: { user: { id: 'admin123', name: 'Admin User', roles: ['admin'] } }
        };

        testDiscount = await Discount.create({
            code: 'DISC_001',
            name: 'Old Discount',
            glTarget: 'GL_OLD',
            currency: 'USD',
            desc: 'Old description',
            tiers: [{ type: 'standard', condition: 'A', debit: { fixed: 5, percentage: 2 }, credit: { fixed: 5, percentage: 2 } }],
        }).fetch();

        req.body.id = testDiscount.id;
    });

    afterEach(async function () {
        if (testDiscount?.id) {
            const discountExists = await Discount.findOne({ id: testDiscount.id });
            if (discountExists) {
                await Discount.destroy({ id: testDiscount.id });
            }
        }
    });

    it('should update discount successfully', async function () {
        await DiscountController.updateDiscount(req, res);

        expect(res.ok.calledOnce).to.be.true;

        let updatedDiscount = await Discount.findOne({ id: testDiscount.id });
        expect(updatedDiscount.name).to.equal(req.body.name);
        expect(updatedDiscount.desc).to.equal(req.body.desc);
        expect(updatedDiscount.glTarget).to.equal(req.body.glTarget);
    });

    it('should return invalidParams if required fields are missing', async function () {
        req.body.name = null;
        await DiscountController.updateDiscount(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return invalidParams for incorrect tiers structure', async function () {
        req.body.tiers = [{ type: 'standard', condition: 'A', debit: {}, credit: {} }];
        await DiscountController.updateDiscount(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return notFound if discount does not exist', async function () {
        req.body ={id: 'non_existing_id'};
        await DiscountController.updateDiscount(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should handle server error', async function () {
        sinon.stub(Discount, 'update').throws(new Error('DB Error'));

        await DiscountController.updateDiscount(req, res);
        expect(res.serverError.calledOnce).to.be.true;

        Discount.update.restore();
    });
});


describe('DiscountController - createDiscount', function () {
    let req, res, createCodeStub, testDiscount;

    beforeEach(async function () {
        res = createMockResponse();
        req = {
            body: {
                name: 'New Discount',
                glTarget: 'GL_123',
                currency: 'USD',
                desc: 'New discount description',
                tiers: [{ type: 'standard', condition: 'A', debit: { fixed: 10, percentage: 5 }, credit: { fixed: 10, percentage: 5 } }]
            },
            info: { user: { id: 'admin123', name: 'Admin User', roles: ['admin'] } }
        };

        createCodeStub = sinon.stub(common, 'createCode').resolves('DISC_002');
    });

    afterEach(async function () {
        if (testDiscount?.id) {
            const discountExists = await Discount.findOne({ id: testDiscount.id });
            if (discountExists) {
                await Discount.destroy({ id: testDiscount.id });
            }
        }
        createCodeStub.restore();
    });

    it('should create discount successfully', async function () {
        await DiscountController.createDiscount(req, res);

        expect(res.ok.calledOnce).to.be.true;

        testDiscount = await Discount.findOne({ code: 'DISC_002' });
        expect(testDiscount).to.exist;
        expect(testDiscount.name).to.equal(req.body.name);
        expect(testDiscount.glTarget).to.equal(req.body.glTarget);
    });

    it('should return invalidParams if required fields are missing', async function () {
        req.body.name = null;
        await DiscountController.createDiscount(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should return invalidParams for incorrect tiers structure', async function () {
        req.body.tiers = [{ type: 'standard', condition: 'A', debit: {}, credit: {} }];
        await DiscountController.createDiscount(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should handle server error', async function () {
        sinon.stub(Discount, 'create').throws(new Error('DB Error'));

        await DiscountController.createDiscount(req, res);
        expect(res.serverError.calledOnce).to.be.true;

        Discount.create.restore();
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
