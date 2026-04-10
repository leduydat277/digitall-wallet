/**
 * ReportDataController
 *
 * @description :: Server-side logic for managing ATMS
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 * https://stackoverflow.com/questions/574691/mysql-great-circle-distance-haversine-formula#answer-574736
 */
let moment = require('moment');
let self = module.exports = {

	/**
		*	return 
		*	today, thisWeek, thisMonth, thisYear by startDate-endDate
		*	{
		*		"today": {
		*	        "startDate": "2019-06-11T00:00:00+06:30",
		*	        "endDate": "2019-06-11T23:59:59+06:30"
		*	    },....
		*    }
	*/
	fnDateList: () => {
		let today = moment().startOf('day').format();
		let endDay = moment().endOf('day').format();
		let startOfWeek = moment().startOf('week').format();
		let endOfWeek = moment().endOf('week').format();
		let startOfMonth = moment().startOf('month').format();
		let endOfMonth = moment().endOf('month').format();
		let startOfYear = moment().startOf('year').format();
		let endOfYear = moment().endOf('year').format();

		let dateList = {};
		dateList.today = { startDate: today, endDate: endDay };
		dateList.thisWeek = { startDate: startOfWeek, endDate: endOfWeek };
		dateList.thisMonth = { startDate: startOfMonth, endDate: endOfMonth };
		dateList.thisYear = { startDate: startOfYear, endDate: endOfYear };
		return dateList;
	},

	/**
	* return 
	* daily, weekly, monthly, quarterly, yearly  
	*/
	fnDateRangeFormat: (startDate, endDate) => {
	
		let duration = moment(endDate).diff(moment(startDate), 'days');

		//daily
		if (duration < 7) {
			let dateListByWeek = [];
			let stDateOfM = moment(startDate).format();
			let endOfWeek = moment(endDate).format();
			let i = 0;
			while (stDateOfM < endOfWeek) {
				let edDateOfW = moment(stDateOfM).endOf('day').format();
				let dateData = { priority: i, startDate: stDateOfM, endDate: edDateOfW };
				dateListByWeek.push(dateData);
				stDateOfM = moment(edDateOfW).add(1, 'days').startOf('day').format();
				i++;
			}
			return dateListByWeek;
		}

		let stDateOfM = moment(startDate).startOf('month').format();
		let edDateOfM = moment(startDate).endOf('month').format();
		// weekly
		if (duration >= 7 && duration <= 31) {
			let dateListByWeek = [];
			let i = 0;
			while (stDateOfM < edDateOfM) {
				let edDateOfW = moment(stDateOfM).add(6, 'days').endOf('day').format();
				edDateOfW = edDateOfW > edDateOfM ? edDateOfM : edDateOfW;
				let dateData = { priority: i, startDate: stDateOfM, endDate: edDateOfW };
				dateListByWeek.push(dateData);
				stDateOfM = moment(edDateOfW).add(1, 'days').startOf('day').format();
				i++;
			}
			return dateListByWeek;
		}

		// Monthly
		edDateOfM = moment(endDate).endOf('month').format();
		if (duration >= 32 && duration <= 183) {
			let dateListByMonthly = [];
			let i = 0;
			while (stDateOfM < edDateOfM) {
				let edDateByM = moment(stDateOfM).endOf('month').format();
				edDateByM = edDateByM > edDateOfM ? edDateOfM : edDateByM;
				let dateData = { priority: i, startDate: stDateOfM, endDate: edDateByM };
				dateListByMonthly.push(dateData);
				stDateOfM = moment(edDateByM).add(1, 'days').startOf('day').format();
				i++;
			}
			return dateListByMonthly;
		}

		// Quarterly
		if (duration >= 184 && duration <= 365) {
			let dateListByQuarterly = [];
			let endOfYear = moment(stDateOfM).endOf('year').format();
			let i = 0;
			while (stDateOfM < endOfYear) {
				let edDateByQ = moment(stDateOfM).add(2, 'months').endOf('month').format();
				edDateByQ = edDateByQ > endOfYear ? endOfYear : edDateByQ;
				let dateData = { priority: i, startDate: stDateOfM, endDate: edDateByQ };
				dateListByQuarterly.push(dateData);
				stDateOfM = moment(edDateByQ).add(1, 'days').startOf('day').format();
				i++;
				// return stDateOfM;
			}
			return dateListByQuarterly;
		}

		//yearly
		if (duration > 365) {
			let dateListByYearly = [];
			let startOfYear = moment(startDate).startOf('year').format();
			let endOfYear = moment(endDate).endOf('year').format();
			let i = 0;
			while (startOfYear < endOfYear) {
				let edDateByY = moment(startOfYear).endOf('year').format();
				edDateByY = edDateByY > endOfYear ? endOfYear : edDateByY;
				let dateData = { priority: i, startDate: startOfYear, endDate: edDateByY };
				dateListByYearly.push(dateData);
				startOfYear = moment(edDateByY).add(1, 'days').startOf('day').format();
				i++;
			}
			return dateListByYearly;
		}
	},

	fnLabelFormat: (duration, startDate, endDate) => {
		//daily
		if (duration < 7) {
			return moment(startDate).format('YYYY-MMM-DD');
		}

		//weekly
		if (duration >= 7 && duration <= 31) {
			return moment(startDate).format('MMM-DD') + ">" + moment(endDate).format('MMM-DD');
		}

		//monthly
		if (duration >= 32 && duration <= 183) {
			return moment(startDate).format('MMM');
		}

		// Quarterly
		if (duration >= 184 && duration <= 365) {
			return moment(startDate).format('MMM') + "-" + moment(endDate).format('MMM');
		}

		//yearly
		if (duration > 365) {
			return moment(startDate).format('YYYY');
		}
	},

	fnCustomerCount: async () => {
		let dateList = self.fnDateList();
		let dateKey = Object.keys(dateList);
		let countResult = {};
		dateKey.forEach(async (dk, index) => {
			let condition = {
				createdAt: {
					'>=': dateList[dk].startDate,
					'<=': dateList[dk].endDate
				}
			}
			//today, thisWeek, thisMonth, thisYear
			countResult[dk] = await Customer.count(condition);
		});
		//all
		countResult.all = await Customer.count({});
		//active only
		countResult.active[0] = await Customer.count({ status: 'active' });
		return countResult;
	},

	fnAgentCount: async () => {
		let dateList = self.fnDateList();
		let dateKey = Object.keys(dateList);
		let countResult = {};
		dateKey.forEach(async (dk, index) => {
			let condition = {
				createdAt: {
					'>=': dateList[dk].startDate,
					'<=': dateList[dk].endDate
				}
			}
			//today, thisWeek, thisMonth, thisYear
			countResult[dk] = await Agent.count(condition);
		});
		//all
		countResult.all = await Agent.count({});
		//active only
		countResult.active[0] = await Agent.count({ status: 'active' });
		return countResult;
	},

	fnMerchantCount: async () => {
		let dateList = self.fnDateList();
		let dateKey = Object.keys(dateList);
		let countResult = {};
		dateKey.forEach(async (dk, index) => {
			let condition = {
				createdAt: {
					'>=': dateList[dk].startDate,
					'<=': dateList[dk].endDate
				}
			}
			//today, thisWeek, thisMonth, thisYear
			countResult[dk] = await Merchant.count(condition);
		});
		//all
		countResult.all = await Merchant.count({});
		//active only
		countResult.active[0] = await Merchant.count({ status: 'active' });
		return countResult;
	},

	fnBillerCount: async () => {
		let dateList = self.fnDateList();
		let dateKey = Object.keys(dateList);
		let countResult = {};
		dateKey.forEach(async (dk, index) => {
			let condition = {
				createdAt: {
					'>=': dateList[dk].startDate,
					'<=': dateList[dk].endDate
				}
			}
			//today, thisWeek, thisMonth, thisYear
			countResult[dk] = await Biller.count(condition);
		});
		//all
		countResult.all = await Biller.count({});
		//active only
		countResult.active[0] = await Biller.count({ status: 1 });
		return countResult;
	},




	getCountListData: async (req, res) => {
		let countListData = {};
		countListData.customer = await self.fnCustomerCount();
		countListData.agent = await self.fnAgentCount();
		countListData.merchant = await self.fnMerchantCount();
		countListData.biller = await self.fnBillerCount();
		return res.ok({ err: 200, data: countListData });
	},



	fnOnboardCount: async (dateRange, clients) => {
		let promiseAll = clients.map(async (client) => {
			let condition = {
				createdAt: {
					'>=': dateRange.startDate,
					'<=': dateRange.endDate
				}
			}

			let qty = await sails.models[client].count(condition);
			let data = { client: client, qty: qty };
			return data;
		})

		const result = await Promise.all(promiseAll); // resolving all promises
		return result;
	},


	getOnBoardDataV2: async (req, res) => {
		let { startDate, endDate } = req.body;


		try {

			if (!startDate || !endDate) {
				return res.invalidParams();
			}

			let query = [
				{
					'$match': {
						'createdAt': {
							'$gte': new Date(moment(startDate).startOf('day').format()),
							'$lt': new Date(moment(endDate).endOf('day').format())
						}
					}
				},
				{
					'$project': {
						'date': {
							'$dateToString': {
								'format': '%Y-%m-%d',
								'date': '$createdAt',
								timezone: Config.data.TIME && Config.data.TIME.subConfigs.TIME_ZONE ? Config.data.TIME.subConfigs.TIME_ZONE.value : '+0630'
							}
						}
					}
				}, {
					'$group': {
						'_id': {
							'date': '$date'
						},
						'count': {
							'$sum': 1.0
						}
					}
				}
			]
			Object.keys(query).forEach(key => { (query[key] == null || query[key] == "") && delete query[key] })

			let dbBiller = Biller.getDatastore().manager;
			let collectionBiller = dbBiller.collection(Biller.tableName);
			let dbAgent = Agent.getDatastore().manager;
			let collectionAgent = dbAgent.collection(Agent.tableName);
			let dbMerchant = Merchant.getDatastore().manager;
			let collectionMerchant = dbMerchant.collection(Merchant.tableName);
			let dbCustomer = Customer.getDatastore().manager;
			let collectionCustomer = dbCustomer.collection(Customer.tableName);

			collectionBiller.aggregate(query).toArray(function (err, biller) {
				collectionAgent.aggregate(query).toArray(function (err, agent) {
					collectionMerchant.aggregate(query).toArray(function (err, merchant) {
						collectionCustomer.aggregate(query).toArray(function (err, customer) {

							if (err) return res.serverError()

							return res.ok({
								data: {
									biller,
									agent,
									merchant,
									customer
								}
							})
						})
					})
				})
			})
		} catch (err) {
			return res.serverError()
		}
	},



	// Dev01 add 20.11.2019 for dashboard
	getCountUser: async (req, res) => {
		try {
			let query = [
				{
					'$project': {

						'status': 1,
						'createdAt': 1
					}
				},

				{
					'$facet': {
						'daily': [
							{
								'$match': {
									'createdAt': {
								
										"$gte": new Date(moment().startOf('day').format()),
										"$lte": new Date(moment().endOf('day').format())
									}
								}
							}, {
								'$group': {
									'_id': null,
									'count': {
										'$sum': 1
									}
								}
							}
						],
						'monthly': [
							{
								'$match': {
									'createdAt': {
										"$gte": new Date(moment().startOf('month').format()),
										"$lte": new Date(moment().endOf('month').format())
									}
								}
							},
							{
								'$group': {
									'_id': null,
									'count': {
										'$sum': 1
									}
								}
							}
						],

						'weekly': [
							{
								'$match': {
									'createdAt': {
										"$gte": new Date(moment().startOf('week').format()),
										"$lte": new Date(moment().endOf('week').format())
									}
								},
							},
							{
								'$group': {
									'_id': null,
									'count': {
										'$sum': 1
									}
								}
							}
						],
						'total': [
							{
								'$group': {
									'_id': null,
									'count': {
										'$sum': 1
									}
								}
							}
						],
						'active': [
							{ '$match': { $or: [{ 'status': 1 }, { 'status': constant.STATUS.ACTIVE }] } },
							{
								'$group': {
									'_id': null,
									'count': {
										'$sum': 1
									}
								}
							}
						]
					}
				}
			]

			Object.keys(query).forEach(key => { (query[key] == null || query[key] == "") && delete query[key] })

			let dbBiller = Biller.getDatastore().manager;
			let collectionBiller = dbBiller.collection(Biller.tableName);
			let dbAgent = Agent.getDatastore().manager;
			let collectionAgent = dbAgent.collection(Agent.tableName);
			let dbMerchant = Merchant.getDatastore().manager;
			let collectionMerchant = dbMerchant.collection(Merchant.tableName);
			let dbCustomer = Customer.getDatastore().manager;
			let collectionCustomer = dbCustomer.collection(Customer.tableName);

			collectionBiller.aggregate(query).toArray(function (err, biller) {
				if (err) return res.serverError()

				collectionAgent.aggregate(query).toArray(function (err, agent) {
					if (err) return res.serverError()

					collectionMerchant.aggregate(query).toArray(function (err, merchant) {
						if (err) return res.serverError()

						collectionCustomer.aggregate(query).toArray(function (err, customer) {
							if (err) return res.serverError();
							return res.ok({
								data: {
									biller: {
										today: biller[0] && biller[0].daily[0] && biller[0].daily[0].count ? biller[0].daily[0].count : 0,
										thisWeek: biller[0] && biller[0].weekly[0] && biller[0].weekly[0].count ? biller[0].weekly[0].count : 0,
										thisMonth: biller[0] && biller[0].monthly[0] && biller[0].monthly[0].count ? biller[0].monthly[0].count : 0,
										all: biller[0] && biller[0].total[0] && biller[0].total[0].count ? biller[0].total[0].count : 0,
										active: biller[0] && biller[0].active[0] && biller[0].active[0].count ? biller[0].active[0].count : 0
									},
									agent: {
										today: agent[0] && agent[0].daily[0] && agent[0].daily[0].count ? agent[0].daily[0].count : 0,
										thisWeek: agent[0] && agent[0].weekly[0] && agent[0].weekly[0].count ? agent[0].weekly[0].count : 0,
										thisMonth: agent[0] && agent[0].monthly[0] && agent[0].monthly[0].count ? agent[0].monthly[0].count : 0,
										all: agent[0] && agent[0].total[0] && agent[0].total[0].count ? agent[0].total[0].count : 0,
										active: agent[0] && agent[0].active[0] && agent[0].active[0].count ? agent[0].active[0].count : 0
									},
									merchant: {
										today: merchant[0] && merchant[0].daily[0] && merchant[0].daily[0].count ? merchant[0].daily[0].count : 0,
										thisWeek: merchant[0] && merchant[0].weekly[0] && merchant[0].weekly[0].count ? merchant[0].weekly[0].count : 0,
										thisMonth: merchant[0] && merchant[0].monthly[0] && merchant[0].monthly[0].count ? merchant[0].monthly[0].count : 0,
										all: merchant[0] && merchant[0].total[0] && merchant[0].total[0].count ? merchant[0].total[0].count : 0,
										active: merchant[0] && merchant[0].active[0] && merchant[0].active[0].count ? merchant[0].active[0].count : 0
									},
									customer: {
										today: customer[0] && customer[0].daily[0] && customer[0].daily[0].count ? customer[0].daily[0].count : 0,
										thisWeek: customer[0] && customer[0].weekly[0] && customer[0].weekly[0].count ? customer[0].weekly[0].count : 0,
										thisMonth: customer[0] && customer[0].monthly[0] && customer[0].monthly[0].count ? customer[0].monthly[0].count : 0,
										all: customer[0] && customer[0].total[0] && customer[0].total[0].count ? customer[0].total[0].count : 0,
										active: customer[0] && customer[0].active[0] && customer[0].active[0].count ? customer[0].active[0].count : 0
									},

								}
							})
						})
					})
				})
			})



		} catch (err) {
			log.logFile('ReportDataController', 'getCountUser', err.stack)
			res.serverError()

		}
	},

	// Dev01 add 20.11.2019 for dashboard ( group by status of user)

	getCountUserByStatus: async (req, res) => {
		try {

			let query = [
				{
					$group: {
						'_id': {
							'status': '$status'
						},
						'count': {
							'$sum': 1
						}
					}
				},

			]

			Object.keys(query).forEach(key => { (query[key] == null || query[key] == "") && delete query[key] })
			let dbBiller = Biller.getDatastore().manager;
			let collectionBiller = dbBiller.collection(Biller.tableName);
			let dbAgent = Agent.getDatastore().manager;
			let collectionAgent = dbAgent.collection(Agent.tableName);
			let dbMerchant = Merchant.getDatastore().manager;
			let collectionMerchant = dbMerchant.collection(Merchant.tableName);
			let dbCustomer = Customer.getDatastore().manager;
			let collectionCustomer = dbCustomer.collection(Customer.tableName);

			collectionBiller.aggregate(query).toArray(function (err, biller) {
				collectionAgent.aggregate(query).toArray(function (err, agent) {
					collectionMerchant.aggregate(query).toArray(function (err, merchant) {
						collectionCustomer.aggregate(query).toArray(function (err, customer) {

							if (err) return res.serverError()

							return res.ok({
								data: {
									biller,
									agent,
									merchant,
									customer
								}
							})
						})
					})
				})
			})


		} catch (err) {
			res.serverError()

		}
	},



	getCountListDataV2: async (req, res) => {

		try {
			let totalCustomerActive = await self.countData('customer', constant.STATUS.ACTIVE);
			let totalCustomer = await self.countData('customer');

			let totalAgentActive = await self.countData('agent', constant.STATUS.ACTIVE);
			let totalAgent = await self.countData('agent');

			let totalMerchantActive = await self.countData('merchant', constant.STATUS.ACTIVE);
			let totalMerchant = await self.countData('merchant');

			let totalBillerActive = await self.countData('biller', constant.STATUS_INT.ACTIVE);
			let totalBiller = await self.countData('biller');
			return res.ok({
				data: {
					customer: {
						total: totalCustomer ? totalCustomer : 0,
						active: totalCustomerActive ? totalCustomerActive : 0
					},
					agent: {
						total: totalAgent ? totalAgent : 0,
						active: totalAgentActive ? totalAgentActive : 0
					},
					merchant: {
						total: totalMerchant ? totalMerchant : 0,
						active: totalMerchantActive ? totalMerchantActive : 0
					},
					biller: {
						total: totalBiller ? totalBiller : 0,
						active: totalBillerActive ? totalBillerActive : 0
					},
				}
			})

		} catch (err) {
			res.serverError({ message: err.message })
		}
	},


	countData: async (client, status) => {
		try {

			let options = {

			}
			if (status) {
				options.status = status;
			}
			let count = await sails.models[client].count(options);
			return count;
		} catch (err) {
			res.serverError()
		}
	},
	

	countByGroupService: async (req, res) => {
		let { startDate, endDate } = req.body;

		try {

			if (!startDate || !endDate) {
				return res.invalidParams();
			}

			let query = [
				{
					'$match': {
						'createdAt': {
							"$gte": new Date(moment(startDate).startOf('day').format()),
							"$lte": new Date(moment(endDate).endOf('day').format())
						},
						"status": constant.STATUS.DONE
					}
				}, {
					'$group': {
						'_id': {
							'type': '$name',
							'currency': '$currency'
						},
						'amount': {
							'$sum': '$amount'
						},
						'numTrans': {
							'$sum': 1
						}
					}
				}
			]
			Object.keys(query).forEach(key => { (query[key] == null || query[key] == "") && delete query[key] })
			try {
				let db = Transaction.getDatastore().manager;
				let collection = db.collection(Transaction.tableName);


				collection.aggregate(query).toArray(function (err, results) {
					if (err) return res.serverError()

					return res.ok({ data: results })
				})
			} catch (err) {
				return res.serverError()
			}

		} catch (err) {
			res.serverError()

		}

	},


	/**
		* @author  Dev02
		* @function: countTransactionByStatus
		* @creator  : Dev02: init function
		* @editor1 : Dev02: change type IOSTRING -> DATETIME (14/1/2020)
	
	*/
	countTransactionByStatus: async (req, res) => {
		let { startDate, endDate } = req.body;

		try {

			if (!startDate || !endDate) {
				return res.invalidParams();
			}
			let query = [
				{
					'$match': {
						'createdAt': {
							"$gte": new Date(moment(startDate).startOf('day').format()),
							"$lte": new Date(moment(endDate).endOf('day').format())
						}
					}
				},
				{
					'$project': {
						'date': {
							'$dateToString': {
								'format': '%Y-%m-%d',
								'date': '$createdAt',
								timezone: Config.data.TIME && Config.data.TIME.subConfigs.TIME_ZONE ? Config.data.TIME.subConfigs.TIME_ZONE.value : '+0630'
							}
						},
						status: 1
					}
				},
				{
					'$group': {
						'_id': {
							'date': '$date',
							'status': '$status'
						},
						'count': {
							'$sum': 1
						}
					}
				}
			]

			try {
				let db = TransactionTrail.getDatastore().manager;
				let collection = db.collection(TransactionTrail.tableName);
				collection.aggregate(query).toArray(function (err, results) {
					if (err) return res.serverError();
					return res.ok({ data: results })
				})
			} catch (err) {
				return res.serverError()
			}

		} catch (err) {
			res.serverError()

		}
	},





	countGlBank: async (req, res) => {
		let { startDate, endDate, currency } = req.body
		if (!startDate || !endDate) {
			return res.invalidParams()
		}
		try {

			let date = {
				">=": new Date(moment(startDate).startOf('day').format()),
				"<=": new Date(moment(endDate).endOf('day').format())
			}
			let gl = [];
			let data = [];
			let gls = [];
			if (Config.data.GL_RELATED_BANK.subConfigs) {
				Object.keys(Config.data.GL_RELATED_BANK.subConfigs).forEach(key => {
					gl.push(Config.data.GL_RELATED_BANK.subConfigs[key].value);
					gls.push(Config.data.GL_RELATED_BANK.subConfigs[key]);
				})
				let options = {
					where: {
						date,
						currency: currency ? currency : 'USD',
						account: gl
					},
					select: ['accountId', 'account', 'balance', 'date']

				}

				data = await ReportGL.find(options).sort('date DESC');

				return res.ok({
					data: data,
					gl: gls
				})
			}
		} catch (err) {
			return res.serverError();
		}
	},

	countGlSystem: async (req, res) => {
		let { startDate, endDate, currency } = req.body
		if (!startDate || !endDate) {
			return res.invalidParams()
		}
		try {

			let date = {
				">=": new Date(moment(startDate).startOf('day').format()),
				"<=": new Date(moment(endDate).endOf('day').format())
			}
			let gl = [];
			let data = [];
			let gls = [];
			if (Config.data.GL_RELATED_SYSTEM.subConfigs) {
				Object.keys(Config.data.GL_RELATED_SYSTEM.subConfigs).forEach(key => {
					gl.push(Config.data.GL_RELATED_SYSTEM.subConfigs[key].value);
					gls.push(Config.data.GL_RELATED_SYSTEM.subConfigs[key]);
				})
				let options = {
					where: {
						date,
						currency: currency ? currency : 'USD',
						account: gl
					},
					select: ['accountId', 'account', 'balance', 'date']
				}

				data = await ReportGL.find(options).sort('date DESC');
			}
			return res.ok({
				data: data,
				gl: gls
			})

		} catch (err) {
			return res.serverError();
		}

	},



















}