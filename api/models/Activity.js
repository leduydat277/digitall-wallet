/**
 * Activity.js
 *
 * @description :: TODO: You might write a short summary of how this model works and what it represents here.
 * @docs        :: http://sailsjs.org/documentation/concepts/models-and-orm/models
 */

module.exports = {

  attributes: {
    action: { type: 'string', required: true },// create, edit, delete, find, upload , download, 
    level: { type: 'string' }, // not use
    type: { type: 'string', required: true },//agent,user, merchant,  transaction, product, fee, commission, notification, task, config
    createdBy: { type: 'json', required: true },
    meta: { type: 'json', required: true },
    ip: { type: 'string' },
    device: { type: 'json' },
    client: { type: 'string', required: true }

  },

  handleOfficerCreated: (msg, data) => {
    let { user, createdBy } = data;
    let newOfficer = user;

    Activity.create({
      action: 'create', level: 'admin', type: 'operation',
      createdBy: createdBy ? { id: createdBy.id, name: createdBy.name, roles: createdBy.roles } : {},
      meta: { id: newOfficer.id, name: newOfficer.name, client: 'officer', roles: newOfficer.roles }
    }).then(rs => {
    })
  },

  handleOfficerLocked: (msg, data) => {
    log.logFile('Activity', 'handleOfficerLocked', 'Function has not been implemented !!!')
  },

  

  handleAgentLocked: (msg, data) => {
    log.logFile('Activity', 'handleAgentLocked', 'Function has not been implemented !!!')
  },

  handleProductCreated: (msg, data) => {
    log.logFile('Activity', 'handleProductCreated', 'Function has not been implemented !!!')
  },

  handleProductUpdated: (msg, data) => {
    log.logFile('Activity', 'handleProductUpdated', 'Function has not been implemented !!!')
  },

  handleCommissionCreated: (msg, data) => {
    log.logFile('Activity', 'handleCommissionCreated', 'Function has not been implemented !!!')
  },

  handleCommissionUpdated: (msg, data) => {
    log.logFile('Activity', 'handleCommissionUpdated', 'Function has not been implemented !!!')
  },

  handleFeeCreated: (msg, data) => {
    log.logFile('Activity', 'handleFeeCreated', 'Function has not been implemented !!!')
  },

  handleFeeUpdated: (msg, data) => {
    log.logFile('Activity', 'handleFeeUpdated', 'Function has not been implemented !!!')
  },

  handleSystemConfigUpdated: (msg, data) => {
    log.logFile('Activity', 'handleSystemConfigUpdated', 'Function has not been implemented !!!')
  },

  handleUserRoleCreated: (msg, data) => {
    log.logFile('Activity', 'handleUserRoleCreated', 'Function has not been implemented !!!')
  },

  handleUserRoleUpdated: (msg, data) => {
    log.logFile('Activity', 'handleUserRoleUpdated', 'Function has not been implemented !!!')
  },

  handleTrsDefinitionCreated: (msg, data) => {
    log.logFile('Activity', 'handleTrsDefinitionCreated', 'Function has not been implemented !!!')
  },

  handleTrsDefinitionUpdated: (msg, data) => {
    log.logFile('Activity', 'handleTrsDefinitionUpdated', 'Function has not been implemented !!!')
  },

  handleTransactionCreated: (msg, data) => {
    log.logFile('Activity', 'handleTransactionCreated', 'Function has not been implemented !!!')
  },

  handleTransactionProcessed: (msg, data) => {
    log.logFile('Activity', 'handleTransactionProcessed', 'Function has not been implemented !!!')
  },

  handleNotificationSent: (msg, data) => {
    log.logFile('Activity', 'handleNotificationSent', 'Function has not been implemented !!!')
  },

  handleTaxCreated: (msg, data) => {
    log.logFile('Activity', 'handleTaxCreated', 'Function has not been implemented !!!')
  },

  handleTaxUpdated: (msg, data) => {
    log.logFile('Activity', 'handleTaxUpdated', 'Function has not been implemented !!!')
  },

  bootstrap: () => {
    pubsub.subscribe('OFFICER_CREATED', Activity.handleOfficerCreated);
    pubsub.subscribe('OFFICER_LOCKED', Activity.handleOfficerLocked);

    pubsub.subscribe('AGENT_CREATED', Activity.handleAgentCreated);
    pubsub.subscribe('AGENT_LOCKED', Activity.handleAgentLocked);

    pubsub.subscribe('AGENT_CATEGORY_CREATED', Activity.handleAgentCreated);
    pubsub.subscribe('AGENT_CATEGORY_UPDATED', Activity.handleAgentLocked);

    pubsub.subscribe('PRODUCT_CREATED', Activity.handleProductCreated);
    pubsub.subscribe('PRODUCT_LOCKED', Activity.handleProductUpdated);

    pubsub.subscribe('COMMISSION_CREATED', Activity.handleCommissionCreated);
    pubsub.subscribe('COMMISSION_LOCKED', Activity.handleCommissionUpdated);

    pubsub.subscribe('FEE_CREATED', Activity.handleFeeCreated);
    pubsub.subscribe('FEE_LOCKED', Activity.handleFeeUpdated);

    pubsub.subscribe('TRANS_DEFINITION_CREATED', Activity.handleTrsDefinitionCreated);
    pubsub.subscribe('TRANS_DEFINITION_PROCESSED', Activity.handleTrsDefinitionUpdated);

    pubsub.subscribe('SYSTEM_CONFIG_UPDATED', Activity.handleSystemConfigUpdated);

    pubsub.subscribe('USERROLE_CREATED', Activity.handleUserRoleCreated);
    pubsub.subscribe('USERROLE_UPDATED', Activity.handleUserRoleUpdated);

    pubsub.subscribe('NOTIFICATION_SENT', Activity.handleNotificationSent);

    pubsub.subscribe('CREATE_ACTIVITY', Activity.handleCreateActivity);

    pubsub.subscribe('TAX_CREATED', Activity.handleTaxCreated);
    pubsub.subscribe('TAX_LOCKED', Activity.handleTaxUpdated);

  },

  handleCreateActivity: (msg, data) => {
    try {
      Activity.create(data).then(rs => {
      })
    } catch (err) {
      log.logFile('Activity', 'handleCreateActivity', err.stack);
    }
  },
};

