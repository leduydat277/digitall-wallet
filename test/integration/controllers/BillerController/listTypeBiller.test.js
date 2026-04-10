const { expect } = require('chai');
const sinon = require('sinon');
const { listTypeBiller } = require('../../../../api/controllers/BillerController');

// filepath: test/controllers/BillerController.test.js

describe('BillerController.listTypeBiller', function() {
    let req, res, sandbox;

    beforeEach(function() {
        sandbox = sinon.createSandbox();
        
        // Empty request as function doesn't use any request parameters
        req = {};
        
        // Mock response object with ok method
        res = {
            ok: sandbox.stub().returns({})
        };
    });
    
    afterEach(function() {
        sandbox.restore();
    });
    
    it('should transform Biller.TYPE object to array and return it via res.ok', function() {
        // Import the controller function directly
        
        // Execute the function
        listTypeBiller(req, res);
        
        // Verify that res.ok was called once
        expect(res.ok.calledOnce).to.be.true;
        
        // Verify the structure of the response
        const responseData = res.ok.firstCall.args[0];
        expect(responseData).to.have.property('data').that.is.an('array');
    });
});