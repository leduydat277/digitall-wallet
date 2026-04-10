const sinon = require('sinon');
const { expect } = require('chai');
const { detailRequest } = require('../../../../api/controllers/WFRequestController');
const moment = require('moment');

describe('WFRequestController.detailRequest', () => {
    let req, res, sandbox;
    let WFRequestStub;
    let WFFlowConfigStub;
    let logStub;
    let respCodeStub;
    let originalObjects = {};

    beforeEach(() => {
        sandbox = sinon.createSandbox();

        // Store original global objects
        originalObjects.WFRequest = global.WFRequest;
        originalObjects.WFFlowConfig = global.WFFlowConfig;
        originalObjects.respCode = global.respCode;
        originalObjects.log = global.log;
        originalObjects.Config = global.Config;

        // Mock request object
        req = {
            body: {
                requestId: 'request123'
            }
        };

        // Mock response object
        res = {
            ok: sandbox.stub().returnsThis(),
            error: sandbox.stub().returnsThis(),
            serverError: sandbox.stub().returnsThis(),
            invalidParams: sandbox.stub().returnsThis()
        };

        // Setup WFRequest stub
        WFRequestStub = {
            findOne: sandbox.stub()
        };

        // Setup WFFlowConfig stub
        WFFlowConfigStub = {
            findOne: sandbox.stub().returns({
                select: sandbox.stub()
            })
        };

        // Setup respCode stub
        respCodeStub = {
            get: sandbox.stub().returns({ code: 400, message: 'Invalid request' }),
            ERR_REQUEST_INVALID: 'ERR_REQUEST_INVALID'
        };

        // Setup log stub
        logStub = {
            logFile: sandbox.stub()
        };

        // Set global objects
        global.WFRequest = WFRequestStub;
        global.WFFlowConfig = WFFlowConfigStub;
        global.respCode = respCodeStub;
        global.log = logStub;
        global.Config = {
            data: {
                AMAZONE_S3: {
                    subConfigs: {
                        LINK_STATIC: {
                            value: 'https://example.com'
                        }
                    }
                }
            }
        };
    });

    afterEach(() => {
        sandbox.restore();

        // Restore original global objects
        global.WFRequest = originalObjects.WFRequest;
        global.WFFlowConfig = originalObjects.WFFlowConfig;
        global.respCode = originalObjects.respCode;
        global.log = originalObjects.log;
        global.Config = originalObjects.Config;
    });

    describe('Parameter validation', () => {
        it('should return invalidParams if requestId is missing', async () => {
            delete req.body.requestId;
            await detailRequest(req, res);
            expect(res.invalidParams.calledOnce).to.be.true;
        });
    });

    describe('Request not found', () => {
        it('should return error if request is not found', async () => {
            WFRequestStub.findOne.resolves(null);
            await detailRequest(req, res);
            expect(res.error.calledOnce).to.be.true;
            expect(respCodeStub.get.calledWith(res, respCodeStub.ERR_REQUEST_INVALID)).to.be.true;
        });
    });

    describe('Successful request details', () => {
        it('should return request details with OTP method', async () => {
            const mockRequest = {
                id: 'request123',
                flowId: 'flow123',
                status: 'pending'
            };

            const mockFlowConfig = {
                authentication: {
                    maker: {
                        method: 'OTP'
                    }
                }
            };

            WFRequestStub.findOne.resolves(mockRequest);
            WFFlowConfigStub.findOne.returns({
                select: sandbox.stub().resolves(mockFlowConfig)
            });

            await detailRequest(req, res);

            expect(res.ok.calledOnce).to.be.true;
            const responseData = res.ok.firstCall.args[0];
            expect(responseData).to.deep.equal({
                data: mockRequest,
                method: 'OTP',
                linkStatic: global.Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value
            });
        });

        it('should return request details without authentication method', async () => {
            const mockRequest = {
                id: 'request123',
                flowId: 'flow123',
                status: 'pending'
            };

            WFRequestStub.findOne.resolves(mockRequest);
            WFFlowConfigStub.findOne.returns({
                select: sandbox.stub().resolves(null)
            });

            await detailRequest(req, res);

            expect(res.ok.calledOnce).to.be.true;
            const responseData = res.ok.firstCall.args[0];
            expect(responseData).to.deep.equal({
                data: mockRequest,
                method: "",
                linkStatic: global.Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value
            });
        });

        it('should return request details with null flowConfig', async () => {
            const mockRequest = {
                id: 'request123',
                flowId: 'flow123',
                status: 'pending'
            };

            WFRequestStub.findOne.resolves(mockRequest);
            WFFlowConfigStub.findOne.returns({
                select: sandbox.stub().resolves({})
            });

            await detailRequest(req, res);

            expect(res.ok.calledOnce).to.be.true;
            const responseData = res.ok.firstCall.args[0];
            expect(responseData).to.deep.equal({
                data: mockRequest,
                method: "",
                linkStatic: global.Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value
            });
        });
    });

    describe('Error handling', () => {
        it('should handle database errors', async () => {
            const error = new Error('Database error');
            WFRequestStub.findOne.rejects(error);

            await detailRequest(req, res);

            expect(res.serverError.calledOnce).to.be.true;
            expect(logStub.logFile.calledWith(
                'WFRequestController',
                'detailRequest',
                'ERROR',
                error.stack
            )).to.be.true;
        });

        it('should handle flowConfig query errors', async () => {
            const mockRequest = {
                id: 'request123',
                flowId: 'flow123'
            };
            const error = new Error('FlowConfig query error');

            WFRequestStub.findOne.resolves(mockRequest);
            WFFlowConfigStub.findOne.returns({
                select: sandbox.stub().rejects(error)
            });

            await detailRequest(req, res);

            expect(res.serverError.calledOnce).to.be.true;
            expect(logStub.logFile.calledWith(
                'WFRequestController',
                'detailRequest',
                'ERROR',
                error.stack
            )).to.be.true;
        });
    });
});