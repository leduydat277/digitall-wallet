const xlsx = require('node-xlsx');
const fs = require('fs');

module.exports = {



    processQRCode: async (req, res) => {
        try {
            let { type } = req.body;
            let { user, client } = req.info;
            if (type != 'agent' && type != 'merchant' && type != 'customer')
                return res.invalidParams();
            const numUsersProcessed = 1000;
            let count = 0;
            while (true) {
                //find 1000 users
                let data = await sails.models[type].find().skip(count).limit(numUsersProcessed).sort('id asc');

                for (let i = 0; i < data.length; i++) {
                    let item = data[i];
                    let QRcode = "";

                    if (type == 'merchant') {
                        if (item.id && !item.isSubMerchant) {
                            let objShop = await Shop.updateDefaultShop(item);
                            if (objShop) {
                                QRcode = {
                                    err: 0,
                                    data: objShop.qrcode
                                }
                            }
                            else {
                                QRcode = {
                                    err: 1
                                }
                                console.log('err-item', count + i);
                            }
                        }
                        if (item.isSubMerchant) {
                            QRcode = await common.createQRCode(item.owner, item, type)
                        }

                    } else {
                        QRcode = await common.createQRCode(item.id, null, type);
                    }
                    if (QRcode && QRcode.err == 0) {
                        let valueSet = { qrcode: QRcode.data };
                        let updated = await sails.models[type].updateOne({ id: item.id }).set(valueSet);
                        if (type == 'agent') {
                            await Agent.recordAgentHistory(updated, { id: user.id, phone: user.phone, name: user.name, emai: user.email, client: client.code }, AgentHistory.ACTION.UPDATE, 'Update QR Code');
                        }
                        if (type == 'merchant') {
                            await Merchant.recordMerchantHistory(updated, { id: user.id, phone: user.phone, name: user.name, emai: user.email, client: client.code }, MerchantHistory.ACTION.UPDATE, 'Update QR Code');
                        }
                        console.log('item', count + i, item.id);
                    }

                }
                count += data.length;
                if (data.length == 0)
                    break;
            }

            return res.ok();

        } catch (err) {
            sails.log('ProcessDataController.processQRCode', err.stack)
            return res.serverError();

        }

    },

    generateQRImage: async function (req, res) {
        try {
            let { skip, limit } = req.body;
            let query = {
                where: { status: "active" },
                skip: skip || 0,
                limit: limit || 500
            }
            console.log('start generateQRImage', new Date())
            let merchants = await Merchant.find(query).select(['qrcode', 'name', 'qrcodeImage']);
            for (let merchant of merchants) {
                if (merchant.qrcode) {
                    let result = await Merchant.generateQRImage({ merchant });

                    if (result && result.all && result.all.Location) {
                        await Merchant.updateOne({ id: merchant.id }).set({ qrcodeImage: result.all.Location });
                    }
                }
            }
            console.log('end generateQRImage', new Date())

            return res.ok();
        } catch (error) {
            return res.serverError();
        }

    },

    nricUpdating: async (req, res) => {
        const { type } = req.body;
        if (!type || ['agent', 'merchant', 'customer'].indexOf(type) === -1 || !req.files || !req.files.file) return res.invalidParams();

        const workbook = xlsx.parse(req.files.file.data)
        const data = workbook[0].data.slice(1)
        const invalidData = []
        for (const item of data) {
            if (item[0] && item[1] && item[2] && item[3] && item[1] == 'newNric') {
                const phone = !String(item[0]).startsWith('0') ? `0${item[0]}` : String(item[0]);
                const kycType = item[1];
                const existedNric = common.changeFormatNric(item[2])
                const newNric = common.changeFormatNric(item[3])

                try {
                    const user = await sails.models[type].findOne({
                        status: 'active',
                        phone, kycType,
                        'nric.code': existedNric.code,
                        'nric.name': existedNric.name,
                        'nric.type': existedNric.type,
                        'nric.number': [Number(existedNric.number), String(existedNric.number)]
                    }).meta({ enableExperimentalDeepTargets: true })
                    if (!user) {
                        item[4] = 'User not found'
                        invalidData.push(item)
                    } else {
                        await sails.models[type].updateOne({ id: user.id }).set({
                            nric: {
                                code: newNric.code,
                                name: newNric.name,
                                type: newNric.type,
                                number: newNric.number
                            }
                        })
                    }
                } catch (err) {
                    item[4] = err.message
                    invalidData.push(item)
                }
            } else {
                item[4] = 'Invalid Params'
                invalidData.push(item)
            }
        }

        if (invalidData.length) fs.writeFileSync(`${type}_invalid.json`, JSON.stringify(invalidData))

        res.ok({ numValidData: invalidData.length })
    }
}


