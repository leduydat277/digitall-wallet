/**
 * Core/ImageController
 *
 * @description :: Server-side logic for managing core/images
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

let uuid = require('uuid');

module.exports = {
    uploadImage: (req, res) => {
        if (req.files && req.files.file) {
            let check = common.validateFileImage(req.files.file);
            if (!check) {
                return res.invalidParams()
            }
            common.uploadImage(req.files.file).then(dt => {
                return dt;
            })
        } else {
            return res.badRequest()
        }

    },

    angUploadImage: (req, res) => {
        let { model } = req.body;
        if (req.files && req.files.file) {
            if (Config.data.FILE_UPLOAD_SETTING && Config.data.FILE_UPLOAD_SETTING.subConfigs.FORMAT_FILE_ADMIN) {
                let check = common.validateFormatFileAdmin(req.files.file.mimetype, Config.data.FILE_UPLOAD_SETTING.subConfigs.FORMAT_FILE_ADMIN.value);
                if (!check) {
                    return res.invalidParams()
                }
            }
            common.uploadImage(req.files.file, '', model).then(dt => {
                return res.ok({ data: dt });
            })
        } else {
            return res.badRequest()
        }
    },


    uploadMultipleFile: async (req, res) => {
        try {
            let { file } = req.files, data = [];
            let { bucket } = req.body;
            if (!file) return res.invalidParams();

            if (Array.isArray(file)) {
                for (const element of file) {
                    if (common.validateMultipleFile(element)) {
                        let rs = await common.uploadFile(element, bucket);
                        data = [...data, ...[{ link: rs.data, name: element.name }]]
                    }
                    else {
                        data = [...data, ...[{ link: "#", name: element.name }]]
                    }

                }
            } else if (common.validateMultipleFile(file)) {
                    let rs = await common.uploadFile(file, bucket);
                    data = [{ link: rs.data, name: file.name }]
                }
            else {
                data = [...data, ...[{ link: "#", name: file.name }]]
            }
            

            return res.ok({ data })
        } catch (error) {
            return res.serverError();
        }
    },

    getPresignedCredentials: async (req, res) => {
        try {
            let { duration, encryptedKey, type, client = 'merchant', identityId } = req.body
            if (!duration || !encryptedKey) return res.invalidParams();

            const data = { credentials: {}, docKeys: {} }

            if (type && type === 'userDocument') {
                const imageUploadingConfig = Config.data.AMAZONE_S3.subConfigs.IMAGE_UPLOADING_CONFIG.value;
                let clients = client.split(",");
                clients.forEach(c => {
                    if (imageUploadingConfig[c]) {
                        if (!data.docKeys[c]) data.docKeys[c] = {}
                        Object.keys(imageUploadingConfig[c]).forEach(k => {
                            data.docKeys[c][k] = `${imageUploadingConfig[c][k]['group_code']}/${imageUploadingConfig[c][k]['code']}_${crypto.SHA256(k + '_' + identityId)}`
                        })
                    }
                })
                data.credentials.Bucket = crypto.publicEncrypt(Config.data.AMAZONE_S3.subConfigs.S3_BUCKET_NAME_UPLOAD.value, encryptedKey, 'RSA_PKCS1_PADDING')
            }

            const session = await awsS3.restrictAccessToFileUpload({ duration })
            if (!session || session.err !== 0) return res.badRequest()

            for (const key in session.data.Credentials) {
                data.credentials[key] = crypto.publicEncrypt(session.data.Credentials[key], encryptedKey, 'RSA_PKCS1_PADDING')
            }

            return res.ok({ data })
        } catch (error) {
            return res.serverError(error);
        }
    },

    uploadImageWithRestrictAccess: async (req, res) => {
        try {
            let { file } = req.files
            let { accessKeyId, secretAccessKey, sessionToken } = req.body
            if (!bucketName || !fileName || !fileData || !accessKeyId || !secretAccessKey || !sessionToken) return res.invalidParams();

            const bucketName = Config.data.AMAZONE_S3.subConfigs.S3_BUCKET_NAME_UPLOAD.value,
                fileName = file.name,
                fileData = file.data
            const upload = await awsS3.uploadWithRestrictAccess({ bucketName, fileName, fileData, accessKeyId, secretAccessKey, sessionToken })
            return res.json(upload)
        } catch (error) {
            return res.serverError(error);
        }
    },

    previewLink: async (req, res) => {
        try {
            let { bucketName, fileName, expires, contentType } = req.body
            if (!bucketName || !fileName || !expires || !contentType) return res.invalidParams();

            expires = Number(expires)
            const preview = await common.requestTempLink({ bucketName, fileName, expires, contentType })
            return res.json(preview)
        } catch (error) {
            return res.serverError(error);
        }
    },

    uploadFile: async (req, res) => {
        try {
            let { file } = req.files;
            let { citizenId, agentId, docName, client, type = 'user_document' } = req.body;
            if (!file || (type == 'user_document' && (!client || (client == 'agent' && !agentId) || (['merchant', 'customer'].indexOf(client) != -1 && !citizenId) || !docName))) return res.invalidParams();
            let filename = null, bucketName = null

            if (type == 'user_document') {
                const imageUploadingConfig = Config.data.AMAZONE_S3.subConfigs.IMAGE_UPLOADING_CONFIG.value;
                if (!imageUploadingConfig[client] || !imageUploadingConfig[client][docName]) return res.invalidParams();

                filename = `${imageUploadingConfig[client][docName]['group_code']}/${imageUploadingConfig[client][docName]['code']}_${crypto.SHA256(docName + '_' + client == 'agent' ? agentId : citizenId)}.${file.mimetype.split('/')[1]}`
            } else {
                bucketName = Config.data.AMAZONE_S3.subConfigs[`BUCKET_${type.toUpperCase()}`]?.value
                filename = `${crypto.SHA256(citizenId)}/${uuid.v4()}.${file.mimetype.split('/')[1]}`
            }
            let isPrivated = type == 'user_document'
            let uploaded = await common.uploadFile(file, bucketName, filename, null, null, isPrivated);
            log.logFile(req.info.client?.code, 'uploadFile', 'SUCCESS', {
                "reqId": req.id,
                "type": req.info.client?.code,
                "category": "operation",
                "action": 'Upload File',
                "date": new Date().toISOString(),
                "user": common.getInfoUserLog({ user: req.info.user, client: req.info.client, body: req.body, ipSource: req.ipSource }),
                "feature": "audit",
                "message": `${req.info.client?.code}: Upload File`,
                "input": {
                    "headers": common.getHeadersLog(req),
                    "body": { ...req.body }
                },
                "output": {
                    'statusCode': 200,
                    'data': {}
                }
            });
            return res.ok({ data: uploaded.data, versionId: uploaded?.all?.VersionId });
        } catch (e) {
            return res.serverError();
        }
    },
    getNewURLUploadFile: async (req, res) => {
        try {
            let { duration, bucketName, pathName } = req.body
            if (!duration) return res.invalidParams();
            let rs = await common.getPresignedUrl({bucketName, objectName: pathName, duration});
            return res.ok({ data: rs })
        } catch (error) {
            return res.serverError();
        }
    }
};
