const sinon = require('sinon');
const { expect } = require('chai');
const deviceCtrl = require('../../../../api/controllers/Core/DeviceController');
const { listDeviceByUser } = require('../../../../api/controllers/MerchantController');

describe('MerchantController.listDeviceByUser', () => {
    let sandbox;
    let req, res;
    
    beforeEach(() => {
        sandbox = sinon.createSandbox();
        
        // Setup mock request and response objects
        req = {
            body: {
                userId: 'test-user-id'
            },
            info: {
                user: {
                    id: 'test-officer-id',
                    name: 'Test Officer'
                },
                client: {
                    code: 'test-client'
                }
            }
        };
        
        res = {
            ok: sandbox.spy(),
            serverError: sandbox.spy(),
            invalidParams: sandbox.spy()
        };
    });
    
    afterEach(() => {
        sandbox.restore();
    });
    
    it('should call deviceCtrl.listDeviceByUser with the correct parameters', async () => {
        // Arrange
        const listDeviceStub = sandbox.stub(deviceCtrl, 'listDeviceByUser').resolves();
        
        // Act
        await listDeviceByUser(req, res);
        
        // Assert
        expect(listDeviceStub.calledOnce).to.be.true;
        expect(listDeviceStub.calledWith(req, res)).to.be.true;
    });
    
    it('should pass through the response from deviceCtrl.listDeviceByUser', async () => {
        // Arrange
        const mockResponse = { data: [{ id: 'device-1', name: 'Device 1' }] };
        const listDeviceStub = sandbox.stub(deviceCtrl, 'listDeviceByUser');
        
        // Simulate the device controller setting the response directly
        listDeviceStub.callsFake(async (_req, _res) => {
            _res.ok(mockResponse);
            return Promise.resolve();
        });
        
        // Act
        await listDeviceByUser(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.ok.calledWith(mockResponse)).to.be.true;
    });
    
    it('should pass through error responses from deviceCtrl.listDeviceByUser', async () => {
        // Arrange
        const listDeviceStub = sandbox.stub(deviceCtrl, 'listDeviceByUser');
        
        // Simulate error in device controller
        listDeviceStub.callsFake(async (_req, _res) => {
            _res.serverError({ message: 'Internal server error' });
            return Promise.resolve();
        });
        
        // Act
        await listDeviceByUser(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.serverError.calledWith({ message: 'Internal server error' })).to.be.true;
    });
    
    it('should handle invalid parameter responses from deviceCtrl.listDeviceByUser', async () => {
        // Arrange
        const listDeviceStub = sandbox.stub(deviceCtrl, 'listDeviceByUser');
        
        // Simulate invalid params in device controller
        listDeviceStub.callsFake(async (_req, _res) => {
            _res.invalidParams();
            return Promise.resolve();
        });
        
        // Act
        await listDeviceByUser(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
    });
    
    it('should propagate exceptions from deviceCtrl.listDeviceByUser', async () => {
        // Arrange
        const error = new Error('Test error');
        const listDeviceStub = sandbox.stub(deviceCtrl, 'listDeviceByUser').rejects(error);
        
        // Act & Assert
        try {
            await listDeviceByUser(req, res);
            // If we get here, the test should fail
            expect.fail('Expected exception was not thrown');
        } catch (e) {
            expect(e).to.equal(error);
            expect(listDeviceStub.calledOnce).to.be.true;
        }
    });
});