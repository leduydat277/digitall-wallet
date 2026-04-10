const chai = require('chai');
const sinon = require('sinon');
const axios = require('axios');
const proxyquire = require('proxyquire');

const expect = chai.expect;

describe('restApi Service', () => {
    describe('request method', () => {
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

        it('should make a request with correct default headers', async () => {
            // Setup
            const url = 'https://api.example.com/test';
            const data = { test: 'data' };
            const expectedOptions = {
                method: 'POST',
                url: url,
                headers: { 
                    'Content-Type': 'application/json', 
                    'Accept-Language': 'en' 
                },
                data: data,
                responseType: 'text',
                timeout: 30000
            };

            // Mock axios to return successful response
            const mockResponse = { 
                data: JSON.stringify({ success: true, id: 123 })
            };
            axiosStub.resolves(mockResponse);

            // Execute
            const result = await restApi.request(url, {}, data);

            // Verify
            expect(axiosStub.calledOnce).to.be.true;
            expect(axiosStub.firstCall.args[0]).to.deep.equal(expectedOptions);
            expect(result).to.deep.equal({ success: true, id: 123 });
            expect(global.log.logFile.calledTwice).to.be.true;
        });

        it('should merge custom headers with defaults', async () => {
            // Setup
            const url = 'https://api.example.com/test';
            const customHeaders = { 'X-Custom': 'value', 'Accept-Language': 'fr' };
            const data = { test: 'data' };
            
            // Custom headers should override defaults
            const expectedOptions = {
                method: 'POST',
                url: url,
                headers: { 
                    'Content-Type': 'application/json', 
                    'Accept-Language': 'fr',
                    'X-Custom': 'value'
                },
                data: data,
                responseType: 'text',
                timeout: 30000
            };

            // Mock axios response
            axiosStub.resolves({ 
                data: JSON.stringify({ success: true }) 
            });

            // Execute
            await restApi.request(url, customHeaders, data);

            // Verify
            expect(axiosStub.firstCall.args[0]).to.deep.equal(expectedOptions);
        });

        it('should use the default locale if locale service returns null', async () => {
            // Setup
            global.localeService.getLocale.returns(null);
            global.sails = { config: { i18n: { defaultLocale: 'de' } } };
            
            const url = 'https://api.example.com/test';

            axiosStub.resolves({ 
                data: JSON.stringify({}) 
            });

            // Execute
            await restApi.request(url);

            // Verify the default locale was used
            expect(axiosStub.firstCall.args[0].headers['Accept-Language']).to.equal('de');

        });

        it('should handle non-JSON responses', async () => {
            // Setup
            const url = 'https://api.example.com/text';
            const plainTextResponse = 'This is plain text';
            
            // Mock axios response with plain text
            axiosStub.resolves({ 
                data: plainTextResponse
            });

            // Execute
            const result = await restApi.request(url);

            // Verify
            expect(result).to.equal(plainTextResponse);
        });

        it('should handle JSON parsing errors gracefully', async () => {
            // Setup
            const url = 'https://api.example.com/malformed';
            const malformedJson = '{ "broken": json }'; // Intentionally malformed
            
            // Mock axios response with malformed JSON
            axiosStub.resolves({ 
                data: malformedJson
            });

            // Execute
            const result = await restApi.request(url);

            // Verify raw response is returned
            expect(result).to.equal(malformedJson);
        });

        it('should trim whitespace before parsing JSON', async () => {
            // Setup
            const url = 'https://api.example.com/with-whitespace';
            const jsonWithWhitespace = '  \n  {"success":true}  \n  ';
            
            // Mock axios response with whitespace
            axiosStub.resolves({ 
                data: jsonWithWhitespace
            });

            // Execute
            const result = await restApi.request(url);

            // Verify trimmed JSON was parsed
            expect(result).to.deep.equal({ success: true });
        });

        it('should handle axios errors properly', async () => {
            // Setup
            const url = 'https://api.example.com/error';
            const axiosError = new Error('Network Error');
            
            // Mock axios to reject with error
            axiosStub.rejects(axiosError);

            // Execute & Verify
            try {
                await restApi.request(url);
                expect.fail('Should have thrown an error');
            } catch (err) {
                expect(err).to.equal(axiosError);
                expect(global.log.logFile.calledTwice).to.be.true;
            }
        });

        it('should use timeout from Config if available', async () => {
            // Setup
            global.Config.data.TIME.subConfigs.REQUEST_TIMEOUT.value = 5000;
            const url = 'https://api.example.com/test';
            
            axiosStub.resolves({ 
                data: '{}'
            });

            // Execute
            await restApi.request(url);

            // Verify
            expect(axiosStub.firstCall.args[0].timeout).to.equal(5000);
        });

        it('should use timeout from constant as fallback', async () => {
            // Setup - remove Config timeout value
            global.Config.data.TIME.subConfigs.REQUEST_TIMEOUT = null;
            const url = 'https://api.example.com/test';
            
            axiosStub.resolves({ 
                data: '{}'
            });

            // Execute
            await restApi.request(url);

            // Verify fallback timeout was used
            expect(axiosStub.firstCall.args[0].timeout).to.equal(10000);
        });
    });
});