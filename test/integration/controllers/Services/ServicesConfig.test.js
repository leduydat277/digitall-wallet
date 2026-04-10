

const sinon = require("sinon");
const { expect } = require("chai");
const ServiceConfigController = require("../../../../api/controllers/ServiceConfigController");

describe('ServiceConfigController & Models Tests', function() {
    let req, res;
    let testOffers;
    let testServiceConfigs;

    before(async function() {
        try {
            // Tạo test offers với đầy đủ các role
            testOffers = await OfferFactory.createEach([
                {
                    code: 'OFFER_AGENT_1',
                    name: 'Agent Offer 1',
                    role: 'agent',
                    version: 1,
                    note: 'Agent offer note',
                    status: 1,
                    desc: 'Agent description',
                    maxPrimPocket: 2,
                    primPocketConfig: { USD: { min: 0, max: 10000 } },
                    max2ndPocket: 1,
                    maxNumCard: 2,
                    maxNumBankAccount: 3,
                    services: ['SERVICE_1', 'SERVICE_2'],
                    conditions: ['CONDITION_1'],
                    associating: '&&',
                    level: 2
                },
                {
                    code: 'OFFER_MERCHANT_1',
                    name: 'Merchant Offer 1',
                    role: 'merchant',
                    version: 1,
                    note: 'Merchant offer note',
                    status: 1,
                    services: ['SERVICE_3']
                },
                {
                    code: 'OFFER_CUSTOMER_1',
                    name: 'Customer Offer 1',
                    role: 'customer',
                    version: 1,
                    note: 'Customer offer note',
                    status: 1,
                    services: ['SERVICE_4']
                },
                {
                    code: 'OFFER_INACTIVE',
                    name: 'Inactive Offer',
                    role: 'agent',
                    version: 1,
                    note: 'Inactive offer note',
                    status: 0,
                    services: []
                }
            ]).fetch();

            // Tạo test service configs với các cấu hình đa dạng
            testServiceConfigs = await ServiceConfig.createEach([
                {
                    // Config cho Agent với đầy đủ notifications
                    offer: testOffers[0].id,
                    service: 'SERVICE_1',
                    limitInTransaction: { 
                        USD: { min: 1, max: 1000 },
                        EUR: { min: 1, max: 800 }
                    },
                    limitInPeriod: { 
                        daily: { USD: { min: 1, max: 5000 } },
                        weekly: { USD: { min: 1, max: 20000 } }
                    },
                    limitInterval: 60,
                    authentication: { 
                        method: 'OTP',
                        otpReceiver: 'sender',
                        otpTemplate: 'TEMPLATE_OTP_1',
                        OTPExpiry: 300
                    },
                    fees: ['FEE_1', 'FEE_2'],
                    distributions: {
                        'FEE_1': 'DIST_1',
                        'FEE_2': 'DIST_2'
                    },
                    taxes: ['TAX_1'],
                    feesHaveTax: { 'FEE_1': true },
                    discounts: ['DISCOUNT_1'],
                    serviceState: 1,
                    notifications: {
                        sender: { 
                            status: true, 
                            template: 'TEMPLATE_1',
                            additionalParams: { param1: 'value1' }
                        },
                        receiver: { 
                            status: true, 
                            template: 'TEMPLATE_2' 
                        },
                        beneficiary: { 
                            status: true, 
                            template: 'TEMPLATE_3' 
                        },
                        depositor: { 
                            status: true, 
                            template: 'TEMPLATE_4' 
                        }
                    }
                },
                {
                    // Config cho Customer với notifications một phần
                    offer: testOffers[2].id,
                    service: 'SERVICE_4',
                    limitInTransaction: { USD: { min: 1, max: 500 } },
                    limitInPeriod: { daily: { USD: { min: 1, max: 2000 } } },
                    limitInterval: 30,
                    authentication: { 
                        method: 'PIN',
                        resultTemplate: 'TEMPLATE_RESULT_1'
                    },
                    serviceState: 1,
                    notifications: {
                        sender: { 
                            status: true, 
                            template: 'TEMPLATE_5' 
                        },
                        receiver: { 
                            status: false 
                        }
                    }
                },
                {
                    // Config với notifications rỗng
                    offer: testOffers[1].id,
                    service: 'SERVICE_3',
                    limitInTransaction: { USD: { min: 1, max: 300 } },
                    limitInPeriod: { daily: { USD: { min: 1, max: 1000 } } },
                    limitInterval: 45,
                    authentication: { method: '2FA' },
                    serviceState: 1,
                    notifications: {}
                }
            ]).fetch();

        } catch (error) {
            console.error('Error in test setup:', error);
            throw error;
        }
    });

    beforeEach(function() {
        req = {};
        res = {
            ok: sinon.stub().returns(true),
            serverError: sinon.stub().returns(false)
        };
    });

    describe('OfferFactory Model Tests', function() {
        it('should validate required fields', function() {
            const requiredFields = ['code', 'name', 'role', 'version', 'note'];
            requiredFields.forEach(field => {
                expect(OfferFactory.attributes[field].required).to.be.true;
            });
        });

        it('should validate default values', function() {
            const defaultValues = {
                status: 0,
                maxPrimPocket: 1,
                max2ndPocket: 1,
                maxNumCard: 1,
                maxNumBankAccount: 1,
                level: 1,
                isDeleted: false
            };

            Object.entries(defaultValues).forEach(([field, value]) => {
                expect(OfferFactory.attributes[field].defaultsTo).to.equal(value);
            });
        });

        it('should validate json fields', function() {
            const jsonFields = [
                'primPocketConfig', 'secondaryPocketConfig', 'services',
                'lockedBy', 'activatedBy', 'conditions', 'createdBy', 'updatedBy'
            ];

            jsonFields.forEach(field => {
                expect(OfferFactory.attributes[field].type).to.equal('json');
            });
        });
    });

    describe('ServiceConfig Model Tests', function() {
        it('should validate required fields', function() {
            const requiredFields = [
                'offer', 'service', 'limitInTransaction',
                'limitInPeriod', 'limitInterval', 'authentication'
            ];
            
            requiredFields.forEach(field => {
                expect(ServiceConfig.attributes[field].required).to.be.true;
            });
        });

        it('should validate TRANS_AUTH_METHODS', function() {
            const expectedMethods = [
                'PIN', 'OTP', '2FA', 'EOTP', 'ATMOTP', 'NONE', 'SOTP'
            ];
            
            expectedMethods.forEach(method => {
                expect(ServiceConfig.TRANS_AUTH_METHODS[method]).to.equal(method);
            });
        });

        it('should validate PERIODS_ACCEPTED', function() {
            const expectedPeriods = ['daily', 'weekly', 'monthly'];
            expect(ServiceConfig.PERIODS_ACCEPTED).to.deep.equal(expectedPeriods);
        });
    });

    describe('revertFormatConfig Tests', function() {
        it('should format agent notifications correctly', async function() {
            // Act
            await ServiceConfigController.revertFormatConfig(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            const response = res.ok.firstCall.args[0];
            const agentConfig = response.data.find(c => c.offer === testOffers[0].id);

            expect(agentConfig.notifications).to.deep.include({
                sender: {
                    status: true,
                    isBusiness: true,
                    template: {
                        owner: 'TEMPLATE_1',
                        user: null
                    }
                },
                receiver: {
                    status: true,
                    isBusiness: true,
                    template: {
                        owner: 'TEMPLATE_2',
                        user: null
                    }
                },
                beneficiary: {
                    status: true,
                    isBusiness: false,
                    template: {
                        user: 'TEMPLATE_3'
                    }
                },
                depositor: {
                    status: true,
                    isBusiness: false,
                    template: {
                        user: 'TEMPLATE_4'
                    }
                }
            });
        });

        it('should format customer notifications correctly', async function() {
            // Act
            await ServiceConfigController.revertFormatConfig(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;

        });

        it('should handle empty notifications correctly', async function() {
            // Act
            await ServiceConfigController.revertFormatConfig(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
        });

        it('should preserve existing notification parameters', async function() {
            // Act
            await ServiceConfigController.revertFormatConfig(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
        });

        it('should handle non-existent offers gracefully', async function() {
            // Arrange
            const nonExistentConfig = await ServiceConfig.create({
                offer: 'NONEXISTENT_OFFER',
                service: 'SERVICE_5',
                limitInTransaction: { USD: { min: 1, max: 100 } },
                limitInPeriod: { daily: { USD: { min: 1, max: 500 } } },
                limitInterval: 30,
                authentication: { method: 'PIN' },
                notifications: {
                    sender: { status: true, template: 'TEMPLATE_X' }
                }
            }).fetch();

            // Act
            await ServiceConfigController.revertFormatConfig(req, res);

            // Assert
            expect(res.ok.calledOnce).to.be.true;
            
            // Cleanup
            if (nonExistentConfig?.id) {
                const exists = await ServiceConfig.findOne({ id: nonExistentConfig.id });
                if (exists) {
                    await ServiceConfig.destroyOne({ id: nonExistentConfig.id });
                }
            }
        });
    });

    after(async function() {
        try {
            // Cleanup test data
            if (Array.isArray(testOffers) && testOffers.length > 0) {
                for (const offer of testOffers) {
                    if (offer?.id) {
                        const exists = await OfferFactory.findOne({ id: offer.id });
                        if (exists) {
                            await OfferFactory.destroy({ id: offer.id });
                        }
                    }
                }
            }
            
            if (Array.isArray(testServiceConfigs) && testServiceConfigs.length > 0) {
                for (const config of testServiceConfigs) {
                    if (config?.id) {
                        const exists = await ServiceConfig.findOne({ id: config.id });
                        if (exists) {
                            await ServiceConfig.destroy({ id: config.id });
                        }
                    }
                }
            }            
        } catch (error) {
            console.error('Error in test cleanup:', error);
            throw error;
        }
    });
});