const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
let xlsx = require('node-xlsx')
const { Buffer } = require('buffer');
const { Readable } = require('stream');
const { uploadAgent } = require('../../../../api/controllers/AgentController');

describe('AgentController.uploadAgent', () => {
	
	let taskQueueCollection
	let req, res
	let sandbox
	let idTaskQueue

	before(() => {
		taskQueueCollection = TaskQueue.getDatastore().manager.collection(TaskQueue.tableName)
	})

	beforeEach(async () => {
		sandbox = sinon.createSandbox()
		const mockFileBuffer = Buffer.from('test file content');
		const mockFile = {
				name: 'test-agents.xlsx',
				data: mockFileBuffer,
				size: mockFileBuffer.length,
				mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
		};
		req = {
      id: 'req-id',
      info: {
        user: {
          id: 'test-user-id',
          email: 'test-email',
          name: 'test-name',
          roles: ['test-role'],
          phone: 'test-phone',
        },
        client: {
          code: 'officer',
        },
      },
      ipSource: 'test-ip',
      headers: {
        clientip: 'test-client-ip',
        'accept-language': 'en-US',
        'content-length': '1000',
        'cloudfront-viewer-country': 'test-country',
        'x-forwarded-for': 'test-forwarded-for',
      },
      connection: {
        remoteAddress: 'test-remote-address',
      },
      ip: 'test-ip',
      body: {
        deviceId: 'test-device-id',
      },
      files: {
        file: mockFile,
      },
    }

    res = {
      invalidParams: sandbox.spy(),
      error: sandbox.spy(),
      serverError: sandbox.spy(),
    }
		const mockStream = new Readable();
		mockStream.push(mockFileBuffer);
		mockStream.push(null); // End of stream
		sandbox.stub(common, 'getObjectFromStorage').resolves(mockStream)
	})

	afterEach(() => {
		sandbox.restore()
	})

	it('should upload agent data successfully', async () => {
		await uploadAgent(req, res)
		// Wait for all listeners to complete
		await new Promise(resolve => setTimeout(resolve, 1000))

		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', respCode.UPLOAD_FILE_SUCCESS.message)
	})

	it('should return invalidParams if no file provided', async () => {
		delete req.files.file.name
		await uploadAgent(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return error if data exceed max row config', async () => {
		sandbox.stub(Config.data.FILE_UPLOAD_SETTING.subConfigs.MAX_ROWS_UPLOAD, 'value').value(0)
		await uploadAgent(req, res)

		// Wait for all listeners to complete
		await new Promise(resolve => setTimeout(resolve, 1000))

		expect(res.error.calledOnce).to.be.true
		const response = res?.error?.firstCall?.args?.[0]
		expect(response).to.be.an('object')
		expect(response).to.have.property('message', respCode.UPLOAD_FILE_TO_MAX.message)
	})

	it('should return serverError if an unexpected error happens', async () => {
		sandbox.stub(common, 'validateFileData').throws('Unexpected error')
		await uploadAgent(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})

	it('should return serverError if an unexpected error happens when creating task queues', async () => {
		sandbox.stub(TaskQueue, 'create').throws('Unexpected error')
		await uploadAgent(req, res)

		// Wait for all listeners to complete
		await new Promise(resolve => setTimeout(resolve, 1000))

		expect(res.serverError.calledOnce).to.be.true
	})

	it('should return serverError if an unexpected error happens when parsing workbook', async () => {
		sandbox.stub(xlsx, 'parse').throws('Unexpected error')
		await uploadAgent(req, res)

		// Wait for all listeners to complete
		await new Promise(resolve => setTimeout(resolve, 1000))

		expect(res.serverError.calledOnce).to.be.true
	})
})