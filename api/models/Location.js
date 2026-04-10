/**
 * Location.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */


let self = module.exports = {
    PUBLIC_FIELDS: ['type', 'name', 'phone', 'email', 'address',
        'avatar', 'township', 'province', 'openHoursType', 'images', 'address', 'status', 'lat', 'long', 'openHours'],
    attributes: {
        type: { type: 'string', isIn: ['branch', 'atm', 'merchant', 'agent', 'shop'] },

        user: { type: 'string', required: true },
        name: { type: 'string', required: true },
        phone: { type: 'string', defaultsTo: '', allowNull: true },
        email: { type: 'string', defaultsTo: '', allowNull: true },
        avatar: { type: 'string', defaultsTo: '', allowNull: true },
        unitNo: { type: 'string', defaultsTo: '', allowNull: true },
        soi: { type: 'string', defaultsTo: '', allowNull: true },
        moo: { type: 'string', defaultsTo: '', allowNull: true },
        street: { type: 'string', defaultsTo: '', allowNull: true },
        township: { type: 'json', defaultsTo: {} }, // {code:1, name: "abg"}
        district: { type: 'json', defaultsTo: {} }, // {code:1, name: "abg"}
        province: { type: 'json', defaultsTo: {} }, //{id, name,code}
        country: { type: 'json', defaultsTo: {} },//{id, name,code}
     
        openHoursType: { type: 'string', defaultsTo: "customHour", allowNull: true },//["24/7", "customHour"]
        openHours: { type: 'json', defaultsTo: [], columnType: 'array' },
        images: { type: 'json', defaultsTo: [], columnType: 'array' },
        address: { type: 'string', defaultsTo: '', allowNull: true },
        status: { type: 'string', defaultsTo: 'pending' },//active, pending, inactive,lock,closed
        location: { type: 'json' },
        lat: { type: 'number', defaultsTo: 0, columnType: 'float' },
        long: { type: 'number', defaultsTo: 0, columnType: 'float' }
    },
    cache: [],
    bootstrap: () => {
      


        pubsub.subscribe('AGENT_CREATED', createLocation);
        pubsub.subscribe('ATM_CREATED', createLocation);
        pubsub.subscribe('BRANCH_CREATED', createLocation);
        pubsub.subscribe('SHOP_CREATED', createLocation);


        pubsub.subscribe('AGENT_UPDATED', updateLocation);
        pubsub.subscribe('ATM_UPDATED', updateLocation);
        pubsub.subscribe('BRANCH_UPDATED', updateLocation);
        pubsub.subscribe('SHOP_UPDATED', updateLocation);



        pubsub.subscribe('ATM_DELETED', handleATMDeleted);
        pubsub.subscribe('BRANCH_DELETED', handleBranchDeleted);


    },
   initData: async () => {
        let data = [];
        try {
            let agents = [];
            let merchants = [];
            let atms = [];
            let branches = [];
            const numUsersProcessed = 500;
            let countAgent = 0;
            let countMerchant = 0;
            let countAtm = 0;
            let countBranch = 0;


            while (true) {
                //find 1000 users
                let data = await Agent.find({}).skip(countAgent).limit(numUsersProcessed);
                agents.push(data);
                countAgent += data.length;

                if (data.length == 0)
                    break;
            }



            while (true) {
                //find 1000 users
                let data = await Agent.find({ where: { status: constant.STATUS.ACTIVE }, select: Agent.PUBLIC_LOCATION }).skip(countAgent).limit(numUsersProcessed);
                agents.push(data);
                countAgent += data.length;

                if (data.length == 0)
                    break;
            }
            while (true) {
                //find 1000 users
                let data = await Merchant.find({ where: { status: constant.STATUS.ACTIVE }, select: Merchant.PUBLIC_LOCATION }).skip(countMerchant).limit(numUsersProcessed);
                merchants.push(data);
                countMerchant += data.length;

                if (data.length == 0)
                    break;
            }
            while (true) {
                //find 1000 users
                let data = await ATM.find({ where: { status: constant.STATUS.ACTIVE }, select: ATM.PUBLIC_LOCATION }).skip(countAtm).limit(numUsersProcessed);
                atms.push(data);
                countAtm += data.length;

                if (data.length == 0)
                    break;
            }
            while (true) {
                //find 1000 users
                let data = await Branch.find({ where: { status: constant.STATUS.ACTIVE }, select: Branch.PUBLIC_LOCATION }).skip(countBranch).limit(numUsersProcessed);
                branches.push(data);
                countBranch += data.length;

                if (data.length == 0)
                    break;
            }


            // let agents = await Agent.find({ where: { status: constant.STATUS.ACTIVE }, select: Agent.PUBLIC_LOCATION });
            // let merchants = await Merchant.find({ where: { status: constant.STATUS.ACTIVE }, select: Merchant.PUBLIC_LOCATION });
            // let atms = await ATM.find({ where: { status: constant.STATUS.ACTIVE }, select: ATM.PUBLIC_LOCATION });
            // let branches = await Branch.find({ where: { status: constant.STATUS.ACTIVE }, select: Branch.PUBLIC_LOCATION });
            if (agents && agents.length) {
                agents.forEach(el => {
                    el.type = 'agent';
                    data.push(el);

                });
            }
            if (merchants && merchants.slength) {
                merchant.forEach(el => {
                    el.type = 'merchant';
                    data.push(el);

                });
            }

            if (atms && atms.length) {
                atms.forEach(el => {
                    el.type = 'atm';
                    data.push(el);

                });
            }
            if (branches && branches.length) {
                branches.forEach(el => {
                    el.type = 'branch';
                    data.push(el);

                });
            }
            let dt = await superCluster.initData(data);
            return (dt);


        } catch (err) {
            log.logFile('Location', 'initData', err);
            return ({})

        }
    }

}

