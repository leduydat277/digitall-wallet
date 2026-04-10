/**
 * ReportOnboardCustomerController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

const moment = require('moment');

let self = module.exports = {
    /*
    
    @editor3: Dev04 Fixed Report Data 24-Dec-2019 
            Handle Exceptions: {onBoard: null}, {onBoard: {}}, {onBoard: {client: null, id: null}}, {onBoard: {client: 'clientName', id: "idvalue xxxxxx" }}
 
    */
    getCustomerOnboardData: async (req, res) => {
        try {
            let dataReq = validateData.validateFilterRequest("CUSTOMER_ONBOARD_REPORT",req);
            let { name, phone, status, channel, startDate, endDate, skip, limit, order, excelExport, type, nric, oldNric, passport, kycType, gender, email } = dataReq
            let obj = {};
            let result = [];
            let title = ["ID", "Phone", "Name", "Email", "Gender", "Birth", "Address", "Old NRIC", "NRIC Code", "NRIC Type", "NRIC Number", "Passport Code", "Passport No", "Passport Expiry Date", "NRIC Front", "NRIC Back", "Passport Image", "Type", "OnboardBy", "OnboardName", "Channel", "Status", "CreatedAt"];
            let total = 0;
            skip = skip || 0;

            let createdAt = null;
            if (startDate && endDate) {
                createdAt = {
                    "$gte": common.getDateTimeFormat(startDate, 'start'),
                    "$lte": common.getDateTimeFormat(endDate, 'end')
                };
            }
            let selectFields = ["id", "code", "email", "name", "phone", "nric", "createdAt", "onBoard", "createdBy", "channel", "status", "gender", "birth", "address", "kycType", "oldNric", "passportInfo", "nricImages"];

            let db = Customer.getDatastore().manager;
            let collection = db.collection(Customer.tableName);

            let options = {}
            if (name) options.name = { $regex: new RegExp(name, 'i') }
            if (phone) options.phone = { $regex: new RegExp(phone, 'i') }

            if (status) {
                options.status = status;
            }
            if (channel) {
                options.channel = channel;
            }
            if (createdAt) {
                options.createdAt = createdAt;
            }

            total = await collection.countDocuments(options)

            let selected = {}
            for (let item of selectFields) {
                selected[item] = 1
            }
            if (!excelExport) {
                result = await collection.find(options).project(selected).skip(skip).limit(limit).sort({ _id: -1 }).toArray()
                for (let item of result) {
                    item.id = item._id.toString()
                    delete item._id
                }
            } else {
                result = await collection.find(options).project(selected).sort({ _id: -1 }).toArray()
                for (let item of result) {
                    item.id = item._id.toString()
                    delete item._id
                }
            }
            if (result) {
                let promise = await result.map(async (obj) => {
                    obj.createdBy && await self.objHasKeys(obj, ["createdBy", "name"]) ? obj.createdBy.name : "-";
                    obj.kycStatus = obj.nric ? "Full KYC" : "No KYC";

                    let onboardName = "-";
                    let onBoardBy = "";
                    if (await self.objHasKeys(obj, ["onBoard"]) && obj.onBoard != null && await self.objHasKeys(obj, ["onBoard", "id"]) && obj.onBoard.id != null && await self.objHasKeys(obj, ["onBoard", "client"]) && obj.onBoard.client != null) {
                        if (obj.onBoard.client) {
                            let objOnboard = await sails.models[obj.onBoard.client].findOne({ id: obj.onBoard.id }).select(["id", "name"]);
                            if (objOnboard) {
                                onboardName = objOnboard.name;
                                if (obj.onBoard.client == 'merchant') {
                                    onBoardBy = "Merchant";
                                }
                                if (obj.onBoard.client == 'agent') {
                                    onBoardBy = "Agent";
                                }
                                if (obj.onBoard.client == 'officer') {
                                    onBoardBy = "Officer";
                                }
                            }
                        }
                    }
                    onBoardBy = obj.channel == 'customer' ? "Self" : onBoardBy;
                    obj.onboardType = onBoardBy;
                    obj.onboardName = onboardName;
                    obj.createdDate = moment(obj.createdAt).format('YYYY-MMM-DD HH:mm');
                    return obj;
                })

                let data = await Promise.all(promise);
                obj = { err: 200, data, title, total };
                return obj;
            }
        } catch (e) {
            return res.serverError()
        }
    },

    objHasKeys: async (obj, props) => {
        let prop = props.shift();
        return prop === undefined ? true : obj.hasOwnProperty(prop) ? await self.objHasKeys(obj[prop], props) : false;
    },



    onboardCustomer: async (req, res) => {
        let objData = await self.getCustomerOnboardData(req, res);
        return res.json(objData);
    },

    exportOnboardCustomer: async (req, res) => {
        let user = req.info ? req.info.user : {};
        req.body.excelExport = 1;
        let objData = await self.getCustomerOnboardData(req, res);

        objData.tableTitle = "Onboard Customer List";
        objData.dataField = ["code", "phone", "name", "email", "gender", "birth", "address", "oldNric", "nric.code", "nric.type", "nric.number", "passportInfo.countryCode", "passportInfo.passportNo", "passportInfo.expireDate", "nricImages.front", "nricImages.back", "passportInfo.image", "kycStatus", "onboardType", "onboardName", "channel", "status", "createdDate"];
        objData.fileName = "OnboardCustFileName";
        exportExcel.generateUploadToS3(objData, user);
        return res.ok("Export success.");
    },

};

