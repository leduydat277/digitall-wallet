const axios = require('axios');
let restApi = {};

restApi.request = (url, headers, data) => {
    if (!headers) headers = {};
    headers = Object.assign({ 'Content-Type': 'application/json', 'Accept-Language': localeService.getLocale() || sails.config.i18n.defaultLocale }, headers);
    return new Promise((resolve, reject) => {
        // Create axios options
        const axiosOptions = {
            method: 'POST',
            url,
            headers,
            data,
            responseType: 'text', // mimics request's raw string response
            timeout: Config?.data?.TIME?.subConfigs?.REQUEST_TIMEOUT?.value ?? constant.REQUEST_TIMEOUT
        };
        log.logFile('restApi', 'requestRestApi', 'Request...', axiosOptions);
        axios(axiosOptions)
            .then(response => {
                log.logFile('restApi', 'requestRestApi', 'Response !!!', { 
                    body: response.data, 
                    err: null 
                });
                try {
                    resolve(JSON.parse(response.data.trim()));
                } catch (err) {
                    resolve(response.data);
                }
            })
            .catch(error => {
                log.logFile('restApi', 'requestRestApi', 'Request...', axiosOptions, error);
                reject(error);
            });
    });
};

restApi.post = (url, headers, data) => {
    return new Promise((resolve, reject) => {
        if (!headers) headers = {};
        headers['Content-type'] = 'application/json';
        if (!headers['Accept-Language']) headers['Accept-Language'] = localeService.getLocale() || sails.config.i18n.defaultLocale;
        
        const axiosOptions = {
            method: 'POST',
            url,
            headers,
            data,
            responseType: 'text', // mimics request's behavior with json: data
            timeout: Config?.data?.TIME?.subConfigs?.REQUEST_TIMEOUT?.value ?? constant.REQUEST_TIMEOUT
        }
        log.logFile('restApi', 'post', 'Request...', axiosOptions);
        axios(axiosOptions)
            .then(response => {
                let responseData = response.data;
                log.logFile('restApi', 'post', 'Response !!!', { option: axiosOptions, body: responseData, err: null });
                try {
                    resolve(responseData);
                } catch (err) {
                    reject(err);
                }
            })
            .catch(error => {
                return reject(error);
            });
    });
};

restApi.doRequest = (option) => {
    const axiosOptions = requestToAxiosOptions(option);
    
    return new Promise(function (resolve, reject) {
        axios(axiosOptions)
            .then(response => {
                // Only handle status code 200 as success
                if (response.status === 200 && response.data) {
                    let body = response.data;
                    // Try to parse response as JSON if it's a string
                    if (typeof body === 'string') {
                        try {
                            body = JSON.parse(body);
                        } catch (e) {
                            // Silently fail on parse error, just like the original
                        }
                    }
                    resolve(body);
                } else {
                    // For non-200 success statuses, treat as error
                    log.logFile('restApi', 'doRequest', 'Response !!!', { 
                        option: axiosOptions, 
                        body: response.data, 
                        err: null 
                    });
                    
                    const err = {};
                    err.message = response.statusText;
                    reject(err);
                }
            })
            .catch(error => {
                // Error case (network error or HTTP error status)
                const body = error.response?.data;
                const err = error.response ? {} : error; // Use original error for network issues
                
                if (error.response) {
                    err.message = error.response.statusText;
                    err.status = error.response.status;
                }
                
                log.logFile('restApi', 'doRequest', 'Response !!!', { 
                    option: axiosOptions, 
                    body, 
                    err: error.message 
                });
                
                reject(err);
            });
    });
};

restApi.postBridge = async (option) => {
    try {
        option = {
        ...option,
        method: option.method || 'POST',
        url: Config.data.BRIDGE.value + option.url,
        }
        option['rejectUnauthorized'] = false
        return await restApi.doRequest(option)
    } catch (err) {
        console.log('postBridge', err.message)
        return { message: err.message, err: 500 }
    }
}

module.exports = restApi;

/**
 * Transforms request library options to axios compatible options
 * 
 * @param {Object} requestOptions - Options in request library format
 * @returns {Object} - Options in axios format
 */
const requestToAxiosOptions = (requestOptions = {}) => {
    const timeout = Config?.data?.TIME?.subConfigs?.REQUEST_TIMEOUT?.value ?? constant.REQUEST_TIMEOUT;
    
    // Initialize axios options with defaults
    const axiosOptions = {
        ...requestOptions,
        timeout,
        url: requestOptions.uri || requestOptions.url,
        method: requestOptions.method || 'GET',
        responseType: 'text' // Ensure we get raw text to mimic request behavior
    };
    
    // Set up headers object if it doesn't exist
    axiosOptions.headers = axiosOptions.headers || {};
    
    // Handle different data formats from request library
    if (requestOptions.json && typeof requestOptions.json !== 'boolean') {
        axiosOptions.data = requestOptions.json;
        axiosOptions.headers['Content-Type'] = 'application/json';
    } else if (requestOptions.form) {
        axiosOptions.data = requestOptions.form;
        axiosOptions.headers['Content-Type'] = 'application/x-www-form-urlencoded';
    } else if (requestOptions.body) {
        axiosOptions.data = requestOptions.body;
    }
    
    // Handle query parameters
    if (requestOptions.qs) {
        axiosOptions.params = requestOptions.qs;
    }
    
    // Clean up properties to avoid axios warnings
    delete axiosOptions.uri;
    delete axiosOptions.json;
    delete axiosOptions.form;
    delete axiosOptions.body;
    delete axiosOptions.qs;
    
    return axiosOptions;
};