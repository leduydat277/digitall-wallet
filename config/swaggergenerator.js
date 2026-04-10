module.exports["swagger-generator"] = {
    disabled: true,
    swaggerJsonPath: "./swagger/swagger.json",
    parameters: { //we can add up custom parameters here
        PerPageQueryParam: {
            in: 'query',
            name: 'perPage',
            required: false,
            type: 'integer',
            description: 'This helps with pagination and when the limit is known for pagify'
        },

    },

    blueprint_parameters: { list: [{ $ref: '#/parameters/PerPageQueryParam' }] },//we can add custom blueprint action to parameters binding here, any specified overrides default created
    swagger: {
        swagger: '2.0',
        info: {
            title: 'DIGITAL WALLET',
            description: 'API FOR MOBILE',
            termsOfService: 'http://example.com/terms',
            contact: { name: 'DEV WALLETE', url: 'http://xxx.xxx.com', email: 'xxx.xxx.com' },
            version: '1.0.0'
        },
        host: 'localhost:1337',
        basePath: '/',
        externalDocs: { url: 'http://doc.xxx.com' }
    }
};
