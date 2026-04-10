module.exports = async function (job, doneJob) {
    try {
        //do processing event
        let event = job.data;//WFEvent

        let className = event.className;
        let funcName = event.funcName;
        let metadata = event.metadata;
        log.logFile('batchCronjobHandler', 'start', `Calling ${className}.${funcName}`);
        if (sails.models[className] && sails.models[className][funcName])
            await sails.models[className][funcName](metadata);

        doneJob();
    } catch (e) {
        sails.log(e);
        doneJob(e);
        log.logFile('batchCronjobHandler', `Error processing job ${job.id}:`, e.stack);
    }
}
