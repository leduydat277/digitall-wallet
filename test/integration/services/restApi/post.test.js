const chai = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

const expect = chai.expect;

describe('restApi Service', () => {
    describe('post method', () => {
        // Store original dependencies to restore them later
        let axiosStub;
        let originalLog;
        let originalLocaleService;
        let originalConfig;
        let originalConstant;
        let originalSails;
        let restApi;

        beforeEach(() => {
            // Save original dependencies if they exist
            originalLog = global.log;
            originalLocaleService = global.localeService;
            originalConfig = global.Config;
            originalConstant = global.constant;
            originalSails = global.sails;

            // Create fresh stubs for each test
            axiosStub = sinon.stub();
            
            // Mock log service
            global.log = {
                logFile: sinon.spy()
            };
            
            // Mock locale service
            global.localeService = {
                getLocale: sinon.stub().returns('en')
            };
            
            // Mock Config
            global.Config = {
                data: {
                    TIME: {
                        subConfigs: {
                            REQUEST_TIMEOUT: {
                                value: 30000
                            }
                        }
                    }
                }
            };
            
            // Mock constant
            global.constant = {
                REQUEST_TIMEOUT: 10000
            };

            // Use proxyquire to override axios dependency
            restApi = proxyquire('../../../../api/services/restApi.js', {
                'axios': axiosStub
            });
        });

        afterEach(() => {
            // Restore original dependencies
            global.log = originalLog;
            global.localeService = originalLocaleService;
            global.Config = originalConfig;
            global.constant = originalConstant;
            global.sails = originalSails;
            
            // Clean up sinon
            sinon.restore();
        });

        it('should make a post request with correct default headers', async () => {
            // Setup
            const url = 'https://api.example.com/test';
            const data = { test: 'data' };
            const expectedOptions = {
                method: 'POST',
                url: url,
                headers: { 
                    'Content-type': 'application/json', 
                    'Accept-Language': 'en' 
                },
                data: data,
                responseType: 'text',
                timeout: 30000
            };

            // Mock axios to return successful response
            const mockResponse = { 
                data: { success: true, id: 123 }
            };
            axiosStub.resolves(mockResponse);

            // Execute
            const result = await restApi.post(url, {}, data);

            // Verify
            expect(axiosStub.calledOnce).to.be.true;
            expect(axiosStub.firstCall.args[0]).to.deep.equal(expectedOptions);
            expect(result).to.deep.equal(mockResponse.data);
            expect(global.log.logFile.calledTwice).to.be.true;
        });

        it('should set headers if not provided', async () => {
            // Setup
            const url = 'https://api.example.com/test';
            const data = { test: 'data' };
            
            const expectedOptions = {
                method: 'POST',
                url: url,
                headers: { 
                    'Content-type': 'application/json', 
                    'Accept-Language': 'en'
                },
                data: data,
                responseType: 'text',
                timeout: 30000
            };

            // Mock axios response
            axiosStub.resolves({ 
                data: { success: true } 
            });

            // Execute
            await restApi.post(url, null, data);

            // Verify
            expect(axiosStub.firstCall.args[0]).to.deep.equal(expectedOptions);
        });

        it('should use custom headers while preserving Content-type', async () => {
            // Setup
            const url = 'https://api.example.com/test';
            const customHeaders = { 'X-Custom': 'value', 'Accept-Language': 'fr' };
            const data = { test: 'data' };
            
            // Custom headers should be used, and Content-type is always set
            const expectedOptions = {
                method: 'POST',
                url: url,
                headers: { 
                    'Content-type': 'application/json', 
                    'Accept-Language': 'fr',
                    'X-Custom': 'value'
                },
                data: data,
                responseType: 'text',
                timeout: 30000
            };

            // Mock axios response
            axiosStub.resolves({ 
                data: { success: true } 
            });

            // Execute
            await restApi.post(url, customHeaders, data);

            // Verify
            expect(axiosStub.firstCall.args[0]).to.deep.equal(expectedOptions);
        });

        it('should use the default locale if Accept-Language not provided', async () => {
            // Setup
            global.sails = { config: { i18n: { defaultLocale: 'de' } } };
            global.localeService.getLocale.returns(null);
            
            const url = 'https://api.example.com/test';
            const headers = { 'X-Custom': 'value' }; // No Accept-Language

            axiosStub.resolves({ 
                data: {} 
            });

            // Execute
            await restApi.post(url, headers);

            // Verify the default locale was used
            expect(axiosStub.firstCall.args[0].headers['Accept-Language']).to.equal('de');
        });

        it('should handle successful response correctly', async () => {
            // Setup
            const url = 'https://api.example.com/test';
            const responseData = { success: true, data: [1, 2, 3] };
            
            // Mock axios response
            axiosStub.resolves({ 
                data: responseData
            });

            // Execute
            const result = await restApi.post(url);

            // Verify
            expect(result).to.deep.equal(responseData);
            expect(global.log.logFile.calledTwice).to.be.true;
        });

        it('should handle axios errors properly', async () => {
            // Setup
            const url = 'https://api.example.com/error';
            const axiosError = new Error('Network Error');
            
            // Mock axios to reject with error
            axiosStub.rejects(axiosError);

            // Execute & Verify
            try {
                await restApi.post(url);
                expect.fail('Should have thrown an error');
            } catch (err) {
                expect(err).to.equal(axiosError);
            }
        });

        it('should handle error in the try-catch block', async () => {
            // Setup
            const url = 'https://api.example.com/test';
            const mockResponse = { 
                data: { success: true } 
            };
            
            // First create a spy on the original resolve to simulate throwing later
            const resolveStub = sinon.stub();
            resolveStub.throws(new Error('Processing Error'));
            
            // Then use it in a custom Promise implementation
            axiosStub.callsFake(() => {
                return {
                    then: (cb) => {
                        cb(mockResponse);
                        return {
                            catch: () => {}
                        };
                    }
                };
            });

            // Replace Promise's resolve with our stub
            const originalPromise = global.Promise;
            global.Promise = function(executor) {
                return new originalPromise((resolve, reject) => {
                    executor(resolveStub, reject);
                });
            };
            global.Promise.resolve = originalPromise.resolve;
            global.Promise.reject = originalPromise.reject;

            // Execute & Verify
            try {
                await restApi.post(url);
                expect.fail('Should have thrown an error');
            } catch (err) {
                expect(err.message).to.equal('Processing Error');
            } finally {
                global.Promise = originalPromise;
            }
        });

        it('should use timeout from Config if available', async () => {
            // Setup
            global.Config.data.TIME.subConfigs.REQUEST_TIMEOUT.value = 5000;
            const url = 'https://api.example.com/test';
            
            axiosStub.resolves({ 
                data: {}
            });

            // Execute
            await restApi.post(url);

            // Verify
            expect(axiosStub.firstCall.args[0].timeout).to.equal(5000);
        });

        it('should use timeout from constant as fallback', async () => {
            // Setup - remove Config timeout value
            global.Config.data.TIME.subConfigs.REQUEST_TIMEOUT = null;
            const url = 'https://api.example.com/test';
            
            axiosStub.resolves({ 
                data: {}
            });

            // Execute
            await restApi.post(url);

            // Verify fallback timeout was used
            expect(axiosStub.firstCall.args[0].timeout).to.equal(10000);
        });
    });
});