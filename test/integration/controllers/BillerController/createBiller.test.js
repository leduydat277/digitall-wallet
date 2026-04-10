const { expect } = require('chai');
const sinon = require('sinon');
const { ObjectID } = require('mongodb');
const { createBiller } = require('../../../../api/controllers/BillerController');

// filepath: test/controllers/BillerController.test.js

describe('BillerController.createBiller', function() {
    let req, res, sandbox, billerCollection, createdBillerIds = [];

    // Set up global test environment
    before(async function() {
        // Get reference to the Biller collection for direct DB operations
        billerCollection = Biller.getDatastore().manager.collection(Biller.tableName);
    });

    beforeEach(function() {
        sandbox = sinon.createSandbox();
        
        // Set up request object with typical properties
        req = {
            body: {
                billerCode: 'test_biller',
                name: 'Test Biller',
                phone: '123456789',
                type: 'billpayment',
                endPointUrl: 'https://api.testbiller.com',
                requestParams: '{}',
                status: 1,
                settlement: 'prepaid', 
                ownerAggregator: 'agg123'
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
        
        // Set up response object with mocked methods
        res = {
            ok: sandbox.stub().returns({}),
            invalidParams: sandbox.stub().returns({}),
            serverError: sandbox.stub().returns({}),
            badRequest: sandbox.stub().returns({}),
            notFound: sandbox.stub().returns({})
        };

        // Mock billpayment functions but preserve DB operations
        sandbox.stub(common, 'validURL').returns(true);
        sandbox.stub(crypto, 'encrypt').callsFake(val => `encrypted_${val}`);
        sandbox.stub(log, 'logFile').returns();
        sandbox.stub(pubsub, 'publish').returns();
        sandbox.stub(common, 'getInfoUserLog').returns({});
    });

    afterEach(async function() {
        // Clean up any test data created during the test
        if (createdBillerIds.length > 0) {
            await billerCollection.deleteMany({ _id: { $in: createdBillerIds.map(id => new ObjectID(id)) } });
            createdBillerIds = [];
        }
        
        sandbox.restore();
    });

    // Comprehensive happy path test with high coverage
    it('should correctly set all valueToSet properties for different scenarios', async function() {
        // 1. Set up request with all possible options
        req.body = {
            billerCode: 'test_biller',
            name: 'Test Biller',
            phone: '123456789',
            type: 'billpayment',
            endPointUrl: 'https://api.testbiller.com',
            requestParams: '{}',
            status: 1,
            settlement: 'postpaid',
            bankAccount: '1234567890',
            bankName: 'Test Bank',
            isReversible: true,
            reversalParams: '{"param":"value"}',
            reversalUrl: 'https://api.testbiller.com/reverse',
            ownerAggregator: 'agg123',
            referrerAggregator: 'ref123',
            paramValidations: JSON.stringify({ rule1: 'value1' }),
            billerValidations: { validation: 'test' }
        };
        
        // Call the controller method
        await createBiller(req, res);
        
        // Check that the response was successful
        expect(res.ok.calledOnce).to.be.true;
        
        // Get the created biller from the response
        const createdBiller = res.ok.firstCall.args[0].data;
        createdBillerIds.push(createdBiller.id);
        
        // Verify all valueToSet properties were correctly set
        expect(createdBiller.billerCode).to.equal('TEST_BILLER');
        expect(createdBiller.phone).to.equal('123456789');
        expect(createdBiller.name).to.equal('Test Biller');
        expect(createdBiller.type).to.equal('billpayment');
        expect(createdBiller.endPointUrl).to.equal('https://api.testbiller.com');
        expect(createdBiller.requestParams).to.equal('{}');
        expect(createdBiller.status).to.equal('1');
        expect(createdBiller.settlement).to.equal('postpaid');
        expect(createdBiller.bankAccount).to.include('encrypted_');
        expect(createdBiller.bankName).to.equal('Test Bank');
        expect(createdBiller.isReversible).to.be.true;
        expect(createdBiller.reversalParams).to.equal('{"param":"value"}');
        expect(createdBiller.reversalUrl).to.equal('https://api.testbiller.com/reverse');
        expect(createdBiller.ownerAggregator).to.equal('agg123');
        expect(createdBiller.referrerAggregator).to.equal('ref123');
        expect(createdBiller.paramValidations).to.deep.equal({ rule1: 'value1' });
        expect(createdBiller.billerValidations).to.deep.equal({ validation: 'test' });
        expect(createdBiller.createdBy).to.deep.include({
            id: 'user123',
            name: 'Test User'
        });
    });

    // Error test cases
    it('should return invalidParams when name field is missing', async function() {
        // Missing required field
        delete req.body.name;
        
        await createBiller(req, res);
        
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

		it('should return invalidParams when billerCode field is missing', async function() {
				// Missing required field
				delete req.body.billerCode;

				await createBiller(req, res);

				expect(res.invalidParams.calledOnce).to.be.true;
				expect(res.ok.called).to.be.false;
		});

		it('should return invalidParams when type field is missing', async function() {
				// Missing required field
				delete req.body.type;

				await createBiller(req, res);

				expect(res.invalidParams.calledOnce).to.be.true;
				expect(res.ok.called).to.be.false;
		});

		it('should return invalidParams when endPointUrl field is missing', async function() {
				// Missing required field
				delete req.body.endPointUrl;

				await createBiller(req, res);

				expect(res.invalidParams.calledOnce).to.be.true;
				expect(res.ok.called).to.be.false;
		});

		it('should return invalidParams when requestParams field is missing', async function() {
				// Missing required field
				delete req.body.requestParams;

				await createBiller(req, res);

				expect(res.invalidParams.calledOnce).to.be.true;
				expect(res.ok.called).to.be.false;
		});

		it('should return invalidParams when settlement field is missing', async function() {
				// Missing required field
				delete req.body.settlement;

				await createBiller(req, res);

				expect(res.invalidParams.calledOnce).to.be.true;
				expect(res.ok.called).to.be.false;
		});

		it('should return invalidParams when ownerAggregator field is missing', async function() {
				// Missing required field
				delete req.body.ownerAggregator;

				await createBiller(req, res);

				expect(res.invalidParams.calledOnce).to.be.true;
				expect(res.ok.called).to.be.false;
		});

    it('should return serverError when biller code already exists', async function() {
        // Create a biller first to setup for the duplicate test
        const firstBiller = await Biller.create({
            billerCode: 'TEST_BILLER',
            name: 'Test Biller',
            phone: '123456789',
            type: 'billpayment',
            endPointUrl: 'https://api.testbiller.com',
            requestParams: '{}',
            status: 1,
            settlement: 'prepaid',
            ownerAggregator: 'agg123'
        }).fetch();
        
        createdBillerIds.push(firstBiller.id);
        
        // Try to create another biller with the same code
        await createBiller(req, res);
        
        // Verify serverError was called with the correct message
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.serverError.firstCall.args[0]).to.deep.include({ 
            message: 'Biller Code Existed' 
        });
    });

    it('should return invalidParams when settlement is postpaid but bank account is missing', async function() {
        req.body.settlement = 'postpaid';
        delete req.body.bankAccount;
        
        await createBiller(req, res);
        
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

		it('should return invalidParams when settlement is postpaid but bank name is missing', async function() {
			req.body.settlement = 'postpaid';
			delete req.body.bankName;
			
			await createBiller(req, res);
			
			expect(res.invalidParams.calledOnce).to.be.true;
			expect(res.ok.called).to.be.false;
	});

    it('should return invalidParams when isReversible is true but reversalParams is missing', async function() {
        req.body.isReversible = true;
        delete req.body.reversalParams;
        
        await createBiller(req, res);
        
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

		it('should return invalidParams when isReversible is true but reversalUrl is missing', async function() {
			req.body.isReversible = true;
			delete req.body.reversalUrl;
			
			await createBiller(req, res);
			
			expect(res.invalidParams.calledOnce).to.be.true;
			expect(res.ok.called).to.be.false;
		});

		it('should return invalidParams when isReversible is true but reversalUrl is ivalid', async function() {
			req.body.isReversible = true;
			common.validURL.returns(false);
			
			await createBiller(req, res);
			
			expect(res.invalidParams.calledOnce).to.be.true;
			expect(res.ok.called).to.be.false;
		});

    it('should return invalidParams when endpoint URL is invalid', async function() {
        // Make the URL validation fail
        common.validURL.returns(false);
        
        await createBiller(req, res);
        
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should set status to 0 when null is provided', async function() {
        req.body.status = null;
        
        await createBiller(req, res);
        
        expect(res.ok.calledOnce).to.be.true;
        
        const createdBiller = res.ok.firstCall.args[0].data;
        createdBillerIds.push(createdBiller.id);
        
        expect(createdBiller.status).to.equal('0');
    });

    it('should handle errors gracefully', async function() {
        // Force an error to occur
        sandbox.restore();
        sandbox = sinon.createSandbox();
        sandbox.stub(Biller, 'find').throws(new Error('Database error'));
        
        await createBiller(req, res);
        
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });
});