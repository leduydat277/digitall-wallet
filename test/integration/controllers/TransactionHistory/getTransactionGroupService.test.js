const sinon = require('sinon');
const { expect } = require('chai');
const moment = require('moment');
const { getTransactionGroupService } = require('../../../../api/controllers/TransHistoryController');

describe('TransHistoryController.getTransactionGroupService', () => {
    let req, res, sandbox;
    let mockCollection, mockDb;

    beforeEach(() => {
        sandbox = sinon.createSandbox();
        req = {
            body: {},
            info: {
                user: {
                    id: 'user123'
                },
                client: {
                    code: 'client123'
                }
            }
        };
        res = {
            invalidParams: sandbox.stub().returns(null),
            serverError: sandbox.stub().returns(null),
            ok: sandbox.stub().returns(null)
        };

        mockCollection = {
            aggregate: sandbox.stub().returnsThis(),
            toArray: sandbox.stub()
        };

        mockDb = {
            collection: sandbox.stub().returns(mockCollection)
        };

        global.Transaction = {
            getDatastore: () => ({
                manager: mockDb
            }),
            tableName: 'transaction'
        };

        global.constant = {
            STATUS: {
                NORMAL: 'normal',
                REFUND: 'refund'
            }
        };
    });

    afterEach(() => {
        sandbox.restore();
    });

    it('should return invalid params when typeTime is missing', async () => {
        await getTransactionGroupService(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should set correct date range for daily type', async () => {
        req.body.typeTime = 'daily';
        mockCollection.toArray.callsFake((callback) => callback(null, []));

        await getTransactionGroupService(req, res);

        const expectedStartDate = moment().startOf('day').format();
        const expectedEndDate = moment().endOf('day').format();

        expect(mockCollection.aggregate.args[0][0][0].$match.createdAt.$gte.toISOString())
            .to.equal(new Date(moment(expectedStartDate).startOf('day').format()).toISOString());
        expect(mockCollection.aggregate.args[0][0][0].$match.createdAt.$lte.toISOString())
            .to.equal(new Date(moment(expectedEndDate).endOf('day').format()).toISOString());
    });

    it('should set correct date range for quarterly type', async () => {
        req.body.typeTime = 'quarter';
        mockCollection.toArray.callsFake((callback) => callback(null, []));

        await getTransactionGroupService(req, res);

        const expectedStartDate = moment().startOf('quarter').format();
        const expectedEndDate = moment().endOf('quarter').format();

        expect(mockCollection.aggregate.args[0][0][0].$match.createdAt.$gte.toISOString())
            .to.equal(new Date(moment(expectedStartDate).startOf('day').format()).toISOString());
        expect(mockCollection.aggregate.args[0][0][0].$match.createdAt.$lte.toISOString())
            .to.equal(new Date(moment(expectedEndDate).endOf('day').format()).toISOString());
    });

    it('should set correct date range for weekly type', async () => {
        req.body.typeTime = 'weekly';
        mockCollection.toArray.callsFake((callback) => callback(null, []));

        await getTransactionGroupService(req, res);

        const expectedStartDate = moment().startOf('isoWeek').format();
        const expectedEndDate = moment().endOf('isoWeek').format();

        expect(mockCollection.aggregate.args[0][0][0].$match.createdAt.$gte.toISOString())
            .to.equal(new Date(moment(expectedStartDate).startOf('day').format()).toISOString());
        expect(mockCollection.aggregate.args[0][0][0].$match.createdAt.$lte.toISOString())
            .to.equal(new Date(moment(expectedEndDate).endOf('day').format()).toISOString());
    });

    it('should set correct date range for monthly type', async () => {
        req.body.typeTime = 'monthly';
        mockCollection.toArray.callsFake((callback) => callback(null, []));

        await getTransactionGroupService(req, res);

        const expectedStartDate = moment().startOf('month').format();
        const expectedEndDate = moment().endOf('month').format();

        expect(mockCollection.aggregate.args[0][0][0].$match.createdAt.$gte.toISOString())
            .to.equal(new Date(moment(expectedStartDate).startOf('day').format()).toISOString());
        expect(mockCollection.aggregate.args[0][0][0].$match.createdAt.$lte.toISOString())
            .to.equal(new Date(moment(expectedEndDate).endOf('day').format()).toISOString());
    });

    it('should set correct date range for annually type', async () => {
        req.body.typeTime = 'annually';
        mockCollection.toArray.callsFake((callback) => callback(null, []));

        await getTransactionGroupService(req, res);

        const expectedStartDate = moment().startOf('year').format();
        const expectedEndDate = moment().endOf('year').format();

        expect(mockCollection.aggregate.args[0][0][0].$match.createdAt.$gte.toISOString())
            .to.equal(new Date(moment(expectedStartDate).startOf('day').format()).toISOString());
        expect(mockCollection.aggregate.args[0][0][0].$match.createdAt.$lte.toISOString())
            .to.equal(new Date(moment(expectedEndDate).endOf('day').format()).toISOString());
    });

    it('should handle database error', async () => {
        req.body.typeTime = 'daily';
        mockCollection.toArray.callsFake((callback) => callback(new Error('Database error'), null));

        await getTransactionGroupService(req, res);
        expect(res.serverError.calledOnce).to.be.true;
    });

    it('should handle error in outer try-catch block', async () => {
        req.body.typeTime = 'daily';
        delete req.info;

        await getTransactionGroupService(req, res);
        expect(res.serverError.calledOnce).to.be.true;
    });

    it('should return correct aggregated data', async () => {
        req.body.typeTime = 'daily';
        const mockResults = [{
            _id: {
                name: 'Service 1',
                currency: 'USD',
                serviceId: 'service123'
            },
            amount: 1000,
            numTrans: 2
        }];

        mockCollection.toArray.callsFake((callback) => callback(null, mockResults));

        await getTransactionGroupService(req, res);

        expect(res.ok.calledOnce).to.be.true;
        expect(res.ok.args[0][0]).to.deep.equal({
            data: [{
                _id: {
                    name: 'Service 1',
                    currency: 'USD',
                    serviceId: 'service123'
                },
                amount: 1000,
                numTrans: 2,
                serviceId: 'service123',
                name: 'Service 1'
            }]
        });
    });

    it('should handle empty result set', async () => {
        req.body.typeTime = 'daily';
        mockCollection.toArray.callsFake((callback) => callback(null, []));

        await getTransactionGroupService(req, res);

        expect(res.ok.calledOnce).to.be.true;
        expect(res.ok.args[0][0]).to.deep.equal({ data: [] });
    });
});