const sinon = require('sinon');
const { expect } = require('chai');
const { ObjectId } = require('mongodb');
const { apiSetupMerchant } = require('../../../../api/controllers/MerchantController');

describe('MerchantController.apiSetupMerchant', () => {
	// Set up shared test data
	let merchantCollection;
	let merchantData;
	let sandbox;
	let req, res;
	let idMerchant;

	before(async () => {
		merchantCollection = await Merchant.getDatastore().manager.collection(Merchant.tableName);
	});

	beforeEach(async () => {
			// Create a fresh sandbox for each test
			sandbox = sinon.createSandbox();

			// Insert a mock merchant into the database
			const merchantResult = await merchantCollection.insertOne({});
			idMerchant = merchantResult.insertedId.toString();

			// Initialize test data
			merchantData = {
					id: idMerchant,
					callbackUrl: 'https://test-callback.com/api',
					encryptionKey: 'test-encryption-key',
					redirectUrl: 'https://test-redirect.com'
			};

			// Mock the request object
			req = {
					id: 'test-request-id',
					body: { ...merchantData },
					info: {
							user: {
									id: 'test-user-id',
									name: 'Test User',
									phone: '1234567890',
									roles: ['admin']
							},
							client: {
									code: 'test-client-code'
							}
					},
					ipSource: '127.0.0.1',
					headers: {
							clientip: '127.0.0.1',
							'accept-language': 'en-US',
							'content-length': '200',
							'cloudfront-viewer-country': 'US',
							'x-forwarded-for': '127.0.0.1'
					},
					connection: {
							remoteAddress: '127.0.0.1'
					},
					ip: '127.0.0.1'
			};

			// Mock the response object
			res = {
					ok: sandbox.spy(),
					invalidParams: sandbox.spy(),
					serverError: sandbox.spy()
			};
	});

	afterEach(() => {
			// Clean up
			sandbox.restore();

			// Delete the inserted mock merchant
			if (idMerchant) {
				merchantCollection.deleteOne({ _id: ObjectId(idMerchant) });
			}
	});

	it('should update merchant API setup successfully with all required fields', async () => {
			// Act
			await apiSetupMerchant(req, res);

			// Assert
			expect(res.ok.calledOnce).to.be.true;
			const merchant = await merchantCollection.findOne({ _id: ObjectId(idMerchant) });
			expect(merchant).to.be.an('object');
			expect(merchant).to.have.property('callbackUrl', req.body.callbackUrl);
			expect(merchant).to.have.property('encryptionKey', req.body.encryptionKey);
	});

	it('should return invalidParams error if id is missing', async () => {
			// Arrange
			delete req.body.id;

			// Act
			await apiSetupMerchant(req, res);

			// Assert
			expect(res.invalidParams.calledOnce).to.be.true;
	});

	it('should return invalidParams error if callbackUrl is missing', async () => {
			// Arrange
			delete req.body.callbackUrl;

			// Act
			await apiSetupMerchant(req, res);

			// Assert
			expect(res.invalidParams.calledOnce).to.be.true;
	});

	it('should return invalidParams error if encryptionKey is missing', async () => {
			// Arrange
			delete req.body.encryptionKey;

			// Act
			await apiSetupMerchant(req, res);

			// Assert
			expect(res.invalidParams.calledOnce).to.be.true;
	});

	it('should return server error if an error occurs while updating the merchant', async () => {
			// Arrange
			sandbox.stub(Merchant, 'update').throws('Error updating merchant');

			// Act
			await apiSetupMerchant(req, res);

			// Assert
			expect(res.serverError.calledOnce).to.be.true;
	});

});