const sinon = require('sinon');
const { expect } = require('chai');
const ConsentController = require('../../../../api/controllers/ConsentController');

describe('ConsentController.getListConsent', () => {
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

    it('should return all non-deleted consents with default pagination', async () => {
        // Call the controller method
        await ConsentController.getListConsent(req, res);
        
        // Verify response was called correctly
        expect(res.ok.calledOnce).to.be.true;
        
        const result = res.ok.firstCall.args[0];
        expect(result).to.have.property('data').that.is.an('array');
        expect(result).to.have.property('count').to.be.greaterThan(0);
        
        // Check that the data is properly formatted
        const firstItem = result.data[0];
        expect(firstItem).to.have.property('id').that.is.a('string');
        expect(firstItem).to.not.have.property('_id');
        expect(firstItem).to.have.property('name');
        expect(firstItem).to.have.property('status');
        expect(firstItem).to.have.property('type');
    });

    it('should filter consents by name', async () => {
        req.body.name = 'Privacy';
        
        await ConsentController.getListConsent(req, res);
        
        expect(res.ok.calledOnce).to.be.true;
        const result = res.ok.firstCall.args[0];
        
        expect(result.data.length).to.be.greaterThan(0);
        result.data.forEach(item => {
            expect(item.name.toLowerCase()).to.include('privacy');
        });
    });

    it('should filter consents by status', async () => {
        req.body.status = 'inactive';
        
        await ConsentController.getListConsent(req, res);
        
        expect(res.ok.calledOnce).to.be.true;
        const result = res.ok.firstCall.args[0];
        
        expect(result.data.length).to.be.greaterThan(0);
        result.data.forEach(item => {
            expect(item.status).to.equal('inactive');
        });
    });

    it('should filter consents by type', async () => {
        req.body.type = 'terms';
        
        await ConsentController.getListConsent(req, res);
        
        expect(res.ok.calledOnce).to.be.true;
        const result = res.ok.firstCall.args[0];
        
        expect(result.data.length).to.be.greaterThan(0);
        result.data.forEach(item => {
            expect(item.type).to.equal('terms');
        });
    });

    it('should filter consents by version', async () => {
        req.body.version = '1.0';
        
        await ConsentController.getListConsent(req, res);
        
        expect(res.ok.calledOnce).to.be.true;
        const result = res.ok.firstCall.args[0];
        
        expect(result.data.length).to.be.greaterThan(0);
        result.data.forEach(item => {
            expect(item.version).to.equal('1.0');
        });
    });

    it('should filter consents by date range (fromDate and toDate)', async () => {
        req.body.fromDate = '2023-02-01';
        req.body.toDate = '2023-03-31';
        
        await ConsentController.getListConsent(req, res);
        
        expect(res.ok.calledOnce).to.be.true;
        const result = res.ok.firstCall.args[0];
        
        expect(result.data.length).to.be.greaterThan(0);
        result.data.forEach(item => {
            const date = new Date(item.createdAt);
            expect(date).to.be.at.least(new Date('2023-02-01'));
            expect(date).to.be.at.most(new Date('2023-04-01')); // Includes toDate + 1 day
        });
    });

    it('should filter consents by fromDate only', async () => {
        req.body.fromDate = '2023-03-01';
        
        await ConsentController.getListConsent(req, res);
        
        expect(res.ok.calledOnce).to.be.true;
        const result = res.ok.firstCall.args[0];
        
        expect(result.data.length).to.be.greaterThan(0);
        result.data.forEach(item => {
            const date = new Date(item.createdAt);
            expect(date).to.be.at.least(new Date('2023-03-01'));
        });
    });

    it('should filter consents by toDate only', async () => {
        req.body.toDate = '2023-02-28';
        
        await ConsentController.getListConsent(req, res);
        
        expect(res.ok.calledOnce).to.be.true;
        const result = res.ok.firstCall.args[0];
        
        expect(result.data.length).to.be.greaterThan(0);
        result.data.forEach(item => {
            const date = new Date(item.createdAt);
            expect(date).to.be.at.most(new Date('2023-03-01')); // Includes toDate + 1 day
        });
    });

    it('should respect pagination parameters', async () => {
        req.body.start = 0;
        req.body.number = 2;
        
        await ConsentController.getListConsent(req, res);
        
        expect(res.ok.calledOnce).to.be.true;
        const result = res.ok.firstCall.args[0];
        
        expect(result.data.length).to.be.at.most(2);
        expect(result.count).to.be.greaterThan(0)
    });

    it('should handle errors gracefully', async () => {
        // Create a stub for collection.countDocuments that throws an error
        const errorStub = sandbox.stub(Consent, 'getDatastore').throws(new Error('Test error'));
        
        await ConsentController.getListConsent(req, res);
        
        expect(res.error.calledOnce).to.be.true;
        expect(res.error.firstCall.args[0]).to.equal(respCode.INTERNAL_SERVER_ERROR);
        
        errorStub.restore();
    });
});