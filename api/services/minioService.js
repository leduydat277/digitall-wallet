// const Minio = require('minio');
// const respCode = require('./respCode');
// const constant = require('./constant');
// const configEnv = require('./configEnv');

// const isPublic = constant.MODE === 'mobile';
// const HOST_PUBLIC = isPublic ? configEnv.MINIO.MINIO_ENDPOINT_PUBLIC : configEnv.MINIO.MINIO_ENDPOINT;
// const PORT_PUBLIC = (isPublic ? configEnv.MINIO.MINIO_PUBLIC_PORT : configEnv.MINIO.MINIO_PORT) || 443;

// let self = module.exports = {
//     init(credentials) {
//         return new Minio.Client({
//             endPoint: HOST_PUBLIC,
//             port: PORT_PUBLIC,
//             useSSL: isPublic ? configEnv.MINIO.MINIO_PUBLIC_USE_SSL : configEnv.MINIO.MINIO_USE_SSL,
//             accessKey: configEnv.MINIO.ACCESS_KEY_ID_AMAZONE,
//             secretKey: configEnv.MINIO.SECRET_ACCESS_KEY,
//             pathStyle: configEnv.MINIO.MINIO_PATH_STYLE,
//             api: configEnv.MINIO.MINIO_API,
//             region: configEnv.MINIO.AWS_REGION,
//             ...credentials
//         });
//     },

//     uploadFile: async (dataUpload) => {
//         let { Bucket, Key, filePath } = dataUpload.params;
//         const PROTOCOL_PUBLIC = configEnv.MINIO.MINIO_PUBLIC_USE_SSL ? 'https:' : 'http:'
//         const minioClient = self.init();

//         try {
//             await minioClient.fPutObject(Bucket, Key, filePath);
//             sails.log(`File uploaded successfully. Bucket: ${Bucket}, Object: ${Key}`);
//             const objectUrl = PROTOCOL_PUBLIC + '//' + HOST_PUBLIC + ((PROTOCOL_PUBLIC === 'http:' && PORT_PUBLIC !== 80) || (PROTOCOL_PUBLIC === 'https:' && PORT_PUBLIC !== 443) ? ':' + PORT_PUBLIC : '') + '/' + Bucket + '/' + Key;
//             return {
//                 data: Key,
//                 all: {
//                     Location: objectUrl,
//                     key: Key,
//                     Key: Key,
//                     Bucket: Bucket
//                 }
//             }
//         } catch (err) {
//             sails.log.error(`Error uploading file: ${err}`);
//             throw err;
//         }
//     },

//     getPresignedUrl: async (params) => {
//         try {
//             let { bucketName, objectName, duration } = params;
//             const minioClient = self.init();
//             bucketName = bucketName || Config.data.AMAZONE_S3.subConfigs.MINIO_BUCKET_NAME.value;
//             objectName = objectName || 'Upload/' + Date.now() + '.png';

//             const presignedUrl = await minioClient.presignedPutObject(bucketName, objectName, duration);
//             return {
//                 url: presignedUrl,
//                 objectName: objectName,
//                 linkStatic: Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value
//             }
//         } catch (error) {
//             sails.log.error(`Error creating bucket: ${err}`);
//             return respCode.INTERNAL_SERVER_ERROR;
//         }
//     },

//     copyFile: async(dataCopy) => {
//         try{
//             const {params} = dataCopy;
//             const minioClient = self.init();

//             let data = await minioClient.copyObject(params.Bucket, params.Key, params.CopySource);
//             if(!data) return false;
//             return data
//         }
//         catch (error) {
//             console.log(error)
//             return false
//         }
//     },

//     getObject: async(params, credentials) => {
//         try{
//             const minioClient = self.init(credentials);

//             let data = await minioClient.getObject(params.Bucket, params.Key);
//             if(!data) return false;
//             return data
//         }
//         catch (error) {
//             console.log(error)
//             return false
//         }
//     },

//     requestTempLink : async (params) => {
//         const { fileName, expires = 5 * 60 } = params;
//         if (!fileName) return { err: 1, message: "INVALID_PARAMS" };
//         const minioClient = self.init();
//         const bucketName = Config.data.AMAZONE_S3.subConfigs.MINIO_BUCKET_NAME.value;
//         try {
//           const url = await minioClient.presignedGetObject(bucketName, fileName, expires);

//           return {
//             err: 0,
//             message: "Success",
//             url,
//           };
//         } catch (error) {
//           return { err: 1, message: "Error generating URL", error };
//         }
//     }
// };
