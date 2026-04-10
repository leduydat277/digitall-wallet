const chai = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

const expect = chai.expect;

describe('restApi Service', () => {
    describe('doRequest method', () => {
        // Store original dependencies to restore them later
        let axiosStub;
        let originalLog;
        let originalConfig;
        let originalConstant;
        let restApi;

        beforeEach(() => {
            // Save original dependencies if they exist
            originalLog = global.log;
            originalConfig = global.Config;
            originalConstant = global.constant;

            // Create fresh stubs for each test
            axiosStub = sinon.stub();
            
            // Mock log service
            global.log = {
                logFile: sinon.spy()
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
            global.Config = originalConfig;
            global.constant = originalConstant;
            
            // Clean up sinon
            sinon.restore();
        });

        it('should make a request with the transformed options from requestToAxiosOptions', async () => {
            // Setup
            const requestOptions = {
                uri: 'https://api.example.com/test',
                method: 'GET',
                json: { test: 'data' },
                headers: { 'X-API-Key': 'abc123' }
            };
            
            // Mock axios to return successful response
            const mockResponse = { 
                status: 200,
                data: JSON.stringify({ success: true, id: 123 })
            };
            axiosStub.resolves(mockResponse);

            // Execute
            const result = await restApi.doRequest(requestOptions);

            // Verify
            expect(axiosStub.calledOnce).to.be.true;
            expect(axiosStub.firstCall.args[0]).to.include({
                url: 'https://api.example.com/test',
                method: 'GET',
                timeout: 30000,
                responseType: 'text'
            });
            expect(axiosStub.firstCall.args[0].headers).to.include({
                'Content-Type': 'application/json',
                'X-API-Key': 'abc123'
            });
            expect(result).to.deep.equal({ success: true, id: 123 });
        });

        it('should handle non-JSON responses as plain text', async () => {
            // Setup
            const requestOptions = {
                url: 'https://api.example.com/text',
                method: 'GET'
            };
            
            const plainTextResponse = { 
                status: 200,
                data: 'This is plain text'
            };
            
            axiosStub.resolves(plainTextResponse);

            // Execute
            const result = await restApi.doRequest(requestOptions);

            // Verify
            expect(result).to.equal('This is plain text');
        });

        it('should properly handle form data requests', async () => {
            // Setup
            const formData = { username: 'test', password: 'secret' };
            const requestOptions = {
                uri: 'https://api.example.com/form',
                method: 'POST',
                form: formData
            };
            
            const mockResponse = { 
                status: 200,
                data: JSON.stringify({ success: true })
            };
            axiosStub.resolves(mockResponse);

            // Execute
            await restApi.doRequest(requestOptions);

            // Verify
            expect(axiosStub.firstCall.args[0]).to.include({
                method: 'POST',
                url: 'https://api.example.com/form'
            });
            expect(axiosStub.firstCall.args[0].data).to.deep.equal(formData);
            expect(axiosStub.firstCall.args[0].headers['Content-Type']).to.equal('application/x-www-form-urlencoded');
        });

        it('should properly handle body data requests', async () => {
            // Setup
            const bodyData = '<xml>test data</xml>';
            const requestOptions = {
                uri: 'https://api.example.com/xml',
                method: 'POST',
                body: bodyData,
                headers: { 'Content-Type': 'application/xml' }
            };
            
            const mockResponse = { 
                status: 200,
                data: '<xml>response</xml>'
            };
            axiosStub.resolves(mockResponse);

            // Execute
            await restApi.doRequest(requestOptions);

            // Verify
            expect(axiosStub.firstCall.args[0]).to.include({
                method: 'POST',
                url: 'https://api.example.com/xml'
            });
            expect(axiosStub.firstCall.args[0].data).to.equal(bodyData);
            expect(axiosStub.firstCall.args[0].headers['Content-Type']).to.equal('application/xml');
        });

        it('should handle query string parameters correctly', async () => {
            // Setup
            const requestOptions = {
                uri: 'https://api.example.com/search',
                method: 'GET',
                qs: { q: 'test', page: 1 }
            };
            
            const mockResponse = { 
                status: 200,
                data: JSON.stringify({ results: [] })
            };
            axiosStub.resolves(mockResponse);

            // Execute
            await restApi.doRequest(requestOptions);

            // Verify
            expect(axiosStub.firstCall.args[0].params).to.deep.equal({ q: 'test', page: 1 });
        });

        it('should reject with an error for non-200 responses', async () => {
            // Setup
            const requestOptions = {
                uri: 'https://api.example.com/error',
                method: 'GET'
            };
            
            // Mock response with non-200 status
            const mockResponse = { 
                status: 404,
                statusText: 'Not Found',
                data: 'Resource not found'
            };
            axiosStub.resolves(mockResponse);

            // Execute & Verify
            try {
                await restApi.doRequest(requestOptions);
                expect.fail('Should have thrown an error');
            } catch (err) {
                expect(err).to.be.an('object');
                expect(err.message).to.equal('Not Found');
                expect(global.log.logFile.calledWithMatch('restApi', 'doRequest', 'Response !!!')).to.be.true;
            }
        });

        it('should handle network errors properly', async () => {
            // Setup
            const requestOptions = {
                uri: 'https://api.example.com/test',
                method: 'GET'
            };
            
            const networkError = new Error('Network Error');
            networkError.message = 'Network Error';
            
            // Mock axios to throw a network error
            axiosStub.rejects(networkError);

            // Execute & Verify
            try {
                await restApi.doRequest(requestOptions);
                expect.fail('Should have thrown an error');
            } catch (err) {
                expect(err.message).to.equal('Network Error');
                expect(global.log.logFile.calledWithMatch('restApi', 'doRequest', 'Response !!!')).to.be.true;
            }
        });

        it('should handle HTTP error response properly', async () => {
            // Setup
            const requestOptions = {
                uri: 'https://api.example.com/test',
                method: 'POST',
                json: { test: 'data' }
            };
            
            // Create error with response data
            const error = new Error('Request failed with status code 500');
            error.response = {
                status: 500,
                statusText: 'Internal Server Error',
                data: { error: 'Server error occurred' }
            };
            
            // Mock axios to reject with HTTP error
            axiosStub.rejects(error);

            // Execute & Verify
            try {
                await restApi.doRequest(requestOptions);
                expect.fail('Should have thrown an error');
            } catch (err) {
                expect(err).to.be.an('object');
                expect(err.status).to.equal(500);
                expect(err.message).to.equal('Internal Server Error');
                expect(global.log.logFile.calledWithMatch('restApi', 'doRequest', 'Response !!!')).to.be.true;
            }
        });

        it('should use timeout from Config if available', async () => {
            // Setup
            global.Config.data.TIME.subConfigs.REQUEST_TIMEOUT.value = 5000;
            const requestOptions = {
                uri: 'https://api.example.com/test'
            };
            
            axiosStub.resolves({ 
                status: 200,
                data: '{}'
            });

            // Execute
            await restApi.doRequest(requestOptions);

            // Verify
            expect(axiosStub.firstCall.args[0].timeout).to.equal(5000);
        });

        it('should use timeout from constant as fallback', async () => {
            // Setup - remove Config timeout value
            global.Config.data.TIME.subConfigs.REQUEST_TIMEOUT = null;
            const requestOptions = {
                uri: 'https://api.example.com/test'
            };
            
            axiosStub.resolves({ 
                status: 200,
                data: '{}'
            });

            // Execute
            await restApi.doRequest(requestOptions);

            // Verify fallback timeout was used
            expect(axiosStub.firstCall.args[0].timeout).to.equal(10000);
        });
    });
});