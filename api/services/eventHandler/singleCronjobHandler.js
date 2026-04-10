module.exports = async function (job, doneJob) {
    try {
        const { className, funcName, metadata } = job.data;

        if (!className || !funcName) {
            throw new Error('Invalid job data: missing className or funcName, detail: ', JSON.stringify(job.data));
        }

        if (sails.models[className] && typeof sails.models[className][funcName] === 'function') {
            log.logFile('singleCronjobHandler', 'start', `Calling ${className}.${funcName}`);
            await sails.models[className][funcName](metadata);
            log.logFile('singleCronjobHandler', 'Successfully', `processed job ${job.id}`);
            doneJob();
        } else {
            throw new Error(`Method ${className}.${funcName} not found`);
        }
    } catch (e) {
        log.logFile('singleCronjobHandler', `Error processing job ${job.id}:`, e.stack);
        sails.log(e);
        doneJob(e);
    }
}