const { expect } = require('chai');
const sinon = require('sinon');
const { ObjectID } = require('mongodb');
const { updateBiller } = require('../../../../api/controllers/BillerController');

// filepath: test/controllers/BillerController/updateBiller.test.js

describe('BillerController.updateBiller', () => {
    let req, res, sandbox, billerCollection, createdBillerIds = [], aggregatorCollection, createdAggregatorIds = [];
    let existingBillerId = null;
    let aggregatorIds = [];

    // Set up global test environment
    before(async () => {
        // Get reference to collections for direct DB operations
        billerCollection = Biller.getDatastore().manager.collection(Biller.tableName);
        aggregatorCollection = Aggregator.getDatastore().manager.collection(Aggregator.tableName);
    });

    beforeEach(async () => {
        sandbox = sinon.createSandbox();
        
        // Mock utility functions but preserve DB operations
        sandbox.stub(common, 'validURL').returns(true);
        sandbox.stub(crypto, 'encrypt').callsFake(val => `encrypted_${val}`);
        sandbox.stub(crypto, 'decrypt').callsFake(val => val.replace('encrypted_', ''));
        sandbox.stub(log, 'logFile').returns();
        sandbox.stub(common, 'getInfoUserLog').returns({});

        // Create test aggregators in the database
        const mockAggregators = [
            { name: 'Test Owner Aggregator' },
            { name: 'Test Referrer Aggregator' }
        ];
        
        const insertedAggregators = await aggregatorCollection.insertMany(mockAggregators);
        aggregatorIds = Object.values(insertedAggregators.insertedIds).map(id => id.toString());
        createdAggregatorIds.push(...aggregatorIds);
        
        // Create a test biller to update
        const mockBiller = {
            billerCode: 'EXISTING_BILLER',
            name: 'Existing Biller',
            phone: '123456789',
            type: 'utility',
            endPointUrl: 'https://api.existingbiller.com',
            requestParams: '{}',
            status: constant.STATUS.ACTIVE,
            settlement: 'prepaid',
            bankAccount: 'encrypted_original_account',
            bankName: 'Original Bank',
            ownerAggregator: aggregatorIds[0],
            referrerAggregator: '',
            isReversible: false
        };
        
        const result = await billerCollection.insertOne(mockBiller);
        existingBillerId = result.insertedId.toString();
        createdBillerIds.push(existingBillerId);
        
        // Set up response object with mocked methods
        res = {
            ok: sandbox.stub().returns({}),
            badRequest: sandbox.stub().returns({}),
            invalidParams: sandbox.stub().returns({}),
            serverError: sandbox.stub().returns({}),
            notFound: sandbox.stub().returns({})
        };
        
        // Set up default request with all necessary data
        req = {
            body: {
                id: existingBillerId,
                name: 'Updated Biller',
                type: 'billpayment',
                endPointUrl: 'https://api.updatedbiller.com',
                requestParams: '{"updated":"true"}',
                status: 1,
                settlement: 'prepaid',
                ownerAggregator: aggregatorIds[0],
                paramValidations: { rule: 'value' },
                billerValidations: { validation: 'updated' },
                isReversible: false
            },
            info: {
                user: {
                    id: 'user123',
                    name: 'Test User',
                    roles: ['admin']
                },
                client: {
                    code: 'officer'
                }
            },
            headers: {
                clientip: '127.0.0.1',
                'ipSource': '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '500',
                'x-forwarded-for': '127.0.0.1'
            },
            ip: '127.0.0.1',
            connection: { remoteAddress: '127.0.0.1' },
            id: 'req123',
            ipSource: '127.0.0.1'
        };
    });

    afterEach(async () => {
        // Clean up any test data created during the test
        if (createdBillerIds.length > 0) {
            await billerCollection.deleteMany({ _id: { $in: createdBillerIds.map(id => new ObjectID(id)) } });
            createdBillerIds = [];
            existingBillerId = null;
        }
        
        if (createdAggregatorIds.length > 0) {
            await aggregatorCollection.deleteMany({ _id: { $in: createdAggregatorIds.map(id => new ObjectID(id)) } });
            createdAggregatorIds = [];
            aggregatorIds = [];
        }
        
        sandbox.restore();
    });

    it('should correctly set all valueToSet properties for different scenarios', async () => {
        // 1. Set up request with all possible options for updating
        req.body = {
            id: existingBillerId,
            name: 'Updated Biller',
            type: 'billpayment',
            endPointUrl: 'https://api.updatedbiller.com',
            requestParams: '{"updated":"true"}',
            status: 1,
            settlement: 'postpaid',
            bankAccount: '9876543210',
            bankName: 'Updated Bank',
            isReversible: true,
            reversalParams: '{"reversalParam":"value"}',
            reversalUrl: 'https://api.updatedbiller.com/reverse',
            ownerAggregator: aggregatorIds[0],
            referrerAggregator: aggregatorIds[1],
            paramValidations: { rule: 'value' },
            billerValidations: { validation: 'updated' }
        };
        
        // Call the controller method
        await updateBiller(req, res);
        
        // Check that the response was successful
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the updated biller from the database
        const updatedBiller = await billerCollection.findOne({ _id: new ObjectID(existingBillerId) });
        
        // Verify all valueToSet properties were correctly set
        expect(updatedBiller.name).to.equal('Updated Biller');
        expect(updatedBiller.type).to.equal('billpayment');
        expect(updatedBiller.endPointUrl).to.equal('https://api.updatedbiller.com');
        expect(updatedBiller.requestParams).to.equal('{"updated":"true"}');
        expect(updatedBiller.status).to.equal('1');
        expect(updatedBiller.settlement).to.equal('postpaid');
        expect(updatedBiller.bankAccount).to.include('encrypted_');
        expect(updatedBiller.bankName).to.equal('Updated Bank');
        expect(updatedBiller.isReversible).to.be.true;
        expect(updatedBiller.reversalParams).to.equal('{"reversalParam":"value"}');
        expect(updatedBiller.reversalUrl).to.equal('https://api.updatedbiller.com/reverse');
        expect(updatedBiller.ownerAggregator).to.equal(aggregatorIds[0]);
        expect(updatedBiller.referrerAggregator).to.equal(aggregatorIds[1]);
        expect(updatedBiller.paramValidations).to.deep.equal({ rule: 'value' });
        expect(updatedBiller.billerValidations).to.deep.equal({ validation: 'updated' });
        
        // Check that updatedBy was properly set
        expect(updatedBiller.updatedBy).to.deep.include({
            id: 'user123',
            name: 'Test User'
        });
    });

    it('should handle ownerAggregator correctly when provided as an object', async () => {
        // Update request with ownerAggregator as an object
        req.body.ownerAggregator = { id: aggregatorIds[0], name: 'Test Owner Aggregator' };
        
        // Call the controller method
        await updateBiller(req, res);
        
        // Verify success response
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the updated biller
        const updatedBiller = await billerCollection.findOne({ _id: new ObjectID(existingBillerId) });
        
        // Verify ownerAggregator was extracted correctly
        expect(updatedBiller.ownerAggregator).to.equal(aggregatorIds[0]);
    });

    it('should handle referrerAggregator correctly when provided as an object', async () => {
        // Update request with referrerAggregator as an object
        req.body.referrerAggregator = { id: aggregatorIds[1], name: 'Test Referrer Aggregator' };
        
        // Call the controller method
        await updateBiller(req, res);
        
        // Verify success response
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the updated biller
        const updatedBiller = await billerCollection.findOne({ _id: new ObjectID(existingBillerId) });
        
        // Verify referrerAggregator was extracted correctly
        expect(updatedBiller.referrerAggregator).to.equal(aggregatorIds[1]);
    });

    it('should set empty strings for reversalParams and reversalUrl when isReversible is false', async () => {
        // Add reversal parameters but set isReversible to false
        req.body.isReversible = false;
        req.body.reversalParams = '{"should":"be_ignored"}';
        req.body.reversalUrl = 'https://api.ignored.com';
        
        // Call the controller method
        await updateBiller(req, res);
        
        // Verify success response
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the updated biller
        const updatedBiller = await billerCollection.findOne({ _id: new ObjectID(existingBillerId) });
        
        // Verify that reversal fields were set to empty strings
        expect(updatedBiller.isReversible).to.be.false;
        expect(updatedBiller.reversalParams).to.equal('');
        expect(updatedBiller.reversalUrl).to.equal('');
    });

    it('should set empty string for referrerAggregator when not provided', async () => {
        // Remove referrerAggregator from request
        delete req.body.referrerAggregator;
        
        // Call the controller method
        await updateBiller(req, res);
        
        // Verify success response
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the updated biller
        const updatedBiller = await billerCollection.findOne({ _id: new ObjectID(existingBillerId) });
        
        // Verify referrerAggregator was set to empty string
        expect(updatedBiller.referrerAggregator).to.equal('');
    });

    it('should encrypt bankAccount when provided', async () => {
        // Set bankAccount in request
        req.body.bankAccount = '9876543210';
        
        // Call the controller method
        await updateBiller(req, res);
        
        // Verify success response
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the updated biller
        const updatedBiller = await billerCollection.findOne({ _id: new ObjectID(existingBillerId) });
        
        // Verify bankAccount was encrypted
        expect(updatedBiller.bankAccount).to.equal('encrypted_9876543210');
    });

    it('should set empty string for bankAccount and bankName when not provided', async () => {
        // Set settlement to prepaid and remove bank details
        req.body.settlement = 'prepaid';
        delete req.body.bankAccount;
        delete req.body.bankName;
        
        // Call the controller method
        await updateBiller(req, res);
        
        // Verify success response
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the updated biller
        const updatedBiller = await billerCollection.findOne({ _id: new ObjectID(existingBillerId) });
        
        // Verify bank fields were set to empty strings
        expect(updatedBiller.bankAccount).to.equal('');
        expect(updatedBiller.bankName).to.equal('');
    });

    it('should return badRequest when required fields are missing', async () => {
        // Missing required field
        delete req.body.name;
        
        // Call the controller method
        await updateBiller(req, res);
        
        // Verify badRequest was called
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return notFound when biller ID does not exist', async () => {
        // Set non-existent ID
        req.body.id = new ObjectID().toString();
        
        // Call the controller method
        await updateBiller(req, res);
        
        // Verify notFound was called
        expect(res.notFound.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return invalidParams when settlement is postpaid but bank details are missing', async () => {
        // Set settlement to postpaid but remove bank details
        req.body.settlement = 'postpaid';
        delete req.body.bankAccount;
        
        // Call the controller method
        await updateBiller(req, res);
        
        // Verify invalidParams was called
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return invalidParams when isReversible is true but reversal details are missing', async () => {
        // Set isReversible to true but remove reversal details
        req.body.isReversible = true;
        delete req.body.reversalParams;
        
        // Call the controller method
        await updateBiller(req, res);
        
        // Verify invalidParams was called
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return badRequest when endpoint URL is invalid', async () => {
        // Make the URL validation fail
        common.validURL.returns(false);
        
        // Call the controller method
        await updateBiller(req, res);
        
        // Verify badRequest was called
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should handle errors gracefully', async () => {
        // Force an error by causing Biller.findOne to throw
        sandbox.stub(Biller, 'findOne').throws(new Error('Database error'));
        
        // Call the controller method
        await updateBiller(req, res);
        
        // Verify serverError was called
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
});