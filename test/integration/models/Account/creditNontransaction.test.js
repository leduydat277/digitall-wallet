const { expect } = require("chai");
const sinon = require("sinon");

describe("Account Model - credit_nontransaction", () => {
    afterEach(() => {
        sinon.restore();
    });

    it("should credit successfully when account type is 'assets'", async () => {
        Account.ACCOUNTS["TEST001"] = { type: "assets" };

        sinon.stub(Account, "native").callsFake((cb) => {
            cb(null, {
                updateOne: sinon.stub().resolves({ acknowledged: true })
            });
        });

        const result = await Account.credit_nontransaction("TEST001", "USD", 100);
        expect(result).to.deep.equal({ status: 0, errorMsg: "Success" });
    });

    it("should credit successfully when account type is 'income'", async () => {
        Account.ACCOUNTS["TEST002"] = { type: "income" };

        sinon.stub(Account, "native").callsFake((cb) => {
            cb(null, {
                updateOne: sinon.stub().resolves({ acknowledged: true })
            });
        });

        const result = await Account.credit_nontransaction("TEST002", "USD", 100);
        expect(result).to.deep.equal({ status: 0, errorMsg: "Success" });
    });

    it("should return error if updateOne throws", async () => {
        Account.ACCOUNTS["TEST003"] = { type: "income" };

        sinon.stub(Account, "native").callsFake((cb) => {
            cb(null, {
                updateOne: sinon.stub().rejects(new Error("DB update failed"))
            });
        });

        const result = await Account.credit_nontransaction("TEST003", "USD", 100);
        expect(result).to.deep.equal({ status: 1, errorMsg: "DB update failed" });
    });

    it("should throw if Account.native returns error", async () => {
        Account.ACCOUNTS["TEST004"] = { type: "income" };

        sinon.stub(Account, "native").callsFake((cb) => {
            cb(new Error("Native connection error"), null);
        });

        try {
            await Account.credit_nontransaction("TEST004", "USD", 100);
            expect.fail("Expected function to throw, but it did not.");
        } catch (err) {
            expect(err).to.be.instanceOf(TypeError);
            expect(err.message).to.match(/updateOne/);
        }
    });
})

