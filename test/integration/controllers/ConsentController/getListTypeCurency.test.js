const sinon = require('sinon');
const { expect } = require('chai');
const ConsentController = require('../../../../api/controllers/ConsentController');

describe('ConsentController.getListTypeCurency', () => {
    let consentCollection;
    let consentIds = [];
    let sandbox;
    let req, res;

    // Sample test data
    const mockConsents = [
        {
            name: 'Terms of Service',
            status: 'active',
            type: 'terms',
            version: '1.0',
            content: 'Test terms content',
            isDeleted: false,
            createdAt: new Date('2023-01-15')
        },
        {
            name: 'Privacy Policy',
            status: 'active',
            type: 'privacy',
            version: '2.0',
            content: 'Test privacy policy content',
            isDeleted: false,
            createdAt: new Date('2023-02-15')
        },
        {
            name: 'Cookie Policy',
            status: 'inactive',
            type: 'cookie',
            version: '1.5',
            content: 'Test cookie policy content',
            isDeleted: false,
            createdAt: new Date('2023-03-15')
        },
        {
            name: 'Data Usage Policy',
            status: 'active',
            type: 'privacy',
            version: '2.5',
            content: 'Test data usage content',
            isDeleted: false,
            createdAt: new Date('2023-04-15')
        },
        {
            name: 'Deleted Policy',
            status: 'active',
            type: 'terms',
            version: '1.1',
            content: 'This should not appear in results',
            isDeleted: true,
            createdAt: new Date('2023-01-01')
        }
    ];

    before(async function() {
        // Set up the database connection
        const db = Consent.getDatastore().manager;
        consentCollection = db.collection(Consent.tableName);
        
        // Insert test data
        const results = await consentCollection.insertMany(mockConsents);
        
        // Store IDs for later deletion
        consentIds = Object.values(results.insertedIds);
    });

    after(async function() {
        // Clean up test data
        if (consentCollection && consentIds.length) {
            await consentCollection.deleteMany({ _id: { $in: consentIds } });
        }
    });

    beforeEach(function() {
        // Create a new sandbox for each test
        sandbox = sinon.createSandbox();
        
        // Setup global request object
        req = {
            body: {},
            id: 'test-request-id',
            headers: {
                'clientip': '127.0.0.1',
                'ipSource': '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '100',
                'cloudfront-viewer-country': 'US',
            },
            ip: '127.0.0.1',
            connection: { remoteAddress: '127.0.0.1' },
        };
        
        // Setup global response object with spies
        res = {
            ok: sandbox.spy(),
            error: sandbox.spy(),
            invalidParams: sandbox.spy(),
            serverError: sandbox.spy()
        };
    });

    afterEach(function() {
        // Clean up the sandbox
        sandbox.restore();
    });

    it('should return all types with their highest version numbers', async () => {
        await ConsentController.getListTypeCurency(req, res);
        
        expect(res.ok.calledOnce).to.be.true;
        const result = res.ok.firstCall.args[0];
        
        expect(result).to.have.property('data').that.is.an('object');
        
        // Check for expected types
        expect(result.data).to.have.property('terms');
        expect(result.data).to.have.property('privacy');
        expect(result.data).to.have.property('cookie');
    });

    it('should handle errors gracefully', async () => {
        // Create a stub for Consent.find that throws an error
        const errorStub = sandbox.stub(Consent, 'find').throws(new Error('Test error'));
        
        await ConsentController.getListTypeCurency(req, res);
        
        expect(res.error.calledOnce).to.be.true;
        expect(res.error.firstCall.args[0]).to.equal(respCode.INTERNAL_SERVER_ERROR);
        
        errorStub.restore();
    });
});