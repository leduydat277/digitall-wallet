const {S3Client, GetObjectCommand, PutObjectCommand, CopyObjectCommand} = require('@aws-sdk/client-s3');
const {getSignedUrl} = require('@aws-sdk/s3-request-presigner');
const {STSClient, GetSessionTokenCommand} = require('@aws-sdk/client-sts');

const awsS3 = {};

awsS3.initS3Client = (credentials, region) => {
  return new S3Client({
    region: region || configEnv.S3.AWS_REGION,
    credentials: credentials || {
      accessKeyId: configEnv.S3.ACCESS_KEY_ID_AMAZONE,
      secretAccessKey: configEnv.S3.SECRET_ACCESS_KEY,
    },
  });
};

awsS3.initSTSClient = (credentials, region) => {
  return new STSClient({
    region: region || configEnv.S3.AWS_REGION,
    credentials: credentials || {
      accessKeyId: configEnv.S3.ACCESS_KEY_ID_AMAZONE,
      secretAccessKey: configEnv.S3.SECRET_ACCESS_KEY,
    },
  });
};

/**
 * Generates a temporary session token from AWS STS to grant access for a specified duration.
 * 
 * @param {number} duration - The validity period of the token (in seconds), with a maximum of 12 hours.
 * @returns {Promise<Object>} - Returns temporary credentials, including AccessKey, SecretKey, and SessionToken.
 * 
 * - If `duration` is invalid, the function will return an error.
 * - The returned credentials can be used to access AWS services such as S3, DynamoDB, etc.
 * - Suitable for granting temporary access instead of using IAM Users with fixed credentials.
 */
awsS3.restrictAccessToFileUpload = async params => {
  const {duration} = params;
  if (!duration) return respCode.INVALID_PARAMS;

  try {
    const stsClient = awsS3.initSTSClient();
    const command = new GetSessionTokenCommand({
      DurationSeconds: duration,
    });
    const result = await stsClient.send(command);
    return {
      err: 0,
      message: 'Success',
      data: {Credentials: result.Credentials,ResponseMetadata:{RequestId: result.$metadata.requestId}}

    };
  } catch (error) {
    return error;
  }
};

/**
 * Uploads a file to an S3 bucket with restricted access using temporary credentials.
 * 
 * @param {Object} params - The input parameters.
 * @param {string} params.bucketName - The name of the S3 bucket where the file will be uploaded.
 * @param {string} params.fileName - The name (key) of the file in S3.
 * @param {Buffer|string} params.fileData - The file content (either a Buffer or a string).
 * @param {string} params.accessKeyId - Temporary AWS access key ID.
 * @param {string} params.secretAccessKey - Temporary AWS secret access key.
 * @param {string} params.sessionToken - Temporary session token for restricted access.
 * @returns {Promise<Object>} - Returns an object containing the upload result or an error.
 * 
 * - If any required parameter is missing, the function returns `INVALID_PARAMS`.
 * - If `bucketName` does not match the primary bucket, it is adjusted to use the correct bucket.
 * - Uses `PutObjectCommand` to upload the file to S3 with the provided temporary credentials.
 * - Returns success response including upload metadata or an error if the upload fails.
 */
awsS3.uploadWithRestrictAccess = async params => {
  let {bucketName, fileName, fileData, accessKeyId, secretAccessKey, sessionToken} = params;
  if (!bucketName || !fileName || !fileData || !accessKeyId || !secretAccessKey || !sessionToken)
    return respCode.INVALID_PARAMS;

  try {
    const bucketPrimary = Config.data.AMAZONE_S3.subConfigs.S3_BUCKET_NAME.value;
    if (!bucketName.includes(bucketPrimary)) {
      fileName = bucketName + '/' + fileName;
      bucketName = bucketPrimary;
    } else if (bucketName.includes('/')) {
      let pathBucket = bucketName.split('/') || [];
      bucketName = pathBucket[0];
      fileName = pathBucket.slice(1).join('/') + '/' + fileName;
    }
    const s3Client = awsS3.initS3Client({accessKeyId, secretAccessKey, sessionToken});

    const command = new PutObjectCommand({
      Bucket: bucketName || bucketPrimary,
      Key: fileName,
      Body: fileData,
    });

    const data = await s3Client.send(command);

    return {
      err: 0,
      message: 'Success',
      data,
    };
  } catch (error) {
    return error;
  }
};

