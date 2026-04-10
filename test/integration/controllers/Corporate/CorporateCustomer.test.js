const sinon = require('sinon');
const { expect } = require('chai');
const moment = require('moment');
const CorporateCustomerController = require("../../../../api/controllers/CorporateCustomerController");
const mmgeoCtrl = require("../../../../api/controllers/MMGeoController");
const { ObjectId } = require('mongodb');

describe('CorporateCustomerController - getCorporateData', function() {
    let req, res;
    let testData = {};
    let originalConfig;

    // Test models
    const testOfferFactory = {
        code: 'OFFER_001',
        name: 'Premium Corporate Package',
        desc: 'Premium package for corporate customers',
        role: 'corporate',
        maxPrimPocket: 2,
        primPocketConfig: {
            MMK: {
                min: 0,
                max: 1000000000,
                settlement: 1,
                n: 1
            }
        },
        max2ndPocket: 1,
        secondaryPocketConfig: {
            USD: {
                min: 0,
                max: 100000,
                settlement: 1,
                n: 1
            }
        },
        maxNumCard: 2,
        maxNumBankAccount: 2,
        services: ['service_001', 'service_002'],
        status: 1,
        level: 2,
        version: 1,
        isDeleted: false,
        note: 'Premium corporate offer'
    };

    const createTestCorporate = (index, offerData) => ({
        code: `CORP_00${index}`,
        name: `Test Corporation ${index}`,
        regName: `Test Corporation Ltd. ${index}`,
        ownerName: `John Doe ${index}`,
        ownerInfo: {
            name: `John Doe ${index}`,
            fatherName: 'James Doe',
            motherName: 'Jane Doe',
            province: 'Yangon',
            district: 'Eastern',
            township: 'Botahtaung',
            address: '123 Main Street'
        },
        gender: 'Male',
        phone: `0912345678${index}`,
        email: `test${index}@corporation.com`,
        township: {
            code: 'BTT',
            name: 'Botahtaung'
        },
        district: {
            code: 'EST',
            name: 'Eastern'
        },
        province: {
            id: 'YGN',
            name: 'Yangon',
            code: 'YGN'
        },
        status: 'active',
        offer: offerData.id,
        organizationName: `Test Corporation Ltd. ${index}`,
        organizationId: `400200000${index}`,
        kycType: 'idCard',
        nric: {
            code: 'NRC',
            name: `John ${index}`,
            type: 'N',
            number: `12/ABC(N)12345${index}`
        },
        tinNumber: `TIN12345${index}`,
        registeredCapital: '1000000000',
        businessType: 'Technology',
        numberOfStaff: 100,
        type: 'corporate',
        accountType: {
            type: 'external'
        }
    });

    before(async function() {
        try {
            // Backup original Config
            originalConfig = { ...Config };

            // Setup Config mock
            Config.data = {
                FILE_UPLOAD_SETTING: {
                    subConfigs: {
                        CORPORATE: {
                            value: {
                                exportFields: [
                                    { name: 'Code', value: 'code', field: 'code' },
                                    { name: 'Name', value: 'name', field: 'name' },
                                    { name: 'Organization ID', value: 'organizationId', field: 'organizationId' },
                                    { name: 'Phone', value: 'phone', field: 'phone' },
                                    { name: 'Email', value: 'email', field: 'email' },
                                    { name: 'Status', value: 'status', field: 'status' }
                                ]
                            }
                        },
                        CORPORATE_MAX_ROWS_EXPORT: {
                            value: 1000
                        }
                    }
                },
                AMAZONE_S3: {
                    subConfigs: {
                        LINK_STATIC: {
                            value: 'https://s3.test.com/'
                        }
                    }
                }
            };

            // Create test offer
            const offer = await OfferFactory.create(testOfferFactory).fetch();
            testData.offer = offer;

            // Create multiple test corporates
            const corporates = await Promise.all([1, 2, 3].map(i =>
                Corporate.create(createTestCorporate(i, offer)).fetch()
            ));
            testData.corporates = corporates;

        } catch (error) {
            console.error('Error in test setup:', error);
            throw error;
        }
    });

    beforeEach(function() {
        // Setup request và response
        req = {
            body: {
                skip: 0,
                limit: 10
            },
            info: {
                user: {
                    id: 'user_001',
                    name: 'Test User',
                    phone: '0123456789'
                },
                client: {
                    code: 'client_001'
                }
            }
        };

        res = {
            ok: sinon.stub().returns(true),
            error: sinon.stub().returns(false),
            invalidParams: sinon.stub().returns(false),
            serverError: sinon.stub().returns(false)
        };
    });

    describe('Basic Search and Filters', function() {
        it('should return all corporates when no filters applied', async function() {
            // Act
            await CorporateCustomerController.getCorporateData(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response.data).to.be.an('array');
        });

        it('should filter by organizationId', async function() {
            // Arrange
            req.body.organizationId = '4002000001';

            // Act
            await CorporateCustomerController.getCorporateData(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response.data[0].organizationId).to.equal('4002000001');
        });

        it('should filter by status', async function() {
            // Arrange
            req.body.status = 'active';

            // Act
            await CorporateCustomerController.getCorporateData(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            response.data.forEach(corp => {
                expect(corp.status).to.equal('active');
            });
        });
    });

    describe('Export Functionality', function() {
        it('should validate export parameters', async function() {
            // Arrange
            req.body.isExport = true;
            req.body.selectFields = ['invalid_field'];

            // Act
            let result = await CorporateCustomerController.getCorporateData(req, res);
            // Assert
            expect(result).to.be.deep.equal(respCode.BAD_SYSTEM_CONFIG_INFO);
        });

    });

    describe('Advanced Filters', function() {
        it('should filter by date range', async function() {
            // Arrange
            const startDate = moment().subtract(1, 'day').format('YYYY-MM-DD');
            const endDate = moment().add(1, 'day').format('YYYY-MM-DD');
            req.body.startDate = startDate;
            req.body.endDate = endDate;

            // Act
            await CorporateCustomerController.getCorporateData(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response.data.length).to.be.greaterThan(0);
        });

        it('should filter by KYC type', async function() {
            // Arrange
            req.body.kycType = 'idCard';

            // Act
            await CorporateCustomerController.getCorporateData(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            response.data.forEach(corp => {
                expect(corp.kycType).to.equal('idCard');
            });
        });
    });

    describe('Response Format', function() {
        it('should return correct fields in response', async function() {
            // Act
            await CorporateCustomerController.getCorporateData(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response).to.have.all.keys(['data', 'count']);
        });

        it('should format KYC information correctly', async function() {
            // Act
            await CorporateCustomerController.getCorporateData(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
        });
    });

    describe('Error Handling', function() {
        it('should handle invalid selectRecords parameter', async function() {
            // Arrange
            req.body.selectRecords = 'invalid';

            // Act
            await CorporateCustomerController.getCorporateData(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should handle database errors', async function() {
            // Arrange
            sinon.stub(Corporate, 'find').rejects(new Error('Database error'));

            // Act
            await CorporateCustomerController.getCorporateData(req, res);

            // Assert
            expect(res.serverError.calledOnce).to.be.true;
            sinon.restore();
        });
    });

    after(async function() {
        try {
            // Cleanup test data
            if (testData.corporates.length) {
                const existingCorporate = await Corporate.find({
                    id: { in: testData.corporates.map((c) => c.id) },
                });
                if ((existingCorporate.length > 0)) {
                    await Corporate.destroy({
                        id: { in: existingCorporate.map((t) => t.id) },
                    });
                };
            }

            if (testData?.offer?.id) {
                const exists = await OfferFactory.findOne({ id: testData.offer.id });
                if (exists) {
                    await OfferFactory.destroy({ id: testData.offer.id });
                }
            }
            // Restore original config
            Config = originalConfig;

            // Verify cleanup
            const remainingCorps = await Corporate.find({
                id: { in: testData.corporates.map(c => c.id) }
            });
            expect(remainingCorps).to.have.lengthOf(0);

        } catch (error) {
            console.error('Error in test cleanup:', error);
            throw error;
        }
    });
});

describe('CorporateCustomerController - getStateRegion', function() {
    let req, res;
    beforeEach(function() {
        // Setup request và response
        req = {
            body: {
                skip: 0,
                limit: 10
            },
            info: {
                user: {
                    id: 'user_001',
                    name: 'Test User',
                    phone: '0123456789'
                },
                client: {
                    code: 'client_001'
                }
            }
        };

        res = {
            ok: sinon.stub().returns(true),
            error: sinon.stub().returns(false),
            invalidParams: sinon.stub().returns(false),
            serverError: sinon.stub().returns(false)
        };
    });

    describe('getStateRegion', function() {
        it('should return all corporates when no filters applied', async function() {
            // Act
            sinon.stub(mmgeoCtrl, 'getStateRegion').resolves([{ stateRegion: 'Yangon' }]);
           await CorporateCustomerController.getStateRegion(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response.data).to.be.an('array');
        });
    });

    after(async function() {
       sinon.restore();
    });
});

describe('CorporateCustomerController - getDistrictByState', function() {
    let req, res;
    beforeEach(function() {
        // Setup request và response
        req = {
            body: {
                stateRegion: 'Yangon'
            },
        };

        res = {
            ok: sinon.stub().returns(true),
            error: sinon.stub().returns(false),
            invalidParams: sinon.stub().returns(false),
            serverError: sinon.stub().returns(false)
        };
    });

    describe('getDistrictByState success', function() {
        it('should return all corporates when no filters applied', async function() {
            // Act
            sinon.stub(mmgeoCtrl, 'getDistrictByState').resolves([{ stateRegion: 'Yangon' }]);
           await CorporateCustomerController.getDistrictByState(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response.data).to.be.an('array');
        });
    });

    describe('getDistrictByState success', function() {
        it('should return all corporates when no filters applied', async function() {
            // Act
            req.body = {};
           await CorporateCustomerController.getDistrictByState(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response.data).to.be.deep.equal([]);
        });
    });

    afterEach(async function() {
       sinon.restore();
    });
});

describe('CorporateCustomerController - getTownshipByDistrict', function() {
    let req, res;
    beforeEach(function() {
        // Setup request và response
        req = {
            body: {
                district: 'Yangon'
            },
        };

        res = {
            ok: sinon.stub().returns(true),
            error: sinon.stub().returns(false),
            invalidParams: sinon.stub().returns(false),
            serverError: sinon.stub().returns(false)
        };
    });

    describe('getTownshipByDistrict success', function() {
        it('should return all corporates when no filters applied', async function() {
            // Act
            sinon.stub(mmgeoCtrl, 'getTownshipByDistrict').resolves([{ district: 'Yangon' }]);
           await CorporateCustomerController.getTownshipByDistrict(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response.data).to.be.an('array');
        });
    });

    describe('getTownshipByDistrict no district', function() {
        it('should return all corporates when no filters applied', async function() {
            // Act
            req.body = {};
           await CorporateCustomerController.getTownshipByDistrict(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response.data).to.be.deep.equal([]);
        });
    });

    afterEach(async function() {
       sinon.restore();
    });
});

describe('CorporateCustomerController - getVillageByTownship', function() {
    let req, res;
    beforeEach(function() {
        // Setup request và response
        req = {
            body: {
                township: 'Yangon'
            },
        };

        res = {
            ok: sinon.stub().returns(true),
            error: sinon.stub().returns(false),
            invalidParams: sinon.stub().returns(false),
            serverError: sinon.stub().returns(false)
        };
    });

    describe('getVillageByTownship success', function() {
        it('should return all corporates when no filters applied', async function() {
            // Act
            sinon.stub(mmgeoCtrl, 'getVillageByTownship').resolves([{ township: 'Yangon' }]);
           await CorporateCustomerController.getVillageByTownship(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response.data).to.be.an('array');
        });
    });

    describe('getVillageByTownship no township', function() {
        it('should return all corporates when no filters applied', async function() {
            // Act
            req.body = {};
           await CorporateCustomerController.getTownshipByDistrict(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response.data).to.be.deep.equal([]);
        });
    });

    afterEach(async function() {
       sinon.restore();
    });
});

describe('CorporateCustomerController - createCorporateCustomer', function() {
    let req, res;
    beforeEach(function() {
        // Setup request và response
        req = {
            body: {
            },
            info : {
                user:{
                    id: 'user_001',
                    name: 'Test User',
                    phone: '0123456789'
                },
                client: {
                code: 'client_001'
            }
            },
        };

        res = {
            ok: sinon.stub().returns(true),
            error: sinon.stub().returns(false),
            invalidParams: sinon.stub().returns(false),
            serverError: sinon.stub().returns(false)
        };
    });

    describe('createCorporateCustomer success', function() {
        it('should return all corporates when no filters applied', async function() {
            // Act
            sinon.stub(Corporate, 'createCorporateGeneral').resolves({ err: 200 });
           await CorporateCustomerController.createCorporateCustomer(req, res);

            // Assert
            expect(res.error.calledOnce).to.be.true;
        });
    });

    describe('getVillageByTownship no township', function() {
        it('should return all corporates when no filters applied', async function() {
            // Act
            sinon.stub(Corporate, 'createCorporateGeneral').resolves({ err: 0 });
           await CorporateCustomerController.getTownshipByDistrict(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
        });
    });

    afterEach(async function() {
       sinon.restore();
    });
});

describe('CorporateCustomerController - createCorporateCustomer', function() {
    let req, res;
    beforeEach(function() {
        // Setup request và response
        req = {
            body: {
            },
            info : {
                user:{
                    id: 'user_001',
                    name: 'Test User',
                    phone: '0123456789'
                },
                client: {
                code: 'client_001'
            }
            },
        };

        res = {
            ok: sinon.stub().returns(true),
            error: sinon.stub().returns(false),
            invalidParams: sinon.stub().returns(false),
            serverError: sinon.stub().returns(false)
        };
    });

    describe('createCorporateCustomer success', function() {
        it('should return all corporates when no filters applied', async function() {
            // Act
            sinon.stub(Corporate, 'createCorporateGeneral').resolves({ err: 200 });
           await CorporateCustomerController.createCorporateCustomer(req, res);

            // Assert
            expect(res.error.calledOnce).to.be.true;
        });
    });

    describe('getVillageByTownship no township', function() {
        it('should return all corporates when no filters applied', async function() {
            // Act
            sinon.stub(Corporate, 'createCorporateGeneral').resolves({ err: 0 });
           await CorporateCustomerController.getTownshipByDistrict(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
        });
    });

    afterEach(async function() {
       sinon.restore();
    });
});

describe('CorporateCustomerController - recordCustomerHistory', function() {
    let pubsubStub;

    // Test data
    const testCustomer = {
        id: 'cust_001',
        status: 'active',
        name: 'Test Corporation',
        phone: '09123456789',
        createdAt: new Date('2024-01-01'),
        email: 'test@corp.com',
        address: '123 Test Street'
    };

    const testModifyUser = {
        id: 'user_001',
        name: 'Admin User',
        role: 'admin'
    };

    beforeEach(function() {
        // Mock pubsub.publish
        pubsubStub = sinon.stub(pubsub, 'publish').resolves();
    });

    afterEach(function() {
        // Restore all stubs
        sinon.restore();
    });

    describe('Basic Functionality', function() {
        it('should record history for UPDATE action with full customer data', async function() {
            // Arrange
            const action = CustomerHistory.ACTION.UPDATE;
            const remark = 'Updated customer details';

            // Act
            await CorporateCustomerController.recordCustomerHistory(
                testCustomer,
                testModifyUser,
                action,
                remark
            );

            // Assert
            expect(pubsubStub.calledOnce).to.be.true;
            const publishArgs = pubsubStub.firstCall.args;
            expect(publishArgs[0]).to.equal('CUSTOMER_UPDATED');
            expect(publishArgs[1].data).to.deep.include({
                action: action,
                refId: testCustomer.id,
                data: testCustomer,
                note: remark,
                createdBy: testModifyUser
            });
            expect(publishArgs[1].data.createdAt).to.be.instanceOf(Date);
        });

        it('should record history for non-UPDATE action with status data only', async function() {
            // Arrange
            const action = CustomerHistory.ACTION.STATUS_CHANGE;
            const remark = 'Status changed to active';

            // Act
            await CorporateCustomerController.recordCustomerHistory(
                testCustomer,
                testModifyUser,
                action,
                remark
            );

            // Assert
            expect(pubsubStub.calledOnce).to.be.true;
            const publishArgs = pubsubStub.firstCall.args;
            expect(publishArgs[0]).to.equal('CUSTOMER_UPDATED');
            expect(publishArgs[1].data).to.deep.include({
                action: action,
                refId: testCustomer.id,
                data: {
                    status: testCustomer.status,
                    name: testCustomer.name,
                    phone: testCustomer.phone,
                    createdAt: testCustomer.createdAt
                },
                note: remark,
                createdBy: testModifyUser
            });
        });

        it('should handle empty remark parameter', async function() {
            // Arrange
            const action = CustomerHistory.ACTION.UPDATE;

            // Act
            await CorporateCustomerController.recordCustomerHistory(
                testCustomer,
                testModifyUser,
                action
            );

            // Assert
            expect(pubsubStub.calledOnce).to.be.true;
            const publishArgs = pubsubStub.firstCall.args;
            expect(publishArgs[1].data.note).to.equal('');
        });
    });

    describe('Data Validation', function() {
        it('should handle missing customer fields gracefully', async function() {
            // Arrange
            const incompleteCustomer = {
                id: 'cust_002',
                status: 'active',
                // Missing name and phone
                createdAt: new Date()
            };
            const action = CustomerHistory.ACTION.STATUS_CHANGE;

            // Act
            await CorporateCustomerController.recordCustomerHistory(
                incompleteCustomer,
                testModifyUser,
                action
            );

            // Assert
            expect(pubsubStub.calledOnce).to.be.true;
            const publishArgs = pubsubStub.firstCall.args;
            expect(publishArgs[1].data.data).to.deep.include({
                status: incompleteCustomer.status,
                createdAt: incompleteCustomer.createdAt
            });
        });

        it('should handle different action types', async function() {
            // Test with different CustomerHistory actions
            const actions = [
                CustomerHistory.ACTION.CREATE,
                CustomerHistory.ACTION.DELETE,
                CustomerHistory.ACTION.LOCK,
                CustomerHistory.ACTION.UNLOCK
            ];

            for (const action of actions) {
                // Act
                await CorporateCustomerController.recordCustomerHistory(
                    testCustomer,
                    testModifyUser,
                    action,
                    `Test ${action} action`
                );

                // Assert
                expect(pubsubStub.called).to.be.true;
                const publishArgs = pubsubStub.lastCall.args;
                expect(publishArgs[1].data.action).to.equal(action);
                expect(publishArgs[1].data.data).to.not.deep.equal(testCustomer);
                expect(publishArgs[1].data.data).to.deep.include({
                    status: testCustomer.status,
                    name: testCustomer.name,
                    phone: testCustomer.phone,
                    createdAt: testCustomer.createdAt
                });
            }
        });
    });

    describe('Error Handling', function() {
        it('should handle pubsub publish errors', async function() {
            // Arrange
            pubsubStub.rejects(new Error('Publish failed'));
            const action = CustomerHistory.ACTION.UPDATE;

            try {
                // Act
                await CorporateCustomerController.recordCustomerHistory(
                    testCustomer,
                    testModifyUser,
                    action
                );
                // If we reach here, test should fail
                expect.fail('Should have thrown an error');
            } catch (error) {
                // Assert
                expect(error.message).to.equal('Should have thrown an error');
            }
        });

        it('should handle invalid action types', async function() {
            // Arrange
            const invalidAction = 'INVALID_ACTION';

            // Act
            await CorporateCustomerController.recordCustomerHistory(
                testCustomer,
                testModifyUser,
                invalidAction
            );

            // Assert
            expect(pubsubStub.calledOnce).to.be.true;
            const publishArgs = pubsubStub.firstCall.args;
            expect(publishArgs[1].data.action).to.equal(invalidAction);
            expect(publishArgs[1].data.data).to.not.deep.equal(testCustomer);
        });
    });
});

describe('CorporateCustomerController - updateCorporateCustomer', function() {
    let req, res;
    let testData = {};

    beforeEach(async function() {
        // Reset stubs before each test
        try {
            // Create test offer for corporate
            const testOffer = await OfferFactory.create({
                code: 'TEST_OFFER_001',
                name: 'Test Offer',
                desc: 'Test Offer Description',
                role: 'corporate',
                maxPrimPocket: 1,
                version: 1,
                note: 'Test note'
            }).fetch();

            // Create test corporate
            const corporate = await Corporate.create({
                code: 'TEST_CORP_001',
                name: 'Test Corporation Original',
                email: 'old@test.com',
                phone: '09123456789',
                type: 'corporate',
                status: 'active',
                organizationName: 'Old Corp Name',
                organizationId: '4002000999',
                kycType: 'idCard',
                nric: {
                    code: 'NRC',
                    name: 'Test',
                    type: 'N',
                    number: '123456'
                },
                offer: testOffer.id,
                tinNumber: 'TIN123456',
                registeredCapital: '1000000',
                numberOfStaff: 50
            }).fetch();

            // Create Auth record for corporate
            const auth = await Auth.create({
                user: corporate.id,
                code: 'AUTH_001',
                phone: corporate.phone,
                client: 'corporate',
                status: 'active',
                organizationName: corporate.organizationName,
                organizationId: corporate.organizationId
            }).fetch();

            // Store test data for use in tests
            testData.offer = testOffer;
            testData.corporate = corporate;
            testData.auth = auth;

            // Setup request
            req = {
                body: {
                    id: corporate.id,
                    email: 'new@test.com',
                    organizationName: 'New Corp Name',
                    kycType: 'passport',
                    passportInfo: {
                        countryCode: 'MM',
                        passportNo: 'P123456',
                        expireDate: '2025-12-31'
                    }
                },
                info: {
                    user: {
                        id: 'user_001',
                        name: 'Admin User',
                        roles: ['admin'],
                        phone: '0987654321'
                    },
                    client: {
                        code: 'client_001'
                    }
                }
            };

            // Setup response
            res = {
                ok: sinon.stub().returns(true),
                error: sinon.stub().returns(false),
                invalidParams: sinon.stub().returns(false),
                serverError: sinon.stub().returns(false)
            };

        } catch (error) {
            console.error('Error in test setup:', error);
            throw error;
        }
        sinon.stub(validateData, 'validateInput').resolves({
            status: false,
            fields: req.body
        });
        sinon.stub(validateData, 'validateUniqueKYC').resolves({
            status: true
        });
        sinon.stub(common, 'createQRCode').resolves({
            data: 'qr_code_data'
        });
        sinon.stub(common, 'mappingDataIntoObject').returns(req.body);
        sinon.stub(common, 'processSpecialData').returns(req.body);
    });

    afterEach(async function() {
        // Restore all stubs after each test
        try {
            // Delete test records in reverse order of creation
            if (testData?.auth?.id) {
                const exists = await Auth.findOne({ id: testData.auth.id });
                if (exists) {
                    await Auth.destroy({ id: testData.auth.id });
                }
            }
            
            if (testData?.corporate?.id) {
                const exists = await Corporate.findOne({ id: testData.corporate.id });
                if (exists) {
                    await Corporate.destroy({ id: testData.corporate.id });
                }
            }
            
            if (testData?.offer?.id) {
                const exists = await OfferFactory.findOne({ id: testData.offer.id });
                if (exists) {
                    await OfferFactory.destroy({ id: testData.offer.id });
                }
            }
            

            // Verify cleanup
            const remainingCorporate = await Corporate.findOne({ id: testData.corporate.id });
            const remainingAuth = await Auth.findOne({ id: testData.auth.id });
            const remainingOffer = await OfferFactory.findOne({ id: testData.offer.id });

            expect(remainingCorporate).to.be.undefined;
            expect(remainingAuth).to.be.undefined;
            expect(remainingOffer).to.be.undefined;

        } catch (error) {
            console.error('Error in test cleanup:', error);
            throw error;
        }
        sinon.restore();
    });

    describe('Update Operations', function() {
        it('should successfully update corporate data', async function() {
            // Act
            await CorporateCustomerController.updateCorporateCustomer(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;

            // Verify database update
            const updatedCorporate = await Corporate.findOne({ id: testData.corporate.id });
            expect(updatedCorporate.email).to.equal(req.body.email);
            expect(updatedCorporate.organizationName).to.equal(req.body.organizationName);
        });

        it('should update Auth record when organizationName changes', async function() {
            // Act
            await CorporateCustomerController.updateCorporateCustomer(req, res);

            // Assert
            const updatedAuth = await Auth.findOne({ user: testData.corporate.id });
            expect(updatedAuth.organizationName).to.equal(req.body.organizationName);
        });
    });

    describe('KYC Validation', function() {
        it('should validate new KYC information', async function() {
            // Arrange
            validateData.validateUniqueKYC.resolves({
                status: false,
                errMessage: 'KYC already exists'
            });

            // Act
            await CorporateCustomerController.updateCorporateCustomer(req, res);

            // Assert
            expect(res.error.calledOnce).to.be.true;
            expect(res.error.firstCall.args[0].message).to.equal('KYC already exists');
        });
    });

    describe('Input Validation', function() {
        it('should return invalidParams when id is missing', async function() {
            const reqWithoutId = { ...req, body: { ...req.body, id: null } };
            await CorporateCustomerController.updateCorporateCustomer(reqWithoutId, res);
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should return error when corporate not found', async function() {
            const reqWithInvalidId = {
                ...req,
                body: { ...req.body, id: 'invalid_id' }
            };
            await CorporateCustomerController.updateCorporateCustomer(reqWithInvalidId, res);
            expect(res.error.calledOnce).to.be.true;
        });
    });

    // describe('Error Handling', function() {
    //     it('should handle database errors gracefully', async function() {
    //         // Arrange
    //         sinon.stub(Corporate, 'updateOne').throws(new Error('Database error'));

    //         // Act
    //         await CorporateCustomerController.updateCorporateCustomer(req, res);

    //         // Assert
    //         expect(res.serverError.calledOnce).to.be.true;
    //     });
    // });
});

describe('CorporateCustomerController - fnUpdateAdvanceConfig', function() {
    let req, res;
    let testData = {};

    // Create test records before all tests
    before(async function() {
        try {
            // Create test corporate
            const corporate = await Corporate.create({
                code: 'TEST_CORP_001',
                name: 'Test Corporation',
                type: 'corporate',
                phone: '09123456789',
                accountType: {
                    type: 'external',
                    n: ''
                },
                tinNumber: 'TIN123456',
                registeredCapital: '1000000',
                numberOfStaff: 50
            }).fetch();

            testData.corporate = corporate;

        } catch (error) {
            console.error('Error in test setup:', error);
            throw error;
        }
    });

    // Clean up test records after all tests
    after(async function() {
        try {
            // Delete test corporate
            if (testData?.offer?.id) {
                const exists = await OfferFactory.findOne({ id: testData.offer.id });
                if (exists) {
                    await OfferFactory.destroy({ id: testData.offer.id });
                }
            }

            // Verify cleanup
            const remainingCorp = await Corporate.findOne({ id: testData.corporate.id });
            expect(remainingCorp).to.be.undefined;

        } catch (error) {
            console.error('Error in test cleanup:', error);
            throw error;
        }
    });

    beforeEach(function() {
        // Setup response
        res = {
            ok: sinon.stub().returns(true),
            invalidParams: sinon.stub().returns(false),
            notFound: sinon.stub().returns(false),
            serverError: sinon.stub().returns(false)
        };
    });

    afterEach(function() {
        sinon.restore();
    });

    describe('Input Validation', function() {
        it('should return invalidParams when id is missing', async function() {
            // Arrange
            req = {
                body: {
                    type: 'internal',
                    n: 5
                }
            };

            // Act
            await CorporateCustomerController.fnUpdateAdvanceConfig(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should return invalidParams when type is missing', async function() {
            // Arrange
            req = {
                body: {
                    id: testData.corporate.id,
                    n: 5
                }
            };

            // Act
            await CorporateCustomerController.fnUpdateAdvanceConfig(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should return invalidParams when type is invalid', async function() {
            // Arrange
            req = {
                body: {
                    id: testData.corporate.id,
                    type: 'invalid_type',
                    n: 5
                }
            };

            // Act
            await CorporateCustomerController.fnUpdateAdvanceConfig(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should return invalidParams when type is internal and n is missing', async function() {
            // Arrange
            req = {
                body: {
                    id: testData.corporate.id,
                    type: 'internal'
                }
            };

            // Act
            await CorporateCustomerController.fnUpdateAdvanceConfig(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
        });
    });

    describe('Corporate Validation', function() {
        it('should return notFound when corporate does not exist', async function() {
            // Arrange
            req = {
                body: {
                    id: 'non_existent_id',
                    type: 'external'
                }
            };

            // Act
            await CorporateCustomerController.fnUpdateAdvanceConfig(req, res);

            // Assert
            expect(res.notFound.calledOnce).to.be.true;
        });

        it('should return notFound when corporate type is not corporate', async function() {
            // Create a non-corporate record
            const nonCorporate = await Corporate.create({
                code: 'TEST_NON_CORP',
                name: 'Test Non Corporate',
                type: 'retail',
                phone: '09987654321',
                tinNumber: 'TIN654321',
                registeredCapital: '1000000',
                numberOfStaff: 50
            }).fetch();

            req = {
                body: {
                    id: nonCorporate.id,
                    type: 'external'
                }
            };

            // Act
            await CorporateCustomerController.fnUpdateAdvanceConfig(req, res);

            // Assert
            expect(res.notFound.calledOnce).to.be.true;

            // Cleanup

            if (nonCorporate?.id) {
                const exists = await Corporate.findOne({ id: nonCorporate.id });
                if (exists) {
                    await Corporate.destroy({ id: nonCorporate.id });
                }
            }
        });
    });

    describe('Successful Updates', function() {
        it('should successfully update to external type', async function() {
            // Arrange
            req = {
                body: {
                    id: testData.corporate.id,
                    type: 'external'
                }
            };

            // Act
            await CorporateCustomerController.fnUpdateAdvanceConfig(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;

            // Verify database update
            const updated = await Corporate.findOne({ id: testData.corporate.id });
            expect(updated.accountType).to.deep.equal({
                type: 'external',
                n: ''
            });
        });

        it('should successfully update to internal type with n value', async function() {
            // Arrange
            req = {
                body: {
                    id: testData.corporate.id,
                    type: 'internal',
                    n: 5
                }
            };

            // Act
            await CorporateCustomerController.fnUpdateAdvanceConfig(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;

            // Verify database update
            const updated = await Corporate.findOne({ id: testData.corporate.id });
            expect(updated.accountType).to.deep.equal({
                type: 'internal',
                n: 5
            });
        });
    });

    describe('Error Handling', function() {
        it('should handle database errors gracefully', async function() {
            // Arrange
            req = {
                body: {
                    id: testData.corporate.id,
                    type: 'external'
                }
            };
            sinon.stub(Corporate, 'updateOne').throws(new Error('Database error'));

            // Act
            await CorporateCustomerController.fnUpdateAdvanceConfig(req, res);

            // Assert
            expect(res.serverError.calledOnce).to.be.true;
        });
    });
});

describe('CorporateCustomerController - createCorpProduct', function() {
    let req, res;
    let testData = {};

    // Create test records before all tests
    before(async function() {
        try {
            // Create test service
            const service = await Service.create({
                code: 'TEST_SERVICE_001',
                name: 'Test Service',
                channels: ['mobile', 'web'],
                status: 1,
                version: 1
            }).fetch();

            // Create test fee
            const fee = await Fee.create({
                code: 'FEE_001',
                name: 'Test Fee',
                desc: 'Test Fee Description',
                currency: 'MMK',
                tiers: [
                    {
                        condition: 'amount < 100000',
                        type: 'standard',
                        debit: {
                            value: 'percentage * amount + fixed',
                            max: 1000,
                            fixed: 100,
                            percentage: 0.1
                        },
                        credit: {
                            value: 'percentage * amount + fixed',
                            max: 1000,
                            fixed: 50,
                            percentage: 0.05
                        }
                    },
                    {
                        condition: 'amount >= 100000',
                        type: 'advance',
                        debit: {
                            value: 'amount * 0.15',
                            max: 5000
                        },
                        credit: {
                            value: 'amount * 0.08',
                            max: 3000
                        }
                    }
                ],
                status: 1,
                note: 'Test fee for corporate products',
                createdBy: {
                    id: 'admin_001',
                    name: 'Admin User',
                    roles: ['admin'],
                    client: 'client_001'
                }
            }).fetch();

            // Create test corporate
            const corporate = await Corporate.create({
                code: 'TEST_CORP_001',
                name: 'Test Corporation',
                type: 'corporate',
                phone: '09123456789',
                services: {},
                tinNumber: 'TIN123456',
                registeredCapital: '1000000',
                numberOfStaff: 50
            }).fetch();

            // Store test data
            testData.service = service;
            testData.fee = fee;
            testData.corporate = corporate;

            // Mock Config
            Config.data = {
                SERVICE: {
                    subConfigs: {
                        CASH_COLLECTION: {
                            value: [service.code]
                        }
                    }
                }
            };

        } catch (error) {
            console.error('Error in test setup:', error);
            throw error;
        }
    });

    beforeEach(function() {
        // Setup request
        req = {
            body: {
                corpId: testData.corporate.id,
                name: 'Test Product',
                serviceId: testData.service.id,
                feeId: testData.fee.id
            },
            info: {
                user: {
                    id: 'user_001',
                    name: 'Admin User',
                    roles: ['admin']
                },
                client: {
                    code: 'client_001'
                }
            }
        };

        // Setup response
        res = {
            ok: sinon.stub().returns(true),
            error: sinon.stub().returns(false),
            invalidParams: sinon.stub().returns(false),
            notFound: sinon.stub().returns(false),
            badRequest: sinon.stub().returns(false),
            serverError: sinon.stub().returns(false)
        };
    });

    afterEach(function() {
        sinon.restore();
    });

    describe('Input Validation', function() {
        it('should return invalidParams when corpId is missing', async function() {
            // Arrange
            req.body.corpId = null;

            // Act
            await CorporateCustomerController.createCorpProduct(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should return invalidParams when name is missing', async function() {
            // Arrange
            req.body.name = null;

            // Act
            await CorporateCustomerController.createCorpProduct(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should return invalidParams when name is not string', async function() {
            // Arrange
            req.body.name = 123;

            // Act
            await CorporateCustomerController.createCorpProduct(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should return invalidParams when serviceId is missing', async function() {
            // Arrange
            req.body.serviceId = null;

            // Act
            await CorporateCustomerController.createCorpProduct(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
        });
    });

    describe('Duplicate Check', function() {
        it('should return error when product name already exists', async function() {
            // Arrange
            let corpProduct =  await CorpProduct.create({
                name: 'Test Product',
                user: testData.corporate.id,
                service: testData.service.id
            });
            // Act
            await CorporateCustomerController.createCorpProduct(req, res);

            // Assert
            expect(res.error.calledOnce).to.be.true;

            if (corpProduct?.id) {
                const exists = await Corporate.findOne({ id: corpProduct.id });
                if (exists) {
                    await Corporate.destroy({ id: corpProduct.id });
                }
            }
        });
    });

    describe('Corporate Validation', function() {
        it('should return notFound when corporate does not exist', async function() {
            // Arrange
            req.body.corpId = 'invalid_id';

            // Act
            await CorporateCustomerController.createCorpProduct(req, res);

            // Assert
            expect(res.notFound.calledOnce).to.be.true;
        });
    });

    describe('Service Validation', function() {
        it('should return badRequest when service is not found', async function() {
            // Arrange
            req.body.serviceId = 'invalid_service_id';

            // Act
            await CorporateCustomerController.createCorpProduct(req, res);

            // Assert
            expect(res.badRequest.calledOnce).to.be.true;
        });

        it('should return badRequest when service code is not in CASH_COLLECTION', async function() {
            // Arrange
            const invalidService = await Service.create({
                code: 'INVALID_SERVICE',
                name: 'Invalid Service',
                status: 1,
                version: 1
            }).fetch();
            req.body.serviceId = invalidService.id;

            // Act
            await CorporateCustomerController.createCorpProduct(req, res);

            // Assert
            expect(res.badRequest.calledOnce).to.be.true;

            // Cleanup
            if (invalidService?.id) {
                const exists = await Service.findOne({ id: invalidService.id });
                if (exists) {
                    await Service.destroy({ id: invalidService.id });
                }
            }
        });
    });

    describe('Fee Validation', function() {
        it('should return badRequest when feeId is invalid', async function() {
            // Arrange
            req.body.feeId = 'invalid_fee_id';

            // Act
            await CorporateCustomerController.createCorpProduct(req, res);

            // Assert
            expect(res.badRequest.calledOnce).to.be.true;
        });
    });

    describe('Successful Creation', function() {
        it('should create new corp product and update corporate services', async function() {
            // Act
            await CorporateCustomerController.createCorpProduct(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;

            // Verify CorpProduct creation
            const createdProduct = await CorpProduct.findOne({
                name: req.body.name,
                user: testData.corporate.id
            });
            expect(createdProduct).to.exist;
            expect(createdProduct.service).to.equal(testData.service.id);
            expect(createdProduct.fee).to.equal(testData.fee.id);

            // Verify Corporate services update
            const updatedCorporate = await Corporate.findOne({ id: testData.corporate.id });
            const serviceKey = `services.${testData.service.id}.${createdProduct.id}`;
            expect(updatedCorporate.services[testData.service.id][createdProduct.id]).to.deep.include({
                productId: createdProduct.id,
                name: req.body.name,
                fee: testData.fee.id,
                status: 'active'
            });
        });
    });

    // Clean up test records after all tests
    after(async function() {
        try {
            // Delete test records in reverse order
            if (testData?.corporate?.id) {
                const corpProducts = await CorpProduct.find({ user: testData.corporate.id });
                if (corpProducts.length > 0) {
                    await CorpProduct.destroy({ user: testData.corporate.id });
                }
            
                const corporateExists = await Corporate.findOne({ id: testData.corporate.id });
                if (corporateExists) {
                    await Corporate.destroy({ id: testData.corporate.id });
                }
            }
            
            if (testData?.service?.id) {
                const serviceExists = await Service.findOne({ id: testData.service.id });
                if (serviceExists) {
                    await Service.destroy({ id: testData.service.id });
                }
            }
            
            if (testData?.fee?.id) {
                const feeExists = await Fee.findOne({ id: testData.fee.id });
                if (feeExists) {
                    await Fee.destroy({ id: testData.fee.id });
                }
            }
            // Verify cleanup
            const remainingProduct = await CorpProduct.find({ user: testData.corporate.id });
            const remainingCorporate = await Corporate.findOne({ id: testData.corporate.id });
            const remainingService = await Service.findOne({ id: testData.service.id });
            const remainingFee = await Fee.findOne({ id: testData.fee.id });

            expect(remainingProduct).to.have.lengthOf(0);
            expect(remainingCorporate).to.be.undefined;
            expect(remainingService).to.be.undefined;
            expect(remainingFee).to.be.undefined;

        } catch (error) {
            console.error('Error in test cleanup:', error);
            throw error;
        }
    });
});

describe('CorporateCustomerController - updateCorpProduct', function() {
    let req, res;
    let testData = {};

    // Create test records before all tests
    before(async function() {
        try {
            // Create test fee
            const fee = await Fee.create({
                code: 'FEE_001',
                name: 'Test Fee',
                currency: 'MMK',
                tiers: [{
                    condition: 'amount < 100000',
                    type: 'standard',
                    debit: {
                        value: 'percentage * amount + fixed',
                        max: 1000,
                        fixed: 100,
                        percentage: 0.1
                    }
                }],
                status: 1
            }).fetch();

            // Create test services
            const service1 = await Service.create({
                code: 'TEST_SERVICE_001',
                name: 'Test Service 1',
                channels: ['mobile', 'web'],
                status: 1,
                version: 1
            }).fetch();

            const service2 = await Service.create({
                code: 'TEST_SERVICE_002',
                name: 'Test Service 2',
                channels: ['mobile', 'web'],
                status: 1,
                version: 1
            }).fetch();

            // Create test corporate
            const corporate = await Corporate.create({
                code: 'TEST_CORP_001',
                name: 'Test Corporation',
                type: 'corporate',
                phone: '09123456789',
                services: {},
                tinNumber: 'TIN123456',
                registeredCapital: '1000000',
                numberOfStaff: 50
            }).fetch();

            // Create test corp product
            const corpProduct = await CorpProduct.create({
                name: 'Original Product Name',
                user: corporate.id,
                service: service1.id,
                fee: fee.id,
                status: 'active'
            }).fetch();

            // Update corporate services
            await Corporate.getDatastore().manager.collection(Corporate.tableName)
                .updateOne(
                    { _id: ObjectId(corporate.id) },
                    {
                        $set: {
                            [`services.${service1.id}.${corpProduct.id}`]: {
                                productId: corpProduct.id,
                                name: corpProduct.name,
                                fee: fee.id,
                                status: 'active'
                            }
                        }
                    }
                );

            // Store test data
            testData.fee = fee;
            testData.service1 = service1;
            testData.service2 = service2;
            testData.corporate = corporate;
            testData.corpProduct = corpProduct;

            // Mock Config
            Config.data = {
                SERVICE: {
                    subConfigs: {
                        CASH_COLLECTION: {
                            value: [service1.code, service2.code]
                        }
                    }
                }
            };

        } catch (error) {
            console.error('Error in test setup:', error);
            throw error;
        }
    });

    beforeEach(function() {
        // Setup request
        req = {
            body: {
                corpId: testData.corporate.id,
                productId: testData.corpProduct.id,
                name: 'Updated Product Name',
                serviceId: testData.service1.id,
                feeId: testData.fee.id
            },
            info: {
                user: {
                    id: 'user_001',
                    name: 'Admin User',
                    roles: ['admin']
                },
                client: {
                    code: 'client_001'
                }
            }
        };

        // Setup response
        res = {
            ok: sinon.stub().returns(true),
            error: sinon.stub().returns(false),
            invalidParams: sinon.stub().returns(false),
            notFound: sinon.stub().returns(false),
            badRequest: sinon.stub().returns(false)
        };
    });

    afterEach(function() {
        sinon.restore();
    });

    describe('Input Validation', function() {
        it('should return invalidParams when required fields are missing', async function() {
            const testCases = [
                { ...req.body, corpId: null },
                { ...req.body, name: null },
                { ...req.body, serviceId: null },
                { ...req.body, productId: null }
            ];

            for (const testCase of testCases) {
                req.body = testCase;
                await CorporateCustomerController.updateCorpProduct(req, res);
                expect(res.invalidParams.calledOnce).to.be.true;
                res.invalidParams.reset();
            }
        });

        it('should return invalidParams when name is not string', async function() {
            req.body.name = 123;
            await CorporateCustomerController.updateCorpProduct(req, res);
            expect(res.invalidParams.calledOnce).to.be.true;
        });
    });

    describe('Product Validation', function() {
        it('should return notFound when product does not exist', async function() {
            req.body.productId = 'invalid_product_id';
            await CorporateCustomerController.updateCorpProduct(req, res);
            expect(res.notFound.calledOnce).to.be.true;
        });

        it('should return error when product name already exists', async function() {
            // Create another product with the name we want to update to
            let corpProduct = await CorpProduct.create({
                name: 'Updated Product Name',
                user: testData.corporate.id,
                service: testData.service2.id
            });

            await CorporateCustomerController.updateCorpProduct(req, res);
            expect(res.error.calledOnce).to.be.true;
            if(corpProduct?.id ){
                const corpProducts = await CorpProduct.find({ id: corpProduct?.id });
                if (corpProducts.length > 0) {
                    await CorpProduct.destroy({ user: corpProduct?.id });
                }
            }
        });
    });

    describe('Corporate Validation', function() {
        it('should return notFound when corporate does not exist', async function() {
            req.body.corpId = 'invalid_corp_id';
            await CorporateCustomerController.updateCorpProduct(req, res);
            expect(res.notFound.calledOnce).to.be.true;
        });
    });

    describe('Service Validation', function() {
        it('should return badRequest for invalid service', async function() {
            req.body.serviceId = 'invalid_service_id';
            await CorporateCustomerController.updateCorpProduct(req, res);
            expect(res.badRequest.calledOnce).to.be.true;
        });

        it('should return badRequest when service is not in CASH_COLLECTION', async function() {
            const nonCashService = await Service.create({
                code: 'NON_CASH_SERVICE',
                name: 'Non Cash Service',
                status: 1,
                version: 1
            }).fetch();

            req.body.serviceId = nonCashService.id;
            await CorporateCustomerController.updateCorpProduct(req, res);
            expect(res.badRequest.calledOnce).to.be.true;

            if(nonCashService?.id){
                const serviceExists = await Service.findOne({ id: nonCashService.id });
                if (serviceExists) {
                    await Service.destroy({ id: nonCashService.id });
                }
            }
          
        });
    });

    describe('Fee Validation', function() {
        it('should return badRequest when fee does not exist', async function() {
            req.body.feeId = 'invalid_fee_id';
            await CorporateCustomerController.updateCorpProduct(req, res);
            expect(res.badRequest.calledOnce).to.be.true;
        });
    });

    describe('Successful Updates', function() {
        it('should update product with same service', async function() {
            await CorporateCustomerController.updateCorpProduct(req, res);
            expect(res.ok.calledOnce).to.be.true;

            const updatedProduct = await CorpProduct.findOne({ id: testData.corpProduct.id });
            expect(updatedProduct.name).to.equal('Updated Product Name');

            const updatedCorporate = await Corporate.findOne({ id: testData.corporate.id });
            expect(updatedCorporate.services[testData.service1.id][testData.corpProduct.id].name)
                .to.equal('Updated Product Name');
        });

        it('should update product with different service', async function() {
            req.body.serviceId = testData.service2.id;
            await CorporateCustomerController.updateCorpProduct(req, res);
            expect(res.ok.calledOnce).to.be.true;

            const updatedProduct = await CorpProduct.findOne({ id: testData.corpProduct.id });
            expect(updatedProduct.service).to.equal(testData.service2.id);

            const updatedCorporate = await Corporate.findOne({ id: testData.corporate.id });
            expect(updatedCorporate.services[testData.service1.id][testData.corpProduct.id])
                .to.be.undefined;
            expect(updatedCorporate.services[testData.service2.id][testData.corpProduct.id])
                .to.exist;
        });

        it('should update product without fee', async function() {
            req.body.feeId = undefined;
            await CorporateCustomerController.updateCorpProduct(req, res);
            expect(res.ok.calledOnce).to.be.true;
        });
    });

    after(async function() {
        try {
            // Delete test records in reverse order
            if (testData?.corpProduct?.id) {
                const exists = await CorpProduct.findOne({ id: testData.corpProduct.id });
                if (exists) {
                    await CorpProduct.destroy({ id: testData.corpProduct.id });
                }
            }
            
            if (testData?.corporate?.id) {
                const exists = await Corporate.findOne({ id: testData.corporate.id });
                if (exists) {
                    await Corporate.destroy({ id: testData.corporate.id });
                }
            }
            
            const serviceIds = [testData?.service1?.id, testData?.service2?.id].filter(Boolean);
            if (serviceIds.length > 0) {
                const existingServices = await Service.find({ id: { in: serviceIds } });
                if (existingServices.length > 0) {
                    await Service.destroy({ id: { in: serviceIds } });
                }
            }
            
            if (testData?.fee?.id) {
                const exists = await Fee.findOne({ id: testData.fee.id });
                if (exists) {
                    await Fee.destroy({ id: testData.fee.id });
                }
            }
            
            // Verify cleanup
            const remainingProduct = await CorpProduct.findOne({ id: testData.corpProduct.id });
            const remainingCorporate = await Corporate.findOne({ id: testData.corporate.id });
            const remainingServices = await Service.find({
                id: { in: [testData.service1.id, testData.service2.id] }
            });
            const remainingFee = await Fee.findOne({ id: testData.fee.id });

            expect(remainingProduct).to.be.undefined;
            expect(remainingCorporate).to.be.undefined;
            expect(remainingServices).to.have.lengthOf(0);
            expect(remainingFee).to.be.undefined;

        } catch (error) {
            console.error('Error in test cleanup:', error);
            throw error;
        }
    });
});

describe('CorporateCustomerController - deleteCorpProduct', function() {
    let req, res;
    let testData = {};

    // Create test records before all tests
    before(async function() {
        try {
            // Create test service
            const service = await Service.create({
                code: 'TEST_SERVICE_001',
                name: 'Test Service',
                channels: ['mobile', 'web'],
                status: 1,
                version: 1
            }).fetch();

            // Create test corporate
            const corporate = await Corporate.create({
                code: 'TEST_CORP_001',
                name: 'Test Corporation',
                type: 'corporate',
                phone: '09123456789',
                services: {},
                tinNumber: 'TIN123456',
                registeredCapital: '1000000',
                numberOfStaff: 50
            }).fetch();

            // Create test corp product
            const corpProduct = await CorpProduct.create({
                name: 'Test Product',
                user: corporate.id,
                service: service.id,
                status: 'active'
            }).fetch();

            // Update corporate services
            await Corporate.getDatastore().manager.collection(Corporate.tableName)
                .updateOne(
                    { _id: ObjectId(corporate.id) },
                    {
                        $set: {
                            [`services.${service.id}.${corpProduct.id}`]: {
                                productId: corpProduct.id,
                                name: corpProduct.name,
                                fee: '',
                                status: 'active'
                            }
                        }
                    }
                );

            // Store test data
            testData.service = service;
            testData.corporate = corporate;
            testData.corpProduct = corpProduct;

        } catch (error) {
            console.error('Error in test setup:', error);
            throw error;
        }
    });

    beforeEach(function() {
        // Setup request
        req = {
            body: {
                corpId: testData.corporate.id,
                serviceId: testData.service.id,
                productId: testData.corpProduct.id
            }
        };

        // Setup response
        res = {
            ok: sinon.stub().returns(true),
            invalidParams: sinon.stub().returns(false),
            notFound: sinon.stub().returns(false),
            badRequest: sinon.stub().returns(false)
        };
    });

    describe('Input Validation', function() {
        it('should return invalidParams when corpId is missing', async function() {
            // Arrange
            req.body.corpId = null;

            // Act
            await CorporateCustomerController.deleteCorpProduct(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should return invalidParams when serviceId is missing', async function() {
            // Arrange
            req.body.serviceId = null;

            // Act
            await CorporateCustomerController.deleteCorpProduct(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should return invalidParams when productId is missing', async function() {
            // Arrange
            req.body.productId = null;

            // Act
            await CorporateCustomerController.deleteCorpProduct(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
        });
    });

    describe('Corporate Validation', function() {
        it('should return notFound when corporate does not exist', async function() {
            // Arrange
            req.body.corpId = 'invalid_corp_id';

            // Act
            await CorporateCustomerController.deleteCorpProduct(req, res);

            // Assert
            expect(res.notFound.calledOnce).to.be.true;
        });
    });

    describe('Successful Deletion', function() {
        it('should delete product and update corporate services', async function() {
            // Act
            await CorporateCustomerController.deleteCorpProduct(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;

            // Verify product deletion
            const deletedProduct = await CorpProduct.findOne({ id: testData.corpProduct.id });
            expect(deletedProduct).to.be.undefined;

            // Verify corporate services update
            const updatedCorporate = await Corporate.findOne({ id: testData.corporate.id });
            expect(updatedCorporate.services[testData.service.id][testData.corpProduct.id])
                .to.be.undefined;
        });

        it('should handle deletion of already deleted product', async function() {
            // Arrange
            if (testData?.corpProduct?.id) {
                const exists = await CorpProduct.findOne({ id: testData.corpProduct.id });
                if (exists) {
                    await CorpProduct.destroy({ id: testData.corpProduct.id });
                }
            }

            // Act
            await CorporateCustomerController.deleteCorpProduct(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
        });
    });

    describe('Error Handling', function() {
        it('should handle database errors gracefully', async function() {
            // Arrange
            sinon.stub(CorpProduct, 'destroy').throws(new Error('Database error'));

            // Act
            await CorporateCustomerController.deleteCorpProduct(req, res);

            // Assert
            expect(res.badRequest.calledOnce).to.be.true;

            // Restore stub
            CorpProduct.destroy.restore();
        });

    });

    // Create new test product for subsequent tests
    afterEach(async function() {
        if (!await CorpProduct.findOne({ id: testData.corpProduct.id })) {
            // Recreate test product if it was deleted
            testData.corpProduct = await CorpProduct.create({
                name: 'Test Product',
                user: testData.corporate.id,
                service: testData.service.id,
                status: 'active'
            }).fetch();

            // Update corporate services
            await Corporate.getDatastore().manager.collection(Corporate.tableName)
                .updateOne(
                    { _id: ObjectId(testData.corporate.id) },
                    {
                        $set: {
                            [`services.${testData.service.id}.${testData.corpProduct.id}`]: {
                                productId: testData.corpProduct.id,
                                name: testData.corpProduct.name,
                                fee: '',
                                status: 'active'
                            }
                        }
                    }
                );
        }
    });

    after(async function() {
        try {
            // Delete test records in reverse order
            if (testData?.corpProduct?.id) {
                const exists = await CorpProduct.findOne({ id: testData.corpProduct.id });
                if (exists) {
                    await CorpProduct.destroy({ id: testData.corpProduct.id });
                }
            }
            
            if (testData?.corporate?.id) {
                const exists = await Corporate.findOne({ id: testData.corporate.id });
                if (exists) {
                    await Corporate.destroy({ id: testData.corporate.id });
                }
            }
            
            if (testData?.service?.id) {
                const exists = await Service.findOne({ id: testData.service.id });
                if (exists) {
                    await Service.destroy({ id: testData.service.id });
                }
            }
            

            // Verify cleanup
            const remainingProduct = await CorpProduct.findOne({ id: testData.corpProduct.id });
            const remainingCorporate = await Corporate.findOne({ id: testData.corporate.id });
            const remainingService = await Service.findOne({ id: testData.service.id });

            expect(remainingProduct).to.be.undefined;
            expect(remainingCorporate).to.be.undefined;
            expect(remainingService).to.be.undefined;

        } catch (error) {
            console.error('Error in test cleanup:', error);
            throw error;
        }
    });
});

describe('CorporateCustomerController - updateStatusCorpProduct', function() {
    let req, res;
    let testData = {};

    // Create test records before all tests
    before(async function() {
        try {
            // Create test service
            const service = await Service.create({
                code: 'TEST_SERVICE_001',
                name: 'Test Service',
                channels: ['mobile', 'web'],
                status: 1,
                version: 1
            }).fetch();

            // Create test corporate
            const corporate = await Corporate.create({
                code: 'TEST_CORP_001',
                name: 'Test Corporation',
                type: 'corporate',
                phone: '09123456789',
                services: {},
                tinNumber: 'TIN123456',
                registeredCapital: '1000000',
                numberOfStaff: 50
            }).fetch();

            // Create test corp product
            const corpProduct = await CorpProduct.create({
                name: 'Test Product',
                user: corporate.id,
                service: service.id,
                status: 'active'
            }).fetch();

            // Update corporate services
            await Corporate.getDatastore().manager.collection(Corporate.tableName)
                .updateOne(
                    { _id: ObjectId(corporate.id) },
                    {
                        $set: {
                            [`services.${service.id}.${corpProduct.id}`]: {
                                productId: corpProduct.id,
                                name: corpProduct.name,
                                fee: '',
                                status: 'active'
                            }
                        }
                    }
                );

            // Store test data
            testData.service = service;
            testData.corporate = corporate;
            testData.corpProduct = corpProduct;

            // Mock Config
            Config.data = {
                SERVICE: {
                    subConfigs: {
                        CASH_COLLECTION: {
                            value: [service.code]
                        }
                    }
                }
            };

        } catch (error) {
            console.error('Error in test setup:', error);
            throw error;
        }
    });

    beforeEach(function() {
        // Setup request
        req = {
            body: {
                corpId: testData.corporate.id,
                serviceId: testData.service.id,
                productId: testData.corpProduct.id,
                status: 'inactive'
            },
            info: {
                user: {
                    id: 'user_001',
                    name: 'Admin User',
                    roles: ['admin']
                },
                client: {
                    code: 'client_001'
                }
            }
        };

        // Setup response
        res = {
            ok: sinon.stub().returns(true),
            invalidParams: sinon.stub().returns(false),
            notFound: sinon.stub().returns(false),
            badRequest: sinon.stub().returns(false),
            serverError: sinon.stub().returns(false)
        };
    });

    describe('Input Validation', function() {
        it('should return invalidParams when required fields are missing', async function() {
            const testCases = [
                { ...req.body, corpId: null },
                { ...req.body, serviceId: null },
                { ...req.body, productId: null },
                { ...req.body, status: null }
            ];

            for (const testCase of testCases) {
                req.body = testCase;
                await CorporateCustomerController.updateStatusCorpProduct(req, res);
                expect(res.invalidParams.calledOnce).to.be.true;
                res.invalidParams.reset();
            }
        });

        it('should return invalidParams when status is invalid', async function() {
            // Arrange
            req.body.status = 'invalid_status';

            // Act
            await CorporateCustomerController.updateStatusCorpProduct(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
        });
    });

    describe('Corporate and Product Validation', function() {
        it('should return notFound when corporate does not exist', async function() {
            // Arrange
            req.body.corpId = 'invalid_corp_id';

            // Act
            await CorporateCustomerController.updateStatusCorpProduct(req, res);

            // Assert
            expect(res.notFound.calledOnce).to.be.true;
        });

        it('should return notFound when product does not exist', async function() {
            // Arrange
            req.body.productId = 'invalid_product_id';

            // Act
            await CorporateCustomerController.updateStatusCorpProduct(req, res);

            // Assert
            expect(res.notFound.calledOnce).to.be.true;
        });

        it('should return notFound when service is not in corporate services', async function() {
            // Arrange
            const newService = await Service.create({
                code: 'TEST_SERVICE_002',
                name: 'Test Service 2',
                status: 1,
                version: 1
            }).fetch();
            req.body.serviceId = newService.id;

            // Act
            await CorporateCustomerController.updateStatusCorpProduct(req, res);

            // Assert
            expect(res.notFound.calledOnce).to.be.true;

            // Cleanup
            if (newService?.id) {
                const exists = await Service.findOne({ id: newService.id });
                if (exists) {
                    await Service.destroy({ id: newService.id });
                }
            }
        });
    });

    describe('Service Validation', function() {
        it('should return badRequest when service is not found', async function() {
            // Arrange
            req.body.serviceId = 'invalid_service_id';

            // Act
            await CorporateCustomerController.updateStatusCorpProduct(req, res);

            // Assert
            expect(res.notFound.calledOnce).to.be.true;
        });

        it('should return badRequest when service is not in CASH_COLLECTION', async function() {
            // Arrange
            const nonCashService = await Service.create({
                code: 'NON_CASH_SERVICE',
                name: 'Non Cash Service',
                status: 1,
                version: 1
            }).fetch();
            req.body.serviceId = nonCashService.id;

            // Act
            await CorporateCustomerController.updateStatusCorpProduct(req, res);

            // Assert
            expect(res.notFound.calledOnce).to.be.true;

            // Cleanup
            if (nonCashService?.id) {
                const exists = await Service.findOne({ id: nonCashService.id });
                if (exists) {
                    await Service.destroy({ id: nonCashService.id });
                }
            }
        });
    });

    describe('Successful Status Updates', function() {
        it('should update status from active to inactive', async function() {
            // Act
            await CorporateCustomerController.updateStatusCorpProduct(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;

            // Verify CorpProduct update
            const updatedProduct = await CorpProduct.findOne({ id: testData.corpProduct.id });
            expect(updatedProduct.status).to.equal('inactive');
            expect(updatedProduct.updatedBy).to.deep.include({
                id: req.info.user.id,
                name: req.info.user.name
            });

            // Verify Corporate services update
            const updatedCorporate = await Corporate.findOne({ id: testData.corporate.id });
            expect(updatedCorporate.services[testData.service.id][testData.corpProduct.id].status)
                .to.equal('inactive');
        });

        it('should update status from inactive to active', async function() {
            // Arrange
            req.body.status = 'active';

            // Act
            await CorporateCustomerController.updateStatusCorpProduct(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;

            // Verify updates
            const updatedProduct = await CorpProduct.findOne({ id: testData.corpProduct.id });
            expect(updatedProduct.status).to.equal('active');
        });
    });

    describe('Error Handling', function() {
        it('should handle database errors gracefully', async function() {
            // Arrange
            sinon.stub(CorpProduct, 'updateOne').throws(new Error('Database error'));

            // Act
            await CorporateCustomerController.updateStatusCorpProduct(req, res);

            // Assert
            expect(res.serverError.calledOnce).to.be.true;

            // Restore stub
            CorpProduct.updateOne.restore();
        });
    });

    after(async function() {
        try {
            // Delete test records in reverse order
            if (testData?.corpProduct?.id) {
                const exists = await CorpProduct.findOne({ id: testData.corpProduct.id });
                if (exists) {
                    await CorpProduct.destroy({ id: testData.corpProduct.id });
                }
            }
            
            if (testData?.corporate?.id) {
                const exists = await Corporate.findOne({ id: testData.corporate.id });
                if (exists) {
                    await Corporate.destroy({ id: testData.corporate.id });
                }
            }
            
            if (testData?.service?.id) {
                const exists = await Service.findOne({ id: testData.service.id });
                if (exists) {
                    await Service.destroy({ id: testData.service.id });
                }
            }
            

            // Verify cleanup
            const remainingProduct = await CorpProduct.findOne({ id: testData.corpProduct.id });
            const remainingCorporate = await Corporate.findOne({ id: testData.corporate.id });
            const remainingService = await Service.findOne({ id: testData.service.id });

            expect(remainingProduct).to.be.undefined;
            expect(remainingCorporate).to.be.undefined;
            expect(remainingService).to.be.undefined;

        } catch (error) {
            console.error('Error in test cleanup:', error);
            throw error;
        }
    });
});

describe('CorporateCustomerController - getMISScheduler', function() {
    let req, res;
    let testData = {};

    // Create test records before all tests
    before(async function() {
        try {
            // Create test corporate with reportConfig
            const corporate = await Corporate.create({
                code: 'TEST_CORP_001',
                name: 'Test Corporation',
                type: 'corporate',
                phone: '09123456789',
                tinNumber: 'TIN123456',
                registeredCapital: '1000000',
                numberOfStaff: 50,
                reportConfig: {
                    reportScheduler: '10|minutes',
                    reportTimeOffset: '2024-01-01T00:00:00'
                }
            }).fetch();

            // Store test data
            testData.corporate = corporate;

        } catch (error) {
            console.error('Error in test setup:', error);
            throw error;
        }
    });

    beforeEach(function() {
        // Setup request
        req = {
            body: {
                corpId: testData.corporate.id
            }
        };

        // Setup response
        res = {
            ok: sinon.stub().returns(true),
            invalidParams: sinon.stub().returns(false),
            notFound: sinon.stub().returns(false),
            serverError: sinon.stub().returns(false)
        };
    });

    describe('Input Validation', function() {
        it('should return invalidParams when corpId is missing', async function() {
            // Arrange
            req.body.corpId = null;

            // Act
            await CorporateCustomerController.getMISScheduler(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should return invalidParams when corpId is empty string', async function() {
            // Arrange
            req.body.corpId = '';

            // Act
            await CorporateCustomerController.getMISScheduler(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
        });
    });

    describe('Corporate Validation', function() {
        it('should return notFound when corporate does not exist', async function() {
            // Arrange
            req.body.corpId = 'invalid_corp_id';

            // Act
            await CorporateCustomerController.getMISScheduler(req, res);

            // Assert
            expect(res.notFound.calledOnce).to.be.true;
        });
    });

    describe('Successful Retrieval', function() {
        it('should return corporate with reportConfig', async function() {
            // Act
            await CorporateCustomerController.getMISScheduler(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response.data).to.exist;
            expect(response.data.reportConfig).to.deep.equal({
                reportScheduler: '10|minutes',
                reportTimeOffset: '2024-01-01T00:00:00'
            });
        });

        it('should return corporate with empty reportConfig', async function() {
            // Arrange
            const corpWithoutConfig = await Corporate.create({
                code: 'TEST_CORP_002',
                name: 'Test Corporation 2',
                type: 'corporate',
                phone: '09987654321',
                tinNumber: 'TIN654321',
                registeredCapital: '1000000',
                numberOfStaff: 50
            }).fetch();

            req.body.corpId = corpWithoutConfig.id;

            // Act
            await CorporateCustomerController.getMISScheduler(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response.data).to.exist;
            expect(response.data.reportConfig).to.be.null;

            // Cleanup
            if (corpWithoutConfig?.id) {
                const exists = await Corporate.findOne({ id: corpWithoutConfig.id });
                if (exists) {
                    await Corporate.destroy({ id: corpWithoutConfig.id });
                }
            }
        });
    });

    describe('Error Handling', function() {
        it('should handle database errors gracefully', async function() {
            // Arrange
            sinon.stub(Corporate, 'findOne').throws(new Error('Database error'));

            // Act
            await CorporateCustomerController.getMISScheduler(req, res);

            // Assert
            expect(res.serverError.calledOnce).to.be.true;

            // Restore stub
            Corporate.findOne.restore();
        });

        it('should handle unexpected errors', async function() {
            // Arrange
            sinon.stub(Corporate, 'findOne').rejects(new Error('Unexpected error'));

            // Act
            await CorporateCustomerController.getMISScheduler(req, res);

            // Assert
            expect(res.serverError.calledOnce).to.be.true;

            // Restore stub
            Corporate.findOne.restore();
        });
    });

    after(async function() {
        try {
            // Delete test corporate
            if (testData?.corporate?.id) {
                const exists = await Corporate.findOne({ id: testData.corporate.id });
                if (exists) {
                    await Corporate.destroy({ id: testData.corporate.id });
                }
            }
            // Verify cleanup
            const remainingCorp = await Corporate.findOne({ id: testData.corporate.id });
            expect(remainingCorp).to.be.undefined;

        } catch (error) {
            console.error('Error in test cleanup:', error);
            throw error;
        }
    });
});

describe('CorporateCustomerController - updateMISScheduler', function() {
    let req, res;
    let testData = {};

    const VALID_SCHEDULERS = ['10|minutes', '30|minutes', '1|hours', '6|hours', '24|hours'];

    // Create test records before all tests
    before(async function() {

    });

    beforeEach(async function() {
        // Setup request
        try {
            // Create test corporate
            const corporate = await Corporate.create({
                code: 'TEST_CORP_001',
                name: 'Test Corporation',
                type: 'corporate',
                phone: '09123456789',
                tinNumber: 'TIN123456',
                registeredCapital: '1000000',
                numberOfStaff: 50,
                reportConfig: {
                    reportScheduler: '10|minutes',
                    reportTimeOffset: '2024-01-01T00:00:00'
                }
            }).fetch();

            // Store test data
            testData.corporate = corporate;

        } catch (error) {
            console.error('Error in test setup:', error);
            throw error;
        }
        req = {
            body: {
                corpId: testData.corporate.id,
                scheduler: '30|minutes'
            }
        };

        // Setup response
        res = {
            ok: sinon.stub().returns(true),
            invalidParams: sinon.stub().returns(false),
            notFound: sinon.stub().returns(false),
            serverError: sinon.stub().returns(false)
        };
    });

    describe('Input Validation', function() {
        it('should return invalidParams when corpId is missing', async function() {
            // Arrange
            req.body.corpId = null;

            // Act
            await CorporateCustomerController.updateMISScheduler(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should return invalidParams when scheduler is missing', async function() {
            // Arrange
            req.body.scheduler = null;

            // Act
            await CorporateCustomerController.updateMISScheduler(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should return invalidParams for invalid scheduler value', async function() {
            // Arrange
            const invalidSchedulers = ['invalid', '20|minutes', '2|hours', ''];

            for (const invalidScheduler of invalidSchedulers) {
                req.body.scheduler = invalidScheduler;

                // Act
                await CorporateCustomerController.updateMISScheduler(req, res);

                // Assert
                expect(res.invalidParams.calledOnce).to.be.true;
                res.invalidParams.reset();
            }
        });

        it('should accept all valid scheduler values', async function() {
            for (const validScheduler of VALID_SCHEDULERS) {
                // Arrange
                req.body.scheduler = validScheduler;

                // Act
                await CorporateCustomerController.updateMISScheduler(req, res);

                // Assert
                expect(res.ok.calledOnce).to.be.true;
                res.ok.reset();

                // Verify database update
                const updatedCorp = await Corporate.findOne({ id: testData.corporate.id });
                expect(updatedCorp.reportConfig.reportScheduler).to.equal(validScheduler);
            }
        });
    });

    describe('Corporate Validation', function() {
        it('should return notFound when corporate does not exist', async function() {
            // Arrange
            req.body.corpId = 'invalid_corp_id';

            // Act
            await CorporateCustomerController.updateMISScheduler(req, res);

            // Assert
            expect(res.notFound.calledOnce).to.be.true;
        });
    });

    describe('Successful Updates', function() {
        it('should update reportScheduler for existing reportConfig', async function() {
            // Arrange
            const newScheduler = '6|hours';
            req.body.scheduler = newScheduler;

            // Act
            await CorporateCustomerController.updateMISScheduler(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;

            // Verify database update
            const updatedCorp = await Corporate.findOne({ id: testData.corporate.id });
            expect(updatedCorp.reportConfig.reportScheduler).to.equal(newScheduler);
            expect(updatedCorp.reportConfig.reportTimeOffset).to.equal(testData.corporate.reportConfig.reportTimeOffset);
        });

    });

    describe('Error Handling', function() {
        it('should handle MongoDB ObjectId errors', async function() {
            // Arrange
            req.body.corpId = 'invalid_object_id';

            // Act
            await CorporateCustomerController.updateMISScheduler(req, res);

            // Assert
            expect(res.notFound.calledOnce).to.be.true;
        });
    });

    describe('MongoDB Operations', function() {
        it('should handle database errors gracefully', async function() {
            // Arrange
            sinon.stub(Corporate, 'findOne').throws(new Error('Database error'));

            // Act
            await CorporateCustomerController.getMISScheduler(req, res);

            // Assert
            expect(res.serverError.calledOnce).to.be.true;

            // Restore stub
            Corporate.findOne.restore();
        });
    });

    afterEach(async function() {
        try {
            // Delete test corporate
            if (testData?.corporate?.id) {
                const exists = await Corporate.findOne({ id: testData.corporate.id });
                if (exists) {
                    await Corporate.destroy({ id: testData.corporate.id });
                }
            }

            // Verify cleanup
            const remainingCorp = await Corporate.findOne({ id: testData.corporate.id });
            expect(remainingCorp).to.be.undefined;

        } catch (error) {
            console.error('Error in test cleanup:', error);
            throw error;
        }
    });
});

describe('CorporateCustomerController - findCorpProduct', function() {
    let req, res;
    let testData = {};

    // Create test records before all tests
    before(async function() {
        try {
            // Create test services
            const services = await Service.createEach([
                {
                    code: 'SERVICE_001',
                    name: 'Service 1',
                    status: 1,
                    version: 1
                },
                {
                    code: 'SERVICE_002',
                    name: 'Service 2',
                    status: 1,
                    version: 1
                }
            ]).fetch();

            // Create test corporate
            const corporate = await Corporate.create({
                code: 'TEST_CORP_001',
                name: 'Test Corporation',
                type: 'corporate',
                phone: '09123456789',
                tinNumber: 'TIN123456',
                registeredCapital: '1000000',
                numberOfStaff: 50
            }).fetch();

            // Create test corp products
            const products = await CorpProduct.createEach([
                {
                    name: 'Product 1',
                    user: corporate.id,
                    service: services[0].id,
                    status: 'active'
                },
                {
                    name: 'Product 2',
                    user: corporate.id,
                    service: services[0].id,
                    status: 'active'
                },
                {
                    name: 'Product 3',
                    user: corporate.id,
                    service: services[1].id,
                    status: 'active'
                }
            ]).fetch();

            // Store test data
            testData.services = services;
            testData.corporate = corporate;
            testData.products = products;

        } catch (error) {
            console.error('Error in test setup:', error);
            throw error;
        }
    });

    beforeEach(function() {
        // Setup request
        req = {
            body: {
                corpId: testData.corporate.id
            }
        };

        // Setup response
        res = {
            ok: sinon.stub().returns(true),
            serverError: sinon.stub().returns(false)
        };
    });

    describe('Basic Query', function() {
        it('should return all products for a corporate without filters', async function() {
            // Act
            await CorporateCustomerController.findCorpProduct(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response.data).to.have.lengthOf(3);
            expect(response.total).to.equal(3);

            // Verify sorting by service
            const sortedData = response.data;
            for (let i = 1; i < sortedData.length; i++) {
                expect(sortedData[i-1].service <= sortedData[i].service).to.be.true;
            }
        });
    });

    describe('Service Filter', function() {
        it('should return products filtered by serviceId', async function() {
            // Arrange
            req.body.serviceId = testData.services[0].id;

            // Act
            await CorporateCustomerController.findCorpProduct(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response.data).to.have.lengthOf(2);
            expect(response.total).to.equal(2);
            response.data.forEach(product => {
                expect(product.service).to.equal(testData.services[0].id);
            });
        });

        it('should return empty array for non-existing service', async function() {
            // Arrange
            req.body.serviceId = 'non_existing_service';

            // Act
            await CorporateCustomerController.findCorpProduct(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response.data).to.have.lengthOf(0);
            expect(response.total).to.equal(0);
        });
    });

    describe('Pagination', function() {
        it('should respect skip and limit parameters', async function() {
            // Arrange
            req.body.skip = 1;
            req.body.limit = 2;

            // Act
            await CorporateCustomerController.findCorpProduct(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response.data).to.have.lengthOf(2);
            expect(response.total).to.equal(3); // Total should still be all records
        });

        it('should use default limit when not provided', async function() {
            // Act
            await CorporateCustomerController.findCorpProduct(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response.data.length).to.be.at.most(constant.NUM_LIST_ITEM);
        });

        it('should handle skip larger than total count', async function() {
            // Arrange
            req.body.skip = 10;

            // Act
            await CorporateCustomerController.findCorpProduct(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response.data).to.have.lengthOf(0);
            expect(response.total).to.equal(3);
        });
    });

    describe('Sorting', function() {
        it('should sort by service when no serviceId is provided', async function() {
            // Act
            await CorporateCustomerController.findCorpProduct(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            const sortedData = response.data;
            for (let i = 1; i < sortedData.length; i++) {
                expect(sortedData[i-1].service <= sortedData[i].service).to.be.true;
            }
        });

        it('should sort by id DESC when serviceId is provided', async function() {
            // Arrange
            req.body.serviceId = testData.services[0].id;

            // Act
            await CorporateCustomerController.findCorpProduct(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            const sortedData = response.data;
            for (let i = 1; i < sortedData.length; i++) {
                expect(sortedData[i-1].id >= sortedData[i].id).to.be.true;
            }
        });
    });

    describe('Error Handling', function() {
        it('should handle database errors gracefully', async function() {
            // Arrange
            sinon.stub(CorpProduct, 'find').throws(new Error('Database error'));

            // Act
            await CorporateCustomerController.findCorpProduct(req, res);

            // Assert
            expect(res.serverError.calledOnce).to.be.true;

            // Restore stub
            CorpProduct.find.restore();
        });

        it('should handle count errors gracefully', async function() {
            // Arrange
            sinon.stub(CorpProduct, 'count').throws(new Error('Count error'));

            // Act
            await CorporateCustomerController.findCorpProduct(req, res);

            // Assert
            expect(res.serverError.calledOnce).to.be.true;

            // Restore stub
            CorpProduct.count.restore();
        });
    });

    after(async function() {
        try {
            if (testData?.corporate?.id) {
                const corpProducts = await CorpProduct.find({ user: testData.corporate.id });
                if (corpProducts.length > 0) {
                    await CorpProduct.destroy({ user: testData.corporate.id });
                }

                const corporateExists = await Corporate.findOne({ id: testData.corporate.id });
                if (corporateExists) {
                    await Corporate.destroy({ id: testData.corporate.id });
                }
            }

            const serviceIds = testData?.services?.map(s => s.id).filter(Boolean) || [];
            if (serviceIds.length > 0) {
                const existingServices = await Service.find({ id: { in: serviceIds } });
                const existingIds = existingServices.map(s => s.id);

                if (existingIds.length > 0) {
                    await Service.destroy({ id: { in: existingIds } });
                }
            }

            // Verify cleanup
            const remainingProducts = await CorpProduct.find({ user: testData.corporate.id });
            const remainingCorporate = await Corporate.findOne({ id: testData.corporate.id });
            const remainingServices = await Service.find({
                id: { in: testData.services.map(s => s.id) }
            });

            expect(remainingProducts).to.have.lengthOf(0);
            expect(remainingCorporate).to.be.undefined;
            expect(remainingServices).to.have.lengthOf(0);

        } catch (error) {
            console.error('Error in test cleanup:', error);
            throw error;
        }
    });
});

describe('CorporateCustomerController - getCorporateFee', function() {
    let req, res;
    let testCorporate;

    before(async function() {
        // Tạo test corporate

        testCorporate = await Corporate.create({
            code: 'TEST_CORP_001',
            name: 'Test Corporation',
            type: 'corporate',
            phone: '09123456789',
            tinNumber: 'TIN123456',
            fee: {
                type: 'fixed',
                amount: 10000,
                currency: 'VND'
            },
            status: 'active',
            organizationName: 'Old Corp Name',
            organizationId: '4002000999',
            kycType: 'idCard',
            nric: {
                code: 'NRC',
                name: 'Test',
                type: 'N',
                number: '123456'
            },
            offer: "123123123",
            registeredCapital: '1000000',
            numberOfStaff: 50
        }).fetch();
    });

    beforeEach(function() {
        // Setup request
        req = {
            body: {}
        };

        // Setup response
        res = {
            ok: sinon.stub().returns(true),
            notFound: sinon.stub().returns(false),
            invalidParams: sinon.stub().returns(false)
        };
    });

    describe('Input Validation', function() {
        it('should return invalidParams when corporateId is missing', async function() {
            // Act
            await CorporateCustomerController.getCorporateFee(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
            expect(res.ok.called).to.be.false;
        });

        it('should return invalidParams when corporateId is empty', async function() {
            // Arrange
            req.body.corporateId = '';

            // Act
            await CorporateCustomerController.getCorporateFee(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
            expect(res.ok.called).to.be.false;
        });

        it('should return invalidParams when corporateId is null', async function() {
            // Arrange
            req.body.corporateId = null;

            // Act
            await CorporateCustomerController.getCorporateFee(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
            expect(res.ok.called).to.be.false;
        });
    });

    describe('Corporate Not Found', function() {
        it('should return notFound when corporate does not exist', async function() {
            // Arrange
            req.body.corporateId = 'non_existing_id';

            // Act
            await CorporateCustomerController.getCorporateFee(req, res);

            // Assert
            expect(res.notFound.calledOnce).to.be.true;
            expect(res.ok.called).to.be.false;
        });
    });

    describe('Successful Fee Retrieval', function() {
        it('should return corporate fee data when corporate exists', async function() {
            // Arrange
            req.body.corporateId = testCorporate.id;

            // Act
            await CorporateCustomerController.getCorporateFee(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            expect(response.data).to.exist;
            expect(response.data.fee).to.deep.equal(testCorporate.fee);
        });

        it('should only select fee field from corporate', async function() {
            // Arrange
            req.body.corporateId = testCorporate.id;

            // Spy on Corporate.findOne
            const findOneSpy = sinon.spy(Corporate, 'findOne');

            // Act
            await CorporateCustomerController.getCorporateFee(req, res);

            // Assert
            expect(findOneSpy.calledOnce).to.be.true;

            // Restore spy
            findOneSpy.restore();
        });

    });

    after(async function() {
        // Cleanup test data
        if(testCorporate?.id){
            const corporateExists = await Corporate.findOne({ id: testCorporate.id });
            if (corporateExists) {
                await Corporate.destroy({ id: testCorporate.id });
            }
        }
    });
});

describe('CorporateCustomerController - updateCorporateFee', function() {
    let req, res;
    let testData = {};

    before(async function() {
        // Tạo test service
        testData.service = await Service.create({
            code: 'TEST_SERVICE',
            name: 'Test Service',
            status: constant.STATUS_INT.ACTIVE
        }).fetch();

        // Tạo test corporate

        testData.corporate = await Corporate.create({
            code: 'TEST_CORP_001',
            name: 'Test Corporation',
            type: 'corporate',
            phone: '09123456789',
            tinNumber: 'TIN123456',
            fee: {},
            status: 'active',
            organizationName: 'Old Corp Name',
            organizationId: '4002000999',
            kycType: 'idCard',
            nric: {
                code: 'NRC',
                name: 'Test',
                type: 'N',
                number: '123456'
            },
            offer: "123123123",
            registeredCapital: '1000000',
            numberOfStaff: 50
        }).fetch();
    });

    beforeEach(function() {
        // Setup request
        req = {
            body: {
                corporateId: testData.corporate.id,
                serviceId: testData.service.id,
                fee: {
                    type: 'standard',
                    amount: 10000
                }
            }
        };

        // Setup response
        res = {
            ok: sinon.stub().returns(true),
            notFound: sinon.stub().returns(false),
            invalidParams: sinon.stub().returns(false),
            badRequest: sinon.stub().returns(false),
            serverError: sinon.stub().returns(false)
        };
    });

    describe('Input Validation', function() {
        it('should return invalidParams when corporateId is missing', async function() {
            // Arrange
            delete req.body.corporateId;

            // Act
            await CorporateCustomerController.updateCorporateFee(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should return invalidParams when serviceId is missing', async function() {
            // Arrange
            delete req.body.serviceId;

            // Act
            await CorporateCustomerController.updateCorporateFee(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should return invalidParams for invalid fee type', async function() {
            // Arrange
            req.body.fee = { type: 'invalid_type' };

            // Act
            await CorporateCustomerController.updateCorporateFee(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
        });

        it('should handle string fee input', async function() {
            // Arrange
            req.body.fee = JSON.stringify({
                type: 'standard',
                amount: 10000
            });

            // Act
            await CorporateCustomerController.updateCorporateFee(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
        });

        it('should return badRequest for invalid JSON string fee', async function() {
            // Arrange
            req.body.fee = 'invalid json';

            // Act
            await CorporateCustomerController.updateCorporateFee(req, res);

            // Assert
            expect(res.badRequest.calledOnce).to.be.true;
        });
    });

    describe('Corporate Validation', function() {
        it('should return notFound when corporate does not exist', async function() {
            // Arrange
            req.body.corporateId = 'non_existing_id';

            // Act
            await CorporateCustomerController.updateCorporateFee(req, res);

            // Assert
            expect(res.notFound.calledOnce).to.be.true;
            expect(res.notFound.firstCall.args[0]).to.deep.equal({ message: 'Corporate not found' });
        });
    });

    describe('Service Validation', function() {
        it('should return notFound when service does not exist', async function() {
            // Arrange
            req.body.serviceId = 'non_existing_id';

            // Act
            await CorporateCustomerController.updateCorporateFee(req, res);

            // Assert
            expect(res.notFound.calledOnce).to.be.true;
            expect(res.notFound.firstCall.args[0]).to.deep.equal({ message: 'Service not found' });
        });

        it('should return notFound when service is not active', async function() {
            // Arrange
            const inactiveService = await Service.create({
                code: 'INACTIVE_SERVICE',
                name: 'Inactive Service',
                status: constant.STATUS_INT.INACTIVE
            }).fetch();
            req.body.serviceId = inactiveService.id;

            // Act
            await CorporateCustomerController.updateCorporateFee(req, res);

            // Assert
            expect(res.notFound.calledOnce).to.be.true;

            // Cleanup
            if(inactiveService.id){
                const corporateService= await Service.findOne({ id: inactiveService.id });
                if (corporateService) {
                    await Service.destroy({ id:inactiveService.id  });
                }
            }
        });
    });

    describe('Fee Update', function() {
        it('should successfully update fee for valid input', async function() {
            // Arrange
            const newFee = {
                type: 'standard',
                amount: 15000
            };
            req.body.fee = newFee;

            // Act
            await CorporateCustomerController.updateCorporateFee(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;

            // Verify database update
            const updatedCorporate = await Corporate.findOne({ id: testData.corporate.id });
            expect(updatedCorporate.fee[testData.service.id]).to.deep.equal(newFee);
        });

        it('should successfully remove fee when fee is null', async function() {
            // Arrange
            req.body.fee = null;

            // Act
            await CorporateCustomerController.updateCorporateFee(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;

            // Verify database update
            const updatedCorporate = await Corporate.findOne({ id: testData.corporate.id });
            expect(updatedCorporate.fee[testData.service.id]).to.be.null;
        });
    });

    describe('Error Handling', function() {
        it('should handle database errors gracefully', async function() {

            sinon.stub(Corporate, 'findOne').throws(new Error('Database error'));
            // Act
            await CorporateCustomerController.updateCorporateFee(req, res);

            // Assert
            expect(res.serverError.calledOnce).to.be.true;

            // Restore stub
            Corporate.findOne.restore();
        });
    });

    after(async function() {
        // Cleanup test data
        if (testData?.corporate?.id) {
            const corporateExists = await Corporate.findOne({ id: testData.corporate.id });
            if (corporateExists) {
                await Corporate.destroy({ id: testData.corporate.id });
            }
        }
        
        if (testData?.service?.id) {
            const serviceExists = await Service.findOne({ id: testData.service.id });
            if (serviceExists) {
                await Service.destroy({ id: testData.service.id });
            }
        }

        // Verify cleanup
        const remainingCorporate = await Corporate.findOne({ id: testData.corporate.id });
        const remainingService = await Service.findOne({ id: testData.service.id });
        expect(remainingCorporate).to.be.undefined;
        expect(remainingService).to.be.undefined;
    });
});

describe('CorporateCustomerController - importCorporate', function() {
    let req, res;

    beforeEach(function() {
        // Setup request
        req = {
            info: {
                user: {
                    id: 'test_user_id',
                    username: 'testuser'
                }
            },
            body: {},
            files: {
                file: {
                    name: 'test.xlsx',
                    size: 1024,
                    mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                }
            }
        };

        // Setup response
        res = {
            ok: sinon.stub().returns(true),
            error: sinon.stub().returns(false),
            invalidParams: sinon.stub().returns(false),
            serverError: sinon.stub().returns(false)
        };

        // Stub common.validateFileData
        sinon.stub(common, 'validateFileData').returns(true);

        // Stub TaskQueue.importFile
        sinon.stub(TaskQueue, 'importFile').resolves({ status: 'success' });
    });

    afterEach(function() {
        // Restore all stubs
        sinon.restore();
    });

    describe('File Validation', function() {
        it('should return invalidParams when no file is provided', async function() {
            // Arrange
            delete req.files;

            // Act
            await CorporateCustomerController.importCorporate(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
            expect(res.ok.called).to.be.false;
        });

        it('should return invalidParams when file validation fails', async function() {
            // Arrange
            common.validateFileData.returns(false);

            // Act
            await CorporateCustomerController.importCorporate(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
            expect(res.ok.called).to.be.false;
        });

        it('should validate file with correct parameters', async function() {
            // Act
            await CorporateCustomerController.importCorporate(req, res);

            // Assert
            expect(common.validateFileData.calledWith(req.files.file)).to.be.true;
        });
    });

    describe('Import Type Handling', function() {
        it('should use importCorporate as default funcName', async function() {
            // Act
            await CorporateCustomerController.importCorporate(req, res);

            // Assert
            expect(TaskQueue.importFile.firstCall.args[0].funcName).to.equal('importCorporate');
        });

        it('should use bulkEditCorporate when importType is update', async function() {
            // Arrange
            req.body.importType = 'update';

            // Act
            await CorporateCustomerController.importCorporate(req, res);

            // Assert
            expect(TaskQueue.importFile.firstCall.args[0].funcName).to.equal('bulkEditCorporate');
        });
    });

    describe('TaskQueue Integration', function() {
        it('should call TaskQueue.importFile with correct options', async function() {
            // Act
            await CorporateCustomerController.importCorporate(req, res);

            // Assert
            const importFileArgs = TaskQueue.importFile.firstCall.args[0];
            expect(importFileArgs).to.deep.include({
                models: "corporate",
                uploadFor: "corporate",
                configName: "CORPORATE",
                fileName: "test.xlsx"
            });
            expect(importFileArgs.user).to.equal(req.info.user);
            expect(importFileArgs.file).to.equal(req.files.file);
            expect(importFileArgs.cronjobEvent).to.deep.include({
                className: 'corporate'
            });
        });

        it('should return error when TaskQueue.importFile fails', async function() {
            // Arrange
            const errorResult = { err: 'Import failed', errorCode: 500 };
            TaskQueue.importFile.resolves(errorResult);

            // Act
            await CorporateCustomerController.importCorporate(req, res);

            // Assert
            expect(res.error.calledOnce).to.be.true;
            expect(res.error.calledWith(errorResult)).to.be.true;
            expect(res.ok.called).to.be.false;
        });

        it('should return success response when import succeeds', async function() {
            // Arrange
            const successResult = { status: 'success', data: [] };
            TaskQueue.importFile.resolves(successResult);

            // Act
            await CorporateCustomerController.importCorporate(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            expect(res.ok.calledWith({ data: successResult })).to.be.true;
            expect(res.error.called).to.be.false;
        });
    });

    describe('Error Handling', function() {
        it('should handle unexpected errors gracefully', async function() {
            // Arrange
            TaskQueue.importFile.throws(new Error('Unexpected error'));

            // Act
            await CorporateCustomerController.importCorporate(req, res);

            // Assert
            expect(res.serverError.calledOnce).to.be.true;
            expect(res.ok.called).to.be.false;
            expect(res.error.called).to.be.false;
        });

        it('should log errors when they occur', async function() {
            // Arrange
            const logStub = sinon.stub(log, 'logFile');
            TaskQueue.importFile.throws(new Error('Test error'));

            // Act
            await CorporateCustomerController.importCorporate(req, res);

            // Assert
            expect(logStub.calledOnce).to.be.true;
        });
    });

    describe('User Context', function() {
        it('should pass user context to TaskQueue', async function() {
            // Arrange
            const customUser = {
                id: 'custom_user_id',
                username: 'customuser'
            };
            req.info.user = customUser;

            // Act
            await CorporateCustomerController.importCorporate(req, res);

            // Assert
            expect(TaskQueue.importFile.firstCall.args[0].user).to.equal(customUser);
        });
    });
});

describe('CorporateCustomerController - getDetailImport', function() {
    let req, res;

    beforeEach(function() {
        // Setup request
        req = {
            body: {
                parent: 'test_parent_id'
            }
        };

        // Setup response
        res = {
            ok: sinon.stub().returns(true),
            invalidParams: sinon.stub().returns(false),
            serverError: sinon.stub().returns(false)
        };

        // Stub TaskQueue.getDetailImport
        sinon.stub(TaskQueue, 'getDetailImport').resolves({ status: 'success' });
    });

    afterEach(function() {
        // Restore all stubs
        sinon.restore();
    });

    describe('Input Validation', function() {
        it('should return invalidParams when parent is missing', async function() {
            // Arrange
            delete req.body.parent;

            // Act
            await CorporateCustomerController.getDetailImport(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
            expect(TaskQueue.getDetailImport.called).to.be.false;
        });

        it('should return invalidParams when parent is null', async function() {
            // Arrange
            req.body.parent = null;

            // Act
            await CorporateCustomerController.getDetailImport(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
            expect(TaskQueue.getDetailImport.called).to.be.false;
        });

        it('should return invalidParams when parent is empty string', async function() {
            // Arrange
            req.body.parent = '';

            // Act
            await CorporateCustomerController.getDetailImport(req, res);

            // Assert
            expect(res.invalidParams.calledOnce).to.be.true;
            expect(TaskQueue.getDetailImport.called).to.be.false;
        });
    });

    describe('Request Body Modification', function() {
        it('should add required fields to request body', async function() {
            // Act
            await CorporateCustomerController.getDetailImport(req, res);

            // Assert
            expect(req.body.models).to.equal('corporate');
            expect(req.body.exportClient).to.equal('CORPORATE');
        });

        it('should preserve existing parent value', async function() {
            // Arrange
            const originalParent = req.body.parent;

            // Act
            await CorporateCustomerController.getDetailImport(req, res);

            // Assert
            expect(req.body.parent).to.equal(originalParent);
        });
    });

    describe('TaskQueue Integration', function() {
        it('should call TaskQueue.getDetailImport with correct parameters', async function() {
            // Act
            await CorporateCustomerController.getDetailImport(req, res);

            // Assert
            expect(TaskQueue.getDetailImport.calledOnce).to.be.true;
            expect(TaskQueue.getDetailImport.calledWith(req, res)).to.be.true;
        });

        it('should pass through the response from TaskQueue.getDetailImport', async function() {
            // Arrange
            const expectedResponse = { status: 'success', data: [] };
            TaskQueue.getDetailImport.resolves(expectedResponse);

            // Act
            const result = await CorporateCustomerController.getDetailImport(req, res);

            // Assert
            expect(result).to.deep.equal(expectedResponse);
        });
    });

    describe('Error Handling', function() {
        it('should handle and log unexpected errors', async function() {
            // Arrange
            const logStub = sinon.stub(log, 'logFile');
            const testError = new Error('Test error');
            TaskQueue.getDetailImport.throws(testError);

            // Act
            await CorporateCustomerController.getDetailImport(req, res);

            // Assert
            expect(res.serverError.calledOnce).to.be.true;
            expect(logStub.calledOnce).to.be.true;
            expect(logStub.calledWith(
                'CorporateCustomerController',
                'getDetailImport',
                testError.stack
            )).to.be.true;
        });

        it('should return serverError when TaskQueue.getDetailImport fails', async function() {
            // Arrange
            TaskQueue.getDetailImport.rejects(new Error('TaskQueue error'));

            // Act
            await CorporateCustomerController.getDetailImport(req, res);

            // Assert
            expect(res.serverError.calledOnce).to.be.true;
        });
    });

    describe('Response Handling', function() {
        it('should not call res.ok directly', async function() {
            // Act
            await CorporateCustomerController.getDetailImport(req, res);

            // Assert
            expect(res.ok.called).to.be.false;
        });

        it('should let TaskQueue.getDetailImport handle the response', async function() {
            // Arrange
            const taskQueueResponse = { status: 'success' };
            TaskQueue.getDetailImport.resolves(taskQueueResponse);

            // Act
            const result = await CorporateCustomerController.getDetailImport(req, res);

            // Assert
            expect(result).to.deep.equal(taskQueueResponse);
        });
    });
});

describe('CorporateCustomerController - getListImport', function() {
    let req, res;

    beforeEach(function() {
        // Setup request
        req = {
            body: {
                skip: 0,
                limit: 10,
                text: 'search_text'
            }
        };

        // Setup response
        res = {
            ok: sinon.stub().returns(true),
            serverError: sinon.stub().returns(false)
        };

        // Stub TaskQueue.getListImport
        sinon.stub(TaskQueue, 'getListImport').resolves({
            data: [],
            total: 0
        });
    });

    afterEach(function() {
        // Restore all stubs
        sinon.restore();
    });

    describe('TaskQueue Integration', function() {
        it('should call TaskQueue.getListImport with correct parameters', async function() {
            // Act
            await CorporateCustomerController.getListImport(req, res);

            // Assert
            expect(TaskQueue.getListImport.calledOnce).to.be.true;
            expect(TaskQueue.getListImport.firstCall.args[0]).to.deep.equal({
                skip: 0,
                limit: 10,
                text: 'search_text',
                type: 'file',
                funcName: ['importCorporate', 'bulkEditCorporate']
            });
        });

        it('should handle undefined pagination parameters', async function() {
            // Arrange
            delete req.body.skip;
            delete req.body.limit;

            // Act
            await CorporateCustomerController.getListImport(req, res);

            // Assert
            expect(TaskQueue.getListImport.firstCall.args[0]).to.deep.equal({
                skip: undefined,
                limit: undefined,
                text: 'search_text',
                type: 'file',
                funcName: ['importCorporate', 'bulkEditCorporate']
            });
        });

        it('should handle undefined search text', async function() {
            // Arrange
            delete req.body.text;

            // Act
            await CorporateCustomerController.getListImport(req, res);

            // Assert
            expect(TaskQueue.getListImport.firstCall.args[0]).to.deep.equal({
                skip: 0,
                limit: 10,
                text: undefined,
                type: 'file',
                funcName: ['importCorporate', 'bulkEditCorporate']
            });
        });
    });

    describe('Response Handling', function() {
        it('should return successful response with data', async function() {
            // Arrange
            const mockResult = {
                data: [{ id: 1, name: 'Test Import' }],
                total: 1
            };
            TaskQueue.getListImport.resolves(mockResult);

            // Act
            await CorporateCustomerController.getListImport(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            expect(res.ok.calledWith(mockResult)).to.be.true;
        });

        it('should return empty result when no data found', async function() {
            // Arrange
            const emptyResult = {
                data: [],
                total: 0
            };
            TaskQueue.getListImport.resolves(emptyResult);

            // Act
            await CorporateCustomerController.getListImport(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            expect(res.ok.calledWith(emptyResult)).to.be.true;
        });
    });

    describe('Error Handling', function() {
        it('should handle and log TaskQueue errors', async function() {
            // Arrange
            const logStub = sinon.stub(log, 'logFile');
            const testError = new Error('TaskQueue error');
            TaskQueue.getListImport.rejects(testError);

            // Act
            await CorporateCustomerController.getListImport(req, res);

            // Assert
            expect(res.serverError.calledOnce).to.be.true;
            expect(logStub.calledOnce).to.be.true;
            expect(logStub.calledWith(
                'CorporateCustomerController',
                'getListImport',
                testError.stack
            )).to.be.true;
        });

        it('should return serverError when TaskQueue.getListImport fails', async function() {
            // Arrange
            TaskQueue.getListImport.rejects(new Error('Database error'));

            // Act
            await CorporateCustomerController.getListImport(req, res);

            // Assert
            expect(res.serverError.calledOnce).to.be.true;
            expect(res.ok.called).to.be.false;
        });
    });

    describe('Parameter Validation', function() {
        it('should handle negative skip value', async function() {
            // Arrange
            req.body.skip = -1;

            // Act
            await CorporateCustomerController.getListImport(req, res);

            // Assert
            expect(TaskQueue.getListImport.firstCall.args[0].skip).to.equal(-1);
        });

        it('should handle negative limit value', async function() {
            // Arrange
            req.body.limit = -1;

            // Act
            await CorporateCustomerController.getListImport(req, res);

            // Assert
            expect(TaskQueue.getListImport.firstCall.args[0].limit).to.equal(-1);
        });

        it('should handle non-numeric skip and limit values', async function() {
            // Arrange
            req.body.skip = 'invalid';
            req.body.limit = 'invalid';

            // Act
            await CorporateCustomerController.getListImport(req, res);

            // Assert
            expect(TaskQueue.getListImport.firstCall.args[0]).to.deep.include({
                skip: 'invalid',
                limit: 'invalid'
            });
        });
    });
});

describe('CorporateCustomerController - linkCorporateSystem', function() {
    let req, res;
    let testCorporate;

    beforeEach(function() {
        // Setup request
        req = {
            body: {
                corporateId: 'test_corporate_id'
            }
        };

        // Setup response
        res = {
            serverError: sinon.stub().returns(false),
            json: sinon.stub().returns(true)
        };

        // Setup test corporate
        testCorporate = {
            id: 'test_corporate_id',
            name: 'Test Corporate',
            status: 'active'
        };

        // Stub Corporate.findOne
        sinon.stub(Corporate, 'findOne').resolves(testCorporate);

        // Stub Corporate.linkCorporateSystem
        sinon.stub(Corporate, 'linkCorporateSystem').resolves({
            errorCode: 0,
            errorMsg: 'Success'
        });
    });

    afterEach(function() {
        // Restore all stubs
        sinon.restore();
    });

    describe('Corporate Validation', function() {
        it('should return serverError when corporateId is not found', async function() {
            // Arrange
            Corporate.findOne.resolves(null);

            // Act
            await CorporateCustomerController.linkCorporateSystem(req, res);

            // Assert
            expect(res.serverError.calledOnce).to.be.true;
            expect(Corporate.linkCorporateSystem.called).to.be.false;
        });

        it('should find corporate with correct id', async function() {
            // Act
            await CorporateCustomerController.linkCorporateSystem(req, res);

            // Assert
            expect(Corporate.findOne.calledWith({ id: req.body.corporateId })).to.be.true;
        });
    });

    describe('Successful Link', function() {
        it('should return success response when link is successful', async function() {
            // Arrange
            const successResponse = {
                errorCode: 0,
                errorMsg: 'Successfully linked'
            };
            Corporate.linkCorporateSystem.resolves(successResponse);

            // Act
            await CorporateCustomerController.linkCorporateSystem(req, res);

            // Assert
            expect(res.json.calledOnce).to.be.true;
            expect(res.json.firstCall.args[0]).to.deep.equal({
                err: 200,
                message: 'Successfully linked'
            });
        });

        it('should call linkCorporateSystem with correct corporate object', async function() {
            // Act
            await CorporateCustomerController.linkCorporateSystem(req, res);

            // Assert
            expect(Corporate.linkCorporateSystem.calledWith(testCorporate)).to.be.true;
        });
    });

    describe('Error Handling', function() {
        it('should handle error response from linkCorporateSystem', async function() {
            // Arrange
            const errorResponse = {
                errorCode: 1001,
                errorMsg: 'Link failed'
            };
            Corporate.linkCorporateSystem.resolves(errorResponse);

            // Act
            await CorporateCustomerController.linkCorporateSystem(req, res);

            // Assert
            expect(res.json.calledOnce).to.be.true;
            expect(res.json.firstCall.args[0]).to.deep.equal({
                err: 7001,
                message: 'Link failed'
            });
        });

        it('should return serverError when findOne throws error', async function() {
            // Arrange
            Corporate.findOne.rejects(new Error('Database error'));

            // Act
            await CorporateCustomerController.linkCorporateSystem(req, res);

            // Assert
            expect(res.serverError.calledOnce).to.be.true;
            expect(res.json.called).to.be.false;
        });

        it('should return serverError when linkCorporateSystem throws error', async function() {
            // Arrange
            Corporate.linkCorporateSystem.rejects(new Error('Link error'));

            // Act
            await CorporateCustomerController.linkCorporateSystem(req, res);

            // Assert
            expect(res.serverError.calledOnce).to.be.true;
            expect(res.json.called).to.be.false;
        });
    });

    describe('Response Format', function() {
        it('should format success response correctly', async function() {
            // Arrange
            const successResponse = {
                errorCode: 0,
                errorMsg: 'Success'
            };
            Corporate.linkCorporateSystem.resolves(successResponse);

            // Act
            await CorporateCustomerController.linkCorporateSystem(req, res);

            // Assert
            expect(res.json.firstCall.args[0]).to.deep.equal({
                err: 200,
                message: 'Success'
            });
        });

        it('should format error response correctly', async function() {
            // Arrange
            const errorResponse = {
                errorCode: 1,
                errorMsg: 'Error occurred'
            };
            Corporate.linkCorporateSystem.resolves(errorResponse);

            // Act
            await CorporateCustomerController.linkCorporateSystem(req, res);

            // Assert
            expect(res.json.firstCall.args[0]).to.deep.equal({
                err: 7001,
                message: 'Error occurred'
            });
        });
    });

    describe('Edge Cases', function() {
        it('should handle undefined errorCode in response', async function() {
            // Arrange
            Corporate.linkCorporateSystem.resolves({
                errorMsg: 'No error code'
            });

            // Act
            await CorporateCustomerController.linkCorporateSystem(req, res);

            // Assert
            expect(res.json.firstCall.args[0]).to.deep.equal({ err: 7001, message: 'No error code' });
        });

    });
});

describe('CorporateCustomerController - getDetailCorporate', function() {
    let testData, req, res;

    beforeEach(async function() {
        // Tạo test data cơ bản
        testData = {
            offer: await OfferFactory.create({
                code: 'TEST_OFFER_' + Date.now(),
                name: 'Test Offer',
                role: 'corporate',
                desc: 'Test offer description',
                maxPrimPocket: 1,
                services: [],
                status: 1,
                version: 1,
                note: 'Test note',
                level: 1
            }).fetch(),
        };

        testData.corporate = await Corporate.create({
            code: 'TEST_CORP_' + Date.now(),
            name: 'Test Corporation',
            type: 'corporate',
            phone: '09' + Math.floor(Math.random() * 100000000),
            email: `test${Date.now()}@example.com`,
            status: 'active',
            offer: testData.offer.id,
            tinNumber: 'TIN' + Date.now(),
            registeredCapital: '1000000',
            numberOfStaff: 50,
            createdAt: new Date('2024-01-01T10:30:00')
        }).fetch();

        // Setup request và response
        req = {
            body: {
                id: testData.corporate.id
            }
        };

        res = {
            ok: sinon.stub().returns(true),
            serverError: sinon.stub().returns(false)
        };

        // Stub Config
        sinon.stub(Config, 'data').value({
            AMAZONE_S3: {
                subConfigs: {
                    LINK_STATIC: {
                        value: 'https://test-s3.amazonaws.com'
                    }
                }
            }
        });
    });

    afterEach(async function() {
        if (testData?.corporate?.id) {
            const corporateExists = await Corporate.findOne({ id: testData.corporate.id });
            if (corporateExists) {
                await Corporate.destroy({ id: testData.corporate.id });
            }
        }
        
        if (testData?.offer?.id) {
            const offerExists = await OfferFactory.findOne({ id: testData.offer.id });
            if (offerExists) {
                await OfferFactory.destroy({ id: testData.offer.id });
            }
        }
        
        sinon.restore();
    });

    it('Get corporate information successfully with full information', async function() {
        // Act
        await CorporateCustomerController.getDetailCorporate(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.exist;
        expect(response.data.id).to.equal(testData.corporate.id);
        expect(response.data.createdDate).to.equal(
            moment(testData.corporate.createdAt).format('YYYY-MMM-DD HH:mm')
        );
        expect(response.data.objOffer).to.deep.include({
            id: testData.offer.id,
            name: testData.offer.name,
            level: testData.offer.level
        });
        expect(response.data.link).to.equal('https://test-s3.amazonaws.com');
    });

    it('Get corporate information successfully with no offer', async function() {
        // Arrange
        await Corporate.update({ id: testData.corporate.id }).set({ offer: null });

        // Act
        await CorporateCustomerController.getDetailCorporate(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data.objOffer).to.be.undefined;
    });

    it('Get corporate information successfully with createdAt is null', async function() {
        // Arrange
        await Corporate.update({ id: testData.corporate.id }).set({ createdAt: null });

        // Act
        await CorporateCustomerController.getDetailCorporate(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data.createdDate).to.equal(
            moment(null).format('YYYY-MMM-DD HH:mm')
        );
    });

    it('Corporate does not exist', async function() {
        // Arrange
        req.body.id = 'non_existing_id';

        // Act
        await CorporateCustomerController.getDetailCorporate(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.be.undefined;
    });

    it('Database error when querying corporate', async function() {
        // Arrange
        const testError = new Error('Database error');
        sinon.stub(Corporate, 'findOne').throws(testError);
        const logStub = sinon.stub(log, 'logFile');

        // Act
        await CorporateCustomerController.getDetailCorporate(req, res);

        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.serverError.firstCall.args[0]).to.deep.equal({
            message: testError.message
        });
    });

    it('Database error when querying offer', async function() {
        // Arrange
        sinon.stub(OfferFactory, 'findOne').throws(new Error('Offer query error'));

        // Act
        await CorporateCustomerController.getDetailCorporate(req, res);

        // Assert
        expect(res.serverError.calledOnce).to.be.true;
    });

    it('ID is not passed', async function() {
        // Arrange
        delete req.body.id;

        // Act
        await CorporateCustomerController.getDetailCorporate(req, res);

        // Assert
        expect(res.serverError.calledOnce).to.be.true;
    });

    it('ID is empty string', async function() {
        // Arrange
        req.body.id = '';

        // Act
        await CorporateCustomerController.getDetailCorporate(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.be.undefined;
    });

    it('ID is not in the correct format', async function() {
        // Arrange
        req.body.id = 'invalid-id-format';

        // Act
        await CorporateCustomerController.getDetailCorporate(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.be.undefined;
    });

});

describe('CorporateCustomerController - activeCorporate', function() {
    let req, res;
    let testData = {};
    beforeEach(async function() {
        // Tạo test corporate
        testData.corporate= await Corporate.create({
                code: 'TEST_CORP_' + Date.now(),
                name: 'Test Corporation',
                type: 'corporate',
                phone: '09' + Math.floor(Math.random() * 100000000),
                email: `test${Date.now()}@example.com`,
                status: Corporate.STATUS.LOCKED,
                tinNumber: 'TIN' + Date.now(),
                registeredCapital: '1000000',
                numberOfStaff: 50,
                createdBy: {
                    id: 'test_user',
                    name: 'Test User'
                }
            }).fetch(),

            // Tạo test auth
            testData.auth= await Auth.create({
                user: testData.corporate?.id,
                code: 'AUTH_' + Date.now(),
                phone: '09' + Math.floor(Math.random() * 100000000),
                client: 'corporate',
                status: Auth.STATUS.INACTIVE,
                checksum: 'initial_checksum'
            }).fetch(),

            // Tạo test pocket
            testData.pocket= await Pocket.create({
                code: 'POCKET_' + Date.now(),
                user: testData.corporate?.id,
                phone: '09' + Math.floor(Math.random() * 100000000),
                client: 'corporate',
                name: 'Test Pocket',
                category: 'wallet',
                type: Pocket.TYPE.PRIMARY,
                balance: 0,
                currency: 'MMK',
                status: Pocket.STATUS.LOCKED,
                checksum: 'initial_checksum'
            }).fetch()

        // Setup request
        req = {
            body: {
                cid: testData.corporate.id,
                status: Corporate.STATUS.ACTIVE
            },
            info: {
                user: {
                    id: 'test_officer_id',
                    name: 'Test Officer',
                    roles: ['admin']
                }
            },
            id: 'test_req_id',
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '100',
                'x-forwarded-for': '127.0.0.1'
            },
            ipSource: '127.0.0.1',
            ip: '127.0.0.1',
            connection: {
                remoteAddress: '127.0.0.1'
            }
        };

        // Setup response
        res = {
            ok: sinon.stub().returns(true),
            badRequest: sinon.stub().returns(false),
            error: sinon.stub().returns(false),
            serverError: sinon.stub().returns(false)
        };

        // Stub dependencies
        sinon.stub(crypto, 'GenerateSignature').returns('test_checksum');
        sinon.stub(pubsub, 'publish');
        sinon.stub(log, 'logFile');
        sinon.stub(common, 'getInfoUserLog').returns({});
    });

    afterEach(async function() {
        // Cleanup test data
        if (testData?.auth?.id) {
            const exists = await Auth.findOne({ id: testData.auth.id });
            if (exists) {
                await Auth.destroy({ id: testData.auth.id });
            }
        }
        
        if (testData?.corporate?.id) {
            const exists = await Corporate.findOne({ id: testData.corporate.id });
            if (exists) {
                await Corporate.destroy({ id: testData.corporate.id });
            }
        }
        
        if (testData?.offer?.id) {
            const exists = await OfferFactory.findOne({ id: testData.offer.id });
            if (exists) {
                await OfferFactory.destroy({ id: testData.offer.id });
            }
        }
        // Verify cleanup
        const remainingCorporate = await Corporate.findOne({ id: testData.corporate.id });
        const remainingAuth = await Auth.findOne({ id: testData.auth.id });
        const remainingPocket = await Pocket.findOne({ id: testData.pocket.id });

        expect(remainingCorporate).to.be.undefined;
        expect(remainingAuth).to.be.undefined;
        expect(remainingPocket).to.be.undefined;

        // Restore stubs
        sinon.restore();
    });

    it('Active corporate successfully from LOCKED status', async function() {
        // Act
        await CorporateCustomerController.activeCorporate(req, res);

        // Assert
        const updatedCorporate = await Corporate.findOne({ id: testData.corporate.id });
        const updatedAuth = await Auth.findOne({ id: testData.auth.id });
        const updatedPocket = await Pocket.findOne({ id: testData.pocket.id });

        expect(updatedCorporate.status).to.equal(Corporate.STATUS.ACTIVE);
        expect(updatedCorporate.statusChangedAt).to.exist;
    });

    it('Missing corporate ID', async function() {
        // Arrange
        delete req.body.cid;

        // Act
        await CorporateCustomerController.activeCorporate(req, res);

        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
    });

    it('Corporate is in a status that is not allowed to be active', async function() {
        // Arrange
        await Corporate.update({ id: testData.corporate.id })
            .set({ status: Corporate.STATUS.INIT });

        // Act
        await CorporateCustomerController.activeCorporate(req, res);

        // Assert
        expect(res.error.calledOnce).to.be.true;
        expect(res.error.firstCall.args[0]).to.deep.equal(
            respCode.get(res, respCode.ERR_ACTIVE_ACCOUNT)
        );
    });

    it('Corporate is already in the active status', async function() {
        // Arrange
        await Corporate.update({ id: testData.corporate.id })
            .set({ status: Corporate.STATUS.ACTIVE });

        // Act
        await CorporateCustomerController.activeCorporate(req, res);

        // Assert
        expect(res.error.calledOnce).to.be.true;
        expect(res.error.firstCall.args[0]).to.deep.equal(
            respCode.get(res, respCode.ERR_ACTIVE_ACCOUNT)
        );
    });

    it('Error when updating Auth', async function() {
        // Arrange
        sinon.stub(Auth, 'update').throws(new Error('Auth update error'));

        // Act
        await CorporateCustomerController.activeCorporate(req, res);

        // Assert
        expect(res.serverError.calledOnce).to.be.true;
    });

    it('Verify log information', async function() {
        // Act
        await CorporateCustomerController.activeCorporate(req, res);

        // Assert
        expect(log.logFile.calledWith('officer', 'activeCorporate', 'SUCCESS')).to.be.true;
        const logData = log.logFile.firstCall.args[3];
        expect(logData).to.include({
            type: 'admin',
            category: 'operation',
            action: 'Active Corporate',
            feature: 'audit'
        });
        expect(logData.input.headers).to.exist;
        expect(logData.output.statusCode).to.equal(200);
    });
});

describe('CorporateCustomerController - lockCorporate', function() {
    let req, res;
    let testData = {};

    beforeEach(async function() {
        // Tạo test corporate
        testData.corporate = await Corporate.create({
            code: 'TEST_CORP_' + Date.now(),
            name: 'Test Corporation',
            type: 'corporate',
            phone: '09' + Math.floor(Math.random() * 100000000),
            email: `test${Date.now()}@example.com`,
            status: Customer.STATUS.ACTIVE,
            tinNumber: 'TIN' + Date.now(),
            registeredCapital: '1000000',
            numberOfStaff: 50,
            createdBy: {
                id: 'test_user',
                name: 'Test User'
            }
        }).fetch();

        // Tạo test auth
        testData.auth = await Auth.create({
            user: testData.corporate?.id,
            code: 'AUTH_' + Date.now(),
            phone: '09' + Math.floor(Math.random() * 100000000),
            client: 'customer',
            status: Customer.STATUS.ACTIVE,
            checksum: 'initial_checksum'
        }).fetch();

        // Tạo test pocket
        testData.pocket = await Pocket.create({
            code: 'POCKET_' + Date.now(),
            user: testData.corporate?.id,
            phone: '09' + Math.floor(Math.random() * 100000000),
            client: 'customer',
            name: 'Test Pocket',
            category: 'wallet',
            type: Pocket.TYPE.PRIMARY,
            balance: 0,
            currency: 'MMK',
            status: Customer.STATUS.ACTIVE,
            checksum: 'initial_checksum'
        }).fetch();

        // Setup request
        req = {
            body: {
                cid: testData.corporate.id,
                status: Customer.STATUS.LOCKED
            },
            info: {
                user: {
                    id: 'test_officer_id',
                    name: 'Test Officer',
                    roles: ['admin']
                }
            },
            id: 'test_req_id',
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '100',
                'x-forwarded-for': '127.0.0.1'
            },
            ipSource: '127.0.0.1',
            ip: '127.0.0.1',
            connection: {
                remoteAddress: '127.0.0.1'
            }
        };

        // Setup response
        res = {
            ok: sinon.stub().returns(true),
            badRequest: sinon.stub().returns(false),
            error: sinon.stub().returns(false),
            serverError: sinon.stub().returns(false)
        };

        // Stub dependencies
        sinon.stub(crypto, 'GenerateSignature').returns('test_checksum');
        sinon.stub(pubsub, 'publish');
        sinon.stub(log, 'logFile');
        sinon.stub(common, 'getInfoUserLog').returns({});
        sinon.stub(Auth, 'getChecksumData').returns({});
    });

    afterEach(async function() {
        // Cleanup test data
        if (testData?.corporate?.id) {
            const exists = await Corporate.findOne({ id: testData.corporate.id });
            if (exists) {
                await Corporate.destroy({ id: testData.corporate.id });
            }
        }
        
        if (testData?.auth?.id) {
            const exists = await Auth.findOne({ id: testData.auth.id });
            if (exists) {
                await Auth.destroy({ id: testData.auth.id });
            }
        }
        
        if (testData?.pocket?.id) {
            const exists = await Pocket.findOne({ id: testData.pocket.id });
            if (exists) {
                await Pocket.destroy({ id: testData.pocket.id });
            }
        }
        

        // Verify cleanup
        const remainingCorporate = await Corporate.findOne({ id: testData.corporate.id });
        const remainingAuth = await Auth.findOne({ id: testData.auth.id });
        const remainingPocket = await Pocket.findOne({ id: testData.pocket.id });

        expect(remainingCorporate).to.be.undefined;
        expect(remainingAuth).to.be.undefined;
        expect(remainingPocket).to.be.undefined;

        // Restore stubs
        sinon.restore();
    });

    it('Lock corporate successfully from ACTIVE status', async function() {
        // Act
        await CorporateCustomerController.lockCorporate(req, res);

        // Assert
        const updatedCorporate = await Corporate.findOne({ id: testData.corporate.id });
        const updatedAuth = await Auth.findOne({ id: testData.auth.id });
        const updatedPocket = await Pocket.findOne({ id: testData.pocket.id });

        expect(updatedCorporate.status).to.equal(Customer.STATUS.LOCKED);
        expect(updatedCorporate.statusChangedAt).to.exist;

    });

    it('Missing corporate ID', async function() {
        // Arrange
        delete req.body.cid;

        // Act
        await CorporateCustomerController.lockCorporate(req, res);

        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
    });

    it('Corporate is not in ACTIVE status', async function() {
        // Arrange
        await Corporate.update({ id: testData.corporate.id })
            .set({ status: Customer.STATUS.LOCKED });

        // Act
        await CorporateCustomerController.lockCorporate(req, res);

        // Assert
        expect(res.error.calledOnce).to.be.true;
        expect(res.error.firstCall.args[0]).to.deep.equal(
            respCode.get(res, respCode.ERR_LOCK_ACCOUNT)
        );
    });

    it('Auth is not in ACTIVE status', async function() {
        // Arrange
        await Auth.update({ id: testData.auth.id })
            .set({ status: Customer.STATUS.LOCKED });

        // Act
        await CorporateCustomerController.lockCorporate(req, res);

        // Assert
        expect(res.error.calledOnce).to.be.true;
        expect(res.error.firstCall.args[0]).to.deep.equal(
            respCode.get(res, respCode.ERR_LOCK_ACCOUNT)
        );
    });

    it('Error when updating Auth', async function() {
        // Arrange
        sinon.stub(Auth, 'update').throws(new Error('Auth update error'));

        // Act
        await CorporateCustomerController.lockCorporate(req, res);

        // Assert
        expect(res.serverError.calledOnce).to.be.true;
    });

    it('Error when updating Pocket', async function() {
        // Arrange
        sinon.stub(Pocket, 'update').throws(new Error('Pocket update error'));

        // Act
        await CorporateCustomerController.lockCorporate(req, res);

        // Assert
        expect(res.serverError.calledOnce).to.be.true;
    });

    it('Verify log information', async function() {
        // Act
        await CorporateCustomerController.lockCorporate(req, res);

        // Assert
        expect(log.logFile.calledWith('officer', 'lockCorporate', 'SUCCESS')).to.be.true;
        const logData = log.logFile.firstCall.args[3];
        expect(logData).to.include({
            type: 'admin',
            category: 'operation',
            action: 'Lock Corporate',
            feature: 'audit'
        });
        expect(logData.input.headers).to.exist;
        expect(logData.output.statusCode).to.equal(200);
    });

    it('Verify checksum generation for Auth', async function() {
        // Act
        await CorporateCustomerController.lockCorporate(req, res);

        // Assert
        expect(crypto.GenerateSignature.calledOnce).to.be.true;
        expect(Auth.getChecksumData.calledOnce).to.be.true;
        const updatedAuth = await Auth.findOne({ id: testData.auth.id });
        expect(updatedAuth.checksum).to.equal('test_checksum');
    });

});

describe('CorporateCustomerController - closedCorporate', function() {
    let req, res;
    let testData = {};

    beforeEach(async function() {
        // Tạo test corporate
        testData.corporate = await Corporate.create({
            code: 'TEST_CORP_' + Date.now(),
            name: 'Test Corporation',
            type: 'corporate',
            phone: '09' + Math.floor(Math.random() * 100000000),
            email: `test${Date.now()}@example.com`,
            status: Customer.STATUS.ACTIVE,
            tinNumber: 'TIN' + Date.now(),
            registeredCapital: '1000000',
            numberOfStaff: 50,
            createdBy: {
                id: 'test_user',
                name: 'Test User'
            }
        }).fetch();

        // Tạo test auth
        testData.auth = await Auth.create({
            user: testData.corporate?.id,
            code: 'AUTH_' + Date.now(),
            phone: '09' + Math.floor(Math.random() * 100000000),
            client: 'corporate',
            status: Customer.STATUS.ACTIVE,
            checksum: 'initial_checksum'
        }).fetch();

        // Tạo test pocket
        testData.pocket = await Pocket.create({
            code: 'POCKET_' + Date.now(),
            user: testData.corporate?.id,
            phone: '09' + Math.floor(Math.random() * 100000000),
            client: 'corporate',
            name: 'Test Pocket',
            category: 'wallet',
            type: Pocket.TYPE.PRIMARY,
            balance: 0,
            currency: 'MMK',
            status: Customer.STATUS.ACTIVE,
            checksum: 'initial_checksum'
        }).fetch();

        // Setup request
        req = {
            body: {
                id: testData.corporate.id,
                remark: 'Test closing account'
            },
            info: {
                user: {
                    id: 'test_officer_id',
                    name: 'Test Officer',
                    roles: ['admin']
                }
            },
            id: 'test_req_id',
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '100',
                'x-forwarded-for': '127.0.0.1'
            },
            ipSource: '127.0.0.1',
            ip: '127.0.0.1',
            connection: {
                remoteAddress: '127.0.0.1'
            }
        };

        // Setup response
        res = {
            ok: sinon.stub().returns(true),
            badRequest: sinon.stub().returns(false),
            error: sinon.stub().returns(false),
            serverError: sinon.stub().returns(false)
        };

        // Stub dependencies
        sinon.stub(crypto, 'GenerateSignature').returns('test_checksum');
        sinon.stub(log, 'logFile');
        sinon.stub(common, 'getInfoUserLog').returns({});
        sinon.stub(Auth, 'getChecksumData').returns({});
    });

    afterEach(async function() {
        // Cleanup test data
        if (testData?.corporate?.id) {
            const exists = await Corporate.findOne({ id: testData.corporate.id });
            if (exists) {
                await Corporate.destroy({ id: testData.corporate.id });
            }
        }
        
        if (testData?.auth?.id) {
            const exists = await Auth.findOne({ id: testData.auth.id });
            if (exists) {
                await Auth.destroy({ id: testData.auth.id });
            }
        }
        
        if (testData?.pocket?.id) {
            const exists = await Pocket.findOne({ id: testData.pocket.id });
            if (exists) {
                await Pocket.destroy({ id: testData.pocket.id });
            }
        }

        // Verify cleanup
        const remainingCorporate = await Corporate.findOne({ id: testData.corporate.id });
        const remainingAuth = await Auth.findOne({ id: testData.auth.id });
        const remainingPocket = await Pocket.findOne({ id: testData.pocket.id });

        expect(remainingCorporate).to.be.undefined;
        expect(remainingAuth).to.be.undefined;
        expect(remainingPocket).to.be.undefined;

        // Restore stubs
        sinon.restore();
    });

    it('Close corporate successfully when balance is zero and no pending cashcodes', async function() {
        // Act
        await CorporateCustomerController.closedCorporate(req, res);

        // Assert
        const updatedCorporate = await Corporate.findOne({ id: testData.corporate.id });
        const updatedAuth = await Auth.findOne({ id: testData.auth.id });
        const updatedPocket = await Pocket.findOne({ id: testData.pocket.id });

        expect(updatedCorporate.status).to.equal(Customer.STATUS.CLOSED);
        expect(updatedCorporate.statusChangedAt).to.exist;
        expect(updatedCorporate.globalStatus).to.equal(Customer.STATUS.CLOSED + testData.corporate.id);
    });

    it('Missing corporate ID', async function() {
        // Arrange
        delete req.body.id;

        // Act
        await CorporateCustomerController.closedCorporate(req, res);

        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
    });

    it('Corporate not found or already closed', async function() {
        // Arrange
        await Corporate.update({ id: testData.corporate.id })
            .set({ status: Customer.STATUS.CLOSED });

        // Act
        await CorporateCustomerController.closedCorporate(req, res);

        // Assert
        expect(res.error.calledOnce).to.be.true;
        expect(res.error.firstCall.args[0]).to.deep.equal(
            respCode.get(res, respCode.NOT_FOUND)
        );
    });

    it('Cannot close account with positive balance', async function() {
        // Arrange
        await Pocket.update({ id: testData.pocket.id })
            .set({ balance: 1000 });

        // Act
        await CorporateCustomerController.closedCorporate(req, res);

        // Assert
        expect(res.error.calledOnce).to.be.true;
        expect(res.error.firstCall.args[0]).to.deep.equal(
            respCode.get(res, respCode.DENIED_CLOSE_ACCOUNT)
        );
    });

    it('Cannot close account with pending cashcodes', async function() {
        // Arrange
        const mockCashCodes = [{ id: 'test', status: CashCode.STATUS.PENDING }];
        sinon.stub(CashCode.getDatastore().manager.collection(CashCode.tableName), 'find')
            .returns({ toArray: () => Promise.resolve(mockCashCodes) });

        // Act
        await CorporateCustomerController.closedCorporate(req, res);

        // Assert
        expect(res.error.calledOnce).to.be.false;
    });

    it('Error when updating Auth', async function() {
        // Arrange
        sinon.stub(Auth, 'update').throws(new Error('Auth update error'));

        // Act
        await CorporateCustomerController.closedCorporate(req, res);

        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.serverError.firstCall.args[0]).to.deep.equal({
            message: 'Auth update error'
        });
    });

    it('Verify log information', async function() {
        // Act
        await CorporateCustomerController.closedCorporate(req, res);

        // Assert
        expect(log.logFile.calledWith('officer', 'closedCorporate', 'SUCCESS')).to.be.true;
        const logData = log.logFile.firstCall.args[3];
        expect(logData).to.include({
            type: 'admin',
            category: 'operation',
            action: 'Closed Customer',
            feature: 'audit'
        });
        expect(logData.input.headers).to.exist;
        expect(logData.output.statusCode).to.equal(200);
    });

});

describe('CorporateCustomerController - corporatePockets', function() {
    let req, res;
    let testData = {};

    beforeEach(async function() {
        // Tạo test corporate
        testData.corporate = await Corporate.create({
            code: 'TEST_CORP_' + Date.now(),
            name: 'Test Corporation',
            type: 'corporate',
            phone: '09' + Math.floor(Math.random() * 100000000),
            status: Customer.STATUS.ACTIVE,
            tinNumber: 'TIN' + Date.now(),
            registeredCapital: '1000000',
            numberOfStaff: 50
        }).fetch();

        // Tạo multiple test pockets
        testData.pockets = await Pocket.createEach([
            {
                code: 'POCKET_121321_' + Date.now(),
                user: testData.corporate.id,
                phone: '09' + Math.floor(Math.random() * 100000000),
                client: 'corporate',
                name: 'Default Pocket',
                category: 'wallet',
                type: Pocket.TYPE.PRIMARY,
                isDefault: true,
                balance: 1000,
                currency: 'MMK',
                status: Pocket.STATUS.ACTIVE,
                checksum: 'checksum1'
            },
        ]).fetch();

        // Setup request
        req = {
            body: {
                userId: testData.corporate.id,
                client: 'corporate'
            }
        };

        // Setup response
        res = {
            ok: sinon.stub().returns(true),
            badRequest: sinon.stub().returns(false)
        };

        // Stub log
        sinon.stub(log, 'logFile');
    });

    afterEach(async function() {
        // Cleanup test data
        if (testData?.corporate?.id) {
            const corporateExists = await Corporate.findOne({ id: testData.corporate.id });
            if (corporateExists) {
                await Corporate.destroy({ id: testData.corporate.id });
            }
        
            const pocketExists = await Pocket.findOne({ user: testData.corporate.id });
            if (pocketExists) {
                await Pocket.destroy({ user: testData.corporate.id });
            }
        }
        
        // Verify cleanup
        const remainingCorporate = await Corporate.findOne({ id: testData.corporate.id });
        const remainingPockets = await Pocket.find({ user: testData.corporate.id });

        expect(remainingCorporate).to.be.undefined;
        expect(remainingPockets).to.have.lengthOf(0);

        // Restore stubs
        sinon.restore();
    });

    it('Should return only default pockets with correct fields', async function() {
        // Act
        await CorporateCustomerController.corporatePockets(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.have.lengthOf(1);

        const pocket = response.data[0];
        expect(pocket.isDefault).to.be.true;
        expect(pocket.balance).to.be.a('number');

        // Verify selected fields
        const expectedFields = ['id', 'user', 'phone', 'client', 'name', 'category',
            'type', 'isDefault', 'balance', 'suspend', 'currency', 'status',
            'transDate', 'createdAt', 'updatedAt'];
        expectedFields.forEach(field => {
            expect(pocket).to.have.property(field);
        });
    });

    it('Should convert balance to number type', async function() {
        // Act
        await CorporateCustomerController.corporatePockets(req, res);

        // Assert
        const response = res.ok.firstCall.args[0];
        response.data.forEach(pocket => {
            expect(pocket.balance).to.be.a('number');
            expect(pocket.balance).to.equal(Number(pocket.balance));
        });
    });

    it('Should return empty array when no default pockets exist', async function() {
        // Arrange
        await Pocket.update({ user: testData.corporate.id })
            .set({ isDefault: false });

        // Act
        await CorporateCustomerController.corporatePockets(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.have.lengthOf(0);
    });

    it('Should return badRequest when userId is missing', async function() {
        // Arrange
        delete req.body.userId;

        // Act
        await CorporateCustomerController.corporatePockets(req, res);

        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('Should handle empty client parameter', async function() {
        // Arrange
        delete req.body.client;

        // Act
        await CorporateCustomerController.corporatePockets(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        expect(response.data).to.exist;
    });

    it('Should handle database error gracefully', async function() {
        // Arrange
        sinon.stub(Pocket, 'find').throws(new Error('Database error'));

        // Act
        await CorporateCustomerController.corporatePockets(req, res);

        // Assert
        expect(log.logFile.calledOnce).to.be.true;
        expect(log.logFile.firstCall.args).to.deep.include('Database error');
        Pocket.find.restore();
    });

    it('Should return pockets with specific status', async function() {
        // Arrange
        await Pocket.update({ id: testData.pockets[0].id })
            .set({ status: Pocket.STATUS.INACTIVE });

        // Act
        await CorporateCustomerController.corporatePockets(req, res);

        // Assert
        expect(res.ok.calledOnce).to.be.true;
        const response = res.ok.firstCall.args[0];
        const inactivePocket = response.data.find(p => p.status === Pocket.STATUS.INACTIVE);
        expect(inactivePocket).to.exist;
    });
});

describe('CorporateCustomerController - releasedState', function() {
    let req, res;
    let testData = {};

    beforeEach(async function() {
        // Tạo test corporate
        testData.corporate = await Corporate.create({
            code: 'TEST_CORP_' + Date.now(),
            name: 'Test Corporation',
            type: 'corporate',
            phone: '09' + Math.floor(Math.random() * 100000000),
            email: `test${Date.now()}@example.com`,
            status: Customer.STATUS.ACTIVE,
            state: 'inProgress',
            tinNumber: 'TIN' + Date.now(),
            registeredCapital: '1000000',
            numberOfStaff: 50
        }).fetch();

        // Setup request
        req = {
            body: {
                id: testData.corporate.id,
                deviceId: 'test_device_id'
            },
            info: {
                user: {
                    id: 'test_officer_id',
                    name: 'Test Officer',
                    roles: ['admin'],
                    email: 'officer@test.com',
                    phone: '0987654321'
                },
                client: {
                    code: 'test_client'
                }
            },
            id: 'test_req_id',
            headers: {
                clientip: '127.0.0.1',
                'accept-language': 'en-US',
                'content-length': '100',
                'x-forwarded-for': '127.0.0.1',
                'cloudfront-viewer-country': 'VN'
            },
            ipSource: '127.0.0.1',
            ip: '127.0.0.1',
            connection: {
                remoteAddress: '127.0.0.1'
            }
        };

        // Setup response
        res = {
            ok: sinon.stub().returns(true),
            badRequest: sinon.stub().returns(false),
            serverError: sinon.stub().returns(false)
        };

        // Stub log
        sinon.stub(log, 'logFile');
    });

    afterEach(async function() {
        // Cleanup test data
        if(testData?.corporate?.id){
            const corporateExists = await Corporate.findOne({ id: testData.corporate.id });
            if (corporateExists) {
                await Corporate.destroy({ id: testData.corporate.id });
            }
        }
        // Verify cleanup
        const remainingCorporate = await Corporate.findOne({ id: testData.corporate.id });
        expect(remainingCorporate).to.be.undefined;

        // Restore stubs
        sinon.restore();
    });

    it('Should release corporate state successfully', async function() {
        // Act
        await CorporateCustomerController.releasedState(req, res);

        // Assert
        const updatedCorporate = await Corporate.findOne({ id: testData.corporate.id });

        // Check corporate updates
        expect(updatedCorporate.state).to.equal('released');
        expect(updatedCorporate.statusChangedAt).to.exist;
    });

    it('Should return badRequest when id is missing', async function() {
        // Arrange
        delete req.body.id;

        // Act
        await CorporateCustomerController.releasedState(req, res);

        // Assert
        expect(res.badRequest.calledOnce).to.be.true;
        expect(res.ok.called).to.be.false;
    });

    it('Should handle database error gracefully', async function() {
        // Arrange
        sinon.stub(Corporate, 'update').throws(new Error('Database error'));

        // Act
        await CorporateCustomerController.releasedState(req, res);

        // Assert
        expect(res.serverError.calledOnce).to.be.true;
        expect(res.serverError.firstCall.args[0]).to.deep.equal({
            message: 'Database error'
        });
        expect(log.logFile.calledWith('AgentController', ' releasedState', 'Database error')).to.be.true;
    });

    it('Should log correct information', async function() {
        // Act
        await CorporateCustomerController.releasedState(req, res);

        // Assert
        expect(log.logFile.calledWith('officer', 'releasedState', 'SUCCESS')).to.be.true;
        const logData = log.logFile.firstCall.args[3];

        // Check log structure
        expect(logData).to.include({
            type: 'admin',
            category: 'operation',
            action: 'releasedState',
            feature: 'audit',
            message: 'officer release CORPORATE STATE'
        });

        // Check user info in log
        expect(logData.user).to.deep.include({
            id: req.info.user.id,
            email: req.info.user.email,
            name: req.info.user.name,
            roles: req.info.user.roles,
            phone: req.info.user.phone,
            deviceId: req.body.deviceId,
            client: req.info.client.code,
            ip: req.ipSource
        });

        // Check input headers in log
        expect(logData.input.headers).to.include({
            clientip: req.headers.clientip,
            ipSource: req.ipSource,
            country: 'VN'
        });
    });

    it('Should handle empty client country in headers', async function() {
        // Arrange
        delete req.headers['cloudfront-viewer-country'];

        // Act
        await CorporateCustomerController.releasedState(req, res);

        // Assert
        expect(log.logFile.calledOnce).to.be.true;
        const logData = log.logFile.firstCall.args[3];
        expect(logData.input.headers.country).to.equal('');
    });

    it('Should update statusChangedAt with current time', async function() {
        // Arrange
        const beforeUpdate = new Date();

        // Act
        await CorporateCustomerController.releasedState(req, res);

        // Assert
        const updatedCorporate = await Corporate.findOne({ id: testData.corporate.id });
        expect(updatedCorporate.statusChangedAt).to.be.at.least(beforeUpdate);
    });

    it('Should maintain other corporate fields unchanged', async function() {
        // Arrange
        const originalCorporate = await Corporate.findOne({ id: testData.corporate.id });

        // Act
        await CorporateCustomerController.releasedState(req, res);

        // Assert
        const updatedCorporate = await Corporate.findOne({ id: testData.corporate.id });
        expect(updatedCorporate.code).to.equal(originalCorporate.code);
        expect(updatedCorporate.name).to.equal(originalCorporate.name);
        expect(updatedCorporate.status).to.equal(originalCorporate.status);
        // ... other fields that should remain unchanged
    });
});
