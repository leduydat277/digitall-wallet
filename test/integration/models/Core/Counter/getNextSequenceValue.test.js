const { expect } = require("chai");
const sinon = require("sinon");

describe("getNextSequenceValue", () => {
    let mockCollection, mockDb, mockDatastore;

    beforeEach(() => {
        mockCollection = {
            findOneAndUpdate: sinon.stub()
        };
        mockDb = {
            collection: sinon.stub().returns(mockCollection)
        };
        mockDatastore = {
            manager: mockDb
        };

        sinon.stub(Counters, "getDatastore").returns(mockDatastore);
    });

    afterEach(() => {
        sinon.restore();
    });

    it("should return the incremented sequence value", async () => {
        mockCollection.findOneAndUpdate.resolves({
            value: { seqValue: 10 }
        });

        const result = await Counters.getNextSequenceValue("TEST_SEQ");

        expect(result).to.equal(10);
        expect(mockCollection.findOneAndUpdate.calledOnce).to.be.true;
        expect(mockCollection.findOneAndUpdate.firstCall.args[0]).to.deep.equal({ client: "TEST_SEQ" });
        expect(mockCollection.findOneAndUpdate.firstCall.args[1]).to.deep.equal({ $inc: { seqValue: 1 } });
        expect(mockCollection.findOneAndUpdate.firstCall.args[2]).to.include({ returnDocument: "after", upsert: true });
    });
    it("should return undefined if value is null in getNextSequenceValue", async () => {
        mockCollection.findOneAndUpdate.resolves({ value: null });

        const result = await Counters.getNextSequenceValue("TEST_SEQ");

        expect(result).to.be.undefined;
    });


    it("should create a new sequence if not existing", async () => {
        mockCollection.findOneAndUpdate.resolves({
            value: { seqValue: 1 }
        });

        const result = await Counters.getNextSequenceValue("NEW_SEQ");

        expect(result).to.equal(1);
        expect(mockCollection.findOneAndUpdate.calledOnce).to.be.true;
        expect(mockCollection.findOneAndUpdate.firstCall.args[2]).to.include({ upsert: true });
    });

    it("should handle errors gracefully", async () => {
        const logStub = sinon.stub(log, "logFile");
        mockCollection.findOneAndUpdate.rejects(new Error("DB error"));

        const result = await Counters.getNextSequenceValue("TEST_SEQ");

        expect(result).to.be.undefined;
        expect(logStub.calledOnce).to.be.true;
        expect(logStub.firstCall.args[2]).to.include("DB error");
    });

    it("should return undefined if findOneAndUpdate returns undefined", async () => {
        mockCollection.findOneAndUpdate.resolves(undefined);

        const result = await Counters.getNextSequenceValue("TEST_SEQ");

        expect(result).to.be.undefined;
    });

    it("should handle errors gracefully when findOneAndUpdate throws an error", async () => {
        const logStub = sinon.stub(log, "logFile");
        mockCollection.findOneAndUpdate.throws(new Error("DB error"));

        const result = await Counters.getNextSequenceValue("TEST_SEQ");

        expect(result).to.be.undefined;
        expect(logStub.calledOnce).to.be.true;
        expect(logStub.firstCall.args[2]).to.include("DB error");
    });

    it("should return 1 if the sequence document does not exist", async () => {
        mockCollection.findOneAndUpdate.resolves({
            value: { seqValue: 1 }
        });

        const result = await Counters.getNextSequenceValue("NEW_SEQ");

        expect(result).to.equal(1);
        expect(mockCollection.findOneAndUpdate.calledOnce).to.be.true;
        expect(mockCollection.findOneAndUpdate.firstCall.args[0]).to.deep.equal({ client: "NEW_SEQ" });
        expect(mockCollection.findOneAndUpdate.firstCall.args[1]).to.deep.equal({ $inc: { seqValue: 1 } });
        expect(mockCollection.findOneAndUpdate.firstCall.args[2]).to.include({ returnDocument: "after", upsert: true });
    });

    it("should return undefined if findOneAndUpdate returns undefined", async () => {
        mockCollection.findOneAndUpdate.resolves(undefined);

        const result = await Counters.getNextSequenceValue("TEST_SEQ");

        expect(result).to.be.undefined;
    });
});
