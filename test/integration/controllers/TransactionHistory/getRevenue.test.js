const sinon = require('sinon');
const { expect } = require('chai');
const moment = require('moment');
const { getRevenue } = require('../../../../api/controllers/TransHistoryController');

describe('TransHistoryController.getRevenue', () => {
    let req, res, sandbox;
    let mockTransaction, mockService, mockPocket;
    let originalObjects = {};

    beforeEach(() => {
        sandbox = sinon.createSandbox();

        // Backup original global objects
        originalObjects.Transaction = global.Transaction;
        originalObjects.Service = global.Service;
        originalObjects.Pocket = global.Pocket;
        originalObjects.data = global.data;

        req = {
            body: {},
            info: {
                user: {
                    id: 'user123',
                    reportTrans: {}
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

        const serviceId = 'service1';
        mockService = {
            cache: {
                'PAY_MERCHANT': {
                    id: serviceId,
                    name: 'Pay Merchant',
                    code: 'PAY_MERCHANT'
                }
            },
            id: {
                PAY_MERCHANT: 'PAY_MERCHANT'
            }
        };

        mockTransaction = {
            find: sandbox.stub().returns({
                meta: () => Promise.resolve([])
            })
        };

        mockPocket = {
            find: sandbox.stub().resolves([
                {
                    id: 'pocket1',
                    user: 'user123',
                    client: 'client123'
                }
            ])
        };

        global.Transaction = mockTransaction;
        global.Service = mockService;
        global.Pocket = mockPocket;
    });

    afterEach(() => {
        sandbox.restore();

        // Restore original global objects
        global.Transaction = originalObjects.Transaction;
        global.Service = originalObjects.Service;
        global.Pocket = originalObjects.Pocket;
        global.data = originalObjects.data;
    });

    it('should return invalid params when typeTime is missing', async () => {
        await getRevenue(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should handle searchDate type correctly', async () => {
        req.body = {
            startDate: '2024-01-01',
            endDate: '2024-01-31',
            typeTime: 'searchDate'
        };

        const mockTransactions = [
            {
                service: mockService.cache.PAY_MERCHANT.id,
                amount: 100
            },
            {
                service: mockService.cache.PAY_MERCHANT.id,
                amount: 200
            }
        ];

        mockTransaction.find.returns({
            meta: () => Promise.resolve(mockTransactions)
        });

        await getRevenue(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.getCall(0).args[0];
        expect(response.data.amount).to.equal(300);
        expect(response.data.numTrs).to.equal(2);
    });

    it('should return invalid params when startDate is missing for searchDate', async () => {
        req.body = {
            endDate: '2024-01-31',
            typeTime: 'searchDate'
        };

        await getRevenue(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should handle daily type correctly', async () => {
        req.body = {
            typeTime: 'daily'
        };

        // Setup mock data
        const pocketId = 'pocket1';
        const serviceId = mockService.cache.PAY_MERCHANT.id;
        req.info.user.reportTrans = {
            [pocketId]: {
                [serviceId]: {
                    daily: {
                        amount: 1000,
                        numTrs: 2
                    }
                }
            }
        };

        // Mock data variable
        global.data = {
            name: mockService.cache.PAY_MERCHANT.name,
            id: serviceId
        };

        await getRevenue(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.getCall(0).args[0];
        expect(response.data.amount).to.equal(1000);
        expect(response.data.numTrs).to.equal(2);
    });

    it('should handle monthly type correctly', async () => {
        req.body = {
            typeTime: 'monthly'
        };

        // Setup mock data
        const pocketId = 'pocket1';
        const serviceId = mockService.cache.PAY_MERCHANT.id;
        req.info.user.reportTrans = {
            [pocketId]: {
                [serviceId]: {
                    monthly: {
                        amount: 5000,
                        numTrs: 10
                    }
                }
            }
        };

        // Mock data variable
        global.data = {
            name: mockService.cache.PAY_MERCHANT.name,
            id: serviceId
        };

        await getRevenue(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.getCall(0).args[0];
        expect(response.data.amount).to.equal(5000);
        expect(response.data.numTrs).to.equal(10);
    });

    it('should return invalid params for invalid typeTime', async () => {
        req.body = {
            typeTime: 'invalid'
        };

        await getRevenue(req, res);
        expect(res.invalidParams.calledOnce).to.be.true;
    });

    it('should handle database error', async () => {
        req.body = {
            typeTime: 'daily'
        };

        mockPocket.find.rejects(new Error('Database error'));

        await getRevenue(req, res);
        expect(res.serverError.calledOnce).to.be.true;
    });

    it('should handle empty transaction results', async () => {
        req.body = {
            startDate: '2024-01-01',
            endDate: '2024-01-31',
            typeTime: 'searchDate'
        };

        mockTransaction.find.returns({
            meta: () => Promise.resolve([])
        });

        await getRevenue(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.getCall(0).args[0];
        expect(response.data.amount).to.equal(0);
        expect(response.data.numTrs).to.equal(0);
    });
});