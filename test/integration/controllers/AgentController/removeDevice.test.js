const chai = require('chai');
const sinon = require('sinon');
const expect = chai.expect;
const ObjectId = require('mongodb').ObjectId;
const { removeDevice } = require('../../../../api/controllers/AgentController');

describe('AgentController.removeDevice', () => {

	let deviceCollection, authCollection, tokenCollection, refreshTokenCollection, deviceHistoryCollection
	let req, res
	let sandbox
	let deviceId, authId, tokenId, refreshTokenId, deviceHistoryId

	const CONFIG = {
		DEVICE_ID: 'test-device-id',
	}

	before(() => {
		deviceCollection = Device.getDatastore().manager.collection(Device.tableName)
		authCollection = Auth.getDatastore().manager.collection(Auth.tableName)
		tokenCollection = Token.getDatastore().manager.collection(Token.tableName)
		refreshTokenCollection = RefreshToken.getDatastore().manager.collection(RefreshToken.tableName)
		deviceHistoryCollection = DeviceHistory.getDatastore().manager.collection(DeviceHistory.tableName)
	})

	beforeEach(async () => {
		sandbox = sinon.createSandbox()
		const userId = new ObjectId().toString()
		const deviceResult = await deviceCollection.insertOne({
			user: {
				id: userId,
				deviceId: CONFIG.DEVICE_ID,
			}
		})
		deviceId = deviceResult.insertedId.toString()
		const authResult = await authCollection.insertOne({
			user: userId,
			status: 'active',
			client: 'agent',
			lockedDevices: {
				[CONFIG.DEVICE_ID]: {}
			}
		})
		authId = authResult.insertedId.toString()
		const tokenResult = await tokenCollection.insertOne({
			user: userId,
			client: 'agent',
			deviceId: CONFIG.DEVICE_ID,
		})
		tokenId = tokenResult.insertedId.toString()
		const refreshTokenResult = await refreshTokenCollection.insertOne({
			user: userId,
			client: 'agent',
			deviceId: CONFIG.DEVICE_ID,
		})
		refreshTokenId = refreshTokenResult.insertedId.toString()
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
				id: deviceId,
				userId: userId,
				note: 'req-note',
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
			invalidParams: sandbox.spy(),
			badRequest: sandbox.spy(),
			notFound: sandbox.spy(),
			error: sandbox.spy(),
			serverError: sandbox.spy(),
		}
	})

	afterEach(async () => {
		sandbox.restore()
		if(deviceId) {
			await deviceCollection.deleteOne({ _id: ObjectId(deviceId) })
		}
		if(authId) {
			await authCollection.deleteOne({ _id: ObjectId(authId) })
		}
		if(tokenId) {
			await tokenCollection.deleteOne({ _id: ObjectId(tokenId) })
		}
		if(refreshTokenId) {
			await refreshTokenCollection.deleteOne({ _id: ObjectId(refreshTokenId) })
		}
		if(deviceHistoryId) {
			await deviceHistoryCollection.deleteOne({ _id: ObjectId(deviceHistoryId) })
		}
	})

	it('should remove device successfully', async () => {
		await removeDevice(req, res)
		expect(res.ok.calledOnce).to.be.true
		const device = await deviceCollection.findOne({ _id: ObjectId(deviceId) })
		expect(device).to.be.an('object')
		expect(device).to.have.property('status', constant.STATUS.PENDING)
		const auth = await authCollection.findOne({ _id: ObjectId(authId) })
		expect(auth).to.be.an('object')
		const token = await tokenCollection.findOne({ _id: ObjectId(tokenId) })
		expect(token).to.be.null
		const refreshToken = await refreshTokenCollection.findOne({ _id: ObjectId(refreshTokenId) })
		expect(refreshToken).to.be.null
		const deviceHistory = await deviceHistoryCollection.findOne({ refId: deviceId })
		expect(deviceHistory).to.be.an('object')
		expect(deviceHistory).to.have.property('action', 'removed')
	})

	it('should return invalid params if there is no id provided', async () => {
		delete req.body.id
		await removeDevice(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return invalid params if there is no userId provided', async () => {
		delete req.body.userId
		await removeDevice(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return invalid params if there is no note provided', async () => {
		delete req.body.note
		await removeDevice(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return invalid params if there is no user provided', async () => {
		delete req.info.user
		await removeDevice(req, res)
		expect(res.invalidParams.calledOnce).to.be.true
	})

	it('should return error if device is not found', async () => {
		req.body.id = new ObjectId().toString()
		await removeDevice(req, res)
		expect(res.error.calledOnce).to.be.true
	})

	it('should log error if there is an error when finding auth', async () => {
		sandbox.stub(Auth, 'findOne').throws('Unexpected error')
		await removeDevice(req, res)
	})

	it('should return server error if there is an unexpected error', async () => {
		sandbox.stub(Device, 'findOne').throws('Unexpected error')
		await removeDevice(req, res)
		expect(res.serverError.calledOnce).to.be.true
	})
});