awsS3.requestTempLink = async params => {
  const {fileName, expires = 5 * 60, contentType} = params;
  if (!fileName) return respCode.INVALID_PARAMS;

  const [key, versionId] = fileName.split(':');

  try {
    const s3Client = awsS3.initS3Client();
    const command = new GetObjectCommand({
      Bucket: Config.data.AMAZONE_S3.subConfigs.S3_BUCKET_NAME.value,
      Key: key,
      Expires: expires,
      ResponseContentType: contentType,
      ...(versionId && {VersionId: versionId}),
    });
    const url = await getSignedUrl(s3Client, command, {expiresIn: expires});

    return {
      err: 0,
      message: 'Success',
      url,
    };
  } catch (error) {
    return error;
  }
};

awsS3.getObject = async (params, credentials) => {
  try{
      const s3Client = awsS3.initS3Client(credentials);
      const command = new GetObjectCommand(params);
      let data = await s3Client.send(command);
      if(!data) return false;
      return data
  }
  catch (error) {
      console.log(error)
      return false
  }
};

awsS3.getPresignedUrl = async data => {
  try {
    let {bucketName, objectName, duration} = data;
    const bucketPrimary = Config.data.AMAZONE_S3.subConfigs.S3_BUCKET_NAME.value;
    if (!bucketName) bucketName = bucketPrimary;
    else if (!bucketName.includes(bucketPrimary)) {
      objectName = bucketName + '/' + objectName;
      bucketName = bucketPrimary;
    } else if (bucketName.includes('/')) {
      let pathBucket = bucketName.split('/') || [];
      bucketName = pathBucket[0];
      objectName = pathBucket.slice(1).join('/') + '/' + objectName;
    }

    const s3Client = awsS3.initS3Client();
    const command = new PutObjectCommand({
      Bucket: bucketName,
      Key: objectName,
    });
    const presignedUrl = await getSignedUrl(s3Client, command, {
      expiresIn: duration || 3600,
    });
    return {
      url: presignedUrl,
      objectName: objectName,
      linkStatic: Config.data.AMAZONE_S3.subConfigs.LINK_URL.value,
    };
  } catch (error) {
    sails.log.error(`Error creating bucket: ${error}`);
    return respCode.INTERNAL_SERVER_ERROR;
  }
};

awsS3.uploadFile = async dataUpload => {
  try {
    let {params, credentials} = dataUpload;
    let linkUrl = Config.data.AMAZONE_S3.subConfigs.LINK_URL.value;
    const s3Client = awsS3.initS3Client(credentials);
    const command = new PutObjectCommand(params);
    let data = await s3Client.send(command);
    if (!data) return false;
    return {
      data: params.Key,
      all: {
        Location: `${linkUrl}${params.Key}`,
        Bucket: params.Bucket,
        Key: params.Key,
        key: params.Key,
        ETag: data.ETag,
        VersionId: data.VersionId,
        ServerSideEncryption: data.ServerSideEncryption,
      },
    };
  } catch (error) {
    console.log(error);
    return false;
  }
};

awsS3.copyFile = async dataCopy => {
  try {
    let {params, credentials} = dataCopy;
    const s3Client = awsS3.initS3Client(credentials);
    const command = new CopyObjectCommand(params);
    let data = await s3Client.send(command);
    if (!data) return false;
    return data;
  } catch (error) {
    console.log(error);
    return false;
  }
};



module.exports = awsS3;
