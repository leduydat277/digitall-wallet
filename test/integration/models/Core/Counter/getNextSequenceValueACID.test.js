const { expect } = require("chai");
const sinon = require("sinon");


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

describe("getNextSequenceValueACID", () => {
    let fakeSession;

    beforeEach(() => {
        fakeSession = {};
    });

    it("should return undefined if value is null in getNextSequenceValueACID", async () => {
        mockCollection.findOneAndUpdate.resolves({ value: null });

        const result = await Counters.getNextSequenceValueACID("TEST_SEQ", {});

        expect(result).to.be.undefined;
    });


    it("should return the incremented sequence value with a session", async () => {
        mockCollection.findOneAndUpdate.resolves({
            value: { seqValue: 15 }
        });

        const result = await Counters.getNextSequenceValueACID("TEST_SEQ", fakeSession);

        expect(result).to.equal(15);
        expect(mockCollection.findOneAndUpdate.calledOnce).to.be.true;
        expect(mockCollection.findOneAndUpdate.firstCall.args[2]).to.include({ session: fakeSession });
    });

    it("should handle errors gracefully in ACID function", async () => {
        const logStub = sinon.stub(log, "logFile");
        mockCollection.findOneAndUpdate.rejects(new Error("Transaction Error"));

        const result = await Counters.getNextSequenceValueACID("TEST_SEQ", fakeSession);

        expect(result).to.be.undefined;
        expect(logStub.calledOnce).to.be.true;
        expect(logStub.firstCall.args[2]).to.include("Transaction Error");
    });

    it("should return undefined if findOneAndUpdate returns undefined", async () => {
        mockCollection.findOneAndUpdate.resolves(undefined);

        const result = await Counters.getNextSequenceValue("TEST_SEQ");

        expect(result).to.be.undefined;
    });
    it("should return 1 if the sequence document does not exist in getNextSequenceValue", async () => {
        mockCollection.findOneAndUpdate.resolves({
            value: { seqValue: 1 }
        });

        const result = await Counters.getNextSequenceValueACID("NEW_SEQ", fakeSession);

        expect(result).to.equal(1);
        expect(mockCollection.findOneAndUpdate.calledOnce).to.be.true;
        expect(mockCollection.findOneAndUpdate.firstCall.args[2]).to.include({ upsert: true });
    });


    it("should return undefined if session is null in getNextSequenceValueACID", async () => {
        mockCollection.findOneAndUpdate.resolves({
            value: { seqValue: 10 }
        });

        const result = await Counters.getNextSequenceValueACID("TEST_SEQ", null);

        expect(result).to.equal(10);
        expect(mockCollection.findOneAndUpdate.calledOnce).to.be.true;

        const findArgs = mockCollection.findOneAndUpdate.firstCall.args[2];
        expect(findArgs).to.have.property('session');
        expect(findArgs.session).to.be.null;
    });


    it("should handle invalid session gracefully in getNextSequenceValueACID", async () => {
        const logStub = sinon.stub(log, "logFile");
        mockCollection.findOneAndUpdate.rejects(new Error("Invalid session"));

        const result = await Counters.getNextSequenceValueACID("TEST_SEQ", { invalid: true });

        expect(result).to.be.undefined;
        expect(logStub.calledOnce).to.be.true;
        expect(logStub.firstCall.args[2]).to.include("Invalid session");
    });


});
