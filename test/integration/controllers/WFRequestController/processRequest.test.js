const assert = require('assert');
const sinon = require('sinon');
const WFRequestController = require('../../../../api/controllers/WFRequestController');

describe('WFRequestController.processRequest', () => {
    let req, res, sandbox;

    beforeEach(() => {
        sandbox = sinon.createSandbox();
        req = {
            body: {
                requestId: 'test-request-id',
                pin: '123456',
                action: constant.STATUS.APPROVED,
                comment: 'test comment'
            },
            info: {
                user: {
                    id: 'test-user-id',
                    client: 'test-client'
                },
                client: {
                    code: 'test-client'
                },
                deviceId: 'test-device-id'
            },
            url: 'test-url',
            ipSource: '127.0.0.1'
        };
        res = {
            invalidParams: sandbox.stub().returns({ error: 'Invalid params' }),
            error: sandbox.stub().returns({ error: 'Error' }),
            ok: sandbox.stub().returns({ success: true }),
            forbidden: sandbox.stub().returns({ error: 'Forbidden' }),
            serverError: sandbox.stub().returns({ error: 'Server error' })
        };
    });

    afterEach(() => {
        sandbox.restore();
    });

    it('should return invalid params when requestId or action is missing', async () => {
        // Test missing requestId
        req.body.requestId = null;
        await WFRequestController.processRequest(req, res);
        assert(res.invalidParams.calledOnce);

        // Test missing action
        req.body.requestId = 'test-request-id';
        req.body.action = null;
        await WFRequestController.processRequest(req, res);
        assert(res.invalidParams.calledTwice);
    });

    it('should return error when request not found', async () => {
        sandbox.stub(WFRequest, 'findOne').resolves(null);

        await WFRequestController.processRequest(req, res);

        assert(res.error.calledOnce);
        assert(res.error.calledWith(respCode.get(res, respCode.ERR_VERIFY)));
    });

    it('should return error when action is invalid', async () => {
        const mockRequest = {
            id: 'test-request-id',
            status: constant.STATUS.PENDING,
            checker: {
                id: 'test-user-id',
                client: 'test-client'
            }
        };

        sandbox.stub(WFRequest, 'findOne').resolves(mockRequest);
        req.body.action = 'INVALID_ACTION';

        await WFRequestController.processRequest(req, res);

        assert(res.error.calledOnce);
        assert(res.error.calledWith(respCode.get(res, respCode.ERR_VERIFY)));
    });

    it('should return error when request status is not PENDING for non-CANCELLED action', async () => {
        const mockRequest = {
            id: 'test-request-id',
            status: constant.STATUS.DONE,
            checker: {
                id: 'test-user-id',
                client: 'test-client'
            }
        };

        sandbox.stub(WFRequest, 'findOne').resolves(mockRequest);
        req.body.action = constant.STATUS.APPROVED;

        await WFRequestController.processRequest(req, res);

        assert(res.error.calledOnce);
        assert(res.error.calledWith(respCode.get(res, respCode.ERR_VERIFY)));
    });

    it('should return forbidden when checker tries to approve/reject but is not the assigned checker', async () => {
        const mockRequest = {
            id: 'test-request-id',
            status: constant.STATUS.PENDING,
            checker: {
                id: 'different-checker-id',
                client: 'test-client'
            }
        };

        sandbox.stub(WFRequest, 'findOne').resolves(mockRequest);
        req.body.action = constant.STATUS.APPROVED;

        await WFRequestController.processRequest(req, res);

        assert(res.forbidden.calledOnce);
    });

    it('should return forbidden when maker tries to cancel but is not the request maker', async () => {
        const mockRequest = {
            id: 'test-request-id',
            status: constant.STATUS.PENDING,
            maker: {
                id: 'different-maker-id',
                client: 'test-client'
            }
        };

        sandbox.stub(WFRequest, 'findOne').resolves(mockRequest);
        req.body.action = constant.STATUS.CANCELLED;

        await WFRequestController.processRequest(req, res);

        assert(res.forbidden.calledOnce);
    });

    it('should handle OTP creation for 2FA/OTP authentication', async () => {
        const mockRequest = {
            id: 'test-request-id',
            status: constant.STATUS.PENDING,
            checker: {
                id: 'test-user-id',
                client: 'test-client'
            },
            flowId: 'test-flow-id',
            transStepLog: {}
        };

        const mockFlowConfig = {
            flowId: 'test-flow-id',
            authentication: {
                checker: {
                    method: constant.METHOD.OTP
                }
            }
        };

        sandbox.stub(WFRequest, 'findOne').resolves(mockRequest);
        sandbox.stub(WFFlowConfig, 'findOne').resolves(mockFlowConfig);
        sandbox.stub(WFFlowConfig, 'createOTP').resolves({
            otp: {
                expired: new Date()
            }
        });
        sandbox.stub(WFRequest, 'updateOne').returns({
            set: sandbox.stub().resolves({
                id: 'test-request-id',
                transStepLog: {
                    '3': {
                        timestamp: new Date(),
                        name: 'Approval',
                        status: constant.STATUS.DONE
                    }
                }
            })
        });

        await WFRequestController.processRequest(req, res);

        assert(WFFlowConfig.createOTP.calledOnce);
        assert(res.ok.calledOnce);
        assert(res.ok.firstCall.args[0].data.method === constant.METHOD.OTP);
    });

    it('should process request by action when no authentication required', async () => {
        const mockRequest = {
            id: 'test-request-id',
            status: constant.STATUS.PENDING,
            checker: {
                id: 'test-user-id',
                client: 'test-client'
            },
            flowId: 'test-flow-id'
        };

        const mockFlowConfig = {
            flowId: 'test-flow-id'
        };

        const mockResult = {
            request: mockRequest,
            errorCode: 0
        };

        sandbox.stub(WFRequest, 'findOne').resolves(mockRequest);
        sandbox.stub(WFFlowConfig, 'findOne').resolves(mockFlowConfig);
        sandbox.stub(WFRequest, 'processByAction').resolves(mockResult);

        await WFRequestController.processRequest(req, res);

        assert(WFRequest.processByAction.calledOnce);
        assert(res.ok.calledOnce);
        assert(res.ok.firstCall.args[0].data === mockResult);
    });

    it('should handle error from processByAction', async () => {
        const mockRequest = {
            id: 'test-request-id',
            status: constant.STATUS.PENDING,
            checker: {
                id: 'test-user-id',
                client: 'test-client'
            },
            flowId: 'test-flow-id'
        };

        const mockFlowConfig = {
            flowId: 'test-flow-id'
        };

        sandbox.stub(WFRequest, 'findOne').resolves(mockRequest);
        sandbox.stub(WFFlowConfig, 'findOne').resolves(mockFlowConfig);
        sandbox.stub(WFRequest, 'processByAction').resolves({
            errorCode: 1,
            errorMsg: 'Process error'
        });

        await WFRequestController.processRequest(req, res);

        assert(WFRequest.processByAction.calledOnce);
        assert(res.error.calledOnce);
        assert(res.error.firstCall.args[0].err === 1);
        assert(res.error.firstCall.args[0].message === 'Process error');
    });

    it('should handle server error', async () => {
        const logStub = sandbox.stub(log, 'logFile');
        sandbox.stub(WFRequest, 'findOne').throws(new Error('Database error'));

        await WFRequestController.processRequest(req, res);

        assert(logStub.calledOnce);
        assert(logStub.calledWith('WFRequestController', 'verifyWFRequest', sinon.match.string));
        assert(res.serverError.calledOnce);
    });
});
