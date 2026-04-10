const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectID } = require('mongodb');
const { detailTask } = require('../../../../api/controllers/WFRequestController');

describe('WFRequestController.detailTask', () => {
    let sandbox;
    let req;
    let res;

    beforeEach(() => {
        sandbox = sinon.createSandbox();

        req = {
            body: {},
            info: {}
        };

        res = {
            ok: sandbox.stub(),
            invalidParams: sandbox.stub(),
            error: sandbox.stub()
        };

        sandbox.stub(log, 'logFile');
    });

    afterEach(() => {
        sandbox.restore();
    });

    it('should return invalidParams when requestId or user is missing', async () => {
        req.body = {}; // missing requestId
        req.info = {}; // missing user

        await detailTask(req, res);

        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return error when request does not exist or checker is invalid', async () => {
        req.body = { requestId: 'some-id' };
        req.info = { user: { id: 'user-123' } };

        sandbox.stub(WFRequest, 'findOne').resolves({
            id: 'some-id',
            checker: null
        });

        await detailTask(req, res);

        expect(res.error.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return error when checker ID does not match user ID', async () => {
        req.body = { requestId: 'req-id' };
        req.info = { user: { id: 'user-123' } };

        sandbox.stub(WFRequest, 'findOne').resolves({
            id: 'req-id',
            checker: { id: 'another-user' },
            metadata: { bankAccount: 'encrypted-account' },
            flowId: 'flow-id'
        });

        await detailTask(req, res);

        expect(res.error.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return data, formBuilder, and method on success', async () => {
        req.body = { requestId: 'req-id' };
        req.info = { user: { id: 'user-123' } };

        const mockRequest = {
            id: 'req-id',
            checker: { id: 'user-123' },
            metadata: { bankAccount: 'encrypted-account' },
            flowId: 'flow-id'
        };

        const decryptedBankAccount = 'decrypted-account';
        sandbox.stub(WFRequest, 'findOne').resolves({ ...mockRequest });
        sandbox.stub(crypto, 'decrypt').returns(decryptedBankAccount);

        sandbox.stub(WFFlow, 'findOne').returns({
            select: sandbox.stub().resolves({ formBuilder: { checker: 'form-builder-data' } })
        });

        sandbox.stub(WFFlowConfig, 'findOne').returns({
            select: sandbox.stub().resolves({ authentication: { checker: { method: 'auth-method' } } })
        });

        await detailTask(req, res);

        expect(res.ok.calledOnce).to.be.true;

        const response = res.ok.firstCall.args[0];
        expect(response.data.metadata.bankAccount).to.equal(decryptedBankAccount);
        expect(response.formBuilder).to.equal('form-builder-data');
        expect(response.method).to.equal('auth-method');
    });

    it('should return empty method if flowConfig or authentication is missing', async () => {
        req.body = { requestId: 'req-id' };
        req.info = { user: { id: 'user-123' } };

        const mockRequest = {
            id: 'req-id',
            checker: { id: 'user-123' },
            metadata: { bankAccount: 'encrypted-account' },
            flowId: 'flow-id'
        };

        sandbox.stub(WFRequest, 'findOne').resolves({ ...mockRequest });
        sandbox.stub(crypto, 'decrypt').returns('decrypted-account');

        sandbox.stub(WFFlow, 'findOne').returns({
            select: sandbox.stub().resolves({ formBuilder: { checker: 'form-builder-data' } })
        });

        sandbox.stub(WFFlowConfig, 'findOne').returns({
            select: sandbox.stub().resolves(null)
        });

        await detailTask(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.method).to.equal('');
    });

    it('should log error and not crash if exception is thrown', async () => {
        req.body = { requestId: 'req-id' };
        req.info = { user: { id: 'user-123' } };

        sandbox.stub(WFRequest, 'findOne').throws(new Error('DB error'));

        await detailTask(req, res);

        expect(log.logFile.calledOnce).to.be.true;
        expect(log.logFile.firstCall.args[0]).to.equal('WFFlowController');
        expect(log.logFile.firstCall.args[1]).to.equal(' getFlow');
        expect(res.ok.called).to.be.false;
        expect(res.invalidParams.called).to.be.false;
        expect(res.error.called).to.be.false;
    });

    it('should return undefined formBuilder if flow.formBuilder.checker is missing', async () => {
        req.body = { requestId: 'req-id' };
        req.info = { user: { id: 'user-123' } };

        const mockRequest = {
            id: 'req-id',
            checker: { id: 'user-123' },
            metadata: { bankAccount: 'encrypted-account' },
            flowId: 'flow-id'
        };

        sandbox.stub(WFRequest, 'findOne').resolves({ ...mockRequest });
        sandbox.stub(crypto, 'decrypt').returns('decrypted-account');

        sandbox.stub(WFFlow, 'findOne').returns({
            select: sandbox.stub().resolves({ formBuilder: {} }) // missing checker
        });

        sandbox.stub(WFFlowConfig, 'findOne').returns({
            select: sandbox.stub().resolves({ authentication: { checker: { method: 'auth-method' } } })
        });

        await detailTask(req, res);

        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.formBuilder).to.be.undefined;
    });

    it('should log and suppress error if crypto.decrypt throws', async () => {
        req.body = { requestId: 'req-id' };
        req.info = { user: { id: 'user-123' } };

        const mockRequest = {
            id: 'req-id',
            checker: { id: 'user-123' },
            metadata: { bankAccount: 'encrypted-account' },
            flowId: 'flow-id'
        };

        sandbox.stub(WFRequest, 'findOne').resolves({ ...mockRequest });
        sandbox.stub(crypto, 'decrypt').throws(new Error('Decrypt error'));

        sandbox.stub(WFFlow, 'findOne').returns({
            select: sandbox.stub().resolves({ formBuilder: { checker: 'form-builder-data' } })
        });

        sandbox.stub(WFFlowConfig, 'findOne').returns({
            select: sandbox.stub().resolves({ authentication: { checker: { method: 'auth-method' } } })
        });

        await detailTask(req, res);

        expect(log.logFile.calledOnce).to.be.true;
        expect(log.logFile.firstCall.args[0]).to.equal('WFFlowController');
        expect(log.logFile.firstCall.args[1]).to.equal(' getFlow');
        expect(res.ok.called).to.be.false;
        expect(res.error.called).to.be.false;
        expect(res.invalidParams.called).to.be.false;
    });

});
