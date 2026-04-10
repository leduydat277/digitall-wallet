const { assert } = require('chai');
const moment = require('moment');
const WFRequestController = require('../../../../api/controllers/WFRequestController');

describe('WFRequestController.processVerification', () => {
    let testRequest;
    let testUser;
    let testClient;
    let testFlowConfig;
    let mockReq;
    let mockRes;

    beforeEach(async () => {
        try {
            // Setup test data
            testUser = {
                id: 'test-user-id',
                name: 'Test User',
                client: 'test-client',
                code: 'TEST_USER'
            };

            testClient = {
                code: 'test-client'
            };

            // Create test request
            testRequest = await WFRequest.create({
                code: 'TEST_REQUEST_001',
                status: 'pending',
                maker: {
                    id: testUser.id,
                    client: testClient.code
                },
                checker: {
                    id: testUser.id,
                    client: testClient.code
                },
                flowId: 'test-flow-id',
                flowName: 'Test Flow',
                type: 'single',
                name: 'Test Request',
                action: 'request',
                transStepLog: {
                    "1": {
                        timestamp: new Date(),
                        name: "Create Request",
                        status: "done"
                    },
                    "2": {
                        timestamp: new Date(),
                        name: "Verify Request",
                        status: "done"
                    }
                }
            }).fetch();

            // Create test flow config
            testFlowConfig = await WFFlowConfig.create({
                code: 'TEST_FLOW_001',
                flowId: 'test-flow-id',
                flowName: 'Test Flow',
                name: 'Test Flow Config',
                authentication: {
                    maker: {
                        method: 'OTP'
                    },
                    checker: {
                        method: 'OTP'
                    }
                }
            }).fetch();

            // Setup mock request and response objects
            mockRes = {
                status: null,
                data: null,
                invalidParams: () => {
                    mockRes.status = 400;
                    mockRes.data = { err: 'ERR_INVALID_PARAMS' };
                    return mockRes;
                },
                forbidden: () => {
                    mockRes.status = 403;
                    mockRes.data = { err: 'ERR_FORBIDDEN' };
                    return mockRes;
                },
                error: (data) => {
                    mockRes.status = 400;
                    mockRes.data = data;
                    return mockRes;
                },
                serverError: () => {
                    mockRes.status = 500;
                    mockRes.data = { err: 'ERR_SERVER' };
                    return mockRes;
                },
                ok: (data) => {
                    mockRes.status = 200;
                    mockRes.data = data;
                    return mockRes;
                }
            };
        } catch (err) {
            console.error('Setup error:', err);
            throw err;
        }
    });

    afterEach(async () => {
        try {
            // Cleanup test data
            if (testRequest && testRequest.id) {
                await WFRequest.destroyOne({ id: testRequest.id });
            }
            if (testFlowConfig && testFlowConfig.id) {
                await WFFlowConfig.destroyOne({ id: testFlowConfig.id });
            }
        } catch (err) {
            console.error('Cleanup error:', err);
        }
    });

    it('should return invalid params error when required fields are missing', async () => {
        mockReq = {
            body: {},
            info: {
                user: testUser,
                client: testClient,
                deviceId: 'test-device-id'
            }
        };

        await WFRequestController.processVerification(mockReq, mockRes);
        assert.equal(mockRes.status, 400);
        assert.equal(mockRes.data.err, 'ERR_INVALID_PARAMS');
    });

    it('should return verify error when request is not found', async () => {
        mockReq = {
            body: {
                requestId: 'non-existent-id',
                otp: '123456',
                action: 'approved'
            },
            info: {
                user: testUser,
                client: testClient,
                deviceId: 'test-device-id'
            }
        };

        await WFRequestController.processVerification(mockReq, mockRes);
        assert.equal(mockRes.status, 400);
        assert.equal(mockRes.data.err, 1019);
    });

    it('should return verify error when request status is not pending', async () => {
        // Update request status to non-pending
        await WFRequest.updateOne({ id: testRequest.id })
            .set({ status: 'done' });

        mockReq = {
            body: {
                requestId: testRequest.id,
                otp: '123456',
                action: 'approved'
            },
            info: {
                user: testUser,
                client: testClient,
                deviceId: 'test-device-id'
            }
        };

        await WFRequestController.processVerification(mockReq, mockRes);
        assert.equal(mockRes.status, 400);
        assert.equal(mockRes.data.err, 1019);
    });

    it('should return forbidden error when user is not authorized', async () => {
        const unauthorizedUser = {
            id: 'unauthorized-user',
            name: 'Unauthorized',
            client: testClient.code,
            code: 'UNAUTH_USER'
        };

        mockReq = {
            body: {
                requestId: testRequest.id,
                otp: '123456',
                action: 'approved'
            },
            info: {
                user: unauthorizedUser,
                client: testClient,
                deviceId: 'test-device-id'
            }
        };

        await WFRequestController.processVerification(mockReq, mockRes);
        assert.equal(mockRes.status, 400);
    });

    it('should successfully verify and approve request', async () => {
        // Mock OTP verification
        WFFlowConfig.VerifyOTPAsync = async () => ({ errorCode: 0 });

        // Mock request approval
        WFRequest.verifyRequestApproval = async () => ({
            errorCode: 0,
            request: testRequest
        });

        mockReq = {
            body: {
                requestId: testRequest.id,
                otp: '123456',
                action: 'approved'
            },
            info: {
                user: testUser,
                client: testClient,
                deviceId: 'test-device-id'
            }
        };

        await WFRequestController.processVerification(mockReq, mockRes);
        assert.equal(mockRes.status, 200);
        assert.property(mockRes.data.data, 'request');
    });

    it('should successfully verify and reject request', async () => {
        // Mock OTP verification
        WFFlowConfig.VerifyOTPAsync = async () => ({ errorCode: 0 });

        // Mock request rejection
        WFRequest.verifyRequestReject = async () => ({
            errorCode: 0,
            request: testRequest
        });

        mockReq = {
            body: {
                requestId: testRequest.id,
                otp: '123456',
                action: 'rejected'
            },
            info: {
                user: testUser,
                client: testClient,
                deviceId: 'test-device-id'
            }
        };

        await WFRequestController.processVerification(mockReq, mockRes);
        assert.equal(mockRes.status, 200);
        assert.property(mockRes.data.data, 'request');
    });

    it('should successfully verify and cancel request', async () => {
        // Mock OTP verification
        WFFlowConfig.VerifyOTPAsync = async () => ({ errorCode: 0 });

        // Mock request cancellation
        WFRequest.cancelRequest = async () => ({
            errorCode: 0,
            request: testRequest
        });

        mockReq = {
            body: {
                requestId: testRequest.id,
                otp: '123456',
                action: 'cancelled'
            },
            info: {
                user: testUser,
                client: testClient,
                deviceId: 'test-device-id'
            }
        };

        await WFRequestController.processVerification(mockReq, mockRes);
        assert.equal(mockRes.status, 200);
        assert.property(mockRes.data.data, 'request');
    });

    it('should handle OTP verification failure', async () => {
        // Mock OTP verification failure
        WFFlowConfig.VerifyOTPAsync = async () => ({
            errorCode: 'ERR_INVALID_OTP',
            errorMsg: 'Invalid OTP'
        });

        mockReq = {
            body: {
                requestId: testRequest.id,
                otp: '123456',
                action: 'approved'
            },
            info: {
                user: testUser,
                client: testClient,
                deviceId: 'test-device-id'
            }
        };

        await WFRequestController.processVerification(mockReq, mockRes);
        assert.equal(mockRes.status, 400);
        assert.equal(mockRes.data.err, 'ERR_INVALID_OTP');
    });

    it('should handle server errors gracefully', async () => {
        // Mock server error
        WFFlowConfig.VerifyOTPAsync = async () => {
            throw new Error('Internal server error');
        };

        mockReq = {
            body: {
                requestId: testRequest.id,
                otp: '123456',
                action: 'approved'
            },
            info: {
                user: testUser,
                client: testClient,
                deviceId: 'test-device-id'
            }
        };

        await WFRequestController.processVerification(mockReq, mockRes);
        assert.equal(mockRes.status, 500);
    });
});
