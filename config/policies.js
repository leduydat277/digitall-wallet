/**
 * Policy Mappings
 * (sails.config.policies)
 *
 * Policies are simple functions which run **before** your controllers.
 * You can apply one or more policies to a given controller, or protect
 * its actions individually.
 *
 * Any policy file (e.g. `api/policies/authenticated.js`) can be accessed
 * below by its filename, minus the extension, (e.g. "authenticated")
 *
 * For more information on how policies work, see:
 * http://sailsjs.org/#!/documentation/concepts/Policies
 *
 * For more information on configuring policies, check out:
 * http://sailsjs.org/#!/documentation/reference/sails.config/sails.config.policies.html
 */

module.exports.policies = {
  /***************************************************************************
   *                                                                          *
   * Default policy for all controllers and actions (`true` allows public     *
   * access)                                                                  *
   *                                                                          *
   ***************************************************************************/

  "*": false,

  /***************************************************************************
   *                                                                          *
   * Here's an example of mapping some policies to run before a controller    *
   * and its actions                                                          *
   *                                                                          *
   ***************************************************************************/
  // RabbitController: {

  // Apply the `false` policy as the default for all of RabbitController's actions
  // (`false` prevents all access, which ensures that nothing bad happens to our rabbits)
  // '*': false,

  // For the action `nurture`, apply the 'isRabbitMother' policy
  // (this overrides `false` above)
  // nurture	: 'isRabbitMother',

  // Apply the `isNiceToAnimals` AND `hasRabbitFood` policies
  // before letting any users feed our rabbits
  // feed : ['isNiceToAnimals', 'hasRabbitFood']
  // }
  //

  "Core/MailController": {
    "*": true,
  },

  "Core/AuthHistoryController": {
    listHistory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    detailHistory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    logOutDeviceAdmin: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  "Core/AuthController": {
    listAuth: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    detailAuth: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    removeDeviceAuth: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    removeEventAuth: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    unlockAuth: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  AgentController: {
    createAgent: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateAgent: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findAgents: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    detailAgent: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    agentPockets: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listPocketsByUser: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listDeviceByUser: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listBankAccountsByUser: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportAgents: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activateAgent: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockAgent: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    closedAgent: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getAgentHistory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateBankaccountAgent: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createSubAgent: ["bearerAgentGeneral", "roleAgent"],
    updateSubAgent: ["bearerAgentGeneral", "roleAgent"],
    findSubAgents: ["bearerAgentGeneral", "roleAgent"],
    activateSubAgent: ["bearerAgentGeneral", "roleAgent"],
    lockSubAgent: ["bearerAgentGeneral", "roleAgent"],
    removeDevice: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    resetPassword: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    releasedState: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getCustActivation: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getTransactionSummary: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    uploadAgent: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    getAgents: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getListAgent: ["bearer", "verifyAuth", "verifyDevice"],

    getListTransaction: ["bearer", "verifyAuth", "verifyDevice"],
    listDetailWalet: ["bearer", "verifyAuth", "verifyDevice"],
    activeBankAccount: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getTransactionGroupServiceForAgent: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getCommissionSummary: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
      "roleOfficer",
    ],
    getCommission: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    fnUpdateAdvanceConfig: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    importAgent: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getListImport: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getDetailImport: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    documentsHistoryAgent: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getMasterAgentList: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    customerOnboarding: ["bearerAgentGeneral", "roleAgent"],
  },

  AgentPermissionController: {
    createPermission: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findPermissions: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updatePermission: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deletePermission: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    agentFindPermissions: ["bearerAgentGeneral", "roleAgent"],
  },

  MerchantPermissionController: {
    findPermissions: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createPermission: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updatePermission: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deletePermission: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findMerchantRoles: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateMerchantRolePermission: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getAllWebMerchantPermission: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },
  MerchantRoleController: {
    createMerchantRole: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateMerchantRole: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteMerchantRole: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  AgentCategoryController: {
    createAgentCategory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findCategories: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getCategoryByClient: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    updateAgentCategory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteCategory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activeAgentCategory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockAgentCategory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  AgentRoleController: {
    createAgentRole: ["bearerAgentGeneral", "roleAgent"],
    findAgentRoles: ["bearerAgentGeneral", "roleAgent"],
    updateAgentRole: ["bearerAgentGeneral", "roleAgent"],
    deleteAgentRole: ["bearerAgentGeneral", "roleAgent"],
    findOwnAgentRole: ["bearerAgentGeneral", "roleAgent"],
    agentFindPermissions: ["bearerAgentGeneral", "roleAgent"],
  },

  AgentConfigController: {
    getConfig: ["bearerAgentGeneral", "roleAgent"],
    updateConfig: ["bearerAgentGeneral", "roleAgent"],
    updateTransPass: ["bearerAgentGeneral", "roleAgent"],
  },

  CorporateCustomerController: {
    findCorporateCustomer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportCorporateCustomers: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createCorporateCustomer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateCorporateCustomer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getStateRegion: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    getDistrictByState: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    getTownshipByDistrict: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    getVillageByTownship: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    fnUpdateAdvanceConfig: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findCorpProduct: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createCorpProduct: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateCorpProduct: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteCorpProduct: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateStatusCorpProduct: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateMISScheduler: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getMISScheduler: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getCorporateFee: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateCorporateFee: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    importCorporate: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getDetailImport: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getListImport: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    linkCorporateSystem: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getDetailCorporate: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockCorporate: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activeCorporate: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    closedCorporate: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    corporatePockets: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },
  CustomerController: {
    findCustomers: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    detailCustomer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    removeDevice: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    devicesHistory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    customerPockets: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getTxnSummaryByService: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    txnSummaryByTime: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getDocumentList: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    detailDocument: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listDeviceByUser: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findCustomer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activeCustomer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockCustomer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    closedCustomer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getCustomerHistory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getTransactionSummary: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    uploadCustomer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportCustomers: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createCustomer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    updateCustomer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    resetPassword: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    releasedState: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listBankAccountsByUser: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listPocketsByUser: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    changeOffer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getOfferCustomer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    fnUpdateAdvanceConfig: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    importCustomer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getListImport: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getDetailImport: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    changeOfferByBatch: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  ServiceController: {
    findServices: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createService: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockService: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activeService: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateService: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteService: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listAllServices: ["bearer", "verifyAuth", "verifyDevice"],
    getDetailConfig: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    detailService: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    allService: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    findServerByCode: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    listServiceNonRefund: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    listRefundServices: ["bearerMerchantGeneral", "roleClient"],
    createFieldBuilder: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createActionResult: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    configAdvance: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getListServiceOprtCashOut: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    getListServiceRelatedAgent: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    findServicesByClient: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    getListServiceOprtCashIn: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    getListServiceRelatedMerchant: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    getServiceForCashCollection: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    listAllServicesBA: ["bearer", "verifyAuth", "verifyDevice"],
    createServiceNewVersion: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateServiceNewVersion: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  MerchantController: {
    createMerchant: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateMerchant: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    apiSetupMerchant: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findMerchants: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    detailMerchant: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    merchantPockets: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listPocketsByUser: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listDeviceByUser: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listBankAccountsByUser: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activateMerchant: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockMerchant: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    closedMerchant: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getMerchantHistory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    resetPassword: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    releasedState: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getTransactionSummary: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    uploadMerchant: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportMerchants: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    searchMerchant: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createSubMerchant: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listSubMerchant: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateBankaccountMerchant: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateSubMerchant: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateMerchantFee: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getMerchantFee: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    removeDevice: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    findSubMerchants: ["bearerMerchantGeneral", "roleMerchant"],

    activateSubMerchant: ["bearerMerchantGeneral", "roleMerchant"],
    lockSubMerchant: ["bearerMerchantGeneral", "roleMerchant"],

    getMerchants: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    getListMerchant: ["bearer", "verifyAuth", "verifyDevice"],
    getUser: ["bearerMerchantGeneral", "roleMerchant"],

    fnUpdateAdvanceConfig: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    importMerchant: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getListImport: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getDetailImport: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    closedSubMerchant: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    // user for find subMerchant
    findSubMerchantsInAdmin: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportSubMerchantsInAdmin: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    downloadQRCode: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  FeedbackController: {
    postFeedBack: ["bearer", "verifyAuth", "verifyDevice"],
  },

  QATypeController: {
    getQAType: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  QAController: {
    getQnA: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    storeQA: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateQA: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteQA: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  MerchantCategoryController: {
    findMerchantCategory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createMerchantCategory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockMerchantCategory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activeMerchantCategory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateMerchantCategory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteMerchantCategory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getCategoryByClient: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  CustomerConfigController: {
    getConfig: ["bearerCustomer"],
    updateConfig: ["bearerCustomer", "confAtcByPwd"],
    updateTransPass: ["bearerCustomer", "confAtcByPwd"],
  },

  PocketController: {
    createPocket: ["bearerCustomer"],
    findPockets: ["bearerCustomer"],
    userPockets: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updatePocket: ["bearerCustomer"],
    setPocketToPrimary: ["bearerCustomer"],
    setPocketToDefault: ["bearerCustomer"],
  },

  OfficerController: {
    createOfficer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateOfficer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findOfficers: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activateOfficer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockOfficer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    setPassword: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    resetPassword: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    changePassword: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    exportOfficers: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockDevice: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activeDevice: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    removeDevice: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateFirebaseToken: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
  },

  UserController: {
    sendDeviceInfo_implementing2: ["basic", "verifyVersion"], //sub, agent, merchant mobile app
    corporateUserSendDeviceInfo: [
      "basicCorporate",
      "verifyVersionForCorporate",
    ], // mobiz app
    login: [
      "basic",
      "verifyUnauthorizedDevice",
      "decryptPassword",
      "auth",
      "customerUser",
      "blacklist",
    ], //
    // corporateLoginToApp: ['basicCorporate', 'verifyUnauthorizedDevice', 'decryptPassword', 'auth', 'corporateUser', 'blacklist'], // mobiz
    loginWithId: [
      "basic",
      "verifyUnauthorizedDevice",
      "decryptPassword",
      "authWithId",
      "blacklist",
    ], // agent, merchant => only merchant, Jul 26 => basic, need to change back basicMerchant after goline
    // agentLoginWithId: ['basic', 'verifyUnauthorizedDevice', 'decryptPassword', 'authWithId', 'blacklist'], // new flow for agent
    // loginV2: ['basicCustomer', 'verifyUnauthorizedDevice', 'decryptPassword', 'auth', 'customerUser', 'blacklist'], //new flow for sub (unique flow for corporateLoginToApp, agentLoginWithId)
    // login: ['basic', 'auth'],
    loginV3: [
      "basicCustomer",
      "verifyUnauthorizedDevice",
      "decryptPassword",
      "auth",
      "customerUser",
      "blacklist",
    ], //new flow for sub (unique flow for corporateLoginToApp, agentLoginWithId)
    // loginForBank: ['basic', 'auth'], // atm
    // loginTransparently: ['basic', 'auth'], // atm, corporate portal ???
    loginThirdParty: ["basicThirdParty", "authThirdParty"], //atm, corporate portal ???

    loginVerifyOTP: ["basic", "verifyUnauthorizedDevice", "verifyAccount"],
    loginVerifyOtpWithId: [
      "basic",
      "verifyUnauthorizedDevice",
      "verifyAccountWithId",
    ],
    loginVerifyOtpWithIdV2: [
      "basic",
      "verifyUnauthorizedDevice",
      "verifyAccountWithId",
    ],
    loginVerifyOtpWithIdV3: [
      "basic",
      "verifyUnauthorizedDevice",
      "verifyAccountWithId",
    ],

    userRequestUpdateSq: [
      "bearerTemp",
      "verifyUnauthorizedDevice",
      "blacklist",
    ],
    userVerifyUpdateSq: ["bearerTemp", "verifyUnauthorizedDevice", "blacklist"],
    userUpdateSecurityQuestion: [
      "bearerTemp",
      "verifyUnauthorizedDevice",
      "decryptPassword",
      "blacklist",
    ],
    // loginVerifyOTPV2: ['basic', 'verifyUnauthorizedDevice', 'verifyAccount'],

    loginVerifyOTPV3: ["basic", "verifyUnauthorizedDevice", "verifyAccount"],
    registerPasscode: [
      "bearerTemp",
      "decryptPassword",
      "verifyAuth",
      "verifyDevice",
      "blacklist",
    ],

    loginWithPwd: ["basicOfficer", "verifyCaptcha", "auth"],

    officerLoginVerifyOtp: ["basicOfficer", "verifyCaptcha", "verifyAccount"],
    logout: ["bearer", "verifyAuth", "verifyDevice"],
    adminLogout: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    refreshToken: ["basic"],

    updateProfile: ["bearer", "verifyAuth", "verifyDevice", "blacklist"],
    getProfile: ["bearer", "verifyAuth", "verifyDevice"], //not use in new version
    getProfileV2: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    updateProfileOfficer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    getUserProfile: ["bearerAgentGeneral"],
    getProfileOfficer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getProfileCustomer: ["bearerCustomer", "verifyAuth", "verifyDevice"],
    requestDynamicContent: ["bearer", "verifyAuth", "verifyDevice"],
    getProfileWithId: ["bearer", "verifyAuth", "verifyDevice"],

    // resetPIN: ['basic', 'verifyDevice', 'verifyAccount'],
    resetPinV2: ["basic", "verifyDevice", "verifyAccount"],
    resetPinWithId: ["basic", "verifyDevice", "verifyAccountWithId"],
    resetPinWithIdV2: ["basic", "verifyDevice", "verifyAccountWithId"],

    pinVerifyOTP: ["basic", "verifyUnauthorizedDevice", "verifyAccount"],
    pinVerifyOTPWithId: [
      "basic",
      "verifyUnauthorizedDevice",
      "verifyAccountWithId",
    ],

    requestForgotPin: ["basic", "verifyUnauthorizedDevice"],
    verifyUserIdentityForgotPin: [
      "bearerTemp",
      "verifyAuth",
      "verifyUnauthorizedDevice",
    ],
    verifySecurityQuestionForgotPin: [
      "bearerTemp",
      "verifyAuth",
      "verifyUnauthorizedDevice",
      "decryptPassword",
    ],

    register: ["basicCustomer", "checkAuth", "verifyUnauthorizedDevice"],
    registerVerifyOTP: ["basicCustomer", "verifyUnauthorizedDevice"],
    registerVerifyOTPV2: ["basicCustomer", "verifyUnauthorizedDevice"],
    registerInfoV3: [
      "bearerTemp",
      "decryptPassword",
      "verifyUnauthorizedDevice",
    ], //sub
    registerInfoV4: [
      "bearerTemp",
      "decryptPassword",
      "verifyUnauthorizedDevice",
    ], //sub

    checkPhone: ["basic"],
    changeMpin: [
      "bearer",
      "decryptPassword",
      "verifyAuth",
      "verifyDevice",
      "blacklist",
    ],
    changeTpin: ["bearer", "verifyAuth", "verifyDevice", "blacklist"],
    forceChangeMpin: [
      "bearerTemp",
      "decryptPassword",
      "verifyAuth",
      "verifyUnauthorizedDevice",
      "blacklist",
    ],
    forceCheckMPin: [
      "bearerTemp",
      "decryptPassword",
      "verifyAuth",
      "verifyUnauthorizedDevice",
      "blacklist",
    ],
    changeTpin: ["bearer", "verifyAuth", "verifyDevice"],
    uploadAvatar: ["bearer", "verifyAuth", "verifyDevice"],
    uploadAvatarV2: ["bearer", "verifyAuth", "verifyDevice"],
    addFavourite: ["bearer", "verifyAuth", "verifyDevice"],
    getFavourite: ["bearer", "verifyAuth", "verifyDevice"],

    requestUpdateFullKYC: ["bearer", "verifyAuth", "verifyDevice"],
    // verifyUpdateKYC: ['bearer', 'verifyAuth', 'verifyDevice'], // deprecated
    // verifyUpdateKYCV2: ['bearer', 'verifyAuth', 'verifyDevice'], //deprecated
    // verifyUpdateKYCV3: ['bearer', 'verifyAuth', 'verifyDevice'], //deprecated
    verifyUpdateKYCV4: ["bearer", "verifyAuth", "verifyDevice"],
    getDocumentList: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportDocuments: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getFullKYC: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    approveKYC: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    refuseKYC: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    resetStatusKYC: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    getBalance: ["bearer", "verifyAuth", "verifyDevice"],
    getRecentTopUp: ["bearer", "verifyAuth", "verifyDevice"],
    getContactUs: ["bearer", "verifyAuth", "verifyDevice"],
    updateLocation: [
      "bearer",
      "verifyAuth",
      "verifyDevice",
      "verifyPin",
      "roleClient",
    ],
    createNewPin: [
      "bearerTemp",
      "verifyAuth",
      "verifyUnauthorizedDevice",
      "decryptPassword",
    ],

    requestForgotPwd: ["basic", "verifyCaptcha"],

    confirmForgotPassword: ["bearerResetPwd", "decryptPassword"],
    searchUser: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],

    checkTokenForgotPwd: ["bearerResetPwd"],
    updateFavouriteCorporate: ["bearer", "verifyAuth", "verifyDevice"],
    queryUserBankLinkage: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    queryBankInfo: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    userGetBankInfo: ["bearer", "verifyAuth", "verifyDevice"],
    userGetCorporateList: ["bearer", "verifyAuth", "verifyDevice"],
    userGetDepartment: ["bearer", "verifyAuth", "verifyDevice"],
    userGetEmployeeInfo: ["bearer", "verifyAuth", "verifyDevice"],
    userGetEmployeeInfoV2: ["bearer", "verifyAuth", "verifyDevice"],
    userGetEmployeeInfoV3: ["bearer", "verifyAuth", "verifyDevice"],
    verifyUserAccount: true,
    getPartiesList: ["bearer", "verifyAuth", "verifyDevice"],
    checkUserInOtherParty: ["bearer", "verifyAuth", "verifyDevice"],

    getLoanProducts: ["bearer", "verifyAuth", "verifyDevice"],
    getLoanProductDetail: ["bearer", "verifyAuth", "verifyDevice"],
    loanCalculator: ["bearer", "verifyAuth", "verifyDevice"],
    getApplicationStatus: ["bearer", "verifyAuth", "verifyDevice"],
    getLoanHistory: ["bearer", "verifyAuth", "verifyDevice"],
    getLoanRepaymentSchedule: ["bearer", "verifyAuth", "verifyDevice"],
    getLoanActiveByProduct: ["bearer", "verifyAuth", "verifyDevice"],
    userCheckApplication: ["bearer", "verifyAuth", "verifyDevice"],
    userGetDivision: ["bearer", "verifyAuth", "verifyDevice"],
    userGetLoanPurpose: ["bearer", "verifyAuth", "verifyDevice"],

    getCustomBucket: ["bearer", "verifyAuth", "verifyDevice"],
    userGetTownship: ["bearer", "verifyAuth", "verifyDevice"],
    checkMpin: [
      "bearer",
      "decryptPassword",
      "verifyAuth",
      "verifyDevice",
      "blacklist",
    ],
    validatePassword: [
      "bearer",
      "decryptPassword",
      "verifyAuth",
      "verifyDevice",
      "blacklist",
    ],
    forceValidatePassword: [
      "bearerTemp",
      "verifyUnauthorizedDevice",
      "blacklist",
    ],
    validateUniqueKYC: ["bearerTemp", "verifyUnauthorizedDevice", "blacklist"],
    customerValidateUniqueKYC: ["bearer", "verifyAuth", "verifyDevice"],
    agentValidateUniqueKYC: ["bearerAgentGeneral"],
    newUserValidatePassword: [
      "bearerTemp",
      "verifyUnauthorizedDevice",
      "blacklist",
    ],
    auth: ["bearer", "verifyAuth", "verifyDevice"],
  },

  BillerController: {
    createBiller: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findBillers: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateBiller: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activateBiller: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockBiller: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteBiller: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listTypeBiller: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findBillerByType: ["bearer", "verifyAuth", "verifyDevice"],
    listAllBiller: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    checkPocketOfBiller: ["bearer", "verifyAuth", "verifyDevice"],
    getListBiller: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    fnUpdateAdvanceConfig: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  BillerFormController: {
    createBillerForm: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    detailsBillerForm: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateBillerForm: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    setStatusBillerForm: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteBillerForm: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    searchBillerForm: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listAllBillerForm: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getListPackages: ["bearer", "verifyAuth"],
    getListPackagesSimulator: true,
    getParamsBillerFormSimulator: true,
    // app mobile
    getParams: ["bearer", "verifyAuth", "verifyDevice"],
    //
    adminGetBFCorp: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },
  BillerCategoryController: {
    createBillerCategory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    detailsBillerCategory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateBillerCategory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    setStatusBillerCategory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteBillerCategory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    // app mobile
    getBillerCategories: ["bearer", "verifyAuth"],
    searchBillerCategory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getBillerChannels: ["bearer", "verifyAuth"],
  },

  IconController: {
    searchIcon: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createIcon: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ], // 'verifyDeviceForAdmin', 'roleOfficer'
    detailsIcon: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateIcon: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    setStatusIcon: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteIcon: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listAllIcon: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  HomeIconController: {
    searchHomeIcon: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createHomeIcon: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    detailsHomeIcon: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateHomeIcon: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    setStatusHomeIcon: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteHomeIcon: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    // app mobile
    getHomeIcons: ["bearer", "verifyAuth"],
    getVersion: ["basic"],
  },

  CurrencyController: {
    createCurrency: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateCurrency: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findCurrencies: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteCurrency: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activeCurrency: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockCurrency: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listCurrency: ["bearer"],
    addCurrencyDefault: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listDefault: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getListCurrencyActive: ["bearer"],
    listCurrencyActive: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  FeeController: {
    createFee: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateFee: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findFees: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activateFee: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockFee: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteFee: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  DiscountController: {
    createDiscount: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateDiscount: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findDiscount: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activateDiscount: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockDiscount: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteDiscount: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  DistributionController: {
    loadCreateDistribution: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createDistribution: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listDistribution: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    editDistribution: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getInfoDistribution: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activateDistribution: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockDistribution: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    removeDistribution: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  AccountController: {
    createCOAAccount: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findCOAAccounts: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateCOAAccount: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteCOAAccount: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findAccounts: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  TransDefinitionController: {
    createDefinition: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findDefinitions: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateDefinition: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteDefinition: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  TransactionController: {
    userFindTransactions: ["bearer", "verifyAuth", "verifyDevice"],
    detailTransaction: ["bearer", "verifyAuth", "verifyDevice"],
    detailTransactionV2: ["bearer", "verifyAuth", "verifyDevice"],
    renewCashcode: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    earningAgent: ["bearerAgentGeneral"],
    totalEarningAgentV3: ["bearerAgentGeneral"],
    adminRequestTransaction: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    requestService: ["basic", "verifyUnauthorizedDevice", "decryptPassword"],
    requestTransaction: [
      "bearer",
      "checkOffer",
      "decryptPassword",
      "verifyAuth",
      "verifyDevice",
      "blacklist",
    ], //,
    confirmTransaction: ["bearer", "verifyAuth", "verifyDevice", "blacklist"],
    verifyTransaction: [
      "bearer",
      "decryptPassword",
      "verifyAuth",
      "verifyDevice",
      "blacklist",
    ],
    simulateTransaction: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    getParamsForSimulator: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],

    enquiryTransaction: ["bearerRedeemer"],
    reverseATMCashcode: ["bearerRedeemer"],
    reverseTransaction: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    reverseAnyTransaction: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getListRevenueShop: ["bearerMerchantGeneral", "roleClient"],
    findRevenueShopByTime: ["bearerMerchantGeneral", "roleClient"],
    getListRevenue: ["bearerMerchantGeneral", "roleClient"],
    findRevenueByTime: ["bearerMerchantGeneral", "roleClient"],
    transHistoryMerchant: ["bearerMerchantGeneral", "roleClient"],
    transHistoryShop: ["bearerMerchantGeneral", "roleClient"],
    detailTransactionMerchant: ["bearerMerchantGeneral", "roleClient"],
    detailTransactionShop: ["bearerMerchantGeneral", "roleClient"],

    findTransBillerToAggregator: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportTransBillerToAggregator: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findTransAggregatorToBank: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportTransAggregatorToBank: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    operatorFindAdjustmentTxn: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    checkTransaction: ["bearer", "checkOffer", "verifyAuth", "verifyDevice"],
    calculateAmountByVoucher: [
      "bearer",
      "checkOffer",
      "verifyAuth",
      "verifyDevice",
    ],
    customerGetHistoryMerchant: ["bearer", "verifyAuth", "verifyDevice"],
    customerGetDetailTransMerchant: ["bearer", "verifyAuth", "verifyDevice"],
  },
  TransactionTrailController: {},

  JournalEntryController: {
    findJournalEntries: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportJournalEntry: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  "Core/ImageController": {
    uploadImage: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    angUploadImage: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    uploadMultipleFile: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    getPresignedCredentials: ["basic"],
    uploadImageWithRestrictAccess: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    previewLink: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    uploadFile: ["basic"],
    getNewURLUploadFile: ["basic"],
  },

  RequestController: {
    customerRequestTransfer: ["bearerCustomer"],
    customerConfirmRequestTransfer: ["bearerCustomer"],

    merchantRequestPayment: ["bearerMerchantGeneral", "blacklist"],
    merchantConfirmRequestPayment: [
      "bearerMerchantGeneral",
      "roleClient",
      "blacklist",
    ],

    findRequests: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    userFindRequest: ["bearer", "verifyAuth", "verifyDevice"],
    cancelRequest: ["bearer", "verifyAuth", "verifyDevice"],
    checkPhone: ["bearer", "verifyAuth", "verifyDevice"],
    requestCashOut: ["bearerAgentGeneral"],
    confirmRequestCashOut: ["bearerAgentGeneral"],
    checkRequestTransaction: ["bearer", "verifyAuth", "verifyDevice"],
    mappingDataTransaction: ["bearer", "verifyAuth", "verifyDevice"],
  },

  "Core/NotificationController": {
    createNotification: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findNotifications: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateNotification: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteNotification: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    pushNotification: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportNotification: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    createNtfTemplate: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findNtfTemplates: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateNtfTemplate: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteNtfTemplate: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getNtfForWorkflow: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    reSendNotification: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  OTPController: {
    renewOTP: ["bearer", "verifyAuth", "verifyDevice"],
  },

  "Core/CaptchaController": {
    getCaptcha: ["basic"],
  },

  QRCodeController: {
    createPaymentCode: ["bearer", "verifyAuth"], //use for merchant
    getBillInfo: ["bearer", "verifyAuth", "verifyDevice"],
    readQRCode: true,
    getInfo: ["bearer", "verifyAuth", "verifyDevice"],
    getInfoV2: ["bearer", "verifyAuth", "verifyDevice"],
    generateQR: ["bearer", "verifyAuth", "verifyDevice"],
    checkQrByMerchant: ["bearerMerchant", "checkOffer", "roleClient"],
    checkQrByCustomer: ["bearerCustomer"],
    checkQrByPhone: ["bearerCustomer"],
  },

  OfferRoleController: {
    createOfferRole: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findOfferRoles: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    deleteOfferRole: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listOfferRole: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
  },

  OfferFactoryController: {
    createOffer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getDistribution: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getListTempNotification: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getOfferFactory: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    listOfferFactory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateOffer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteOffer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findServicesByOffer: ["bearer", "verifyAuth", "verifyDevice"],
    listingOffers: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getOfferDetail: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activateOffer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockOffer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    distributionOptions: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    offerServices: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    offerCurrency: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    offerFees: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    offerTaxs: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    getListOfferFactoryByRoleIsOfficer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    offerDiscounts: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    getEmployeeOffer: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
  },

  "Core/ConfigController": {
    createConfig: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateConfig: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findConfigs: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findConfig: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getConfigHaveBankAccount: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    getlinkTemplate: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    findNric: ["bearer", "verifyAuth", "verifyDevice"],
    findConfigKyc: ["basic"],
    getCfTransAggregator: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    getConfigFirebase: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    findConfigUpload: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    getConfigPasswordOfficer: ["basicOfficer"],
    getConfigByCode: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    getConfigIdentifyBank: ["bearer", "verifyAuth", "verifyDevice"],
    findConfigTags: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    getBanksListCIBT: ["bearer", "verifyAuth", "verifyDevice"],
    getBankBranchesListCIBT: ["bearer", "verifyAuth", "verifyDevice"],
    getBanksList: ["bearer", "verifyAuth", "verifyDevice"],
    getBankBranchesList: ["bearer", "verifyAuth", "verifyDevice"],
    getAppParameterConfig: ["basic"],
    exportConfig: ["basicOfficer", "internal"],
    importConfig: ["basicOfficer", "internal"],
  },

  PermissionController: {
    createPermission: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findPermissions: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getRolePermissionIdList: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    updatePermission: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deletePermission: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    clientFindPermissions: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findAllPermissions: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  "Core/MenuController": {
    createMenu: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findMenus: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateMenu: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteMenu: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    clientFindMenus: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listMenus: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateMenuView: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activeOrInactiveMenu: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },
  BruteForceController: {
    findBruteForce: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createBruteForce: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateBruteForce: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteBruteForce: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },
  UserRoleController: {
    createUserRole: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findUserRoles: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    updateUserRole: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteUserRole: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    clientFindUserRoles: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    findOwnUserRole: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    adminFindUserRoles: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  "Core/TaskController": {
    "*": ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin", "roleOfficer"],
  },
  BankController: {
    createBank: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listBank: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listBanks: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    addBankDefault: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listDefault: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateStatusBank: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateBank: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listAllBank: ["bearer", "verifyAuth", "verifyDevice"],
    decryptBankAccount: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },
  BankAccountController: {
    findBankAccount: ["bearer", "verifyAuth", "verifyDevice"],
    deleteBankAccount: ["bearerCustomer", "verifyAuth", "verifyDevice"],
    removeBankAccount: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  ProcessDataController: {
    processQRCode: [
      "internal",
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    generateQRImage: [
      "internal",
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    nricUpdating: [
      "internal",
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
  },

  RPSummaryController: {
    initRPSummary: [
      "internal",
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  ReportController: {
    reportAllTransaction: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportReportAllTransaction: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findTxnPaymentGateway: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportTxnPaymentGateway: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getInformTransPaymentGateway: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findGlDetailPMG: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    expGlDetailPMG: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    agentDailyTxnReport: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportAgentDailyTxnReport: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    merchantDailyTxnReport: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportMerchantDailyTxnReport: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    customerBalanceReport: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportCustomerBalanceReport: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    reportTransactionStatement: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportTransactionStatement: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    reportOnboarding: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportOnboardingReport: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getUrlDashboardSurvey: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },
  CountryController: {
    importCountry: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listCountry: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    listCountryBySelect: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    findCountry: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createCountry: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateCountry: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteCountry: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    clientGetCountry: ["bearer"],
  },

  AcquirerController: {
    listAcquirer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createAcquirer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateAcquirer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockAcquirer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activeAcquirer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteAcquirer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  ProvinceController: {
    listProvince: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    getProvince: ["bearer"],

    findProvince: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createProvince: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateProvince: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    deleteProvince: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportProvince: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getProvinceByCountry: ["bearer"],
    adminGetProvince: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    adminGetProvinceByCountry: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
  },

  // ADD 16/11/2020 add device management
  "Core/DeviceController": {
    listDevice: ["bearer", "verifyAuth", "verifyDevice"],
    removeDevice: [
      "bearer",
      "verifyAuth",
      "verifyDevice",
      "decryptPassword",
      "authPass",
    ],
    logoutDevice: ["bearer", "verifyAuth", "verifyDevice"],
    listDeviceByUser: ["bearer", "verifyAuth", "verifyDevice"],
    listDeviceAdmin: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    removeDeviceAdmin: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deviceHistory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    viewDevice: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockDevice: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activeDevice: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    logOutDeviceAdmin: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  "Core/NotificationHistoryController": {
    listNotificationAdmin: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    updateViewNotification: ["bearer", "verifyAuth", "verifyDevice"],

    getDetail: ["bearer", "verifyAuth", "verifyDevice"],
    getDetailV2: ["bearer", "verifyAuth", "verifyDevice"],
    getDetailV3: ["bearer", "verifyAuth", "verifyDevice"],

    countNewNotification: ["bearer", "verifyAuth", "verifyDevice"],
    listNotification: ["bearer", "verifyAuth", "verifyDevice"],
    markAllRead: ["bearer", "verifyAuth", "verifyDevice"],
    getNtfDetail: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    sendNotification: ["basicLoyalty"],
    adminGetNtfHistory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },
  PocketTypeController: {
    findPocketType: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
  },

  BranchController: {
    getListBranch: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createBranch: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateBranch: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteBranch: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activeBranch: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockBranch: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findBranch: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    uploadBranch: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listBranch: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
  },
  ReportDataController: {
    getCountListData: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    getCountListDataV2: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    countByGroupService: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    countGlBank: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    countGlSystem: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getOnBoardDataV2: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getCountUser: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getCountUserByStatus: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    countTransactionByStatus: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },
  ReportSummaryController: {
    reportSummary: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
  },
  TownshipController: {
    findTownship: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getTownship: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    getTownshipByProvince: ["bearer"],
    createTownship: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateTownship: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteTownship: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportTownship: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getTownshipByDistrict: ["bearer"],
    adminGetTownshipByDistrict: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
  },
  DistrictController: {
    findDistrict: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getDistrictByProvince: ["bearer"],
    createDistrict: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateDistrict: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteDistrict: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getAllDistrict: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    adminGetDistrictByProvince: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
  },
  CashCodeController: {
    checkCashCode: ["bearerAgent"],
    requestCashCodeMobile: ["bearerAgent"],

    requestCashCodeNRIC_V3: ["bearerAgent"],
    cancelCashCode: ["bearer", "verifyAuth", "verifyDevice"],
    checkCodeNricToNric: ["bearerAgent"],

    getCashcodeDetail: ["bearerRedeemer"],

    getCashcodeReport: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findCashcodesNotBeReversed: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findMultiTimesReversedCashcodes: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    releaseLockedCashcode: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    operatorLockCashCode: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    operatorUnlockCashCode: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },
  BiometricController: {
    loginWithBiometric: ["basic"],
    requestBiometric: [
      "bearer",
      "verifyAuth",
      "verifyDevice",
      "decryptPassword",
      "authPass",
    ],
    changeStatus: [
      "bearer",
      "verifyAuth",
      "verifyDevice",
      "decryptPassword",
      "authPass",
    ],
    anonymousRegisterBio: ["bearerTemp", "verifyAuth", "verifyDevice"],
  },
  TransFieldController: {
    createTransField: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },
  TransValidationController: {
    createTransVal: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },
  LocationController: {
    getVersion: ["bearer"],
    getLocation: ["bearer"],
    findLocation: ["bearer"],
  },

  TaskQueueController: {
    listTaskQueue: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listDetail: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportDetailTaskQueue: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateStatus: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  CashTaskController: {
    findCashTasks: ["bearer", "verifyAuth", "verifyDevice"],
  },

  ActivityController: {
    findActivity: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportActivity: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    detailActivity: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  TransHistoryController: {
    getTransactionGroupService: ["bearer", "verifyAuth", "verifyDevice"],

    transHistory: ["bearer", "verifyAuth", "verifyDevice"],

    getRevenue: ["bearerMerchantGeneral"],

    getSummaryEmoney: ["bearer", "verifyAuth", "verifyDevice"],
    getEmoneyActivity: ["bearer", "verifyAuth", "verifyDevice"],
    //for admin
    listTransactionForAdmin: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    detailTransactionForAdmin: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getHistoryTransactionAdmin: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findTransByTransRefId: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    findTxnoprtCashOut: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findTxnoprtCashIn: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    inquiryTransaction: ["private"],
    export360CollectionList: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getListTrans: ["bearer", "verifyAuth", "verifyDevice"],
  },
  ReportDay: {
    reportCustomer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportReportCustomer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },
  ReportOnboardCustomer: {
    onboardCustomer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportOnboardCustomer: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },
  ReportTransactionController: {
    reportTransaction: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportReport: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  ReportGLController: {
    reportGl: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportReportGl: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    profitLossDetail: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportProfitLossDetail: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  ReportBankAccountController: {
    reportBankAccount: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportReportBankAccount: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  "Core/SMSController": {
    reportSMS: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    resendSMS: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportReportSMS: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    detailSMS: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    historyResendSMS: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    historyViewSMS: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  UserDocumentController: {
    findUserDocumentLocations: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getInfoUser: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    approvedLocation: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    refusedLocation: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    complainceGetListDocument: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    opsGetListDocument: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  CashInController: {
    findCashIn: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportCashIn: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findTxnOprtCashInToCorporate: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getServiceOperatorCashInToCorporate: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
  },
  SettlementController: {
    findSettlement: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportSettlement: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  ThirdPartyChannelController: {
    getPaymentCode: ["bearerOrApiKey", "restrictApi", "restrictIp"],
    requestQRPayment: ["bearerOrApiKey", "restrictApi", "restrictIp"],
    refundPayment: ["bearerOrApiKey", "restrictApi", "restrictIp"],
    requestPushPayment: ["bearerOrApiKey", "restrictApi", "restrictIp"],
    merchantScanSubsQR: ["bearerOrApiKey", "restrictApi", "restrictIp"],
    confirmTransaction: ["bearerAgent"],
    enquiryTransaction: ["bearerAgent"],
    enquiryQR: ["bearerAgent"],
    enquiryTransaction: ["bearerOrApiKey", "restrictApi", "restrictIp"],
    confirmTransaction: ["bearerOrApiKey", "restrictApi", "restrictIp"],
    requestHostedForm: ["bearerOrApiKey", "restrictApi", "restrictIp"],
    requestExecuteHostedForm: ["bearerOrApiKey", "restrictApi", "restrictIp"],
    confirmExecuteHostedForm: ["bearerOrApiKey", "restrictApi", "restrictIp"],
    verifyExecuteHostedForm: ["bearerOrApiKey", "restrictApi", "restrictIp"],
    getInfoMerchant: ["bearerOrApiKey", "restrictApi", "restrictIp"],
  },
  HostedFormController: {
    checkPhone: ["bearerOrApiKey"],
    getRequest: ["bearerOrApiKey"],
  },
  CronjobController: {
    checkCronJob: ["internal"],
    removeTokenExpired: [
      "internal",
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    refreshConfigs: [
      "internal",
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    correctFailedChecksums: [
      "internal",
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    resetAgentEndOfDay: [
      "internal",
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    resetMerchantEndOfDay: [
      "internal",
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    resetCustomerEndOfDay: [
      "internal",
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    updateBankAccountExpired: [
      "internal",
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    reverseExpiredCashCode: [
      "internal",
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    checkMissedExpiredCashCode: [
      "internal",
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],

    startImportFile: [
      "internal",
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    checkMissedImportFile: [
      "internal",
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
  },
  // Language
  LanguageController: {
    getListLanguage: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
  },
  TransactionDesignVersion: {
    findTransactionDesign: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createVersion: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findVersion: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateVersion: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activeVersion: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteVersion: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },
  TransactionDesignHistory: {
    findHistory: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    pushBackVersion: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
  },

  ShopController: {
    createShop: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateShop: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findShops: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activateShop: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockShop: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteShop: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getListShop: ["bearerMerchant"],
    getListAccessShop: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  // Dev02 add 25/06/2020
  AggregatorController: {
    findAggregator: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createAggregator: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateAggregator: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteAggregator: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activeAggregator: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockAggregator: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportAggregator: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    ownerAggregatorBiller: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    referrerAggregatorBiller: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    searchAggregator: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    aggregatorBillerBalance: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],

    fnUpdateAdvanceConfig: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },
  "Core/ClientRoleController": {
    getRoleForUser: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  OpenApiMerchantController: {
    login: ["basicMerchantPortal", "authWithIdOrgin"],
    verifyLogin: [
      "basicMerchantPortal",
      "verifyDeviceForMcPortal",
      "verifyAccount",
    ],
    logout: ["bearerMerchantPortal", "verifyAuth", "verifyDeviceForMcPortal"],
    merchantBalance: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    merchantSaleReport: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    shopSaleReport: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    topSellingSubmerchant: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    transactionByService: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    findTransactions: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
      "checkOwnerSubMcByToken",
    ],
    detailTransaction: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    findShops: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    shopDetail: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
      "checkOwnerSubMcByToken",
    ],
    createShop: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
      "checkOwnerSubMcByToken",
    ],
    updateShop: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
      "checkOwnerSubMcByToken",
    ],
    lockShop: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
      "checkOwnerSubMcByToken",
    ],
    activeShop: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
      "checkOwnerSubMcByToken",
    ],
    findSubmerchants: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    findSubmerchantList: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
      "checkOwnerSubMcByToken",
    ],
    submerchantDetail: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    lockSubmerchant: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
      "checkOwnerSubMcByToken",
    ],
    activeSubmerchant: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
      "checkOwnerSubMcByToken",
    ],
    createSubmerchant: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    updateSubMerchant: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
      "checkOwnerSubMcByToken",
    ],
    uploadImage: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    findConfig: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    findServiceList: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    findShopList: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    shopList: ["bearerMerchantPortal", "verifyAuth", "verifyDeviceForMcPortal"],
    getPoint: ["bearerMerchantPortal", "verifyAuth", "verifyDeviceForMcPortal"],
    earnPointHistory: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    settlementPointHistory: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    settlementPoint: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
      "verifyPin",
    ],
    findApiKeys: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    onlineMerchantApis: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    createApiKey: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    detailApiKey: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    updateApiKey: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    revokeApiKey: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    enableApiKey: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    deviceList: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
      "checkOwnerSubMcByToken",
    ],
    removeDevice: ["bearerMerchantPortal", "verifyAuth"],
    createDevice: [
      "bearerMerchantPortal",
      "verifyAuth",
      "checkOwnerSubMcByToken",
    ],
    changePassword: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
    findChannels: [
      "bearerMerchantPortal",
      "verifyAuth",
      "verifyDeviceForMcPortal",
    ],
  },

  CorporateChannelController: {
    login: ["basicCorporate", "organizationAuth"],
    listCorporate: ["basicCorporate"],
    detailCorporate: ["basicCorporate"],
    confirmTransaction: ["bearerCoporate"],
    requestTransaction: ["bearerCoporate"],
    verifyTransaction: ["bearerCoporate"],
    checkPhone: ["bearerCoporate"],
    transHistory: ["bearerCoporate"],
    findBankAccount: ["bearerCoporate"],
    profile: ["bearerCoporate"],
    listCashCode: ["bearerCoporate"],
    exportCashCode: ["bearerCoporate"],
    getCashCollectionList: ["bearerCoporate"],
    exportCashCollectionList: ["bearerCoporate"],
    inquiryAccountBalance: ["bearerCoporate"],
    checkBankAccount: ["bearerCoporate"],
    calculateFee: ["bearerCoporate"],
    checkExistedCustomerByPhone: ["bearerCoporate"],
    getReportTransToCorporate: ["bearerCoporate"],
  },
  PaymentGateWayController: {
    pgwCallback: true,
    inquiryTransForMPU: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    voidTransForMPU: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    reverseTxnPaymentGateway: true,

    phCallback: true,
    inquiryTransForMPU: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    voidTransForMPU: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    reverseTxnPaymentGateway: true,
  },
  // Dev02 add 20/01/2021
  GLSettlementController: {
    getServiceForGLSettlement: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findTransGLSettlement: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportTransGLSettlement: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ], //roleOfficer
    getAccountInform: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },
  DataSourceController: {
    listSource: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },
  // Dev02 add 02/02/2021
  RPReportController: {
    adminGetReport: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    retryGetReport: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findCBMReport: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  AccountConfigController: {
    getConfig: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  WFRequestController: {
    createWFRequest: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    verifyWFRequest: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    processRequest: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    processVerification: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    resendOTP: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    getListTask: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    detailTask: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getMyRequest: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    adminGetRequest: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    adminGetOverviewRequest: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    adminGetRequestSummary: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    detailRequest: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    adminFindBankLinkageRequest: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    createWFRequestMultiple: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    uploadFile: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    detailBatchRevesal: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    detailBatchLockSubscriber: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    detailBatchDisableSecretCode: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    detailOperatorCashInByBatch: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    detailOperatorCashOutByBatch: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    detailBatchCloseAgent: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
    detailBatchAdjustment: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
    ],
  },

  WFFlowController: {
    getFlow: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
      "verifyAuth",
    ],
    detailFlow: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
      "verifyAuth",
    ],
    getMyFlow: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "verifyAuth",
    ],
    userGetDetailFlow: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "verifyAuth",
    ],
    enquiryAPI: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "verifyAuth",
    ],
    createFlow: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
      "verifyAuth",
    ],
    updateFlow: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
      "verifyAuth",
    ],
    deleteFlow: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
      "verifyAuth",
    ],
    lockFlow: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
      "verifyAuth",
    ],
    activeFlow: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
      "verifyAuth",
    ],
  },

  WFFlowConfigController: {
    getFlowConfig: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
      "verifyAuth",
    ],
    createOrUpdateFlowConfig: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
      "verifyAuth",
    ],
  },

  BeneficiaryController: {
    listBeneficiary: ["bearer", "verifyAuth", "verifyDevice"],
    removeBeneficiary: ["bearer", "verifyAuth", "verifyDevice"],
    sortBeneficiary: ["bearer", "verifyAuth", "verifyDevice"],
    setFavouriteNameBeneficiary: ["bearer", "verifyAuth", "verifyDevice"],
    createBeneficiary: ["bearer", "verifyAuth", "verifyDevice"],
    updateBeneficiary: ["bearer", "verifyAuth", "verifyDevice"],
  },

  VersionController: {
    findVersions: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    versionHistory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  ClientMenuController: {
    findClientMenu: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createClientMenu: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateClientMenu: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    adminGetAllClientMenu: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteClientMenu: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activeClientMenu: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    inactiveClientMenu: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  "batchmng/RunnerController": {
    createRunner: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateRunner: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createBatch: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateBatch: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createJob: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateJob: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findRunners: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findRunnerHistory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    retryRunner: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    retryJob: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    retryBatch: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    runnerHistoryDetail: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activeRunner: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    inactiveRunner: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  "batchmng/JobController": {
    findJobs: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getAllJobs: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findJobHistory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activeJob: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    inactiveJob: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  "batchmng/BatchJobController": {
    findBatchJobs: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getAllBatchJobs: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    detailBatchJobs: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findBatchHistory: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    batchHistoryDetail: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activeBatchJob: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    inactiveBatchJob: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  CorpProductController: {
    getCorpProd: ["bearer", "verifyAuth", "verifyDevice"],
    getCollectionForm: ["bearer", "verifyAuth", "verifyDevice"],
    getFavouriteCorporate: ["bearer", "verifyAuth", "verifyDevice"],
  },

  BlacklistController: {
    listBlacklist: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    addBlacklist: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateBlacklist: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteBlacklist: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  SecurityQuestionController: {
    findSecurityQuestion: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createSecurityQuestion: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateSecurityQuestion: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activateSecurityQuestion: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    inactivateSecurityQuestion: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteSecurityQuestion: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    saveAdvanceSecurityQuestion: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  RequestDeviceController: {
    authorizedDeviceResponse: [
      "bearer",
      "verifyAuth",
      "verifyDevice",
      "decryptPassword",
      "authPass",
    ],
  },

  PageManagementController: {
    getAllPages: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    create: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    update: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
    delete: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
  },

  DataSetController: {
    findDataset: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createDataset: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateDataset: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteDataset: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findRecords: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createRecords: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateRecords: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteRecords: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    detailDataset: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getDatasetRecords: ["bearerOfficer", "verifyAuth", "verifyDeviceForAdmin"],
  },

  TaxController: {
    createTax: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateTax: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    findTaxs: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activateTax: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    lockTax: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteTax: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },
  ConsentController: {
    getListConsent: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getListTypeCurency: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    // apiTest: []
  },
  EmailVerificationController: {
    requestVerifyEmail: ["bearer", "verifyAuth", "verifyDevice"],
    newUseRequestVerifyEmail: ["bearerTemp"],
    verifyEmail: ["bearerVerifyEmail"],
    newUserVerifyEmail: ["bearerNewUserVerifyEmail"],
  },
  FraudManagementController: {
    findFrauds: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getTransactions: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateStatusFraud: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    exportListFrauds: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  GlobalConfigController: {
    getListGlbConfig: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createGlbConfig: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateGlbConfig: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activateGlbConfig: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    getDetailGlbConfig: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteGlbConfig: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },
  ErrorMessage: {
    refreshCache: true,
  },
  ErrorMessageController: {
    getListErrorMessage: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createErrorMessage: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateErrorMessage: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deleteErrorMessage: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  CustomFunctionController: {
    testFunction: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    listFunctions: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    createFunction: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    updateFunction: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    activateFunction: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
    deactivateFunction: [
      "bearerOfficer",
      "verifyAuth",
      "verifyDeviceForAdmin",
      "roleOfficer",
    ],
  },

  "CBS/SavingsController": {
    getInterestRate: ["bearer", "verifyAuth", "verifyDevice"],
    detailDepositAccount: ["bearer", "verifyAuth", "verifyDevice"],
    getAccountOfCustomer: ["bearer", "verifyAuth", "verifyDevice"],
    estimateInterestRate: ["bearer", "verifyAuth", "verifyDevice"],
    getListSavingAccounts: ["bearerOfficer", "roleOfficer"],
    exportListSavingAccounts: ["bearerOfficer", "roleOfficer"],
  },

  "CBS/LoanController": {
    getLoanProducts: ["bearer", "verifyAuth", "verifyDevice"],
    getLoanProductDetail: ["bearer", "verifyAuth", "verifyDevice"],
    loanCalculator: ["bearer", "verifyAuth", "verifyDevice"],
    getApplicationStatus: ["bearer", "verifyAuth", "verifyDevice"],
    getLoanHistory: ["bearer", "verifyAuth", "verifyDevice"],
    getLoanRepaymentSchedule: ["bearer", "verifyAuth", "verifyDevice"],
    getLoanActiveByProduct: ["bearer", "verifyAuth", "verifyDevice"],
    userCheckApplication: ["bearer", "verifyAuth", "verifyDevice"],
    userGetDivision: ["bearer", "verifyAuth", "verifyDevice"],
    userGetLoanPurpose: ["bearer", "verifyAuth", "verifyDevice"],
    userGetDistrict: ["bearer", "verifyAuth", "verifyDevice"],
    userGetProvince: ["bearer", "verifyAuth", "verifyDevice"],
    userGetWorkingDay: ["bearer", "verifyAuth", "verifyDevice"],
  },
};
