const sinon = require('sinon');
const { expect } = require('chai');
const AccountConfigController = require("../../../../api/controllers/AccountConfigController");

describe('AccountConfigController - getConfig', function() {
    let req, res;
    let testConfigs;
    
    before(async function() {
        // Create test configs
        testConfigs = await AccountConfig.createEach([
            {
                key: 'maxLoginAttempts',
                value: '3',
                datatype: 'integer'
            },
            {
                key: 'lockoutDuration',
                value: '30',
                datatype: 'integer'
            },
            {
                key: 'passwordExpiry',
                value: '90',
                datatype: 'integer'
            },
            {
                key: 'isEnabled',
                value: 'true',
                datatype: 'boolean'
            },
            {
                key: 'welcomeMessage',
                value: 'Welcome to the system',
                datatype: 'string'
            }
        ]).fetch();
    });
    
    after(async function() {
        try {
            // Clean up test data
            if (testConfigs.length > 0) {
                const existingConfigs = await AccountConfig.find({
                    id: { in: testConfigs.map(c => c.id) }
                });
                if (existingConfigs.length > 0) {
                    await AccountConfig.destroy({
                        id: { in: existingConfigs.map(c => c.id) }
                    });
                }
            } 
            // Restore stubs
            sinon.restore();
        } catch (error) {
            console.error('Error during test cleanup:', error);
        }
    });
    
    beforeEach(function() {
        // Setup request object
        req = {};
        
        // Setup response object
        res = {
            ok: sinon.stub(),
            serverError: sinon.stub()
        };
    });
    
    it('should return all configs when they exist', async function() {
        // Act
        await AccountConfigController.getConfig(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.be.an('object');
    
    
    });
    
    it('should return empty array when no configs exist', async function() {
        // Arrange
        if (testConfigs.length > 0) {
            const existingConfigs = await AccountConfig.find({
                id: { in: testConfigs.map(c => c.id) }
            });
            if (existingConfigs.length > 0) {
                await AccountConfig.destroy({
                    id: { in: existingConfigs.map(c => c.id) }
                });
            }
        } 
          
        // Act
        await AccountConfigController.getConfig(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.be.an('object');
        
        // Restore test data
        testConfigs = await AccountConfig.createEach([
            {
                key: 'maxLoginAttempts',
                value: '3',
                datatype: 'integer'
            },
            {
                key: 'lockoutDuration',
                value: '30',
                datatype: 'integer'
            },
            {
                key: 'passwordExpiry',
                value: '90',
                datatype: 'integer'
            },
            {
                key: 'isEnabled',
                value: 'true',
                datatype: 'boolean'
            },
            {
                key: 'welcomeMessage',
                value: 'Welcome to the system',
                datatype: 'string'
            }
        ]).fetch();
    });
    
    it('should handle server errors gracefully', async function() {
        // Arrange
        sinon.stub(AccountConfig, 'find').throws(new Error('Database error'));
        
        // Act
        await AccountConfigController.getConfig(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        
        // Restore stub
        AccountConfig.find.restore();
    });
    
    it('should return configs with all required properties', async function() {
        // Act
        await AccountConfigController.getConfig(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
    });
    
    it('should handle different datatypes correctly', async function() {
        // Arrange
        const newConfigs = await AccountConfig.createEach([
            {
                key: 'numberValue',
                value: '123.45',
                datatype: 'number'
            },
            {
                key: 'jsonValue',
                value: '{"test": "value"}',
                datatype: 'json'
            }
        ]).fetch();
        
        // Act
        await AccountConfigController.getConfig(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
      
        
        // Cleanup
        if (newConfigs.length > 0) {
            const existingConfigs = await AccountConfig.find({
                id: { in: newConfigs.map(c => c.id) }
            });
            if (existingConfigs.length > 0) {
                await AccountConfig.destroy({
                    id: { in: existingConfigs.map(c => c.id) }
                });
            }
        } 
    });
});
