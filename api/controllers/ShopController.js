/**
 * ShopController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */
const moment = require('moment');
let self = module.exports = {


    /**** For Mobile
    * @author  Dev02
    * @function: getListShop
    * @creator  : Dev02: init function (08/06/2020)
    * @editor1: Dev02: change code to modelShop
    */
    getListShop: async (req, res) => {
        return Shop.getListShop(req, res)

    },

    /**** For Admin
    * @author  Dev02
   * @function: getListShopAdmin for permission
    * @creator  : Dev02: init function (08/06/2020)
    */
    getListAccessShop: async (req, res) => {
        let { search, merchantId } = req.body;
        try {
            if (!merchantId) {
                return res.invalidParams();
            }
            let options = {
                where: {
                    name: search ? { contains: search } : null,
                    'owner.id': merchantId,
                    status: constant.STATUS.ACTIVE,
                },
                select: ['id', 'code', 'name', 'shortName']
            }
            Object.keys(options.where).forEach(key => { options.where[key] === null && delete options.where[key] });

            let list = await Shop.find(options).meta({ enableExperimentalDeepTargets: true }).sort('id DESC');

            return res.ok({ data: list });

        } catch (err) {
            log.logFile('ShopController', ' getListShop', err.stack);
            return res.serverError();
        }

    },

    /**** For Admin
           * @author  Dev02
           * @function: findShops
           * @creator  : Dev02: init function (18/06/2020)
           */

    findShops: async (req, res) => {
        try {
            const data = await self.queryShops(req.body);
            return res.ok({ ...data, link: Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value })

        } catch (err) {
            log.logFile('ShopController', ' findShops', err.stack);
            return res.serverError();

        }

    },
    /****
             * @author  Dev02
             * @function: queryShops
             * @creator  : Dev02: init function (30/11/2023)
             */
    queryShops: async (query, isCount = false) => {
        let { skip, limit } = query;
        const { code, name, phone, email, status, startDate, endDate, ownerPhone, ownerCode, isDefault, select } = query;
        try {
            skip = skip || 0;
            limit = limit || constant.NUM_LIST_ITEM;
            const options = { where: {} };

            if (startDate && endDate) {
                options.where.createdAt = {
                    ">=": common.getDateTimeFormat(startDate, 'start'),
                    "<=": common.getDateTimeFormat(endDate, 'end')
                };
            }

            if (code) {
                options.where.code = { contains: code }
            }
            if (name) {
                options.where.name = { contains: name }
            }

            if (phone) {
                options.where.phone = { contains: phone }
            }
            if (email) {
                options.where.email = { contains: email }
            }

            if (status && status.length) {
                options.where.status = status
            }
            if (ownerCode) {
                options.where['owner.code'] = { contains: ownerCode }
            }
            if (ownerPhone) {
                options.where['owner.phone'] = { contains: ownerPhone }
            }
            if (isDefault && isDefault.length) {
                options.where.isDefault = isDefault;
            }
            const count = await Shop.count(options).meta({ enableExperimentalDeepTargets: true });
            if (isCount) {
                return { total: count };
            }
            if (select) {
                options.select = select;
            }
            options.skip = skip;
            options.limit = limit;
            const list = await Shop.find(options).meta({ enableExperimentalDeepTargets: true }).sort('id DESC');
            return {
                data: list,
                count
            }
        } catch (err) {
            throw err;
        }
    },
    /****
             * @author  Dev02
             * @function: exportShops
             * @creator  : Dev02: init function (30/11/2023)
             */
    exportShops: async (req, res) => {
        const { user, client } = req.info;
        let { clientReport } = req.body;
        const { method, selectFields, ...query } = req.body;
        if (!selectFields) {
            return res.invalidParams();
        }
        if (!query) {
            return res.invalidParams();
        }
        log.logFile('officer', 'exportShops', 'SUCCESS', {
            "reqId": req.id,
            "type": "admin",
            "category": "operation",
            "action": 'exportShops',
            "date": new Date().toISOString(),
            "user": {
                id: user.id,
                email: user.email,
                phone: user.phone,
                name: user.name,
                roles: user.roles,
                client: client.code,
                ip: req.ipSource
            },
            "feature": "audit",
            "message": "officer export download SHOP",
            "input": {
                "headers": {
                    clientip: req.headers.clientip,
                    ipSource: req.ipSource,
                    'accept-language': req.headers['accept-language'],
                   
                    'content-length': req.headers['content-length'],
                    'country': req.headers['cloudfront-viewer-country'] ? req.headers['cloudfront-viewer-country'] : "",
                    host: req.ip + '|' + req.headers['x-forwarded-for'] + '|' + req.connection.remoteAddress
                },
                "body": { ...req.body }
            },
            "output": {
                "statusCode": 200,
                data: {}
            }
        });
        clientReport = clientReport || 'SHOP';

        const exportFields = (Config.data.FILE_UPLOAD_SETTING.subConfigs[clientReport] || {}).value.exportFields || "";
        const maxRow = (Config.data.FILE_UPLOAD_SETTING.subConfigs[`${clientReport}_MAX_ROWS_EXPORT`] || {}).value || constant.MAX_ROWS_EXPORT;

        if (!exportFields) {
            return respCode.BAD_SYSTEM_CONFIG_INFO;
        }
        const checkFields = exportFile.buildFields(method, exportFields, selectFields);
        if (!checkFields || checkFields.err) {
            return res.error(checkFields);
        }
        const { listSelectFields, headers } = checkFields;

        let { total } = await self.queryShops(query, isCount = true);

        if (!total) {
            return res.error(respCode.get(res, respCode.ERR_NO_DATA_EXPORT))
        } else if (total > maxRow) {
            return res.error(respCode.get(res, respCode.ERR_DATA_TOO_BIG))
        }

        let objReportSummary = await ReportSummary.create({
            name: constant.EXPORT_NAME[`REPORT_${clientReport}`],
            user: {
                id: user.id,
                phone: user.phone,
                name: user.name,
                client: client.code
            },
            status: constant.STATUS.PROCESSING
        });
        let checkMethod = exportFile.buildMethod(method, constant.EXPORT_NAME[clientReport], headers, '')
        if (!checkMethod || checkMethod.err) {
            return res.error(checkMethod)
        }
        let { workbook, worksheet, csvWriter, dir, filename } = checkMethod;
        res.ok();
        try {
            skip = 0;
            limit = constant.EXPORT_LIMIT;
            while (true) {
                const objectData = (await self.queryShops({ ...query, skip, limit, select: listSelectFields })).data;
                if (objectData.length == 0) break;
                let records = [];
                objectData.forEach(obj => {
                    let row = [];
                    obj.createdAt = moment(obj.createdAt).format('YYYY-MM-DD HH:mm');
                    obj.updatedAt = moment(obj.updatedAt).format('YYYY-MM-DD HH:mm');
                    if (csvWriter) {
                        selectFields.forEach(field => {
                            let columValue = common.mappingField(obj, field) || "";
                            row.push(columValue);

                        })
                        records.push(row);
                    }
                    if (worksheet) {
                        let objectData = {};
                        selectFields.forEach(field => {
                            let columValue = common.mappingField(obj, field) || "";
                            objectData[field] = columValue;

                        })
                        worksheet.addRow(objectData).commit();
                    }

                })
                if (csvWriter) {
                    await csvWriter.writeRecords(records);
                }
                skip += objectData.length;
            }
            if (worksheet && workbook) {
                worksheet.commit();
                await workbook.commit();
            }
            await exportFile.moveFile(method, user, dir, constant.EXPORT_NAME[clientReport], filename, objReportSummary, `EXPORT_${clientReport}`);
            return;
        } catch (err) {
            pubsub.publish('EXPORT_FILE', {
                report: objReportSummary, status: constant.STATUS.FAILED, user, link: "", template: `${clientReport}_FAILED`, desc: err.message
            });
            log.logFile('CustomerController', ' getCustomerData', err.stack);
        }
    },
    /****
             * @author  Dev02
             * @function: createShop
             * @creator  : Dev02: init function (19/06/2020)
             */
    createShop: async (req, res) => {
        try {
            let { owner, name, shortName, email, phone, shopImages, country, province, district, township, address, lat, long, openHoursType, openHours, desc } = req.body;
            let { user, client } = req.info;
            let officer = user;
            if (!name || !shortName || !country || !province || !district || !township || !address) {
                return res.invalidParams();
            }
            if (lat && (lat < -90 || lat > 90)) {
                return res.error(respCode.get(res, respCode.INVALID_LAT));

            }
            if (long && (long < -180 || long > 180)) {
                return res.error(respCode.get(res, respCode.INVALID_LONG));

            }
            if (email && !common.validateEmail(email)) {
                return res.error(respCode.get(res, respCode.INVALID_EMAIL));
            }


            let modifyUser = { id: officer.id, name: officer.name, roles: officer.roles, client: client.code };

            //Sub Objects
            let objCountry = await Country.findOne({ id: country }).select(['id', 'code', 'name']);
            if (!objCountry) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_COUNTRY));
            }
            let objProvince = await Province.findOne({ id: province }).select(['id', 'code', 'name', 'country']);
            if (!objProvince || objProvince.country != objCountry.code) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_PROVINCE));

            }
            let objDistrict = await District.findOne({ id: district }).select(['id', 'code', 'name', 'province']);
            if (!objDistrict || objDistrict.province != objProvince.code) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_DISTRICT));

            }
            let objTownship = await Township.findOne({ id: township }).select(['id', 'code', 'name', 'district']);
            if (!objTownship || objTownship.district != objDistrict.code) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_TOWNSHIP));

            }
            if (!openHoursType || !['customHour', '247'].includes(openHoursType)) {
                return res.error(respCode.get(res, respCode.WRONG_OPEN_HOUR_TYPE));

            }
            let checkOpenHours = await validateData.validateHoursManual(req.body, 'openHours');
            if (checkOpenHours && checkOpenHours.status) {
                return res.error(respCode.get(res, respCode.WRONG_OPEN_HOUR));
            }
            openHours = checkOpenHours.data || openHours;

            owner = await Merchant.findOne({ id: owner.id });
            if (!owner || owner.isSubMerchant) {
                return res.invalidParams();
            }
            let valueToSet = {
                name: name.toUpperCase(),
                shortName: shortName,
                phone: phone,
                email: email,
                country: objCountry,
                province: {
                    id: objProvince.id,
                    code: objProvince.code,
                    name: objProvince.name
                },
                district: {
                    id: objDistrict.id,
                    code: objDistrict.code,
                    name: objDistrict.name
                },
                township: {
                    id: objTownship.id,
                    code: objTownship.code,
                    name: objTownship.name
                },
                address: address,
                shopImages: shopImages,
                desc,
                updatedBy: modifyUser,
                lat: lat || 0.0,//default
                long: long || 0.0,//default
                openHoursType: openHoursType,
                openHours: openHours,
                createdBy: modifyUser,
                owner: { id: owner.id, name: owner.name, code: owner.code, phone: owner.phone }
            }
            Object.keys(valueToSet).forEach(key => { (valueToSet[key] == null || valueToSet[key] == "") && delete valueToSet[key] });

            let shop = await Shop.createShop(valueToSet);
            if (shop && !shop.err) {
                let qr = await QRCode.createQRCode({ user: owner, subUser: owner, method: constant.METHOD_QR.STATIC, client: constant.CLIENT.MERCHANT, shopId: shop.id })
                if (qr) {
                    let updated = await Shop.updateOne({
                        id: shop.id
                    }, { qrcode: qr });
                    updated.objectType = constant.CLIENT.MERCHANT;

                    pubsub.publish('SHOP_CREATED', { user: updated });

                }

            }
            return res.ok(shop);

        } catch (err) {
            log.logFile('MerchantController', ' updateMerchant', err.stack);
            return res.serverError();
        }

    },
    /****
              * @author  Dev02
              * @function: updateShop
              * @creator  : Dev02: init function (19/06/2020)
              */
    updateShop: async (req, res) => {
        try {
            let { id, name, shortName, email, phone, shopImages, country, province, district, township, address, lat, long, openHoursType, openHours, desc, owner } = req.body;
            let { user, client } = req.info;
            let officer = user;
            if (!id || !shortName || !name || !country || !province || !township || !address || !owner) {
                return res.invalidParams();
            }
            if (lat && (lat < -90 || lat > 90)) {
                return res.error(respCode.get(res, respCode.INVALID_LAT));

            }
            if (long && (long < -180 || long > 180)) {
                return res.error(respCode.get(res, respCode.INVALID_LONG));

            }
            if (email && !common.validateEmail(email)) {
                return res.error(respCode.get(res, respCode.INVALID_EMAIL));
            }


            let modifyUser = { id: officer.id, name: officer.name, roles: officer.roles, client: client.code };

            //Sub Objects
            let objCountry = await Country.findOne({ id: country }).select(['id', 'code', 'name']);
            if (!objCountry) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_COUNTRY));
            }
            let objProvince = await Province.findOne({ id: province }).select(['id', 'code', 'name', 'country']);
            if (!objProvince || objProvince.country != objCountry?.code) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_PROVINCE));

            }
            let objDistrict = await District.findOne({ id: district }).select(['id', 'code', 'name', 'province']);
            if (!objDistrict || objDistrict.province != objProvince?.code) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_DISTRICT));

            }
            let objTownship = await Township.findOne({ id: township }).select(['id', 'code', 'name', 'district']);
            if (!objTownship || objTownship.district != objDistrict?.code) {
                return res.error(respCode.get(res, respCode.WRONG_FORMAT_TOWNSHIP));

            }
            if (!openHoursType || !['customHour', '247'].includes(openHoursType)) {
                return res.error(respCode.get(res, respCode.WRONG_OPEN_HOUR_TYPE));

            }
            let checkOpenHours = await validateData.validateHoursManual(req.body, 'openHours');
            if (checkOpenHours && checkOpenHours.status) {
                return res.error(respCode.get(res, respCode.WRONG_OPEN_HOUR));
            }
            openHours = checkOpenHours.data || openHours;
            owner = await Merchant.findOne({ id: owner.id });
            if (!owner) {
                return res.invalidParams();
            }
            let valueToSet = {
                name: name.toUpperCase(),
                shortName,
                phone: phone,
                email: email,
                country: objCountry,
                province: {
                    id: objProvince.id,
                    code: objProvince.code,
                    name: objProvince.name
                },
                district: {
                    id: objDistrict.id,
                    code: objDistrict.code,
                    name: objDistrict.name
                },
                township: {
                    id: objTownship.id,
                    code: objTownship.code,
                    name: objTownship.name
                },
                address: address,
                shopImages: shopImages,
                desc: desc,
                updatedBy: modifyUser,
                lat: lat || 0.0,//default
                long: long || 0.0,//default
                openHoursType: openHoursType,
                openHours: openHours,
                owner: { id: owner.id, name: owner.name, code: owner.code, phone: owner.phone }
            }
            // Object.keys(valueToSet).forEach(key => { (valueToSet[key] == null || valueToSet[key] == "") && delete valueToSet[key] });
            let shop = await Shop.updateOne({ id: id }).set(valueToSet);
            if (!shop) {
                return res.error(respCode.get(res, respCode.ERR_UPDATE_SHOP));
            }
            let qr = await QRCode.createQRCode({ user: owner, subUser: owner, method: constant.METHOD_QR.STATIC, client: constant.CLIENT.MERCHANT, shopId: shop.id })
            if (qr) {
                let updated = await Shop.updateOne({
                    id: id
                }, { qrcode: qr });
                updated.objectType = constant.CLIENT.MERCHANT;
                pubsub.publish('SHOP_UPDATED', { user: updated });

            }

            await self.recordShopHistory(shop, modifyUser, constant.ACTION_HISTORY.UPDATE, '');
            return res.ok();

        } catch (err) {
            log.logFile('MerchantController', ' updateMerchant', err.message);
            return res.serverError({ message: err.message });
        }

    },
    /****
           * @author  Dev02
           * @function: activateShop
           * @creator  : Dev02: init function (19/06/2020)
           */

    activateShop: async (req, res) => {
        try {
            let { aid, note } = req.body;
            let { user, client } = req.info;
            if (!aid)
                return res.invalidParams();
            let modifyUser = { id: user.id, code: user.code, name: user.name, phone: user.phone, roles: user.roles, client: client.code };
            let valueToSet = {
                status: constant.STATUS.ACTIVE,
                updatedBy: modifyUser,
                statusChangedAt: new Date(),
            }
            if (note) valueToSet.note = note;
            let shop = await Shop.updateOne({ id: aid }, valueToSet);
            await self.recordShopHistory(shop, modifyUser, constant.ACTION_HISTORY.UPDATE, note);
            return res.ok();
        } catch (err) {
            log.logFile('ShopController', ' activateShop', err.stack);
            return res.serverError({ message: err.stack });
        }

    },
    /****
        * @author  Dev02
        * @function: lockShop
        * @creator  : Dev02: init function (19/06/2020)
        */

    lockShop: async (req, res) => {
        try {
            let { aid, note } = req.body;
            let { user, client } = req.info;
            if (!aid)
                return res.invalidParams();
            let modifyUser = { id: user.id, code: user.code, name: user.name, phone: user.phone, roles: user.roles, client: client.code };
            let valueToSet = {
                status: constant.STATUS.LOCKED,
                updatedBy: modifyUser,
                statusChangedAt: new Date(),
            }
            if (note) valueToSet.note = note;
            let shop = await Shop.updateOne({ id: aid }, valueToSet);
            await self.recordShopHistory(shop, modifyUser, constant.ACTION_HISTORY.UPDATE, note);
            return res.ok();
        } catch (err) {
            log.logFile('ShopController', ' lockShop', err.stack);
            return res.serverError({ message: err.stack });
        }
    },

    /****
    * @author  Dev02
    * @function: deleteShop
    * @creator  : Dev02: init function (19/06/2020)
    */
    deleteShop: async (req, res) => {
        try {
            let { aid, note } = req.body;
            let { user, client } = req.info;
            let modifyUser = { id: user.id, code: user.code, name: user.name, phone: user.phone, roles: user.roles, client: client.code };
            if (!aid)
                return res.invalidParams();
            let shop = await Shop.findOne({ id: aid });
            if (shop && shop.isDefault) {
                return res.error(respCode.get(res, respCode.ERR_DELETE_SHOP));
            }
            let del = await Shop.delete({ id: aid });
            await self.recordShopHistory(shop, modifyUser, constant.ACTION_HISTORY.DELETE, note);
            return res.ok();
        } catch (err) {
            log.logFile('ShopController', ' deleteShop', err.stack);
            return res.serverError({ message: err.stack });
        }

    },


    /****
    * @author  Dev02
    * @function: recordShopHistory
    * @creator  : Dev02: init function (19/06/2020)
   */
    recordShopHistory: async (objData, modifyUser, action, note = '') => {
        let statusData = {
            status: objData.status,
            name: objData.name,
            phone: objData.phone,
            createdAt: objData.createdAt
        };
        let historyData = {
            action: action,
            refId: objData.id,
            data: action == constant.ACTION_HISTORY.UPDATE ? objData : statusData,
            note,
            createdBy: modifyUser,
            createdAt: new Date()
        }

        //To Record MerchantHistory
        pubsub.publish('SHOP_UPDATED_HISTORY', { data: historyData });
        pubsub.publish('SHOP_UPDATED', { user: objData });

    },



};

