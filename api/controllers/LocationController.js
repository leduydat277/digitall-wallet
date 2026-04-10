/**
 * Lontroller
 *
 * @description :: Server-side logic for managing locations
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */


module.exports = self = {
    getVersion: (req, res) => {

        Location.findOne({ type: 'agent' }).sort('id DESC').then(agent => {
            Location.findOne({ type: 'merchant' }).sort('id DESC').then(merchant => {
                Location.findOne({ type: 'branch' }).sort('id DESC').then(branch => {
                    Location.findOne({ type: 'atm' }).sort('id DESC').then(atm => {

                        if (agent && agent.link) {
                            agent.link = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + agent.link;
                        }

                        if (merchant && merchant.link) {
                            merchant.link = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + merchant.link;
                        }

                        if (branch && branch.link) {
                            branch.link = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + branch.link;
                        }

                        if (atm && atm.link) {
                            atm.link = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + atm.link;
                        }
                        res.ok({
                            data: {
                                agent,
                                merchant,
                                branch, atm
                            }

                        })

                    }, err => {
                        res.serverError();

                    })
                }, err => {
                    res.serverError();

                })
            }, err => {
                res.serverError();

            })
        }, err => {
            res.serverError();
        })


    },
    getLocation: async (req, res) => {
        try {
            req.body.env = process.env.NODE_ENV;
            let data = await superCluster.getData(req.body);
            return res.ok(data);
        } catch (err) {
            res.serverError();

        }

    },
    /**** 
     * @author  Dev02
     * @function: findLocation
     * @creator  :Dev02: init function
    */
    findLocation: async (req, res) => {
        try {
            let { distance, search, type, start, number, lat, long } = req.body;
            let skip = start || 0;
            let limit = number || constant.NUM_LIST_ITEM;
            lat = lat ? Number(lat) : 0;
            long = long ? Number(long) : 0;
            let maxLimit = Config.data.API && Config.data.API.subConfigs.MAX_RECORDS && Config.data.API.subConfigs.MAX_RECORDS.value ? Config.data.API.subConfigs.MAX_RECORDS.value : constant.API.MAX_RECORDS;
            if (limit > maxLimit) {
                return res.invalidParams();
            }
            let options =
                [

                    {
                        '$project': {
                            'type': 1, 'name': 1, 'phone': 1, 'email': 1, 'address': 1,
                            'township': 1, 'province': 1, 'openHoursType': 1, 'images': 1, 'status': 1, 'lat': 1, 'long': 1, 'distance': 1, 'openHours': 1, 'location': 1
                        }
                    },
                    {
                        $match: {
                            status: constant.STATUS.ACTIVE,
                        }
                    },
                    { $skip: parseInt(skip) },
                    { $limit: parseInt(limit) }
                ]
            if (lat && long && (lat <= -90 || lat >= 90 && long <= -180 && long >= 180)) {
                return res.invalidParams();

            }
            if (lat && long && lat >= -90 && lat <= 90 && long >= -180 && long <= 180 && distance) {
                options =
                    [

                        {
                            "$geoNear": {
                                "near": {
                                    "type": "Point",
                                    "coordinates": [long, lat]
                                },
                                "maxDistance": Number(distance),
                                "spherical": true,
                                "distanceField": "distance",
                                "distanceMultiplier": 1
                            }

                        },
                        {
                            '$project': {
                                'type': 1, 'name': 1, 'phone': 1, 'email': 1, 'address': 1,
                                'township': 1, 'province': 1, 'openHoursType': 1, 'images': 1, 'status': 1, 'lat': 1, 'long': 1, 'distance': 1, 'openHours': 1
                            }
                        },

                        {
                            $match: {
                                status: constant.STATUS.ACTIVE,
                            }
                        },
                        { $skip: parseInt(skip) },
                        { $limit: parseInt(limit) }
                    ]

                if (type) options[2].$match.type = type;


                if (search) {
                    options[2].$match.$or = [
                        { name: { $regex: search, $options: 'i' } },
                        {
                            address: { $regex: search, $options: 'i' },
                        },
                        {
                            'township.name': { $regex: search, $options: 'i' },
                        },
                        {
                            'province.name': { $regex: search, $options: 'i' },
                        }
                    ];
                }
            }
            else {

                if (type) options[1].$match.type = type;

                if (search) {
                    options[1].$match.$or = [
                        { name: { $regex: search, $options: 'i' } },
                        {
                            address: { $regex: search, $options: 'i' },
                        },
                        {
                            'township.name': { $regex: search, $options: 'i' },
                        },
                        {
                            'province.name': { $regex: search, $options: 'i' },
                        }
                    ];
                }
            }

            let collection = Location.getDatastore().manager.collection(Location.tableName);
            let results = await collection.aggregate(options).toArray();


            log.logFile(req.info?.client?.code, 'findLocation', 'SUCCESS', {
                "reqId": req.id,
                "type": req.info?.client?.code,
                "category": "operation",
                "action": 'Find Location',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info?.user, client: req.info?.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": `${req.info?.client?.code}: find location`,
                "input": {
                    "headers": common.getHeadersLog(req),
                    "body": { ...req.body }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });


            return res.ok({ link: Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value, data: results })

        } catch (err) {
            log.logFile("LocationController", 'findLocation', err.stack);
            return res.serverError();

        }

    }



};

