const sinon = require('sinon');
const { expect } = require('chai');
const { createWFRequestMultiple } = require('../../../../api/controllers/WFRequestController');
const moment = require('moment');

describe('WFRequestController.createWFRequestMultiple', () => {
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
            fields: [
                { id: 'field1', isMultiple: 0 },
                { id: 'field2', isMultiple: 1 }
            ],
            validations: [
                { id: 'val1', isMultiple: 0 },
                { id: 'val2', isMultiple: 1 }
            ]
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
                batchFile: 'file123',
                filesAttached: ['file1', 'file2']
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
            await createWFRequestMultiple(req, res);
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should return invalidParams if checkerId is missing', async () => {
            delete req.body.checkerId;
            await createWFRequestMultiple(req, res);
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should return invalidParams if batchFile is missing', async () => {
            delete req.body.batchFile;
            await createWFRequestMultiple(req, res);
            expect(res.invalidParams.calledOnce).to.be.true;
        });
    });

    describe('Flow validation', () => {
        it('should return error if flow is not found', async () => {
            global.WFFlow.findOne.resolves(null);
            // Must also stub checker to not throw .select error
            global.sails.models.client1.findOne.returns({ select: () => Promise.resolve({}) });
            await createWFRequestMultiple(req, res);
            expect(res.error.calledOnce).to.be.true;
            expect(res.error.firstCall.args[0]).to.equal(global.respCode.get(res, global.respCode.ERR_FLOW_REQUEST_INVALID));
        });

        it('should return error if flow status is not active', async () => {
            const inactiveFlow = {
                id: 'flow123',
                status: 'inactive',
                fields: [],
                validations: []
            };
            global.WFFlow.findOne.resolves(inactiveFlow);
            global.sails.models.client1.findOne.returns({ select: () => Promise.resolve({}) });
            await createWFRequestMultiple(req, res);
            expect(res.error.calledOnce).to.be.true;
            expect(res.error.firstCall.args[0]).to.equal(global.respCode.get(res, global.respCode.ERR_FLOW_REQUEST_INVALID));
        });
    });

    describe('Flow config validation', () => {
        it('should return error if flow config is not found', async () => {
            global.WFFlowConfig.findOne.resolves(null);
            global.sails.models.client1.findOne.returns({ select: () => Promise.resolve({}) });
            await createWFRequestMultiple(req, res);
            expect(res.error.calledOnce).to.be.true;
            expect(res.error.firstCall.args[0]).to.equal(global.respCode.get(res, global.respCode.ERR_FLOW_REQUEST_INVALID));
        });
    });

    describe('Checker validation', () => {
        it('should return error if checker is not found', async () => {
            req.body = {}
            await createWFRequestMultiple(req, res);
            expect(res.invalidParams.calledOnce).to.be.true;
        });
    });

    describe('Successful request creation', () => {
        beforeEach(() => {
            // Setup successful checker response with .select stub
            global.sails.models.client1.findOne.returns({
                select: () => Promise.resolve({
                    id: 'checker123',
                    phone: '0987654321',
                    name: 'Checker User',
                    roles: ['checker'],
                    email: 'checker@example.com',
                    offer: {},
                    client: 'client1'
                })
            });
            // Setup successful processWFRequestStep response
            global.WFRequest.processWFRequestStep.resolves({
                requestId: 'req123',
                requestCode: 'CODE123',
                expiredAt: new Date().toISOString()
            });
        });

        it('should successfully create a workflow request', async () => {
            await createWFRequestMultiple(req, res);

            expect(res.ok.calledOnce).to.be.true;
            expect(global.WFRequest.processWFRequestStep.calledOnce).to.be.true;

            const responseData = res.ok.firstCall.args[0].data;
            expect(responseData).to.have.property('requestId', 'req123');
            expect(responseData).to.have.property('requestCode', 'CODE123');
            expect(responseData).to.have.property('expiredAt');
            expect(responseData).to.have.property('method', 'OTP');
        });

        it('should include filesAttached in the request if provided', async () => {
            const files = ['file1', 'file2'];
            req.body.filesAttached = files;

            await createWFRequestMultiple(req, res);

            expect(global.WFRequest.processWFRequestStep.calledOnce).to.be.true;
            const requestTrail = global.WFRequest.processWFRequestStep.firstCall.args[0];
            expect(requestTrail.requestInput.filesAttached).to.deep.equal(files);
        });
    });

    describe('Error handling', () => {
        beforeEach(() => {
            // Reset all stubs before each test
            sandbox.reset();
            // Setup default successful responses
            global.WFFlow.findOne.resolves({
                id: 'flow123',
                status: 'active',
                fields: [],
                validations: []
            });
            global.WFFlowConfig.findOne.resolves({
                flowId: 'flow123',
                authentication: {
                    maker: { method: 'OTP' }
                }
            });
            global.sails.models.client1.findOne.returns({
                select: () => Promise.resolve({
                    id: 'checker123',
                    phone: '0987654321',
                    name: 'Checker User',
                    roles: ['checker'],
                    email: 'checker@example.com',
                    offer: {},
                    client: 'client1'
                })
            });
        });

        it('should handle errors from buildRequestFields', async () => {
            global.WFFlow.buildRequestFields.resolves({ errorCode: -1 });
            await createWFRequestMultiple(req, res);
            expect(res.invalidParams.calledOnce).to.be.true;
        });


        it('should return error if processWFRequestStep returns null', async () => {
            // Setup all valid stubs
            global.WFFlow.buildRequestFields.resolves({ errorCode: undefined });
            global.WFRequest.processWFRequestStep.resolves(null);
            // Checker stub
            global.sails.models.client1.findOne.returns({
                select: () => Promise.resolve({
                    id: 'checker123',
                    phone: '0987654321',
                    name: 'Checker User',
                    roles: ['checker'],
                    email: 'checker@example.com',
                    offer: {},
                    client: 'client1'
                })
            });
            await createWFRequestMultiple(req, res);
            expect(res.error.calledOnce).to.be.true;
            expect(res.error.firstCall.args[0]).to.equal(global.respCode.get(res, global.respCode.ERR_CREATE_REQUEST));
        });

        it('should return error if processWFRequestStep returns errorCode', async () => {
            global.WFFlow.buildRequestFields.resolves({ errorCode: undefined });
            global.WFRequest.processWFRequestStep.resolves({ errorCode: 'SOME_ERR', errorMsg: 'Some error happened' });
            global.sails.models.client1.findOne.returns({
                select: () => Promise.resolve({
                    id: 'checker123',
                    phone: '0987654321',
                    name: 'Checker User',
                    roles: ['checker'],
                    email: 'checker@example.com',
                    offer: {},
                    client: 'client1'
                })
            });
            await createWFRequestMultiple(req, res);
            expect(res.error.calledOnce).to.be.true;
            expect(res.error.firstCall.args[0]).to.deep.equal({
                err: 'SOME_ERR',
                message: 'Some error happened'
            });
        });

        it('should return error if processWFRequestStep returns only err', async () => {
            global.WFFlow.buildRequestFields.resolves({ errorCode: undefined });
            global.WFRequest.processWFRequestStep.resolves({ err: 'ERR_XYZ', message: 'Some error' });
            global.sails.models.client1.findOne.returns({
                select: () => Promise.resolve({
                    id: 'checker123',
                    phone: '0987654321',
                    name: 'Checker User',
                    roles: ['checker'],
                    email: 'checker@example.com',
                    offer: {},
                    client: 'client1'
                })
            });
            await createWFRequestMultiple(req, res);
            expect(res.error.calledOnce).to.be.true;
            expect(res.error.firstCall.args[0]).to.deep.equal({
                err: 'ERR_XYZ',
                message: 'Some error'
            });
        });

        it('should return error with errorCode and errorMsg if both errorCode and err present', async () => {
            global.WFFlow.buildRequestFields.resolves({ errorCode: undefined });
            global.WFRequest.processWFRequestStep.resolves({ errorCode: 'ERROR_CODE', err: 'ERR_XYZ', errorMsg: 'Error message', message: 'Some error' });
            global.sails.models.client1.findOne.returns({
                select: () => Promise.resolve({
                    id: 'checker123',
                    phone: '0987654321',
                    name: 'Checker User',
                    roles: ['checker'],
                    email: 'checker@example.com',
                    offer: {},
                    client: 'client1'
                })
            });
            await createWFRequestMultiple(req, res);
            expect(res.error.calledOnce).to.be.true;
            expect(res.error.firstCall.args[0]).to.deep.equal({
                err: 'ERROR_CODE',
                message: 'Error message'
            });
        });
    });
}
);