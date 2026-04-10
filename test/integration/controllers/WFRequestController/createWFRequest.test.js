const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectID } = require('mongodb');
const moment = require('moment');
const { createWFRequest } = require('../../../../api/controllers/WFRequestController');

describe('WFRequestController.createWFRequest', () => {
    let req;
    let res;
    let sandbox;
    let sailsStub;
    let WFFlowStub;
    let WFFlowConfigStub;
    let WFRequestStub;
    let commonStub;
    let respCodeStub;
    let logStub;
    let originalObjects = {};

    beforeEach(() => {
        sandbox = sinon.createSandbox();

        // Store original global objects
        originalObjects.sails = global.sails;
        originalObjects.WFFlow = global.WFFlow;
        originalObjects.WFFlowConfig = global.WFFlowConfig;
        originalObjects.WFRequest = global.WFRequest;
        originalObjects.common = global.common;
        originalObjects.respCode = global.respCode;
        originalObjects.log = global.log;
        originalObjects.constant = global.constant;

        // Create deep clones of objects to prevent test interference
        const originalFlow = {
            id: 'flow123',
            status: 'active',
            name: 'Test Flow',
            action: { type: 'test' }
        };

        // Stub Sails models and other dependencies
        sailsStub = {
            models: {
                client1: {
                    findOne: sandbox.stub()
                }
            }
        };

        WFFlowStub = {
            findOne: sandbox.stub().resolves(JSON.parse(JSON.stringify(originalFlow))),
            buildRequestFields: sandbox.stub().resolves({ errorCode: 0 })
        };

        WFFlowConfigStub = {
            findOne: sandbox.stub().resolves({
                flowId: 'flow123',
                authentication: {
                    maker: { method: 'OTP' }
                }
            })
        };

        WFRequestStub = {
            processWFRequestStep: sandbox.stub().resolves({
                requestId: 'req123',
                requestCode: 'CODE123',
                expiredAt: new Date()
            })
        };

        commonStub = {
            filterDataPublicFields: sandbox.stub().returnsArg(0)
        };

        respCodeStub = {
            get: sandbox.stub().returns({ code: 400, message: 'Error' }),
            ERR_FLOW_REQUEST_INVALID: 'ERR_FLOW_REQUEST_INVALID',
            ERR_CREATE_REQUEST: 'ERR_CREATE_REQUEST'
        };

        logStub = {
            logFile: sandbox.stub()
        };

        req = {
            body: {
                flowId: 'flow123',
                checkerId: 'checker123',
                name: 'Test Request'
            },
            info: {
                user: {
                    id: 'user123',
                    name: 'Test User',
                    phone: '1234567890',
                    client: 'client1',
                    roles: ['maker'],
                    email: 'test@example.com'
                },
                client: {
                    code: 'client1'
                },
                deviceId: 'device123'
            },
            ipSource: '127.0.0.1',
            url: '/api/wf/request'
        };

        res = {
            invalidParams: sandbox.stub().returnsThis(),
            error: sandbox.stub().returnsThis(),
            ok: sandbox.stub().returnsThis(),
            serverError: sandbox.stub().returnsThis()
        };

        // Set global objects
        global.sails = sailsStub;
        global.WFFlow = WFFlowStub;
        global.WFFlowConfig = WFFlowConfigStub;
        global.WFRequest = WFRequestStub;
        global.common = commonStub;
        global.respCode = respCodeStub;
        global.log = logStub;
        global.constant = {
            STATUS: {
                ACTIVE: 'active',
                INIT: 'init'
            }
        };
    });

    afterEach(() => {
        sandbox.restore();

        // Restore original global objects
        global.sails = originalObjects.sails;
        global.WFFlow = originalObjects.WFFlow;
        global.WFFlowConfig = originalObjects.WFFlowConfig;
        global.WFRequest = originalObjects.WFRequest;
        global.common = originalObjects.common;
        global.respCode = originalObjects.respCode;
        global.log = originalObjects.log;
        global.constant = originalObjects.constant;
    });

    describe('Parameter validation', () => {
        it('should return invalidParams if flowId is missing', async () => {
            delete req.body.flowId;
            await createWFRequest(req, res);
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should return invalidParams if checkerId is missing', async () => {
            delete req.body.checkerId;
            await createWFRequest(req, res);
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should return invalidParams if expiredAt is in the past', async () => {
            req.body.expiredAt = moment().subtract(1, 'days').toDate();
            await createWFRequest(req, res);
            expect(res.invalidParams.calledOnce).to.be.true;
        });
    });

    describe('Flow validation', () => {
        it('should return error if flow is not found', async () => {
            global.WFFlow.findOne.resolves(null);
            global.sails.models.client1.findOne.returns({
                select: () => Promise.resolve({
                    id: 'checker123',
                    phone: '0987654321',
                    name: 'Checker',
                    roles: ['checker'],
                    email: 'checker@test.com',
                    offer: {}
                })
            });
            await createWFRequest(req, res);
            expect(res.error.calledOnce).to.be.true;
            expect(res.error.firstCall.args[0]).to.equal(global.respCode.get(res, global.respCode.ERR_FLOW_REQUEST_INVALID));
        });

        it('should return error if flow status is not active', async () => {
            const inactiveFlow = {
                id: 'flow123',
                status: 'inactive',
                name: 'Test Flow',
                action: { type: 'test' }
            };
            global.WFFlow.findOne.resolves(inactiveFlow);
            global.sails.models.client1.findOne.returns({
                select: () => Promise.resolve({
                    id: 'checker123',
                    phone: '0987654321',
                    name: 'Checker',
                    roles: ['checker'],
                    email: 'checker@test.com',
                    offer: {}
                })
            });
            await createWFRequest(req, res);
            expect(res.error.calledOnce).to.be.true;
            expect(res.error.firstCall.args[0]).to.equal(global.respCode.get(res, global.respCode.ERR_FLOW_REQUEST_INVALID));
        });
    });

    describe('Flow config validation', () => {
        it('should return error if flow config is not found', async () => {
            global.WFFlowConfig.findOne.resolves(null);
            global.sails.models.client1.findOne.returns({
                select: () => Promise.resolve({
                    id: 'checker123',
                    phone: '0987654321',
                    name: 'Checker',
                    roles: ['checker'],
                    email: 'checker@test.com',
                    offer: {}
                })
            });
            await createWFRequest(req, res);
            expect(res.error.calledOnce).to.be.true;
            expect(res.error.firstCall.args[0]).to.equal(global.respCode.get(res, global.respCode.ERR_FLOW_REQUEST_INVALID));
        });
    });

    describe('Successful request creation', () => {
        beforeEach(() => {
            // Setup successful checker response with .select stub
            global.sails.models.client1.findOne.returns({
                select: () => Promise.resolve({
                    id: 'checker123',
                    phone: '0987654321',
                    name: 'Checker',
                    roles: ['checker'],
                    email: 'checker@test.com',
                    offer: {}
                })
            });
        });

        it('should successfully create a workflow request', async () => {
            const expectedResult = {
                requestId: 'req123',
                requestCode: 'CODE123',
                expiredAt: new Date(),
                method: 'OTP'
            };

            await createWFRequest(req, res);

            expect(res.ok.calledOnce).to.be.true;
            expect(global.WFRequest.processWFRequestStep.calledOnce).to.be.true;

            const responseData = res.ok.firstCall.args[0].data;
            expect(responseData).to.have.property('requestId', expectedResult.requestId);
            expect(responseData).to.have.property('requestCode', expectedResult.requestCode);
            expect(responseData).to.have.property('method', expectedResult.method);
        });

        it('should handle buildRequestFields error', async () => {
            global.WFFlow.buildRequestFields.resolves({ errorCode: -1 });
            await createWFRequest(req, res);
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should handle processWFRequestStep error', async () => {
            global.WFRequest.processWFRequestStep.resolves(null);
            await createWFRequest(req, res);
            expect(res.error.calledOnce).to.be.true;
            expect(res.error.firstCall.args[0]).to.equal(global.respCode.get(res, global.respCode.ERR_CREATE_REQUEST));
        });

        it('should handle processWFRequestStep with error code', async () => {
            const error = { errorCode: 'ERR_CODE', errorMsg: 'Error message' };
            global.WFRequest.processWFRequestStep.resolves(error);
            await createWFRequest(req, res);
            expect(res.error.calledOnce).to.be.true;
            expect(res.error.firstCall.args[0]).to.deep.equal({
                err: error.errorCode,
                message: error.errorMsg
            });
        });
    });

    describe('Error handling', () => {
        it('should handle unexpected errors', async () => {
            global.WFFlow.findOne.rejects(new Error('Unexpected error'));
            await createWFRequest(req, res);
            expect(res.serverError.calledOnce).to.be.true;
            expect(global.log.logFile.calledOnce).to.be.true;
        });
    });
});
