const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const { getListImport } = require('../../../../api/controllers/AgentController');

describe('AgentController.getListImport', () => {

	let req, res
	let sandbox

	beforeEach(() => {
		sandbox = sinon.createSandbox()
		req = {
			id: 'req-id',
			ipSource: 'req-ip-source',
			headers: {
				clientip: 'req-client-ip',
				'accept-language': 'en',
				'content-length': 0,
				'cloudfront-viewer-country': 'US',
				'x-forwarded-for': 'req-x-forwarded-for',
			},
			ip: 'req-ip',
			connection: {
				remoteAddress: 'req-remote-address',
			},
			body: {
				skip: 0,
				limit: 10,
				text: 'req-text',
			},
			info: {
				user: {
					id: new ObjectId().toString(),
					email: 'test-email',
					phone: 'test-phone',
					name: 'test-name',
					roles: ['officer'],
				},
				client: {
					code: 'officer',
				}
			}
		}
		res = {
			ok: sandbox.spy(),
			serverError: sandbox.spy(),
		}
		sandbox.stub(TaskQueue, 'getListImport').resolves({
				data: [], count: 0, link: '',
		})
	})

	afterEach(() => {
		sandbox.restore()
	})

	it('should return list import successfully', async () => {
		await getListImport(req, res)
		expect(res.ok.calledOnce).to.be.true
	})

	it('should return server error if there is an error', async () => {
		TaskQueue.getListImport.throws('Unexpected error')
		await getListImport(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
})