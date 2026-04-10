module.exports = async function (job, doneJob) {
    //do processing event
    let event = job.data;//WFEvent

    let className = event.className;
    let funcName = event.funcName;
    let metadata = event.metadata;

    let status = 'failed';
    try {
        console.log(`start handle event ${className}.${funcName}`);
        if (sails.models[className] && sails.models[className][funcName]) {
            await sails.models[className][funcName](metadata);
            status = 'done';
            console.log(`end handle event ${className}.${funcName}`);
        }

        doneJob();
    } catch (e) {
        sails.log(e);
        doneJob();
    }

    let jobEvent = {
        className: 'jobinst',
        funcName: 'handleResult',
        metadata: { jobId: metadata.jobId, status: status }
    }
    eventStream.publishEvent(eventStream.EVENT_TYPE.SEQUENCE, jobEvent);
}
