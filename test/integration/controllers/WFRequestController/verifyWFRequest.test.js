const assert = require('assert');
const sinon = require('sinon');
const WFRequestController = require('../../../../api/controllers/WFRequestController');

describe('WFRequestController.verifyWFRequest', () => {
    let req, res, sandbox;

    beforeEach(() => {
        sandbox = sinon.createSandbox();
        req = {
            body: {
                requestId: 'test-request-id',
                otp: '123456'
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

    it('should return invalid params when requestId or otp is missing', async () => {
        // Test missing requestId
        req.body.requestId = null;
        await WFRequestController.verifyWFRequest(req, res);
        assert(res.invalidParams.calledOnce);

        // Test missing otp
        req.body.requestId = 'test-request-id';
        req.body.otp = null;
        await WFRequestController.verifyWFRequest(req, res);
        assert(res.invalidParams.calledTwice);
    });

    it('should return error when request not found', async () => {
        sandbox.stub(WFRequest, 'findOne').resolves(null);

        await WFRequestController.verifyWFRequest(req, res);

        assert(res.error.calledOnce);
        assert(res.error.calledWith(respCode.get(res, respCode.ERR_VERIFY)));
    });

    it('should return error when request status is not INIT', async () => {
        sandbox.stub(WFRequest, 'findOne').resolves({
            id: 'test-request-id',
            status: constant.STATUS.PENDING,
            maker: {
                id: 'test-user-id'
            }
        });

        await WFRequestController.verifyWFRequest(req, res);

        assert(res.error.calledOnce);
        assert(res.error.calledWith(respCode.get(res, respCode.ERR_VERIFY)));
    });

    it('should return error when maker id does not match', async () => {
        sandbox.stub(WFRequest, 'findOne').resolves({
            id: 'test-request-id',
            status: constant.STATUS.INIT,
            maker: {
                id: 'different-user-id'
            }
        });

        await WFRequestController.verifyWFRequest(req, res);

        assert(res.error.calledOnce);
        assert(res.error.calledWith(respCode.get(res, respCode.ERR_VERIFY)));
    });

    it('should verify OTP and create request successfully', async () => {
        const mockRequest = {
            id: 'test-request-id',
            status: constant.STATUS.INIT,
            maker: {
                id: 'test-user-id'
            },
            code: 'test-code',
            flowId: 'test-flow-id'
        };

        sandbox.stub(WFRequest, 'findOne').resolves(mockRequest);
        sandbox.stub(WFFlowConfig, 'findOne').resolves({
            flowId: 'test-flow-id'
        });
        sandbox.stub(OTP, 'VerifyOTPAsync').resolves({ errorCode: 0 });
        sandbox.stub(WFRequest, 'createRequest').resolves(true);
        sandbox.stub(WFFlowConfig, 'pushNotification').resolves();

        await WFRequestController.verifyWFRequest(req, res);

        sinon.assert.calledWith(OTP.VerifyOTPAsync, {
            client: req.info.client.code,
            transRefId: mockRequest.id,
            user: req.info.user,
            otp: req.body.otp,
            url: req.url,
            deviceId: req.info.deviceId,
            ip: req.ipSource
        });

        sinon.assert.calledWith(WFRequest.createRequest, {
            user: req.info.user,
            client: req.info.client.code,
            action: 'request',
            request: mockRequest,
            flowConfig: { flowId: 'test-flow-id' }
        });

        assert(res.ok.calledOnce);
        assert(res.ok.calledWith({
            data: {
                requestId: mockRequest.id,
                requestCode: mockRequest.code
            }
        }));
    });

    it('should handle OTP verification error', async () => {
        const mockRequest = {
            id: 'test-request-id',
            status: constant.STATUS.INIT,
            maker: {
                id: 'test-user-id'
            }
        };

        sandbox.stub(WFRequest, 'findOne').resolves(mockRequest);
        sandbox.stub(WFFlowConfig, 'findOne').resolves({
            flowId: 'test-flow-id'
        });
        sandbox.stub(OTP, 'VerifyOTPAsync').resolves({
            errorCode: 1,
            errorMsg: 'Invalid OTP'
        });

        await WFRequestController.verifyWFRequest(req, res);

        assert(res.error.calledOnce);
        assert(res.error.calledWith({
            err: 1,
            message: 'Invalid OTP'
        }));
    });

    it('should handle server error', async () => {
        sandbox.stub(WFRequest, 'findOne').throws(new Error('Database error'));

        await WFRequestController.verifyWFRequest(req, res);

        assert(res.serverError.calledOnce);
    });

    it('should handle createRequest error', async () => {
        const mockRequest = {
            id: 'test-request-id',
            status: constant.STATUS.INIT,
            maker: {
                id: 'test-user-id'
            }
        };

        sandbox.stub(WFRequest, 'findOne').resolves(mockRequest);
        sandbox.stub(WFFlowConfig, 'findOne').resolves({
            flowId: 'test-flow-id'
        });
        sandbox.stub(OTP, 'VerifyOTPAsync').resolves({ errorCode: 0 });
        sandbox.stub(WFRequest, 'createRequest').resolves(null);

        await WFRequestController.verifyWFRequest(req, res);

        assert(res.error.calledOnce);
        assert(res.error.calledWith(respCode.get(res, respCode.ERR_CREATE_REQUEST)));
    });

    it('should handle flowConfig not found', async () => {
        const mockRequest = {
            id: 'test-request-id',
            status: constant.STATUS.INIT,
            maker: {
                id: 'test-user-id'
            },
            flowId: 'test-flow-id'
        };

        sandbox.stub(WFRequest, 'findOne').resolves(mockRequest);
        sandbox.stub(WFFlowConfig, 'findOne').resolves(null);

        await WFRequestController.verifyWFRequest(req, res);

        assert(res.error.calledOnce);
    });

    it('should handle OTP verification with network error', async () => {
        const mockRequest = {
            id: 'test-request-id',
            status: constant.STATUS.INIT,
            maker: {
                id: 'test-user-id'
            },
            flowId: 'test-flow-id'
        };

        sandbox.stub(WFRequest, 'findOne').resolves(mockRequest);
        sandbox.stub(WFFlowConfig, 'findOne').resolves({
            flowId: 'test-flow-id'
        });
        sandbox.stub(OTP, 'VerifyOTPAsync').resolves({
            err: 'NETWORK_ERROR',
            message: 'Network error occurred'
        });

        await WFRequestController.verifyWFRequest(req, res);

        assert(res.error.calledOnce);
        assert(res.error.calledWith({
            err: 'NETWORK_ERROR',
            message: 'Network error occurred'
        }));
    });

    it('should verify request with all required fields', async () => {
        const mockRequest = {
            id: 'test-request-id',
            status: constant.STATUS.INIT,
            maker: {
                id: 'test-user-id'
            },
            flowId: 'test-flow-id',
            code: 'test-code'
        };

        const mockFlowConfig = {
            flowId: 'test-flow-id',
            someConfig: 'test-config'
        };

        sandbox.stub(WFRequest, 'findOne').resolves(mockRequest);
        sandbox.stub(WFFlowConfig, 'findOne').resolves(mockFlowConfig);
        sandbox.stub(OTP, 'VerifyOTPAsync').resolves({ errorCode: 0 });
        sandbox.stub(WFRequest, 'createRequest').resolves(true);
        sandbox.stub(WFFlowConfig, 'pushNotification').resolves();

        await WFRequestController.verifyWFRequest(req, res);

        // Verify OTP parameters
        sinon.assert.calledWith(OTP.VerifyOTPAsync, {
            client: req.info.client.code,
            transRefId: mockRequest.id,
            user: req.info.user,
            otp: req.body.otp,
            url: req.url,
            deviceId: req.info.deviceId,
            ip: req.ipSource
        });

        // Verify createRequest parameters
        sinon.assert.calledWith(WFRequest.createRequest, {
            user: req.info.user,
            client: req.info.client.code,
            action: 'request',
            request: mockRequest,
            flowConfig: mockFlowConfig
        });

        // Verify pushNotification is called
        assert(WFFlowConfig.pushNotification.calledOnce);
        assert(WFFlowConfig.pushNotification.calledWith(sinon.match.object));

        // Verify response
        assert(res.ok.calledOnce);
        assert(res.ok.calledWith({
            data: {
                requestId: mockRequest.id,
                requestCode: mockRequest.code
            }
        }));
    });

    it('should handle error when pushNotification fails', async () => {
        const mockRequest = {
            id: 'test-request-id',
            status: constant.STATUS.INIT,
            maker: {
                id: 'test-user-id'
            },
            flowId: 'test-flow-id',
            code: 'test-code'
        };

        sandbox.stub(WFRequest, 'findOne').resolves(mockRequest);
        sandbox.stub(WFFlowConfig, 'findOne').resolves({
            flowId: 'test-flow-id'
        });
        sandbox.stub(OTP, 'VerifyOTPAsync').resolves({ errorCode: 0 });
        sandbox.stub(WFRequest, 'createRequest').resolves(true);
        const pushNotificationStub = sandbox.stub(WFFlowConfig, 'pushNotification');
        pushNotificationStub.throws(new Error('Notification error'));

        await WFRequestController.verifyWFRequest(req, res);

        // Should return server error when pushNotification fails
        assert(res.serverError.calledOnce);
    });

    it('should handle error logging when server error occurs', async () => {
        const logStub = sandbox.stub(log, 'logFile');
        sandbox.stub(WFRequest, 'findOne').throws(new Error('Unexpected error'));

        await WFRequestController.verifyWFRequest(req, res);

        assert(logStub.calledOnce);
        assert(logStub.calledWith('WFRequestController', 'verifyWFRequest', sinon.match.string));
        assert(res.serverError.calledOnce);
    });
});