let createLocation = async (msg, data) => {
    try {
        let { id, objectType, name, district, phone, contactNumber, email, avatar, township, province, country, openHoursType, openHours, shopImages, address, status, lat, long, unitNo, soi, moo, phone2 } = data.user;
        if (objectType == constant.CLIENT.AGENT) {
            phone = contactNumber || phone2;
        }
        if (id && objectType) {
            lat = lat >= -90 && lat <= 90 ? lat : 0; long = long >= -180 && long <= 180 ? long : 0;
            let value = {
                type: objectType,
                user: id,
                name: name ? name : '',
                phone: phone || '',
                email: email ? email : '',
                avatar: avatar ? avatar : '',
                unitNo, soi, moo,
                district: district || {},
                township: township || {},
                province: province || {},
                country: country || {},
                openHoursType: openHoursType ? openHoursType : '',
                openHours: openHours ? openHours : '',
                images: shopImages ? shopImages : '',
                address: address ? address : '',
                status: status ? status : '',
                location: { type: 'Point', coordinates: [long ? long : 0, lat ? lat : 0] },
                lat: lat ? lat : 0,
                long: long ? long : 0
            }
            let crt = await Location.create(value);
            return (crt);
        }
        else {
            return ({});
        }

    }
    catch (err) {
        log.logFile("Location", "createLocation", err.stack);
        return ({})
    }

};


let updateLocation = async (msg, data) => {
    try {
        let { id, objectType, name, phone, contactNumber, email, avatar, district, township, province, country, openHoursType, openHours, shopImages, address, status, lat, long, phone2 } = data.user;
        if (objectType == constant.CLIENT.AGENT) {
            phone = contactNumber || phone2;
        }
        if (id && objectType) {
            lat = lat >= -90 && lat <= 90 ? lat : 0; long = long >= -180 && long <= 180 ? long : 0;
            let value = {
                type: objectType,
                user: id,
                name: name ? name : '',
                phone: phone || '',
                email: email ? email : '',
                avatar: avatar ? avatar : '',
                district: district && district.id ? { id: district.id, code: district.code, name: district.name } : {},
                township: township && township.id ? { id: township.id, code: township.code, name: township.name } : {},
                province: province && province.id ? { id: province.id, code: province.code, name: province.name } : {},
                country: country ? { id: country.id, code: country.code, name: country.name } : {},
                openHoursType: openHoursType ? openHoursType : 'customHour',
                openHours: openHours ? openHours : constant.OPEN_HOURS_DEFAULT,
                images: shopImages ? shopImages : '',
                address: address ? address : '',
                status: status ? status : '',
                location: { type: 'Point', coordinates: [long ? long : 0, lat ? lat : 0] },
                lat: lat ? lat : 0,
                long: long ? long : 0
            }
            let upt = await Location.updateOne({ user: id, type: objectType }, value);
            if (!upt) {
                upt = await Location.create(value);
            }
            return (upt);
        }
        return ({})
    } catch (err) {
        log.logFile("Location", "updateLocation", err.stack);
        return ({})
    }

};



let handleATMDeleted = async (msg, data) => {
    try {
        let { id } = data.user;
        if (id) {

            let upt = await Location.destroy({ user: id, type: constant.LOCATION_TYPE.ATM });
            return (upt);
        }
        return ({})

    } catch (err) {
        log.logFile("Location", "handleATMDeleted", err.stack);
        return ({})
    }

}
let handleBranchDeleted = async (msg, data) => {
    try {
        let { id } = data.user;
        if (id) {

            let upt = await Location.destroy({ user: id, type: constant.LOCATION_TYPE.BRANCH });
            return (upt);
        }
        return ({})

    } catch (err) {
        log.logFile("Location", "handleBranchDeleted", err.stack);
        return ({})
    }

}


