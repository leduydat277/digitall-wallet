/**
 * Core/AuthController
 *
 * @description :: Server-side logic for managing core/auths
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */
const moment = require('moment');

module.exports = {
	listAuth: async (req, res) => {
		try {
			let { skip, limit, status, code, userId, name, phone, channel, startCreated, endCreated } = req.body;
			skip = skip && !isNaN(skip) ? skip : 0;
			limit = limit && !isNaN(limit) ? limit : constant.NUM_LIST_ITEM;
			let db = Auth.getDatastore().manager;
			let collection = db.collection(Auth.tableName);
			let options = {
				createdAt: {
					"$gte": startCreated ? new Date(moment(startCreated).startOf('day').format()) : null,
					"$lte": endCreated ? new Date(moment(endCreated).endOf('day').format()) : null
				},
				status: status ? status : null,
				"phone": phone ? {
					$regex: new RegExp(phone, 'i')
				} : null,
				"name": name ? {
					$regex: new RegExp(name, 'i')
				} : null,
				user: userId ? userId : null,
				client: channel ? channel : null,
				code: code ? code : null

			}

			Object.keys(options).forEach(item => {
				options[item] === null && delete options[item];
				if (options[item]) {
					Object.keys(options[item]).forEach(newitem => {
						options[item][newitem] === null && delete options[item][newitem];
					})

				}
				if (options[item] && Object.keys(options[item]).length === 0 && options[item].constructor === Object) {
					delete options[item];
				}
			})
			let select = ['code', 'user', 'phone', 'client', 'lockedDevices', 'lockedEvents', 'owner', 'status', 'createdAt', 'lockedUntil']
			let selected = {}
			for(let item of select) {
				selected[item] = 1
			}
			let count = await collection.countDocuments(options)
			let dt = await collection.find(options).project(selected).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
			for (let item of dt) {
                item.id = item._id.toString()
                delete item._id
            }
			if (dt && dt.length > 0) {
				dt.forEach(item => {
					if (item.deviceId) {
						item.deviceIdCrypt = crypto.encryptAdvance(item.deviceId, configEnv.ENCRYPT_DEVICE);
						const shortDevice = item.deviceId.slice(0, 4);
						item.deviceId = shortDevice.padEnd(item.deviceId.length, 'x');
					}

				})

			}
			return res.ok({ data: dt, count });
		} catch (err) {
			log.logFile('AuthHistoryController', 'listHistory', err.stack);
			return res.serverError();
		}
	},

	detailAuth: async (req, res) => {
		try {
			let { id } = req.body;
			let auths = await Auth.findOne({ id: id }).select(['code', 'user', 'phone', 'client', 'lockedDevices', 'lockedEvents', 'lockedUntil', 'owner', 'status', 'createdAt']);
			if (!auths) {
				return res.error(respCode.get(res, respCode.ERR_DATA_INVALID));
			}
			auths.listDevices = [];
			auths.listEvents = [];
			auths.lockedEvents = auths.lockedEvents ? auths.lockedEvents : [];

			let list = [];
			Object.keys(auths.lockedDevices).forEach(item => {
				list.push(item)
			})
			let options = {
				deviceId: { in: list }, client: auths.client
			}
			let devices = await Device.find(options).meta({ enableExperimentalDeepTargets: true });



			Object.keys(auths.lockedDevices).forEach(item => {
				let info = devices.filter(dev => dev.deviceId == item);
				if (auths.lockedDevices[item].events) {
					Object.keys(auths.lockedDevices[item].events).forEach(key => {
						if (key) {
							auths.listDevices.push({
								deviceId: item,
								info: info[0] ? info[0] : "",
								event: key,
								lockedUntil: auths.lockedDevices[item].events[key].lockedUntil,
								lockedAt: auths.lockedDevices[item].events[key].lockedAt

							})
						}

					})
				}
			})
			Object.keys(auths.lockedEvents).forEach(item => {
				auths.listEvents.push({
					event: item,
					status: auths.lockedEvents[item].status,
					lockedUntil: auths.lockedEvents[item].lockedUntil,
					lockedAt: auths.lockedEvents[item].lockedAt,
				});
			})

			return res.ok({ data: auths });
		} catch (err) {
			log.logFile('AuthHistoryController', 'detailHistory', err.stack);
			return res.serverError();
		}
	},

	removeDeviceAuth: async (req, res) => {
		try {
			let { client } = req.info;
			let { id, list } = req.body;
			if (!id || !Array.isArray(list)) {
				return res.invalidParams()
			}
			let auth = await Auth.findOne({ id: id }).select(['code', 'user', 'phone', 'client', 'lockedDevices', 'lockedEvents', 'owner', 'status', 'createdAt']);
			if (!auth) {
				return res.error(respCode.get(res, respCode.ERR_DATA_INVALID));
			}
			Object.keys(auth.lockedDevices).forEach(item => {
				list.forEach(dev => {
					if (item == dev) {
						delete auth.lockedDevices[item]
					}
				})

			})
			let upt = await Auth.updateOne({ id: id }).set({ lockedDevices: auth.lockedDevices });

			log.logFile(client.code, 'removeDeviceAuth', 'SUCCESS', {
				"reqId": req.id,
				"type": client.code,
				"category": "authentication",
				"action": "removeDeviceAuth",
				"date": new Date().toISOString(),
				"user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
				"feature": "audit",
				"message": client.code + " removeDeviceAuth authentication",
				"input": {
					"headers": {
						'clientip': req.headers.clientip,
						'ipSource': req.ipSource,
						'accept-language': req.headers['accept-language'],
						'content-length': req.headers['content-length'],
						'country': req.headers['cloudfront-viewer-country'] || undefined,
						'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
					},
					"body": { ...req.body }
				},
				"output": {
					'errorCode': 200,
					'data': {
						'client': auth.client,
						'phone': auth.phone,
						'user': auth.user,
					}
				}
			});


			return res.ok({ data: auth });
		} catch (err) {
			log.logFile('AuthHistoryController', 'removeDeviceAuth', err.stack);
			return res.serverError();
		}
	},
	removeEventAuth: async (req, res) => {
		try {
			let { client } = req.info;
			let { id, list } = req.body;
			if (!id || !Array.isArray(list)) {
				return res.invalidParams()
			}
			let auth = await Auth.findOne({ id: id }).select(['code', 'user', 'phone', 'client', 'lockedDevices', 'lockedEvents', 'owner', 'status', 'createdAt']);
			if (!auth) {
				return res.error(respCode.get(res, respCode.ERR_DATA_INVALID));
			}
			Object.keys(auth.lockedEvents).forEach(item => {
				list.forEach(dev => {
					if (item == dev) {
						delete auth.lockedEvents[item]
					}
				})

			})
			let upt = await Auth.updateOne({ id: id }).set({ lockedEvents: auth.lockedEvents });


			log.logFile(client.code, 'removeEventAuth', 'SUCCESS', {
				"reqId": req.id,
				"type": client.code,
				"category": "authentication",
				"action": "removeEventAuth",
				"date": new Date().toISOString(),
				"user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
				"feature": "audit",
				"message": client.code + " removeEventAuth authentication",
				"input": {
					"headers": {
						'clientip': req.headers.clientip,
						'ipSource': req.ipSource,
						'accept-language': req.headers['accept-language'],
						'content-length': req.headers['content-length'],
						'country': req.headers['cloudfront-viewer-country'] || undefined,
						'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
					},
					"body": { ...req.body }
				},
				"output": {
					'errorCode': 200,
					'data': {}
				}
			});


			return res.ok({ data: auth });
		} catch (err) {
			log.logFile('AuthHistoryController', 'removeEventAuth', err.stack);
			return res.serverError();
		}
	},

	unlockAuth: async (req, res) => {
		try {
			let { client } = req.info;
			let { id, } = req.body;
			if (!id) {
				return res.invalidParams()
			}
			let auth = await Auth.findOne({ id: id }).select(['code', 'user', 'phone', 'client', 'lockedDevices', 'lockedEvents', 'owner', 'status', 'createdAt', 'lockedUntil']);
			if (!auth) {
				return res.error(respCode.get(res, respCode.ERR_DATA_INVALID));
			}
			let checkEvent = 0;
			if (auth.lockedEvents) {
				Object.keys(auth.lockedEvents).forEach(key => {
					if (key) {
						checkEvent = 1;
					}
				});
			}
			let checkDevice = 0;
			if (auth.lockedDevices) {
				Object.keys(auth.lockedDevices).forEach(key => {
					if (key) {
						checkDevice = 1;
					}
				});
			}
			let diff = moment().diff(moment(auth.lockedUntil), 'seconds');

			if (diff > 0 || checkEvent || checkDevice) {
				let valueSet = {
					lockedEvents: {},
					lockedDevices: {},
					lockedUntil: new Date(),
					unlockedAt: new Date(),
				}


				let upt = await Auth.updateOne({ id: id }).set(valueSet);
				auth.lockedEvents = {};
				auth.lockedDevices = {};
				auth.lockedUntil = upt.lockedUntil;


			}
			log.logFile(client.code, 'unlockAuth', 'SUCCESS', {
				"reqId": req.id,
				"type": client.code,
				"category": "authentication",
				"action": "unlockAuth",
				"date": new Date().toISOString(),
				"user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
				"feature": "audit",
				"message": client.code + " unlockAuth authentication",
				"input": {
					"headers": {
						'clientip': req.headers.clientip,
						'ipSource': req.ipSource,
						'accept-language': req.headers['accept-language'],
						'content-length': req.headers['content-length'],
						'country': req.headers['cloudfront-viewer-country'] || undefined,
						'host': req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
					},
					"body": { ...req.body }
				},
				"output": {
					'errorCode': 200,
					'data': {}
				}
			});

			return res.ok({ data: auth });
		} catch (err) {
			log.logFile('AuthHistoryController', 'unlockAuth', err.stack);
			return res.serverError();
		}
	},
};

