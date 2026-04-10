const sinon = require('sinon');
const { expect } = require('chai');
const moment = require('moment');
const { getHistoryTransactionAdmin } = require('../../../../api/controllers/TransHistoryController');
const { ObjectId } = require('mongodb');

describe('TransHistoryController.getHistoryTransactionAdmin', () => {
    let req, res, sandbox;
    let mockCollection;

    beforeEach(() => {
        sandbox = sinon.createSandbox();

        req = {
            body: {}
        };

        res = {
            ok: sandbox.stub(),
            serverError: sandbox.stub()
        };

        // Create mock data
        const mockData = [{
            _id: new ObjectId(),
            code: 'TRANS123',
            status: 'SUCCESS',
            service: 'SERVICE1',
            sender: { phone: '0123456789' },
            createdAt: new Date(),
            processedBy: { client: 'WEB' }
        }];

        // Setup collection mock with chained methods
        mockCollection = {
            find: sandbox.stub().returns({
                sort: sandbox.stub().returns({
                    skip: sandbox.stub().returns({
                        limit: sandbox.stub().returns({
                            toArray: sandbox.stub().resolves(mockData)
                        })
                    })
                })
            }),
            countDocuments: sandbox.stub().resolves(1)
        };

        // Mock Transaction model
        global.Transaction = {
            getDatastore: () => ({
                manager: {
                    collection: () => mockCollection
                }
            }),
            tableName: 'transaction'
        };

    });

    afterEach(() => {
        sandbox.restore();
    });


    it('should filter by date range', async () => {
        const fromDate = '2024-03-20';
        const toDate = '2024-03-21';
        req.body = { fromDate, toDate };

        await getHistoryTransactionAdmin(req, res);

        const findOptions = mockCollection.find.firstCall.args[0];
        expect(findOptions.createdAt.$gte).to.be.instanceOf(Date);
        expect(findOptions.createdAt.$lte).to.be.instanceOf(Date);
    });

    it('should filter by status and codeStatus', async () => {
        req.body = {
            status: 'SUCCESS',
            codeStatus: 'CODE_1'
        };

        await getHistoryTransactionAdmin(req, res);

        const findOptions = mockCollection.find.firstCall.args[0];
        expect(findOptions.status).to.equal('SUCCESS');
        expect(findOptions.codeStatus).to.equal('CODE_1');
    });

    it('should filter by phone number across multiple fields', async () => {
        req.body = {
            phone: '0123456789'
        };

        await getHistoryTransactionAdmin(req, res);

        const findOptions = mockCollection.find.firstCall.args[0];
        expect(findOptions.$or).to.be.an('array');
        expect(findOptions.$or).to.have.lengthOf(4);
    });

    it('should filter by reference code and ID', async () => {
        req.body = {
            refCode: 'REF123',
            refId: 'ID456'
        };

        await getHistoryTransactionAdmin(req, res);

        const findOptions = mockCollection.find.firstCall.args[0];
        expect(findOptions.code.$regex).to.exist;
        expect(findOptions.transRefId.$regex).to.exist;
    });

    it('should handle server error', async () => {
        mockCollection.find.throws(new Error('Database error'));

        await getHistoryTransactionAdmin(req, res);

        expect(res.serverError.calledOnce).to.be.true;
        expect(res.serverError.firstCall.args[0].message).to.equal('Database error');
    });
});