const { assert } = require('chai');
const moment = require('moment');
const WFRequestController = require('../../../../api/controllers/WFRequestController');

describe('WFRequestController.resendOTP', () => {
    let mockReq, mockRes;

    beforeEach(() => {
        mockReq = {
            body: {
                requestId: 'test-request-id',
                type: constant.WORKFLOW.CHECKER
            },
            info: {
                user: {
                    id: 'test-user-id'
                },
                client: {
                    code: 'test-client'
                },
                deviceId: 'test-device-id'
            },
            ipSource: '127.0.0.1',
            url: '/api/wf-request/resend-otp'
        };

        mockRes = {
            invalidParams: () => ({ status: 400, body: 'Invalid parameters' }),
            error: (err) => ({ status: 400, error: err }),
            serverError: () => ({ status: 500, error: 'Server error' }),
            ok: (data) => ({ status: 200, body: data })
        };

        this.originalWFRequest = global.WFRequest;
        this.originalWFFlowConfig = global.WFFlowConfig;
    });

    afterEach(() => {
        global.WFRequest = this.originalWFRequest;
        global.WFFlowConfig = this.originalWFFlowConfig;
    });

    it('should return invalid params when requestId is missing', async () => {
        delete mockReq.body.requestId;
        const response = await WFRequestController.resendOTP(mockReq, mockRes);
        assert.equal(response.status, 400);
    });

    it('should return invalid params when type is invalid', async () => {
        mockReq.body.type = 'INVALID_TYPE';
        const response = await WFRequestController.resendOTP(mockReq, mockRes);
        assert.equal(response.status, 400);
    });

    it('should return invalid params when request not found', async () => {
        global.WFRequest = {
            findOne: () => null
        };
        const response = await WFRequestController.resendOTP(mockReq, mockRes);
        assert.equal(response.status, 400);
    });

    it('should return invalid params for CHECKER with wrong status', async () => {
        global.WFRequest = {
            findOne: () => ({
                id: 'test-request-id',
                status: constant.STATUS.INIT, // Wrong status for CHECKER
                checker: {
                    id: 'test-user-id',
                    client: 'test-client'
                },
                expiredAt: moment().add(1, 'hour').toDate()
            })
        };
        const response = await WFRequestController.resendOTP(mockReq, mockRes);
        assert.equal(response.status, 400);
    });

    it('should return invalid params for CHECKER with mismatched checker id', async () => {
        global.WFRequest = {
            findOne: () => ({
                id: 'test-request-id',
                status: constant.STATUS.PENDING,
                checker: {
                    id: 'different-user-id', // Different checker ID
                    client: 'test-client'
                },
                expiredAt: moment().add(1, 'hour').toDate()
            })
        };
        const response = await WFRequestController.resendOTP(mockReq, mockRes);
        assert.equal(response.status, 400);
    });

    it('should return invalid params for MAKER with wrong status', async () => {
        mockReq.body.type = constant.WORKFLOW.MAKER;
        global.WFRequest = {
            findOne: () => ({
                id: 'test-request-id',
                status: constant.STATUS.REJECTED, // Status not in [INIT, PENDING]
                maker: {
                    id: 'test-user-id',
                    client: 'test-client'
                },
                expiredAt: moment().add(1, 'hour').toDate()
            })
        };
        const response = await WFRequestController.resendOTP(mockReq, mockRes);
        assert.equal(response.status, 400);
    });

    it('should return invalid params for MAKER with mismatched maker id', async () => {
        mockReq.body.type = constant.WORKFLOW.MAKER;
        global.WFRequest = {
            findOne: () => ({
                id: 'test-request-id',
                status: constant.STATUS.INIT,
                maker: {
                    id: 'different-user-id', // Different maker ID
                    client: 'test-client'
                },
                expiredAt: moment().add(1, 'hour').toDate()
            })
        };
        const response = await WFRequestController.resendOTP(mockReq, mockRes);
        assert.equal(response.status, 400);
    });

    it('should return error when request is expired', async () => {
        global.WFRequest = {
            findOne: () => ({
                id: 'test-request-id',
                status: constant.STATUS.PENDING,
                checker: {
                    id: 'test-user-id',
                    client: 'test-client'
                },
                expiredAt: moment().subtract(1, 'hour').toDate()
            })
        };
        const response = await WFRequestController.resendOTP(mockReq, mockRes);
        assert.equal(response.status, 400);
    });

    it('should successfully resend OTP for CHECKER type', async () => {
        global.WFRequest = {
            findOne: () => ({
                id: 'test-request-id',
                status: constant.STATUS.PENDING,
                checker: {
                    id: 'test-user-id',
                    client: 'test-client'
                },
                expiredAt: moment().add(1, 'hour').toDate(),
                flowId: 'test-flow-id'
            })
        };

        global.WFFlowConfig = {
            findOne: () => ({
                id: 'test-flow-config'
            }),
            createOTP: () => ({
                errorCode: 0,
                otp: {
                    expired: moment().add(5, 'minutes').toDate()
                }
            })
        };

        const response = await WFRequestController.resendOTP(mockReq, mockRes);
        assert.equal(response.status, 200);
        assert.property(response.body.data, 'requestId');
        assert.property(response.body.data, 'expiredAt');
    });

    it('should successfully resend OTP for MAKER type', async () => {
        mockReq.body.type = constant.WORKFLOW.MAKER;

        global.WFRequest = {
            findOne: () => ({
                id: 'test-request-id',
                status: constant.STATUS.INIT,
                maker: {
                    id: 'test-user-id',
                    client: 'test-client'
                },
                expiredAt: moment().add(1, 'hour').toDate(),
                flowId: 'test-flow-id'
            })
        };

        global.WFFlowConfig = {
            findOne: () => ({
                id: 'test-flow-config'
            }),
            createOTP: () => ({
                errorCode: 0,
                otp: {
                    expired: moment().add(5, 'minutes').toDate()
                }
            })
        };

        const response = await WFRequestController.resendOTP(mockReq, mockRes);
        assert.equal(response.status, 200);
        assert.property(response.body.data, 'requestId');
        assert.property(response.body.data, 'expiredAt');
    });

    it('should handle OTP creation error', async () => {
        global.WFRequest = {
            findOne: () => ({
                id: 'test-request-id',
                status: constant.STATUS.PENDING,
                checker: {
                    id: 'test-user-id',
                    client: 'test-client'
                },
                expiredAt: moment().add(1, 'hour').toDate(),
                flowId: 'test-flow-id'
            })
        };

        global.WFFlowConfig = {
            findOne: () => ({
                id: 'test-flow-config'
            }),
            createOTP: () => ({
                errorCode: 1,
                errorMsg: 'Failed to create OTP'
            })
        };

        const response = await WFRequestController.resendOTP(mockReq, mockRes);
        assert.equal(response.status, 400);
        assert.property(response.error, 'message');
    });
});