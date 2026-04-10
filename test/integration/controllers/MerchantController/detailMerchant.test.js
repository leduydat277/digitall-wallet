const sinon = require('sinon');
const { expect } = require('chai');
const moment = require('moment');
const { ObjectId } = require('mongodb');
const { detailMerchant } = require('../../../../api/controllers/MerchantController');

describe('MerchantController.detailMerchant', () => {

		let merchantCollection,
      offerFactoryCollection,
      merchantStatisticCollection,
      bankCollection,
      clientRoleCollection,
      shopCollection
		const thisMoment = moment().format('YYYY-MM-DD HH:mm:ss')
    let sandbox;
    let req, res;
    let merchantId,
      subMerchantId,
      offerFactoryId,
      bankId,
      clientRoleId,
      merchantStatisticId,
      mockShopIds

		const CONFIG = {
			ROLE: 'test-role',
		}

    const mockMerchant = {
        code: 'MERCH001',
        name: 'Test Merchant',
        phone: '1234567890',
        createdAt: new Date(),
        roles: [CONFIG.ROLE],
        isSubMerchant: false,
				limitShop: true
    };
		const mockSubMerchant = {
			code: 'SUBMERCH001',
			name: 'Test Sub Merchant',
			phone: '9876543210',
			createdAt: new Date(),
			roles: [CONFIG.ROLE],
			isSubMerchant: true,
		}
    const mockOffer = {
        name: 'Standard Offer',
        level: 'basic'
    };
    const mockBank = {
        bankName: 'Test Bank'
    };
    const mockStatistic = {
      transRecordsOnService: { total: 100 },
      transRecordsOnTime: {
        annually: { [moment(thisMoment).format('YYYY')]: { count: 50, amount: 5000 } },
        monthly: { [moment(thisMoment).format('M')]: { count: 10, amount: 1000 } },
        weekly: { [moment(thisMoment).format('w')]: { count: 5, amount: 500 } },
        daily: { [moment(thisMoment).format('YYYY-MM-DD')]: { count: 1, amount: 100 } },
      },
    }
    const mockRole = {
        code: CONFIG.ROLE,
        name: 'Test Role'
    };
    const mockShops = [
			{
				name: 'Test Shop 1',
				shortName: 'Shop 1',
				qrCode: 'shop-1-qr-code',
			},
			{
				name: 'Test Shop 2',
				shortName: 'Shop 2',
				qrCode: 'shop-2-qr-code',
			}
		]

		before(async () => {
			merchantCollection = await Merchant.getDatastore().manager.collection(Merchant.tableName);
			offerFactoryCollection = await OfferFactory.getDatastore().manager.collection(OfferFactory.tableName);
			merchantStatisticCollection = await MerchantStatistic.getDatastore().manager.collection(MerchantStatistic.tableName);
			bankCollection = await Bank.getDatastore().manager.collection(Bank.tableName);
			clientRoleCollection = await ClientRole.getDatastore().manager.collection(ClientRole.tableName);
			shopCollection = await Shop.getDatastore().manager.collection(Shop.tableName);
			
			const offerResult = await offerFactoryCollection.insertOne({ ...mockOffer });
			offerFactoryId = offerResult.insertedId.toString();

			const bankResult = await bankCollection.insertOne({ ...mockBank });
			bankId = bankResult.insertedId.toString();

			const merchantResult = await merchantCollection.insertOne({
				...mockMerchant, 
				offer: offerFactoryId, 
				refBank: bankId,
				listShop: mockShopIds,
				accountNumber: crypto.encrypt('1234567890')
			});
			merchantId = merchantResult.insertedId.toString();

			const subMerchantResult = await merchantCollection.insertOne({
				...mockSubMerchant,
				owner: { id: merchantId },
				offer: offerFactoryId,
			});
			subMerchantId = subMerchantResult.insertedId.toString();
			const statisticResult = await merchantStatisticCollection.insertOne({ ...mockStatistic, user: merchantId });
			merchantStatisticId = statisticResult.insertedId.toString();

			const roleResult = await clientRoleCollection.insertOne({ ...mockRole });
			clientRoleId = roleResult.insertedId.toString();

			const shopResult = await shopCollection.insertMany(
        mockShops.map((shop) => ({ ...shop, owner: { id: merchantId } }))
      )
			mockShopIds = Object.values(shopResult.insertedIds).map(id => id.toString())
			await merchantCollection.updateOne(
				{ _id: ObjectId(merchantId) }, 
				{ 
					$set: { 
						listShop: mockShopIds 
					} 
				}
			)

		})

		after(async () => {
			if (merchantId) {
				await merchantCollection.deleteOne({ _id: ObjectId(merchantId) });
			}
			if (subMerchantId) {
				await merchantCollection.deleteOne({ _id: ObjectId(subMerchantId) });
			}
			if (offerFactoryId) {
				await offerFactoryCollection.deleteOne({ _id: ObjectId(offerFactoryId) });
			}
			if (bankId) {
				await bankCollection.deleteOne({ _id: ObjectId(bankId) });
			}
			if (clientRoleId) {
				await clientRoleCollection.deleteOne({ _id: ObjectId(clientRoleId) });
			}
			if (merchantStatisticId) {
				await merchantStatisticCollection.deleteOne({ _id: ObjectId(merchantStatisticId) });
			}
			if (mockShopIds) {
				await shopCollection.deleteMany({ _id: { $in: mockShopIds.map(id => ObjectId(id)) } })
			}
		})

    beforeEach(() => {
        sandbox = sinon.createSandbox();
        
        // Mock request object
        req = {
            id: 'req-id',
            body: {
                id: merchantId
            },
            info: {
                user: {
                    id: 'user-id',
                    email: 'user@example.com',
                    name: 'Test User',
                    roles: ['admin'],
                    phone: '9876543210'
                },
                client: {
                    code: 'officer'
                }
            },
            ipSource: '127.0.0.1',
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '100',
                'cloudfront-viewer-country': 'US'
            },
            ip: '127.0.0.1',
            connection: {
                remoteAddress: '127.0.0.1'
            }
        };
        
        // Mock response object
        res = {
            ok: sandbox.spy(),
            invalidParams: sandbox.spy(),
            serverError: sandbox.spy(),
        };
    });

    afterEach(() => {
        sandbox.restore();
    });

    it('should return invalidParams when no ID is provided', async () => {
        // Arrange
        req.body.id = undefined;
        
        // Act
        await detailMerchant(req, res);
        
        // Assert
        expect(res.invalidParams.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('should return merchant details successfully', async () => {
        // Act
        await detailMerchant(req, res);
        
        // Assert
        expect(res.ok.calledOnce).to.be.true;
        expect(res.invalidParams.called).to.be.false;

        const responseData = res?.ok?.firstCall?.args?.[0];
        expect(responseData).to.have.property('data');
    });

		it('should return sub-merchant details successfully', async () => {
			// Arrange
			req.body.id = subMerchantId;

			// Act
			await detailMerchant(req, res);

			// Assert
			expect(res.ok.calledOnce).to.be.true;
			expect(res.invalidParams.called).to.be.false;

			const responseData = res?.ok?.firstCall?.args?.[0];
			expect(responseData).to.have.property('data');
		});

    it('should generate QR codes when viewQR is true', async () => {
        // Arrange
        req.body.viewQR = true;
        
        // Act
        await detailMerchant(req, res);
        
        // Assert
				expect(res.ok.calledOnce).to.be.true;
        const responseData = res?.ok?.firstCall?.args?.[0]?.data;
        expect(responseData.listShopDetail).to.be.an('array');
				// check if qrCode is generated
				responseData.listShopDetail.forEach(shop => {
					expect(shop).to.have.property('qrcode');
				})
    });

		it('should generate QR codes when viewQR is true for sub-merchant', async () => {
			// Arrange
			req.body.id = subMerchantId;
			req.body.viewQR = true;

			// Act
			await detailMerchant(req, res);

			// Assert
			expect(res.ok.calledOnce).to.be.true;
			const responseData = res?.ok?.firstCall?.args?.[0]?.data;
			expect(responseData.listShopDetail).to.be.an('array');
			// check if qrCode is generated
			responseData.listShopDetail.forEach(shop => {
				expect(shop).to.have.property('qrcode');
			})
		});
			

    it('should handle errors properly', async () => {
        // Arrange
        sandbox.stub(Merchant, 'findOne').throws('Error');
        
        // Act
        await detailMerchant(req, res);
        
        // Assert
        expect(res.serverError.calledOnce).to.be.true;
    });
});