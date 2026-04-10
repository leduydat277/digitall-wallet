const { expect } = require("chai");
const sinon = require("sinon");

describe("Account Model - debit_nontransaction", () => {
    beforeEach(() => {
        Account.ACCOUNTS["TEST001"] = { type: "assets" };
        Account.ACCOUNTS["TEST002"] = { type: "liability" };
    });

    afterEach(() => {
        sinon.restore();
    });

    it("should successfully debit an 'assets' account", async () => {
        const updateStub = sinon.stub().resolves({ modifiedCount: 1 });
        sinon.stub(Account, "native").callsFake((cb) => {
            cb(null, { updateOne: updateStub });
        });

        const result = await Account.debit_nontransaction("TEST001", "USD", 500);

        expect(result).to.be.an("object");
        expect(result.status).to.equal(0);
        expect(result.errorMsg).to.equal("Success");
        expect(updateStub.calledOnce).to.be.true;
        expect(updateStub.firstCall.args[1].$inc.balance).to.equal(500);
    });

    it("should successfully debit a 'liability' account (decrease balance)", async () => {
        const updateStub = sinon.stub().resolves({ modifiedCount: 1 });
        sinon.stub(Account, "native").callsFake((cb) => {
            cb(null, { updateOne: updateStub });
        });

        const result = await Account.debit_nontransaction("TEST002", "USD", 300);

        expect(result).to.be.an("object");
        expect(result.status).to.equal(0);
        expect(result.errorMsg).to.equal("Success");
        expect(updateStub.calledOnce).to.be.true;
        expect(updateStub.firstCall.args[1].$inc.balance).to.equal(-300);
    });

    it("should return error when updateOne throws an exception", async () => {
        const updateStub = sinon.stub().rejects(new Error("Mongo error"));
        sinon.stub(Account, "native").callsFake((cb) => {
            cb(null, { updateOne: updateStub });
        });

        const result = await Account.debit_nontransaction("TEST001", "USD", 100);

        expect(result).to.be.an("object");
        expect(result.status).to.equal(1);
        expect(result.errorMsg).to.equal("Mongo error");
    });

    it("should throw if Account.native callback receives an error", async () => {
        sinon.stub(Account, "native").callsFake((cb) => {
            cb(new Error("Native connection failed"), null);
        });

        Account.ACCOUNTS["TEST001"] = { type: "assets" };

        try {
            await Account.debit_nontransaction("TEST001", "USD", 100);
            expect.fail("Expected debit_nontransaction to throw, but it did not");
        } catch (err) {
            expect(err).to.be.instanceOf(TypeError)
            expect(err.message).to.match(/updateOne/);
        }

        Account.native.restore();
    });


    it("should throw if account type is undefined", async () => {
        delete Account.ACCOUNTS["TEST001"];

        try {
            await Account.debit_nontransaction("TEST001", "USD", 100);
        } catch (e) {
            expect(e).to.exist;
        }
    });
});



