/**
 * Route Mappings
 * (sails.config.routes)
 *
 * Your routes map URLs to views and controllers.
 *
 * If Sails receives a URL that doesn't match any of the routes below,
 * it will check for matching files (images, scripts, stylesheets, etc.)
 * in your assets directory.  e.g. `http://localhost:1337/images/foo.jpg`
 * might match an image file: `/assets/images/foo.jpg`
 *
 * Finally, if those don't match either, the default 404 handler is triggered.
 * See `api/responses/notFound.js` to adjust your app's 404 logic.
 *
 * Note: Sails doesn't ACTUALLY serve stuff from `assets`-- the default Gruntfile in Sails copies
 * flat files from `assets` to `.tmp/public`.  This allows you to do things like compile LESS or
 * CoffeeScript for the front-end.
 *
 * For more information on configuring custom routes, check out:
 * http://sailsjs.org/#!/documentation/concepts/Routes/RouteTargetSyntax.html
 */

module.exports.routes = {
  /***************************************************************************
   *                                                                          *
   * Make the view located at `views/homepage.ejs` (or `views/homepage.jade`, *
   * etc. depending on your default view engine) your home page.              *
   *                                                                          *
   * (Alternatively, remove this and add an `index.html` file in your         *
   * `assets` directory)                                                      *
   *                                                                          *
   ***************************************************************************/
  "/testservice": (req, res) => {
    return res.json("running");
  },

  "/": (req, res) => {
    return res.ok({
      version: "1.0.0",
      env: process.env.NODE_ENV,
      clientId: req.headers["x-forwarded-for"]
        ? req.headers["x-forwarded-for"]
        : req.ip || req.connection.remoteAddress,
      changeLog: {
        "1.0.0": ["init project"],
      },
    });
  },

  /***************************************************************************
   *                                                                          *
   * Custom routes here...                                                    *
   *                                                                          *
   * If a request to a URL doesn't match any of the custom routes above, it   *
   * is matched against Sails route blueprints. See `config/blueprints.js`    *
   * for configuration options and examples.                                  *
   *                                                                          *
   ***************************************************************************/

  "POST /openapi/paymenthub/callback": {
    controller: "PaymentGateWayController",
    action: "phCallback",
  },

  "POST /openapi/paymenthub/check_user_account": {
    controller: "UserController",
    action: "verifyUserAccount",
  },

  "POST /batch/process/processQRCode": "ProcessDataController.processQRCode",
  "POST /batch/process/generateQRImage":
    "ProcessDataController.generateQRImage",
  "POST /batch/process/nricUpdating": "ProcessDataController.nricUpdating",

  "POST /admin/merchant/getTransactionSummary":
    "MerchantController.getTransactionSummary",

  "POST /admin/merchant/createMerchant": {
    controller: "MerchantController",
    action: "createMerchant",
    record: true,
  },
  "POST /admin/merchant/updateMerchant": {
    controller: "MerchantController",
    action: "updateMerchant",
    record: true,
  },

  "POST /admin/merchant/apiSetupMerchant": {
    controller: "MerchantController",
    action: "apiSetupMerchant",
    record: true,
  },

  "POST /admin/merchant/findMerchants": {
    controller: "MerchantController",
    action: "findMerchants",
  },

  "POST /admin/merchant/detailMerchant": {
    controller: "MerchantController",
    action: "detailMerchant",
    record: true,
  },

  "POST /admin/merchant/merchantPockets": {
    controller: "MerchantController",
    action: "merchantPockets",
  },

  "POST /admin/merchant/listPocketsByUser": {
    controller: "MerchantController",
    action: "listPocketsByUser",
  },

  "POST /admin/merchant/listDeviceByUser": {
    controller: "MerchantController",
    action: "listDeviceByUser",
  },

  "POST /admin/merchant/listBankAccountsByUser": {
    controller: "MerchantController",
    action: "listBankAccountsByUser",
  },

  "POST /admin/merchant/activateMerchant": {
    controller: "MerchantController",
    action: "activateMerchant",
    record: true,
  },

  "POST /admin/merchant/lockMerchant": {
    controller: "MerchantController",
    action: "lockMerchant",
    record: true,
  },
  "POST /admin/merchant/resetPassword": {
    controller: "MerchantController",
    action: "resetPassword",
    record: true,
    encrypt: true,
    attribute: ["password"],
  },

  "POST /admin/merchant/releasedState": {
    controller: "MerchantController",
    action: "releasedState",
    record: true,
  },
  "POST /admin/merchant/getMerchantFee": {
    controller: "MerchantController",
    action: "getMerchantFee",
    record: true,
  },
  "POST /admin/merchant/updateMerchantFee": {
    controller: "MerchantController",
    action: "updateMerchantFee",
    record: true,
  },

  // // for all app

  "POST /admin/merchant/upload": {
    controller: "MerchantController",
    action: "uploadMerchant",
    record: true,
  },
  "POST /admin/merchant/exportMerchants": {
    controller: "MerchantController",
    action: "exportMerchants",
    record: true,
  },
  "POST /admin/merchant/searchMerchant": {
    controller: "MerchantController",
    action: "searchMerchant",
  },

  "POST /admin/merchant/createSubMerchant": {
    controller: "MerchantController",
    action: "createSubMerchant",
    record: true,
  },
  "POST /admin/merchant/updateSubMerchant": {
    controller: "MerchantController",
    action: "updateSubMerchant",
    record: true,
  },
  "POST /admin/merchant/findSubMerchants": {
    controller: "MerchantController",
    action: "findSubMerchants",
  },

  "POST /admin/merchant/activateSubMerchant": {
    controller: "MerchantController",
    action: "activateSubMerchant",
    record: true,
  },

  "POST /admin/merchant/lockSubMerchant": {
    controller: "MerchantController",
    action: "lockSubMerchant",
    record: true,
  },
  "POST /admin/merchant/listSubMerchant": {
    controller: "MerchantController",
    action: "listSubMerchant",
  },

  "POST /admin/merchant/updateBankaccountMerchant": {
    controller: "MerchantController",
    action: "updateBankaccountMerchant",
    record: true,
  },

  "POST /admin/merchant/import": {
    controller: "MerchantController",
    action: "importMerchant",
    record: true,
  },
  "POST /admin/merchant/getListImport": {
    controller: "MerchantController",
    action: "getListImport",
  },

  "POST /admin/merchant/getDetailImport": {
    controller: "MerchantController",
    action: "getDetailImport",
  },
  // USE FOR GUI SUBMERCHANT

  "POST /admin/merchant/findSubMerchantsInAdmin": {
    controller: "MerchantController",
    action: "findSubMerchantsInAdmin",
  },

  "POST /admin/merchant/exportSubMerchantsInAdmin": {
    controller: "MerchantController",
    action: "exportSubMerchantsInAdmin",
  },

  "POST /admin/shop/createShop": {
    controller: "ShopController",
    action: "createShop",
    record: true,
  },
  "POST /admin/shop/updateShop": {
    controller: "ShopController",
    action: "updateShop",
    record: true,
  },

  "POST /admin/shop/findShops": {
    controller: "ShopController",
    action: "findShops",
  },

  "POST /admin/shop/activateShop": {
    controller: "ShopController",
    action: "activateShop",
    record: true,
  },
  "POST /admin/shop/lockShop": {
    controller: "ShopController",
    action: "lockShop",
    record: true,
  },

  "POST /admin/shop/deleteShop": {
    controller: "ShopController",
    action: "deleteShop",
    record: true,
  },
  "POST /admin/shop/getListAccessShop": {
    controller: "ShopController",
    action: "getListAccessShop",
  },

  "POST /admin/agent/createAgent": {
    controller: "AgentController",
    action: "createAgent",
    record: true,
  },
  "POST /admin/agent/updateAgent": {
    controller: "AgentController",
    action: "updateAgent",
    record: true,
  },
  "POST /admin/agent/findAgents": {
    controller: "AgentController",
    action: "findAgents",
  },

  "POST /admin/agent/detailAgent": {
    controller: "AgentController",
    action: "detailAgent",
    record: true,
  },

  "POST /admin/agent/agentPockets": {
    controller: "AgentController",
    action: "agentPockets",
  },

  "POST /admin/agent/listDeviceByUser": {
    controller: "AgentController",
    action: "listDeviceByUser",
  },

  "POST /admin/agent/listPocketsByUser": {
    controller: "CustomerController",
    action: "listPocketsByUser",
  },

  "POST /admin/agent/listBankAccountsByUser": {
    controller: "AgentController",
    action: "listBankAccountsByUser",
  },

  "POST /admin/agent/exportAgents": {
    controller: "AgentController",
    action: "exportAgents",
    record: true,
  },
  "POST /admin/agent/activateAgent": {
    controller: "AgentController",
    action: "activateAgent",
    record: true,
  },
  "POST /admin/agent/lockAgent": {
    controller: "AgentController",
    action: "lockAgent",
    record: true,
  },

  "POST /admin/agent/closedAgent": {
    controller: "AgentController",
    action: "closedAgent",
    record: true,
  },

  "POST /admin/agent/getAgentHistory": {
    controller: "AgentController",
    action: "getAgentHistory",
    record: true,
  },

  "POST /admin/agent/updateBankaccountAgent": {
    controller: "AgentController",
    action: "updateBankaccountAgent",
    record: true,
  },
  "POST /admin/agent/activeBankAccount": {
    controller: "AgentController",
    action: "activeBankAccount",
    record: true,
  },

  "POST /admin/agent/createSubAgent": {
    controller: "AgentController",
    action: "createSubAgent",
    record: true,
  },
  "POST /admin/agent/updateSubAgent": {
    controller: "AgentController",
    action: "updateSubAgent",
    record: true,
  },
  "POST /admin/agent/findSubAgents": {
    controller: "AgentController",
    action: "findSubAgents",
  },
  "POST /admin/agent/activateSubAgent": {
    controller: "AgentController",
    action: "activateSubAgent",
    record: true,
  },
  "POST /admin/agent/lockSubAgent": {
    controller: "AgentController",
    action: "lockSubAgent",
    record: true,
  },
  "POST /admin/agent/resetPassword": {
    controller: "AgentController",
    action: "resetPassword",
    record: true,
    encrypt: true,
    attribute: ["password"],
  },
  "POST /admin/agent/releasedState": {
    controller: "AgentController",
    action: "releasedState",
    record: true,
  },
  "POST /admin/agent/getCustActivation": {
    controller: "AgentController",
    action: "getCustActivation",
    record: true,
  },
  "POST /admin/agent/getTransactionSummary": {
    controller: "AgentController",
    action: "getTransactionSummary",
  },
  "POST /api/agent/getListAgent": {
    controller: "AgentController",
    action: "getListAgent",
  },

  "POST /admin/agent/upload": {
    controller: "AgentController",
    action: "uploadAgent",
    record: true,
  },

  "POST /api/agent/listDetailWalet": {
    controller: "AgentController",
    action: "listDetailWalet",
  },

  "POST /admin/agent/import": {
    controller: "AgentController",
    action: "importAgent",
    record: true,
  },
  "POST /admin/agent/getListImport": {
    controller: "AgentController",
    action: "getListImport",
    record: true,
  },

  "POST /admin/agent/getDetailImport": {
    controller: "AgentController",
    action: "getDetailImport",
  },

  "POST /admin/agent/documentsHistoryAgent": {
    controller: "AgentController",
    action: "documentsHistoryAgent",
  },
  "POST /admin/agent/getMasterAgentList": {
    controller: "AgentController",
    action: "getMasterAgentList",
  },

  "POST /admin/agentCategory/create": {
    controller: "AgentCategoryController",
    action: "createAgentCategory",
  },
  "POST /admin/category/findCategories": {
    controller: "AgentCategoryController",
    action: "findCategories",
  },
  "POST /admin/category/getCategoryByClient": {
    controller: "AgentCategoryController",
    action: "getCategoryByClient",
  },

  "POST /admin/merchant/getCategoryByClient": {
    controller: "MerchantCategoryController",
    action: "getCategoryByClient",
  },

  "POST /agent/findPermissions": {
    controller: "AgentRoleController",
    action: "agentFindPermissions",
  },

  "POST /agent/createAgentRole": {
    controller: "AgentRoleController",
    action: "createAgentRole",
    record: true,
  },
  "POST /agent/findAgentRoles": {
    controller: "AgentRoleController",
    action: "findAgentRoles",
  },
  "POST /agent/updateAgentRole": {
    controller: "AgentRoleController",
    action: "updateAgentRole",
    record: true,
  },
  "POST /agent/deleteAgentRole": {
    controller: "AgentRoleController",
    action: "deleteAgentRole",
    record: true,
  },
  "POST /agent/findOwnAgentRole": {
    controller: "AgentRoleController",
    action: "findOwnAgentRole",
  },

  "POST /admin/agent/getTransactionGroupService": {
    controller: "AgentController",
    action: "getTransactionGroupServiceForAgent",
  },
  "POST /admin/agent/getCommission": {
    controller: "AgentController",
    action: "getCommission",
  },

  "POST /admin/agent/getCommissionSummary": {
    controller: "AgentController",
    action: "getCommissionSummary",
  },

  "POST /admin/corporateCustomer/findCorporateCustomer": {
    controller: "CorporateCustomerController",
    action: "findCorporateCustomer",
  },

  "POST /admin/corporateCustomer/exportCorporateCustomers": {
    controller: "CorporateCustomerController",
    action: "exportCorporateCustomers",
  },

  "POST /admin/corporateCustomer/createCorporateCustomer": {
    controller: "CorporateCustomerController",
    action: "createCorporateCustomer",
  },

  "POST /admin/corporateCustomer/updateCorporateCustomer": {
    controller: "CorporateCustomerController",
    action: "updateCorporateCustomer",
  },

  "POST /admin/corporateCustomer/getStateRegion": {
    controller: "CorporateCustomerController",
    action: "getStateRegion",
  },

  "POST /admin/corporateCustomer/getDistrictByState": {
    controller: "CorporateCustomerController",
    action: "getDistrictByState",
  },

  "POST /admin/corporateCustomer/getTownshipByDistrict": {
    controller: "CorporateCustomerController",
    action: "getTownshipByDistrict",
  },

  "POST /admin/corporateCustomer/getVillageByTownship": {
    controller: "CorporateCustomerController",
    action: "getVillageByTownship",
  },

  "POST /admin/customer/findCustomers": {
    controller: "CustomerController",
    action: "findCustomers",
  },

  "POST /admin/customer/detailCustomer": {
    controller: "CustomerController",
    action: "detailCustomer",
    record: true,
  },

  "POST /admin/customer/customerPockets": {
    controller: "CustomerController",
    action: "customerPockets",
  },

  "POST /admin/customer/txnSummaryByTime": {
    controller: "CustomerController",
    action: "txnSummaryByTime",
  },

  "POST /admin/customer/getTxnSummaryByService": {
    controller: "CustomerController",
    action: "getTxnSummaryByService",
  },

  "POST /admin/customer/findCustomer": {
    controller: "CustomerController",
    action: "findCustomer",
  },

  "POST /admin/customer/listDeviceByUser": {
    controller: "CustomerController",
    action: "listDeviceByUser",
  },

  "POST /admin/customer/removeDevice": {
    controller: "CustomerController",
    action: "removeDevice",
  },

  "POST /admin/agent/removeDevice": {
    controller: "AgentController",
    action: "removeDevice",
  },

  "POST /admin/merchant/removeDevice": {
    controller: "MerchantController",
    action: "removeDevice",
  },

  "POST /admin/customer/devicesHistory": {
    controller: "CustomerController",
    action: "devicesHistory",
  },

  "POST /admin/customer/activeCustomer": {
    controller: "CustomerController",
    action: "activeCustomer",
    record: true,
  },
  "POST /admin/customer/lockCustomer": {
    controller: "CustomerController",
    action: "lockCustomer",
    record: true,
  },

  "POST /admin/customer/closedCustomer": {
    controller: "CustomerController",
    action: "closedCustomer",
    record: true,
  },
  "POST /admin/customer/getCustomerHistory": {
    controller: "CustomerController",
    action: "getCustomerHistory",
    record: true,
  },

  "POST /admin/customer/getTransactionSummary": {
    controller: "CustomerController",
    action: "getTransactionSummary",
  },
  "POST /admin/customer/createCustomer": {
    controller: "CustomerController",
    action: "createCustomer",
    record: true,
  },
  "POST /admin/customer/resetPassword": {
    controller: "CustomerController",
    action: "resetPassword",
    record: true,
    encrypt: true,
    attribute: ["password"],
  },
  "POST /admin/customer/releasedState": {
    controller: "CustomerController",
    action: "releasedState",
    record: true,
  },
  "POST /admin/customer/updateCustomer": {
    controller: "CustomerController",
    action: "updateCustomer",
    record: true,
  },
  "POST /admin/customer/upload": {
    controller: "CustomerController",
    action: "uploadCustomer",
    record: true,
  },
  "POST /admin/customer/exportCustomers": {
    controller: "CustomerController",
    action: "exportCustomers",
    record: true,
  },
  "POST /admin/corporate/releasedState": {
    controller: "CorporateCustomerController",
    action: "releasedState",
    record: true,
  },
  "POST /admin/customer/listBankAccountsByUser": {
    controller: "CustomerController",
    action: "listBankAccountsByUser",
  },
  "POST /admin/customer/listPocketsByUser": {
    controller: "CustomerController",
    action: "listPocketsByUser",
  },
  "POST /admin/customer/changeOffer": {
    controller: "CustomerController",
    action: "changeOffer",
    record: true,
  },
  "POST /admin/customer/getOfferCustomer": {
    controller: "CustomerController",
    action: "getOfferCustomer",
  },

  "POST /admin/customer/import": {
    controller: "CustomerController",
    action: "importCustomer",
    record: true,
  },
  "POST /admin/corporate/import": {
    controller: "CorporateCustomerController",
    action: "importCorporate",
    record: true,
  },
  "POST /admin/customer/getListImport": {
    controller: "CustomerController",
    action: "getListImport",
  },
  "POST /admin/corporate/getListImport": {
    controller: "CorporateCustomerController",
    action: "getListImport",
  },

  "POST /admin/customer/getDetailImport": {
    controller: "CustomerController",
    action: "getDetailImport",
  },
  "POST /admin/corporate/getDetailImport": {
    controller: "CorporateCustomerController",
    action: "getDetailImport",
  },
  "POST /admin/customer/changeOfferByBatch": {
    controller: "CustomerController",
    action: "changeOfferByBatch",
  },

  "POST /admin/corporate/linkCorporateSystem": {
    controller: "CorporateCustomerController",
    action: "linkCorporateSystem",
    record: true,
  },

  "POST /admin/officer/createOfficer": {
    controller: "OfficerController",
    action: "createOfficer",
    encrypt: true,
    attribute: ["password", "comfirmPassord", "comfirmPassword"],
    record: true,
  },
  "POST /admin/officer/updateOfficer": {
    controller: "OfficerController",
    action: "updateOfficer",
    encrypt: true,
    attribute: ["password", "comfirmPassword"],
    record: true,
  },
  "POST /admin/officer/findOfficers": {
    controller: "OfficerController",
    action: "findOfficers",
  },
  "POST /admin/officer/activateOfficer": {
    controller: "OfficerController",
    action: "activateOfficer",
    record: true,
  },
  "POST /admin/officer/lockOfficer": {
    controller: "OfficerController",
    action: "lockOfficer",
    record: true,
  },
  "POST /admin/officer/setPassword": {
    controller: "OfficerController",
    action: "setPassword",
    record: true,
  },
  "POST /admin/officer/resetPassword": {
    controller: "OfficerController",
    action: "resetPassword",
    record: true,
    encrypt: true,
    attribute: ["password", "comfirmPassword"],
  },
  "POST /admin/officer/changePassword": {
    controller: "OfficerController",
    action: "changePassword",
    record: true,
    encrypt: true,
    attribute: ["oldPassword", "newPassword", "reNewPass", "retypePassword"],
  },
  "POST /admin/officer/exportOfficers": {
    controller: "OfficerController",
    action: "exportOfficers",
    record: true,
  },
  "POST /admin/officer/lockDevice": {
    controller: "OfficerController",
    action: "lockDevice",
    record: true,
  },
  "POST /admin/officer/activeDevice": {
    controller: "OfficerController",
    action: "activeDevice",
    record: true,
  },
  "POST /admin/officer/removeDevice": {
    controller: "OfficerController",
    action: "removeDevice",
    record: true,
  },

  "POST /admin/biller/createBiller": {
    controller: "BillerController",
    action: "createBiller",
    record: true,
  },
  "POST /api/biller/findBillers": {
    controller: "BillerController",
    action: "findBillers",
  },
  "POST /admin/biller/updateBiller": {
    controller: "BillerController",
    action: "updateBiller",
    record: true,
  },
  "POST /admin/biller/activateBiller": {
    controller: "BillerController",
    action: "activateBiller",
    record: true,
  },
  "POST /admin/biller/lockBiller": {
    controller: "BillerController",
    action: "lockBiller",
    record: true,
  },
  "POST /admin/biller/deleteBiller": {
    controller: "BillerController",
    action: "deleteBiller",
    record: true,
  },
  "POST /api/biller/findBillerByType": {
    controller: "BillerController",
    action: "findBillerByType",
  },

  "POST /api/biller/listAllBiller": {
    controller: "BillerController",
    action: "listAllBiller",
  },
  "POST /api/biller/checkPocketOfBiller": {
    controller: "BillerController",
    action: "checkPocketOfBiller",
  },

  "POST /api/biller/getBillerCategories": {
    controller: "BillerCategoryController",
    action: "getBillerCategories",
  },
  "POST /api/biller/getListPackages": {
    controller: "BillerFormController",
    action: "getListPackages",
  },
  "POST /api/biller/getListPackagesSimulator": {
    controller: "BillerFormController",
    action: "getListPackagesSimulator",
  },
  "POST /api/biller/getBillerChannels": {
    controller: "BillerCategoryController",
    action: "getBillerChannels",
  },

  "POST /admin/billerForm/createBillerForm": {
    controller: "BillerFormController",
    action: "createBillerForm",
    record: true,
  },
  "POST /admin/billerForm/detailsBillerForm": {
    controller: "BillerFormController",
    action: "detailsBillerForm",
    record: true,
  },
  "POST /admin/billerForm/updateBillerForm": {
    controller: "BillerFormController",
    action: "updateBillerForm",
    record: true,
  },
  "POST /admin/billerForm/deleteBillerForm": {
    controller: "BillerFormController",
    action: "deleteBillerForm",
    record: true,
  },
  "POST /admin/billerForm/setStatusBillerForm": {
    controller: "BillerFormController",
    action: "setStatusBillerForm",
    record: true,
  },
  "POST /api/billerForm/getParams": {
    controller: "BillerFormController",
    action: "getParams",
  },
  "POST /api/billerForm/getParamsBillerFormSimulator": {
    controller: "BillerFormController",
    action: "getParamsBillerFormSimulator",
  },
  "POST /admin/billerForm/searchBillerForm": {
    controller: "BillerFormController",
    action: "searchBillerForm",
  },
  "POST /admin/billerForm/listAllBillerForm": {
    controller: "BillerFormController",
    action: "listAllBillerForm",
  },

  "POST /admin/billerCategory/createBillerCategory": {
    controller: "BillerCategoryController",
    action: "createBillerCategory",
    record: true,
  },
  "POST /admin/billerCategory/detailsBillerCategory": {
    controller: "BillerCategoryController",
    action: "detailsBillerCategory",
    record: true,
  },
  "POST /admin/billerCategory/updateBillerCategory": {
    controller: "BillerCategoryController",
    action: "updateBillerCategory",
    record: true,
  },
  "POST /admin/billerCategory/deleteBillerCategory": {
    controller: "BillerCategoryController",
    action: "deleteBillerCategory",
    record: true,
  },
  "POST /admin/billerCategory/setStatusBillerCategory": {
    controller: "BillerCategoryController",
    action: "setStatusBillerCategory",
    record: true,
  },

  "POST /admin/billerCategory/searchBillerCategory": {
    controller: "BillerCategoryController",
    action: "searchBillerCategory",
  },

  "POST /admin/icon/createIcon": {
    controller: "IconController",
    action: "createIcon",
    record: true,
  },
  "POST /admin/icon/detailsIcon": {
    controller: "IconController",
    action: "detailsIcon",
    record: true,
  },
  "POST /admin/icon/updateIcon": {
    controller: "IconController",
    action: "updateIcon",
    record: true,
  },
  "POST /admin/icon/deleteIcon": {
    controller: "IconController",
    action: "deleteIcon",
    record: true,
  },
  "POST /admin/icon/setStatusIcon": {
    controller: "IconController",
    action: "setStatusIcon",
    record: true,
  },

  "POST /admin/icon/searchIcon": {
    controller: "IconController",
    action: "searchIcon",
  },
  "POST /admin/icon/listAllIcon": {
    controller: "IconController",
    action: "listAllIcon",
  },

  "POST /admin/homeIcon/createHomeIcon": {
    controller: "HomeIconController",
    action: "createHomeIcon",
    record: true,
  },
  "POST /admin/homeIcon/detailsHomeIcon": {
    controller: "HomeIconController",
    action: "detailsHomeIcon",
    record: true,
  },
  "POST /admin/homeIcon/updateHomeIcon": {
    controller: "HomeIconController",
    action: "updateHomeIcon",
    record: true,
  },
  "POST /admin/homeIcon/deleteHomeIcon": {
    controller: "HomeIconController",
    action: "deleteHomeIcon",
    record: true,
  },
  "POST /admin/homeIcon/setStatusHomeIcon": {
    controller: "HomeIconController",
    action: "setStatusHomeIcon",
    record: true,
  },

  "POST /admin/homeIcon/searchHomeIcon": {
    controller: "HomeIconController",
    action: "searchHomeIcon",
  },

  "POST /api/homeIcon/getHomeIcons": {
    //for app
    controller: "HomeIconController",
    action: "getHomeIcons",
  },
  "POST /api/homeIcon/getVersion": {
    //for app
    controller: "HomeIconController",
    action: "getVersion",
  },

  //Biller config
  "POST /admin/biller/updateConfig": "BillerConfigController.updateConfig",

  "POST /admin/currency/createCurrency": {
    controller: "CurrencyController",
    action: "createCurrency",
    record: true,
  },
  "POST /admin/currency/updateCurrency": {
    controller: "CurrencyController",
    action: "updateCurrency",
    record: true,
  },
  "POST /admin/currency/deleteCurrency": {
    controller: "CurrencyController",
    action: "deleteCurrency",
    record: true,
  },
  "POST /admin/currency/activeCurrency": {
    controller: "CurrencyController",
    action: "activeCurrency",
    record: true,
  },
  "POST /admin/currency/lockCurrency": {
    controller: "CurrencyController",
    action: "lockCurrency",
    record: true,
  },
  "POST /admin/currency/importCurrency": {
    controller: "CurrencyController",
    action: "importCurrency",
    record: true,
  },
  "POST /admin/currency/listCurrency": {
    controller: "CurrencyController",
    action: "listCurrency",
  },
  "POST /admin/currency/addCurrencyDefault": {
    controller: "CurrencyController",
    action: "addCurrencyDefault",
    record: true,
  },
  "POST /admin/currency/listDefault": {
    controller: "CurrencyController",
    action: "listDefault",
  },
  "POST /admin/currency/listCurrencyActive": {
    controller: "CurrencyController",
    action: "listCurrencyActive",
  },

  "POST /admin/currency/findCurrencies": {
    controller: "CurrencyController",
    action: "findCurrencies",
  },
  "POST /admin/currency/getListCurrencyActive": {
    controller: "CurrencyController",
    action: "getListCurrencyActive",
  },

  "POST /admin/fee/createFee": {
    controller: "FeeController",
    action: "createFee",
    record: true,
  },
  "POST /admin/fee/updateFee": {
    controller: "FeeController",
    action: "updateFee",
    record: true,
  },
  "POST /admin/fee/findFees": {
    controller: "FeeController",
    action: "findFees",
  },
  "POST /admin/fee/activateFee": {
    controller: "FeeController",
    action: "activateFee",
    record: true,
  },
  "POST /admin/fee/lockFee": {
    controller: "FeeController",
    action: "lockFee",
    record: true,
  },
  "POST /admin/fee/deleteFee": {
    controller: "FeeController",
    action: "deleteFee",
    record: true,
  },

  // Discount add at 12/4
  "POST /admin/discount/createDiscount": {
    controller: "DiscountController",
    action: "createDiscount",
    record: true,
  },
  "POST /admin/discount/updateDiscount": {
    controller: "DiscountController",
    action: "updateDiscount",
    record: true,
  },
  "POST /admin/discount/findDiscount": {
    controller: "DiscountController",
    action: "findDiscount",
  },
  "POST /admin/discount/activateDiscount": {
    controller: "DiscountController",
    action: "activateDiscount",
    record: true,
  },
  "POST /admin/discount/lockDiscount": {
    controller: "DiscountController",
    action: "lockDiscount",
    record: true,
  },
  "POST /admin/discount/deleteDiscount": {
    controller: "DiscountController",
    action: "deleteDiscount",
    record: true,
  },

  "POST /admin/distribution/loadCreateDistribution": {
    controller: "DistributionController",
    action: "loadCreateDistribution",
    record: true,
  },
  "POST /admin/distribution/createDistribution": {
    controller: "DistributionController",
    action: "createDistribution",
    record: true,
  },
  "POST /admin/distribution/listDistribution": {
    controller: "DistributionController",
    action: "listDistribution",
    record: true,
  },
  "POST /admin/distribution/editDistribution": {
    controller: "DistributionController",
    action: "editDistribution",
    record: true,
  },
  "POST /admin/distribution/getInfoDistribution": {
    controller: "DistributionController",
    action: "getInfoDistribution",
  },
  "POST /admin/distribution/activateDistribution": {
    controller: "DistributionController",
    action: "activateDistribution",
    record: true,
  },
  "POST /admin/distribution/lockDistribution": {
    controller: "DistributionController",
    action: "lockDistribution",
    record: true,
  },
  "POST /admin/distribution/removeDistribution": {
    controller: "DistributionController",
    action: "removeDistribution",
    record: true,
  },

  "POST /api/v2/user/sendDeviceInfo":
    "UserController.sendDeviceInfo_implementing2",
  "POST /api/v2/user/corporateUserSendDeviceInfo":
    "UserController.corporateUserSendDeviceInfo",

  // 'POST /api/v2/user/login': 'UserController.loginV2',
  "POST /api/v3/user/login": "UserController.loginV3",
  "POST /api/user/loginWithId": "UserController.loginWithId",

  // api for nodered call (internal system)
  // 'post /bank/login': 'UserController.loginForBank',
  // 'post /transparent/login': 'UserController.loginTransparently',

  // 'POST /api/v2/user/loginVerifyOTP': 'UserController.loginVerifyOTPV2',

  "POST /api/v2/user/loginVerifyOtpWithId":
    "UserController.loginVerifyOtpWithIdV2",
  "POST /api/v3/user/loginVerifyOTP": "UserController.loginVerifyOTPV3",
  "POST /api/user/registerPasscode": "UserController.registerPasscode",

  "POST /api/v1/user/requestUpdateSq": "UserController.userRequestUpdateSq",
  "POST /api/v1/user/verifyUpdateSq": "UserController.userVerifyUpdateSq",

  "POST /api/v1/user/update_security_question":
    "UserController.userUpdateSecurityQuestion",
  "POST /api/v1/user/confirm_login":
    "RequestDeviceController.authorizedDeviceResponse",

  "POST /api/user/loginWithPwd": "UserController.loginWithPwd",
  "POST /api/user/logout": "UserController.logout",
  "POST /api/user/refreshToken": "UserController.refreshToken",
  "POST /api/user/updateProfile": "UserController.updateProfile",
  "POST /api/user/getProfile": "UserController.getProfile",
  "POST /api/user/getUserProfile": "UserController.getUserProfile",
  // 'POST /api/user/resetPIN': 'UserController.resetPIN',
  "POST /api/v2/user/resetPIN": "UserController.resetPinV2",
  "POST /api/user/resetPinWithId": "UserController.resetPinWithId",
  "POST /api/user/resetPinWithIdV2": "UserController.resetPinWithIdV2",
  "POST /api/user/pinVerifyOTP": "UserController.pinVerifyOTP",
  "POST /api/user/pinVerifyOtpWithId": "UserController.pinVerifyOtpWithId",
  "POST /api/user/register": "UserController.register",
  "POST /api/user/registerVerifyOTP": "UserController.registerVerifyOTP",
  "POST /api/v2/user/registerVerifyOTP": "UserController.registerVerifyOTPV2",

  "POST /api/user/registerInfoV3": "UserController.registerInfoV3",
  "POST /api/user/registerInfoV4": "UserController.registerInfoV4",
  "POST /api/user/checkPhone": "UserController.checkPhone",
  "POST /api/otp/renewOTP": "OTPController.renewOTP",
  "POST /api/user/requestForgotPin": "UserController.requestForgotPin",
  "POST /api/user/verifyIdentityForgotPin":
    "UserController.verifyUserIdentityForgotPin",
  "POST /api/user/verifySqForgotPin":
    "UserController.verifySecurityQuestionForgotPin",

  "POST /api/user/changeMpin": "UserController.changeMpin",
  "POST /api/user/forceChangeMpin": "UserController.forceChangeMpin",
  "POST /api/user/forceCheckMPin": "UserController.forceCheckMPin",
  "POST /api/user/uploadAvatar": "UserController.uploadAvatar",
  "POST /api/v2/user/uploadAvatar": "UserController.uploadAvatarV2",
  "POST /api/user/addFavourite": "UserController.addFavourite",
  "POST /api/user/getFavourite": "UserController.getFavourite",
  "POST /api/user/getBalance": "UserController.getBalance",
  "POST /api/user/getRecentTopUp": "UserController.getRecentTopUp",
  "POST /api/user/getContactUs": "UserController.getContactUs",
  "POST /api/user/updateLocation": "UserController.updateLocation",

  "POST /api/user/requestUpdateFullKYC": "UserController.requestUpdateFullKYC",
  // 'POST /api/user/verifyUpdateKYC': 'UserController.verifyUpdateKYC',
  // 'POST /api/v2/user/verifyUpdateKYC': 'UserController.verifyUpdateKYCV2',
  // 'POST /api/v3/user/verifyUpdateKYC': 'UserController.verifyUpdateKYCV3',
  "POST /api/v4/user/verifyUpdateKYC": "UserController.verifyUpdateKYCV4",
  "POST /api/user/createNewPin": "UserController.createNewPin",
  "POST /apiSub/user/getProfile": "UserController.getProfileCustomer",
  "POST /api/user/getProfileWithId": "UserController.getProfileWithId",
  "POST /api/user/requestDynamicContent":
    "UserController.requestDynamicContent",

  "POST /admin/customer/getDocumentList": {
    controller: "CustomerController",
    action: "getDocumentList",
  },

  "POST /admin/customer/detailDocument": {
    controller: "CustomerController",
    action: "detailDocument",
  },

  "POST /admin/user/exportDocuments": {
    controller: "UserController",
    action: "exportDocuments",
  },

  "POST /admin/user/getFullKYC": {
    controller: "UserController",
    action: "getFullKYC",
  },

  "POST /admin/user/approveKYC": {
    controller: "UserController",
    action: "approveKYC",
    record: true,
  },
  "POST /admin/user/resetStatusKYC": {
    controller: "UserController",
    action: "resetStatusKYC",
    record: true,
  },
  "POST /admin/user/refuseKYC": {
    controller: "UserController",
    action: "refuseKYC",
    record: true,
  },

  "POST /admin/user/requestForgotPwd": {
    controller: "UserController",
    action: "requestForgotPwd",
  },
  "POST /admin/user/confirmForgotPassword": {
    controller: "UserController",
    action: "confirmForgotPassword",
  },
  "POST /admin/user/searchUser": {
    controller: "UserController",
    action: "searchUser",
  },
  "POST /admin/user/loginWithPwd": {
    controller: "UserController",
    action: "loginWithPwd",
  },

  "POST /admin/user/officerLoginVerifyOtp": {
    controller: "UserController",
    action: "officerLoginVerifyOtp",
  },

  "POST /admin/user/logout": {
    controller: "UserController",
    action: "adminLogout",
  },
  "POST /admin/user/updateProfile": {
    controller: "UserController",
    action: "updateProfileOfficer",
  },
  "POST /admin/user/getProfile": {
    controller: "UserController",
    action: "getProfileV2",
  },
  "POST /admin/user/getUserProfile": {
    controller: "UserController",
    action: "getUserProfile",
  },
  "POST /admin/user/refreshToken": {
    controller: "UserController",
    action: "refreshToken",
  },

  "POST /admin/user/checkTokenForgotPwd": {
    controller: "UserController",
    action: "checkTokenForgotPwd",
  },

  "POST /admin/account/createCOAAccount": {
    controller: "AccountController",
    action: "createCOAAccount",
    record: true,
  },
  "POST /admin/account/findCOAAccounts": {
    controller: "AccountController",
    action: "findCOAAccounts",
  },
  "POST /admin/account/updateCOAAccount": {
    controller: "AccountController",
    action: "updateCOAAccount",
    record: true,
  },
  "POST /admin/account/deleteCOAAccount": {
    controller: "AccountController",
    action: "deleteCOAAccount",
    record: true,
  },
  "POST /admin/account/findAccounts": {
    controller: "AccountController",
    action: "findAccounts",
  },

  "POST /admin/transDef/createTransDef": {
    controller: "TransDefinitionController",
    action: "createDefinition",
    record: true,
  },

  "POST /api/transaction/userFindTransactions":
    "TransactionController.userFindTransactions",

  "POST /apiAgent/transaction/earningAgent":
    "TransactionController.earningAgent",
  "POST /apiAgent/transaction/totalEarningAgent":
    "TransactionController.totalEarningAgentV3",

  "POST /api/transaction/detailTransaction":
    "TransactionController.detailTransaction",
  "POST /api/v2/transaction/detailTransaction":
    "TransactionController.detailTransactionV2",

  "POST /apiMerchant/transaction/getListRevenue":
    "TransactionController.getListRevenue",
  "POST /apiMerchant/transaction/findRevenueByTime":
    "TransactionController.findRevenueByTime",
  "POST /apiMerchant/transaction/getListRevenueShop":
    "TransactionController.getListRevenueShop",
  "POST /apiMerchant/transaction/findRevenueShopByTime":
    "TransactionController.findRevenueShopByTime",
  "POST /apiMerchant/transaction/transHistory":
    "TransactionController.transHistoryMerchant",
  "POST /apiMerchant/transaction/transHistoryMerchant":
    "TransactionController.transHistoryMerchant",
  "POST /apiMerchant/transaction/transHistoryShop":
    "TransactionController.transHistoryShop",
  "POST /apiMerchant/transaction/detailTransactionMerchant":
    "TransactionController.detailTransactionMerchant",
  "POST /apiMerchant/transaction/detailTransactionShop":
    "TransactionController.detailTransactionShop",

  "POST /admin/transaction/renewCashcode": {
    controller: "TransactionController",
    action: "renewCashcode",
    record: true,
  },

  //transaction engine
  "POST /api/transaction/requestTransaction":
    "TransactionController.requestTransaction",
  "POST /api/transaction/confirmTransaction":
    "TransactionController.confirmTransaction",
  "POST /api/transaction/verifyTransaction":
    "TransactionController.verifyTransaction",
  "POST /api/transaction/simulateTransaction":
    "TransactionController.simulateTransaction",
  "POST /api/transaction/getParamsForSimulator":
    "TransactionController.getParamsForSimulator",

  "POST /api/atm/transactionDetail": "TransactionController.enquiryTransaction",
  "POST /api/atm/reverseCashCode": "TransactionController.reverseATMCashcode",
  "POST /admin/transaction/reverse": "TransactionController.reverseTransaction",
  "POST /admin/transaction/reverseAny":
    "TransactionController.reverseAnyTransaction",

  "POST /admin/transactionHistory/listTransaction":
    "TransHistoryController.listTransactionForAdmin",
  "POST /admin/transactionHistory/detailTransaction":
    "TransHistoryController.detailTransactionForAdmin",

  "POST /api/qrcode/createPaymentCode": "QRCodeController.createPaymentCode",

  "POST /api/qrcode/getInfo": "QRCodeController.getInfo",
  "POST /api/v2/qrcode/getInfo": "QRCodeController.getInfoV2",
  "POST /api/qrcode/generate": "QRCodeController.generateQR",
  "POST /apiMerchant/qrcode/checkQrByMerchant":
    "QRCodeController.checkQrByMerchant",
  "POST /apiSub/qrcode/checkQr": "QRCodeController.checkQrByCustomer",
  "POST /apiSub/qrcode/checkQrByPhone": "QRCodeController.checkQrByPhone",

  //game card
  // 'POST /gamecard/customerFindGameCards': 'GameCardController.customerFindGameCards',

  "POST /api/transaction/transHistory": "TransHistoryController.transHistory",

  "POST /apiAgent/transaction/transHistoryAgent":
    "TransHistoryController.transHistory",
  "POST /apiMerchant/merchant/getUser": "MerchantController.getUser",

  "POST /api/transaction/getTransactionGroupService":
    "TransHistoryController.getTransactionGroupService",
  "POST /apiMerchant/transaction/getRevenue":
    "TransHistoryController.getRevenue",

  // get wallet for Agent
  "POST /api/transaction/getSummaryEmoney":
    "TransHistoryController.getSummaryEmoney",
  "POST /api/transaction/getEmoneyActivity":
    "TransHistoryController.getEmoneyActivity",
  "POST /api/transaction/getListTrans": "TransHistoryController.getListTrans",

  //Journal Entry
  "POST /admin/journal/findJournalEntries": "JournalEntry.findJournalEntries",

  //Image
  "POST /admin/image/uploadImage": "Core/ImageController.angUploadImage",
  "POST /api/image/uploadImage": "Core/ImageController.uploadImage",
  "POST /api/upload/getPresignedCredentials":
    "Core/ImageController.getPresignedCredentials",
  "POST /api/image/uploadWithRestrictAccess":
    "Core/ImageController.uploadImageWithRestrictAccess",
  "POST /api/image/previewLink": "Core/ImageController.previewLink",
  "POST /api/upload/uploadFile": "Core/ImageController.uploadFile",
  "POST /api/upload/getNewURLUploadFile":
    "Core/ImageController.getNewURLUploadFile",

  //request
  "POST /apiSub/request/customerRequestTransfer":
    "RequestController.customerRequestTransfer",
  "POST /apiSub/request/customerConfirmRequestTransfer":
    "RequestController.customerConfirmRequestTransfer",

  "POST /apiMerchant/request/merchantRequestPayment":
    "RequestController.merchantRequestPayment",
  "POST /apiMerchant/request/merchantConfirmRequestPayment":
    "RequestController.merchantConfirmRequestPayment",

  "POST /api/request/findRequests": "RequestController.findRequests",
  "POST /api/request/userFindRequest": "RequestController.userFindRequest",
  "POST /api/request/cancelRequest": "RequestController.cancelRequest",
  "POST /api/request/checkphone": "RequestController.checkPhone",
  "POST /apiAgent/request/requestCashOut": "RequestController.requestCashOut",
  "POST /apiAgent/request/confirmRequestCashOut":
    "RequestController.confirmRequestCashOut",

  "POST /api/request/checkRequestTransaction":
    "RequestController.checkRequestTransaction",
  "POST /api/request/mappingDataTransaction":
    "RequestController.mappingDataTransaction",

  "POST /admin/ntftmp/createNtfTemplate":
    "Core/NotificationController.createNtfTemplate",
  "POST /admin/ntftmp/findNtfTemplates":
    "Core/NotificationController.findNtfTemplates",
  "POST /admin/ntftmp/updateNtfTemplate":
    "Core/NotificationController.updateNtfTemplate",

  "POST /admin/ntf/createNotification": {
    controller: "Core/NotificationController",
    action: "createNotification",
    record: true,
  },

  "POST /admin/ntf/findNotifications": {
    controller: "Core/NotificationController",
    action: "findNotifications",
  },

  "POST /admin/ntf/updateNotification": {
    controller: "Core/NotificationController",
    action: "updateNotification",
    record: true,
  },

  "POST /admin/ntf/deleteNotification": {
    controller: "Core/NotificationController",
    action: "deleteNotification",
    record: true,
  },

  "POST /admin/ntf/pushNotification": {
    controller: "Core/NotificationController",
    action: "pushNotification",
    record: true,
  },

  "POST /admin/ntf/exportNotification": {
    controller: "Core/NotificationController",
    action: "exportNotification",
    record: true,
  },

  "POST /admin/ntftmp/createNtfTemplate": {
    controller: "Core/NotificationController",
    action: "createNtfTemplate",
    record: true,
  },

  "POST /admin/ntftmp/findNtfTemplates": {
    controller: "Core/NotificationController",
    action: "findNtfTemplates",
  },

  "POST /admin/ntftmp/updateNtfTemplate": {
    controller: "Core/NotificationController",
    action: "updateNtfTemplate",
    record: true,
  },

  "POST /admin/ntftmp/deleteNtfTemplate": {
    controller: "Core/NotificationController",
    action: "deleteNtfTemplate",
    record: true,
  },
  "POST /admin/notification/adminGetNtfHistory": {
    controller: "Core/NotificationHistoryController",
    action: "adminGetNtfHistory",
  },
  "POST /admin/ntf/reSendNotification": {
    controller: "Core/NotificationController",
    action: "reSendNotification",
    record: true,
  },

  //captcha
  "POST /admin/captcha/getCaptcha": "Core/CaptchaController.getCaptcha",

  "POST /admin/offer/createOfferRole": {
    controller: "OfferRoleController",
    action: "createOfferRole",
    record: true,
  },
  "POST /admin/offer/findOfferRoles": {
    controller: "OfferRoleController",
    action: "findOfferRoles",
  },
  "POST /admin/offer/deleteOfferRole": {
    controller: "OfferRoleController",
    action: "deleteOfferRole",
    record: true,
  },
  "POST /admin/offer/listOfferRole": {
    controller: "OfferRoleController",
    action: "listOfferRole",
  },

  "POST /admin/offer/createOffer": {
    controller: "OfferFactoryController",
    action: "createOffer",
    record: true,
  },

  "POST /admin/offer/getDistribution": {
    controller: "OfferFactoryController",
    action: "getDistribution",
  },
  "POST /admin/offer/getListTempNotification": {
    controller: "OfferFactoryController",
    action: "getListTempNotification",
  },
  "POST /admin/offer/getOffers": {
    controller: "OfferFactoryController",
    action: "getOfferFactory",
  },
  "POST /admin/offer/findOffers": {
    controller: "OfferFactoryController",
    action: "listOfferFactory",
  },
  "POST /admin/offer/updateOffer": {
    controller: "OfferFactoryController",
    action: "updateOffer",
    record: true,
  },
  "POST /admin/offer/deleteOffer": {
    controller: "OfferFactoryController",
    action: "deleteOffer",
    record: true,
  },

  "POST /api/offer/findServiceByOffer": {
    controller: "OfferFactoryController",
    action: "findServicesByOffer",
  },

  "POST /admin/offer/listingOffers": {
    controller: "OfferFactoryController",
    action: "listingOffers",
  },
  "POST /admin/offer/getOfferDetail": {
    controller: "OfferFactoryController",
    action: "getOfferDetail",
    record: true,
  },

  "POST /admin/offer/distributionOptions": {
    controller: "OfferFactoryController",
    action: "distributionOptions",
  },

  "POST /admin/offer/offerServices": {
    controller: "OfferFactoryController",
    action: "offerServices",
  },

  "POST /admin/offer/offerCurrency": {
    controller: "OfferFactoryController",
    action: "offerCurrency",
  },

  "POST /admin/offer/offerFees": {
    controller: "OfferFactoryController",
    action: "offerFees",
  },
  "POST /admin/offer/offerDiscounts": {
    controller: "OfferFactoryController",
    action: "offerDiscounts",
  },
  "POST /admin/offer/offerTaxs": {
    controller: "OfferFactoryController",
    action: "offerTaxs",
  },

  "POST /admin/offer/activateOffer": {
    controller: "OfferFactoryController",
    action: "activateOffer",
    record: true,
  },
  "POST /admin/offer/lockOffer": {
    controller: "OfferFactoryController",
    action: "lockOffer",
    record: true,
  },
  "POST /admin/offer/getListOfferFactoryByRoleIsOfficer": {
    controller: "OfferFactoryController",
    action: "getListOfferFactoryByRoleIsOfficer",
  },
  "POST /admin/offer/getEmployeeOffer": {
    controller: "OfferFactoryController",
    action: "getEmployeeOffer",
  },

  //PocketType
  "POST /admin/pocketType/findPocketType":
    "PocketTypeController.findPocketType",
  "POST /admin/pocket/userPockets": "PocketController.userPockets",

  "POST /admin/config/createConfig": {
    controller: "Core/ConfigController",
    action: "createConfig",
    record: true,
  },
  "POST /admin/config/updateConfig": {
    controller: "Core/ConfigController",
    action: "updateConfig",
    record: true,
  },
  "POST /admin/config/findConfigs": {
    controller: "Core/ConfigController",
    action: "findConfigs",
  },
  "POST /admin/config/findConfig": {
    controller: "Core/ConfigController",
    action: "findConfig",
  },
  "POST /admin/config/getConfigHaveBankAccount": {
    controller: "Core/ConfigController",
    action: "getConfigHaveBankAccount",
  },
  "POST /api/config/findNric": {
    controller: "Core/ConfigController",
    action: "findNric",
  },
  "POST /api/config/findConfigKyc": {
    controller: "Core/ConfigController",
    action: "findConfigKyc",
  },
  "POST /api/config/findConfigUpload": {
    controller: "Core/ConfigController",
    action: "findConfigUpload",
  },
  "POST /admin/config/findConfigTags": {
    controller: "Core/ConfigController",
    action: "findConfigTags",
  },
  "POST /api/user/getConfigIdentifyBank": {
    controller: "Core/ConfigController",
    action: "getConfigIdentifyBank",
  },
  "POST /api/config/getBanksListCIBT": {
    controller: "Core/ConfigController",
    action: "getBanksListCIBT",
  },
  "POST /api/config/getBankBranchesListCIBT": {
    controller: "Core/ConfigController",
    action: "getBankBranchesListCIBT",
  },
  "POST /api/config/getBanksList": {
    controller: "Core/ConfigController",
    action: "getBanksList",
  },
  "POST /api/config/getBankBranchesList": {
    controller: "Core/ConfigController",
    action: "getBankBranchesList",
  },

  "POST /api/config/getAppParameterConfig": {
    controller: "Core/ConfigController",
    action: "getAppParameterConfig",
  },

  "POST /admin/permission/createPermission": {
    controller: "PermissionController",
    action: "createPermission",
    record: true,
  },
  "POST /admin/permission/findPermissions": {
    controller: "PermissionController",
    action: "findPermissions",
  },
  "POST /admin/permission/getRolePermissionIdList": {
    controller: "PermissionController",
    action: "getRolePermissionIdList",
  },
  "POST /admin/permission/updatePermission": {
    controller: "PermissionController",
    action: "updatePermission",
    record: true,
  },
  "POST /admin/permission/deletePermission": {
    controller: "PermissionController",
    action: "deletePermission",
    record: true,
  },
  "POST /admin/permission/clientFindPermissions": {
    controller: "PermissionController",
    action: "clientFindPermissions",
  },
  "POST /admin/permission/findAllPermissions": {
    controller: "PermissionController",
    action: "findAllPermissions",
  },

  "POST /admin/permission/createAgentPermission": {
    controller: "AgentPermissionController",
    action: "createPermission",
    record: true,
  },

  "POST /api/agent/customerOnboarding": {
    controller: "AgentController",
    action: "customerOnboarding",
    record: true,
  },

  "POST /admin/permission/findAgentPermission": {
    controller: "AgentPermissionController",
    action: "findPermissions",
  },
  "POST /admin/permission/updateAgentPermission": {
    controller: "AgentPermissionController",
    action: "updatePermission",
    record: true,
  },
  "POST /admin/permission/deleteAgentPermission": {
    controller: "AgentPermissionController",
    action: "deletePermission",
    record: true,
  },

  "POST /admin/permission/findMerchantPermissions": {
    controller: "MerchantPermissionController",
    action: "findPermissions",
  },

  "POST /admin/permission/createMerchantPermission": {
    controller: "MerchantPermissionController",
    action: "createPermission",
  },

  "POST /admin/permission/updateMerchantPermission": {
    controller: "MerchantPermissionController",
    action: "updatePermission",
  },

  "POST /admin/permission/deleteMerchantPermission": {
    controller: "MerchantPermissionController",
    action: "deletePermission",
  },

  "POST /admin/permission/findMerchantRoles": {
    controller: "MerchantPermissionController",
    action: "findMerchantRoles",
  },

  "POST /admin/permission/updateMerchantRolePermission": {
    controller: "MerchantPermissionController",
    action: "updateMerchantRolePermission",
  },

  "POST /admin/role/createMerchantRole": {
    controller: "MerchantRoleController",
    action: "createMerchantRole",
  },

  "POST /admin/role/updateMerchantRole": {
    controller: "MerchantRoleController",
    action: "updateMerchantRole",
  },

  "POST /admin/role/deleteMerchantRole": {
    controller: "MerchantRoleController",
    action: "deleteMerchantRole",
  },

  "POST /admin/menu/createMenu": {
    controller: "Core/MenuController",
    action: "createMenu",
    record: true,
  },
  "POST /admin/menu/listMenus": {
    controller: "Core/MenuController",
    action: "listMenus",
  },
  "POST /admin/menu/findMenus": {
    controller: "Core/MenuController",
    action: "findMenus",
  },
  "POST /admin/menu/updateMenu": {
    controller: "Core/MenuController",
    action: "updateMenu",
    record: true,
  },
  "POST /admin/menu/deleteMenu": {
    controller: "Core/MenuController",
    action: "deleteMenu",
    record: true,
  },
  "POST /admin/menu/clientFindMenus": {
    controller: "Core/MenuController",
    action: "clientFindMenus",
  },
  "POST /admin/menu/updateMenuView": {
    controller: "Core/MenuController",
    action: "updateMenuView",
    record: true,
  },
  "POST /admin/menu/activeOrInactiveMenu": {
    controller: "Core/MenuController",
    action: "activeOrInactiveMenu",
  },

  "POST /admin/role/createUserRole": {
    controller: "UserRoleController",
    action: "createUserRole",
    record: true,
  },
  "POST /admin/role/findUserRoles": {
    controller: "UserRoleController",
    action: "findUserRoles",
  },
  "POST /admin/role/updateUserRole": {
    controller: "UserRoleController",
    action: "updateUserRole",
    record: true,
  },
  "POST /admin/role/deleteUserRole": {
    controller: "UserRoleController",
    action: "deleteUserRole",
    record: true,
  },
  "POST /admin/role/clientFindUserRoles": {
    controller: "UserRoleController",
    action: "clientFindUserRoles",
  },

  "POST /admin/role/findOwnUserRole": {
    controller: "UserRoleController",
    action: "findOwnUserRole",
  },

  "POST /admin/role/adminFindUserRoles": {
    controller: "UserRoleController",
    action: "adminFindUserRoles",
  },

  "POST /admin/task/createTask": {
    controller: "Core/TaskController",
    action: "createTask",
    record: true,
  },
  "POST /admin/task/findTasks": {
    controller: "Core/TaskController",
    action: "findTasks",
  },
  "POST /admin/task/updateTask": {
    controller: "Core/TaskController",
    action: "updateTask",
    record: true,
  },
  "POST /admin/task/startTask": {
    controller: "Core/TaskController",
    action: "startTask",
    record: true,
  },
  "POST /admin/task/stopTask": {
    controller: "Core/TaskController",
    action: "stopTask",
    record: true,
  },
  "POST /admin/task/deleteTask": {
    controller: "Core/TaskController",
    action: "deleteTask",
    record: true,
  },

  "POST /admin/bank/createBank": {
    controller: "BankController",
    action: "createBank",
    record: true,
  },
  "POST /admin/bank/listBank": {
    controller: "BankController",
    action: "listBank",
  },
  "POST /admin/bank/updateStatusBank": {
    controller: "BankController",
    action: "updateStatusBank",
  },
  "POST /admin/bank/updateBank": {
    controller: "BankController",
    action: "updateBank",
    record: true,
  },
  "POST /admin/bank/listBanks": {
    controller: "BankController",
    action: "listBanks",
  },
  "POST /admin/bank/listDefault": {
    controller: "BankController",
    action: "listDefault",
  },
  "POST /admin/bank/addBankDefault": {
    controller: "BankController",
    action: "addBankDefault",
    record: true,
  },

  "POST /admin/country/importCountry": {
    controller: "CountryController",
    action: "importCountry",
    record: true,
  },

  "POST /api/province/getProvince": {
    controller: "ProvinceController",
    action: "getProvince",
  },

  "POST /admin/province/listProvince": {
    controller: "ProvinceController",
    action: "listProvince",
  },
  "POST /api/province/getProvinceByCountry": {
    controller: "ProvinceController",
    action: "getProvinceByCountry",
  },
  "POST /admin/province/getProvinceByCountry": {
    controller: "ProvinceController",
    action: "adminGetProvinceByCountry",
  },

  //COUNTRY
  "POST /admin/country/listCountry": {
    controller: "CountryController",
    action: "listCountry",
  },
  "POST /admin/country/listCountryBySelect": {
    controller: "CountryController",
    action: "listCountryBySelect",
  },

  "POST /admin/acquirer/listAcquirer": {
    controller: "AcquirerController",
    action: "listAcquirer",
  },
  "POST /admin/acquirer/createAcquirer": {
    controller: "AcquirerController",
    action: "createAcquirer",
    record: true,
  },
  "POST /admin/acquirer/updateAcquirer": {
    controller: "AcquirerController",
    action: "updateAcquirer",
    record: true,
  },
  "POST /admin/acquirer/lockAcquirer": {
    controller: "AcquirerController",
    action: "lockAcquirer",
    record: true,
  },
  "POST /admin/acquirer/activeAcquirer": {
    controller: "AcquirerController",
    action: "activeAcquirer",
    record: true,
  },
  "POST /admin/acquirer/deleteAcquirer": {
    controller: "AcquirerController",
    action: "deleteAcquirer",
    record: true,
  },

  "POST /api/province/listProvince": {
    controller: "ProvinceController",
    action: "listProvince",
  },

  "POST /api/device/listDevice": {
    controller: "Core/DeviceController",
    action: "listDevice",
  },

  "POST /api/device/removeDevice": {
    controller: "Core/DeviceController",
    action: "removeDevice",
  },
  "POST /api/device/logOutDevice": {
    controller: "Core/DeviceController",
    action: "logOutDevice",
  },
  "POST /admin/device/listDeviceByUser": {
    controller: "Core/DeviceController",
    action: "listDeviceByUser",
  },

  "POST /admin/device/listDevice": {
    controller: "Core/DeviceController",
    action: "listDeviceAdmin",
  },
  "POST /admin/device/removeDevice": {
    controller: "Core/DeviceController",
    action: "removeDeviceAdmin",
    record: true,
  },
  "POST /admin/device/history": {
    controller: "Core/DeviceController",
    action: "deviceHistory",
  },
  "POST /admin/device/viewDevice": {
    controller: "Core/DeviceController",
    action: "viewDevice",
  },
  "POST /admin/device/lockDevice": {
    controller: "Core/DeviceController",
    action: "lockDevice",
  },
  "POST /admin/device/activeDevice": {
    controller: "Core/DeviceController",
    action: "activeDevice",
  },
  "POST /admin/device/logOutDevice": {
    controller: "Core/DeviceController",
    action: "logOutDeviceAdmin",
  },

  "POST /admin/service/findServices": {
    controller: "ServiceController",
    action: "findServices",
  },
  "POST /admin/service/createService": {
    controller: "ServiceController",
    action: "createService",
    record: true,
  },
  "POST /admin/v2/service/createService": {
    controller: "ServiceController",
    action: "createServiceNewVersion",
    record: true,
  },
  "POST /admin/service/lockService": {
    controller: "ServiceController",
    action: "lockService",
    record: true,
  },
  "POST /admin/service/activeService": {
    controller: "ServiceController",
    action: "activeService",
    record: true,
  },
  "POST /admin/service/updateService": {
    controller: "ServiceController",
    action: "updateService",
    record: true,
  },
  "POST /admin/v2/service/updateService": {
    controller: "ServiceController",
    action: "updateServiceNewVersion",
    record: true,
  },
  "POST /admin/service/deleteService": {
    controller: "ServiceController",
    action: "deleteService",
    record: true,
  },
  "POST /admin/service/getDetailConfig": {
    controller: "ServiceController",
    action: "getDetailConfig",
    record: true,
  },

  "POST /admin/service/detailService": {
    controller: "ServiceController",
    action: "detailService",
  },
  "POST /admin/service/allService": {
    controller: "ServiceController",
    action: "allService",
  },
  "POST /admin/service/findServerByCode": {
    controller: "ServiceController",
    action: "findServerByCode",
  },
  "POST /admin/service/listServiceNonRefund": {
    controller: "ServiceController",
    action: "listServiceNonRefund",
  },
  "POST /apiMerchant/service/listRefundServices": {
    controller: "ServiceController",
    action: "listRefundServices",
  },
  "POST /admin/service/createFieldBuilder": {
    controller: "ServiceController",
    action: "createFieldBuilder",
  },

  "POST /admin/service/actionResult": {
    controller: "ServiceController",
    action: "createActionResult",
  },
  "POST /admin/service/configAdvance": {
    controller: "ServiceController",
    action: "configAdvance",
    record: true,
  },
  "POST /admin/service/findServicesByClient": {
    controller: "ServiceController",
    action: "findServicesByClient",
  },

  "POST /admin/service/revertFormatConfig":
    "ServiceConfigController.revertFormatConfig",

  // for mobile
  "POST /api/service/listAllServices": "ServiceController.listAllServices",
  "POST /api/service/listAllServicesBA": "ServiceController.listAllServicesBA", // list all services for business account

  //MerchantCategoryController
  "POST /admin/merchantCategory/findMerchantCategory": {
    controller: "MerchantCategoryController",
    action: "findMerchantCategory",
  },
  "POST /admin/merchantCategory/createMerchantCategory": {
    controller: "MerchantCategoryController",
    action: "createMerchantCategory",
    record: true,
  },
  "POST /admin/merchantCategory/lockMerchantCategory": {
    controller: "MerchantCategoryController",
    action: "lockMerchantCategory",
    record: true,
  },
  "POST /admin/merchant/closedMerchant": {
    controller: "MerchantController",
    action: "closedMerchant",
    record: true,
  },
  "POST /admin/merchant/closedSubMerchant": {
    controller: "MerchantController",
    action: "closedSubMerchant",
    record: true,
  },
  "POST /admin/merchant/getMerchantHistory": {
    controller: "MerchantController",
    action: "getMerchantHistory",
  },
  "POST /admin/merchant/downloadQRCode": {
    controller: "MerchantController",
    action: "downloadQRCode",
  },
  "POST /admin/merchantCategory/activeMerchantCategory": {
    controller: "MerchantCategoryController",
    action: "activeMerchantCategory",
    record: true,
  },
  "POST /admin/merchantCategory/updateMerchantCategory": {
    controller: "MerchantCategoryController",
    action: "updateMerchantCategory",
    record: true,
  },
  "POST /admin/merchantCategory/deleteMerchantCategory": {
    controller: "MerchantCategoryController",
    action: "deleteMerchantCategory",
    record: true,
  },

  //  For all Merchant, Sub, Agent
  "POST /admin/agent/getAgents": "AgentController.getAgents",
  "POST /admin/merchant/getMerchants": "MerchantController.getMerchants",
  "POST /api/feedback/postFeedBack": "FeedbackController.postFeedBack",

  "POST /api/readQRCode": "QRCodeController.readQRCode",
  "POST /admin/notification/listNotificationAdmin":
    "Core/NotificationHistoryController.listNotificationAdmin",
  "POST /api/notification/getDetailHistory":
    "Core/NotificationHistoryController.getDetail",
  "POST /api/notification/viewAllNotification":
    "Core/NotificationHistoryController.updateViewNotification",
  "POST /api/notification/listNotification":
    "Core/NotificationHistoryController.listNotification",
  "POST /api/notification/countNewNotification":
    "Core/NotificationHistoryController.countNewNotification",
  "POST /api/notification/getDetail":
    "Core/NotificationHistoryController.getDetail",
  "POST /api/v2/notification/getDetail":
    "Core/NotificationHistoryController.getDetailV2",
  "POST /api/v3/notification/getDetail":
    "Core/NotificationHistoryController.getDetailV3",
  "POST /api/notification/markAllRead":
    "Core/NotificationHistoryController.markAllRead",
  "POST /admin/notification/getNtfDetail":
    "Core/NotificationHistoryController.getNtfDetail",
  "POST /openapi/notification/sendNotification":
    "Core/NotificationHistoryController.sendNotification",

  "POST /api/branch/getListBranch": {
    controller: "BranchController",
    action: "getListBranch",
  },
  "POST /api/branch/createBranch": {
    controller: "BranchController",
    action: "createBranch",
    record: true,
  },
  "POST /api/branch/updateBranch": {
    controller: "BranchController",
    action: "updateBranch",
    record: true,
  },
  "POST /api/branch/deleteBranch": {
    controller: "BranchController",
    action: "deleteBranch",
    record: true,
  },
  "POST /api/branch/activeBranch": {
    controller: "BranchController",
    action: "activeBranch",
    record: true,
  },
  "POST /api/branch/lockBranch": {
    controller: "BranchController",
    action: "lockBranch",
    record: true,
  },
  "POST /api/branch/findBranch": {
    controller: "BranchController",
    action: "findBranch",
  },
  "POST /admin/uploadBranch": {
    controller: "BranchController",
    action: "uploadBranch",
    record: true,
  },

  // QA
  "POST /api/qa/getQnA": "QAController.getQnA",

  //QAType
  "POST /admin/qatype/getQAType": "QATypeController.getQAType",

  "POST /admin/qa/getQnA": {
    controller: "QAController",
    action: "getQnA",
  },
  "POST /admin/qa/storeQA": {
    controller: "QAController",
    action: "storeQA",
  },
  "POST /admin/qa/updateQA": {
    controller: "QAController",
    action: "updateQA",
    record: true,
  },
  "POST /admin/qa/deleteQA": {
    controller: "QAController",
    action: "deleteQA",
    record: true,
  },

  //Dev01 edit 08/12/2019

  "POST /admin/report/reportSummary": "ReportSummaryController.reportSummary",

  "POST /admin/statistical/getCountListData":
    "ReportDataController.getCountListDataV2",
  "POST /admin/statistical/countByGroupService":
    "ReportDataController.countByGroupService",
  "POST /admin/statistical/countGlBank": "ReportDataController.countGlBank",
  "POST /admin/statistical/countGlSystem": "ReportDataController.countGlSystem",
  "POST /admin/statistical/getOnBoardData":
    "ReportDataController.getOnBoardDataV2",
  "POST /admin/statistical/getCountUser": "ReportDataController.getCountUser",
  "POST /admin/statistical/getCountUserByStatus":
    "ReportDataController.getCountUserByStatus",
  "POST /admin/statistical/countTransactionByStatus":
    "ReportDataController.countTransactionByStatus",

  // BANK account
  "POST /api/bankAccount/findBankAccount":
    "BankAccountController.findBankAccount",

  "POST /api/bankAccount/deleteBankAccount":
    "BankAccountController.deleteBankAccount",
  "POST /admin/bank/removeBankaccount":
    "BankAccountController.removeBankaccount",

  "POST /api/bank/getListBank": "BankController.listAllBank",

  //TOWNSHIP
  "POST /admin/township/findTownship": "TownshipController.findTownship",
  "POST /admin/township/getListTownship": "TownshipController.getTownship",
  "POST /api/township/getTownshipByProvince":
    "TownshipController.getTownshipByProvince",
  "POST /api/township/getTownshipByDistrict":
    "TownshipController.getTownshipByDistrict",
  "POST /admin/township/getTownshipByDistrict":
    "TownshipController.adminGetTownshipByDistrict",

  //DISTRICT
  "POST /admin/district/findDistrict": "DistrictController.findDistrict",
  "POST /api/district/getDistrictByProvince":
    "DistrictController.getDistrictByProvince",
  "POST /admin/district/getDistrictByProvince":
    "DistrictController.adminGetDistrictByProvince",

  //CashCode
  "POST /apiAgent/cashCode/checkCashCode": "CashCodeController.checkCashCode",
  "POST /apiAgent/cashCode/checkCodeNricToNric":
    "CashCodeController.checkCodeNricToNric",
  "POST /apiAgent/cashCode/requestCashCodeMobile":
    "CashCodeController.requestCashCodeMobile",
  "POST /apiAgent/v3/cashCode/requestCashCodeNRIC":
    "CashCodeController.requestCashCodeNRIC_V3",

  "POST /api/cashCode/cancelCashCode": "CashCodeController.cancelCashCode",

  "POST /api/cashcode/detail": "CashCodeController.getCashcodeDetail",

  // Biometric
  "POST /api/biometric/register": "BiometricController.requestBiometric",
  "POST /api/biometric/anonymousRegister":
    "BiometricController.anonymousRegisterBio",
  "POST /api/biometric/login": "BiometricController.loginWithBiometric",
  "POST /api/biometric/changeStatus": "BiometricController.changeStatus",

  "POST /api/agent/listDetailWalet": "AgentController.listDetailWalet",

  //TransField
  "POST /admin/transField/createTransField": {
    controller: "TransFieldController",
    action: "createTransField",
    record: true,
  },

  //TransVal
  "POST /admin/transVal/createTransVal": {
    controller: "TransValidationController",
    action: "createTransVal",
    record: true,
  },

  //Location
  "POST /api/location/getLocation": "LocationController.getLocation", //not use with new version
  "POST /api/location/findLocation": "LocationController.findLocation",

  //CashIn
  "POST /api/cashtask/findCashTasks": "CashTaskController.findCashTasks",
  "POST /admin/activity/findActivity": "ActivityController.findActivity",
  "POST /admin/activity/exportActivity": "ActivityController.exportActivity",
  "POST /admin/activity/detailActivity": "ActivityController.detailActivity",

  // TaskQueue
  "POST /admin/task/listTaskQueue": "TaskQueueController.listTaskQueue",
  "POST /admin/task/listDetail": "TaskQueueController.listDetail",
  "POST /admin/task/exportDetailTaskQueue":
    "TaskQueueController.exportDetailTaskQueue",

  //Report
  "POST /admin/report/onboardCustomer":
    "ReportOnboardCustomerController.onboardCustomer",
  "POST /admin/report/exportOnboardCustomer":
    "ReportOnboardCustomerController.exportOnboardCustomer",

  "POST /admin/report/reportTransaction":
    "ReportTransactionController.reportTransaction",
  "POST /admin/report/exportReportTransaction":
    "ReportTransactionController.exportReport",

  "POST /admin/report/reportCustomer": "ReportDayController.reportCustomer",
  "POST /admin/report/exportReportCustomer":
    "ReportDayController.exportReportCustomer",

  "POST /admin/report/reportGl": "ReportGLController.reportGl",
  "POST /admin/report/exportReportGl": "ReportGLController.exportReportGl",

  "POST /admin/report/reportAllTransaction":
    "ReportController.reportAllTransaction",
  "POST /admin/report/exportReportAllTransaction":
    "ReportController.exportReportAllTransaction",
  "POST /admin/report/reportTransactionStatement":
    "ReportController.reportTransactionStatement",
  "POST /admin/report/exportTransactionStatement":
    "ReportController.exportTransactionStatement",

  "POST /admin/report/reportBankAccount":
    "ReportBankAccountController.reportBankAccount",
  "POST /admin/report/exportReportBankAccount":
    "ReportBankAccountController.exportReportBankAccount",

  "POST /admin/report/profitLossDetail": "ReportGLController.profitLossDetail",
  "POST /admin/report/exportProfitLossDetail":
    "ReportGLController.exportProfitLossDetail",
  "POST /admin/report/onboardingReport": "ReportController.reportOnboarding",
  "POST /admin/report/exportOnboardingReport":
    "ReportController.exportOnboardingReport",

  "POST /admin/bruteForce/findBruteForce": {
    controller: "BruteForceController",
    action: "findBruteForce",
  },

  "POST /admin/bruteForce/createBruteForce": {
    controller: "BruteForceController",
    action: "createBruteForce",
    record: true,
  },
  "POST /admin/bruteForce/updateBruteForce": {
    controller: "BruteForceController",
    action: "updateBruteForce",
    record: true,
  },
  "POST /admin/bruteForce/deleteBruteForce": {
    controller: "BruteForceController",
    action: "deleteBruteForce",
    record: true,
  },

  "/admin/branch/findBranch": {
    controller: "BranchController",
    action: "findBranch",
  },
  "/admin/branch/createBranch": {
    controller: "BranchController",
    action: "createBranch",
    record: true,
  },
  "/admin/branch/updateBranch": {
    controller: "BranchController",
    action: "updateBranch",
    record: true,
  },
  "/admin/branch/deleteBranch": {
    controller: "BranchController",
    action: "deleteBranch",
    record: true,
  },
  "/admin/branch/activeBranch": {
    controller: "BranchController",
    action: "activeBranch",
    record: true,
  },
  "/admin/branch/lockBranch": {
    controller: "BranchController",
    action: "lockBranch",
    record: true,
  },
  "/admin/branch/listBranch": {
    controller: "BranchController",
    action: "listBranch",
  },

  // SMS
  "POST /admin/sms/reportSMS": "Core/SMSController.reportSMS",
  "POST /admin/sms/historyResend": "Core/SMSController.historyResendSMS",
  "POST /admin/sms/historyView": "Core/SMSController.historyViewSMS",
  "/admin/sms/resendSMS": {
    controller: "Core/SMSController",
    action: "resendSMS",
    record: true,
  },
  "POST /admin/sms/exportSMS": "Core/SMSController.exportReportSMS",
  "/admin/sms/detailSMS": {
    controller: "Core/SMSController",
    action: "detailSMS",
    record: true,
  },

  "POST /admin/config/getlinkTemplate": "Core/ConfigController.getlinkTemplate",

  "POST /admin/userDocument/findUserDocumentLocations": {
    controller: "UserDocumentController",
    action: "findUserDocumentLocations",
  },

  "POST /admin/userDocument/getInfoUser": {
    controller: "UserDocumentController",
    action: "getInfoUser",
  },

  "POST /admin/userDocument/approvedLocation": {
    controller: "UserDocumentController",
    action: "approvedLocation",
    record: true,
  },

  "POST /admin/userDocument/refusedLocation": {
    controller: "UserDocumentController",
    action: "refusedLocation",
    record: true,
  },

  "POST /admin/userDocument/complainceGetListDocument": {
    controller: "UserDocumentController",
    action: "complainceGetListDocument",
  },

  "POST /admin/userDocument/opsGetListDocument": {
    controller: "UserDocumentController",
    action: "opsGetListDocument",
  },

  "POST /admin/cashin/findCashIn": {
    controller: "CashInController",
    action: "findCashIn",
  },

  "POST /admin/cashin/exportCashIn": {
    controller: "CashInController",
    action: "exportCashIn",
    record: true,
  },

  "POST /admin/settlement/findSettlement": {
    controller: "SettlementController",
    action: "findSettlement",
  },

  "POST /admin/settlement/exportSettlement": {
    controller: "SettlementController",
    action: "exportSettlement",
    record: true,
  },

  // TRANSACTION HISTORY FOR ADMIN
  "POST /admin/transHistory/getHistoryTransactionAdmin": {
    controller: "TransHistoryController",
    action: "getHistoryTransactionAdmin",
  },

  "POST /admin/transHistory/findTransByTransRefId": {
    controller: "TransHistoryController",
    action: "findTransByTransRefId",
  },

  "POST /admin/journal/exportJournalEntry": {
    controller: "JournalEntryController",
    action: "exportJournalEntry",
  },

  "POST /admin/transHistory/export360CollectionList": {
    controller: "TransHistoryController",
    action: "export360CollectionList",
    record: true,
  },

  //thirdparty api
  "POST /partner/merchant/login": "UserController.loginThirdParty",
  "POST /thirdparty/agent/login": "UserController.loginThirdParty",

  "POST /partner/merchant/getQRPayment": {
    controller: "ThirdPartyChannelController",
    action: "requestQRPayment",
  },
  "POST /partner/merchant/sendPushPayment": {
    controller: "ThirdPartyChannelController",
    action: "requestPushPayment",
  },
  "POST /partner/merchant/refundPayment": {
    controller: "ThirdPartyChannelController",
    action: "refundPayment",
  },
  "POST /partner/merchant/enquirySubQR": {
    controller: "ThirdPartyChannelController",
    action: "merchantScanSubsQR",
  },
  "POST /partner/merchant/enquiryTransaction": {
    controller: "ThirdPartyChannelController",
    action: "enquiryTransaction",
  },
  "POST /partner/merchant/confirmTransaction": {
    controller: "ThirdPartyChannelController",
    action: "confirmTransaction",
  },
  "POST /thirdparty/agent/confirmTransaction":
    "ThirdPartyChannelController.confirmTransaction",
  "POST /thirdparty/agent/enquiryTransaction":
    "ThirdPartyChannelController.enquiryTransaction",
  "POST /thirdparty/subscriber/confirmTransaction":
    "ThirdPartyChannelController.confirmTransaction",
  "POST /thirdparty/subscriber/enquiryTransaction":
    "ThirdPartyChannelController.enquiryTransaction",
  "POST /thirdparty/agent/enquiryQR": "ThirdPartyChannelController.enquiryQR",

  // hosted form
  "POST /partner/merchant/requestHostedForm":
    "ThirdPartyChannelController.requestHostedForm",
  "POST /thirdparty/merchant/requestExecuteHostedForm":
    "ThirdPartyChannelController.requestExecuteHostedForm",
  "POST /thirdparty/merchant/confirmExecuteHostedForm":
    "ThirdPartyChannelController.confirmExecuteHostedForm",
  "POST /thirdparty/merchant/verifyExecuteHostedForm":
    "ThirdPartyChannelController.verifyExecuteHostedForm",
  "POST /hostedform/checkPhone": "HostedFormController.checkPhone",
  "POST /hostedform/getRequest": "HostedFormController.getRequest",
  "POST /partner/merchant/inquiry":
    "ThirdPartyChannelController.getInfoMerchant",

  "POST /cronjob/token/removeTokenExpired":
    "CronjobController.removeTokenExpired",
  "POST /cronjob/config/refreshConfigs": "CronjobController.refreshConfigs",
  "POST /cronjob/pocket/correctFailedChecksums":
    "CronjobController.correctFailedChecksums",
  "POST /cronjob/agent/resetAgentEndOfDay":
    "CronjobController.resetAgentEndOfDay",
  "POST /cronjob/merchant/resetMerchantEndOfDay":
    "CronjobController.resetMerchantEndOfDay",
  "POST /cronjob/customer/resetCustomerEndOfDay":
    "CronjobController.resetCustomerEndOfDay",
  "POST /cronjob/bankAccount/updateBankAccountExpired":
    "CronjobController.updateBankAccountExpired",
  "POST /cronjob/cashcode/checkMissedExpiredCashCode":
    "CronjobController.checkMissedExpiredCashCode",
  "POST /cronjob/taskqueue/checkMissedImportFile":
    "CronjobController.checkMissedImportFile",

  "POST /private/cashcode/reverseExpiredCashCode":
    "CronjobController.reverseExpiredCashCode",
  "POST /private/taskqueue/startImportFile":
    "CronjobController.startImportFile",

  "POST /admin/province/findProvince": {
    controller: "ProvinceController",
    action: "findProvince",
  },

  "POST /admin/province/createProvince": {
    controller: "ProvinceController",
    action: "createProvince",
    record: true,
  },

  "POST /admin/province/updateProvince": {
    controller: "ProvinceController",
    action: "updateProvince",
    record: true,
  },

  "POST /admin/province/deleteProvince": {
    controller: "ProvinceController",
    action: "deleteProvince",
    record: true,
  },

  "POST /admin/province/exportProvince": {
    controller: "ProvinceController",
    action: "exportProvince",
  },

  // Language
  "POST /admin/language/getListLanguage": {
    controller: "LanguageController",
    action: "getListLanguage",
  },

  // TOWNSHIP- Dev02 ADD FEB 25, 2020
  "POST /admin/township/createTownship": {
    controller: "TownshipController",
    action: "createTownship",
    record: true,
  },

  "POST /admin/township/updateTownship": {
    controller: "TownshipController",
    action: "updateTownship",
    record: true,
  },

  "POST /admin/township/deleteTownship": {
    controller: "TownshipController",
    action: "deleteTownship",
    record: true,
  },

  "POST /admin/township/exportTownship": {
    controller: "TownshipController",
    action: "exportTownship",
  },
  // Dev02 ADD FEB 26, 2020
  "POST /admin/taskqueue/updateStatus": {
    controller: "TaskQueueController",
    action: "updateStatus",
  },

  "POST /admin/cashcode/getCashcodeReport": {
    controller: "CashCodeController",
    action: "getCashcodeReport",
  },
  "POST /admin/cashcode/findCashcodesNotBeReversed": {
    controller: "CashCodeController",
    action: "findCashcodesNotBeReversed",
  },
  "POST /admin/cashcode/findMultiTimesReversedCashcodes": {
    controller: "CashCodeController",
    action: "findMultiTimesReversedCashcodes",
  },
  "POST /admin/cashcode/releaseLockedCashcode": {
    controller: "CashCodeController",
    action: "releaseLockedCashcode",
  },
  "POST /admin/cashcode/lock": {
    controller: "CashCodeController",
    action: "operatorLockCashCode",
  },
  "POST /admin/cashcode/unlock": {
    controller: "CashCodeController",
    action: "operatorUnlockCashCode",
  },

  "POST /admin/transactionDesign/findTransactionDesign": {
    controller: "TransactionDesignVersion",
    action: "findTransactionDesign",
    record: true,
  },
  "POST /admin/transactionDesign/createVersion": {
    controller: "TransactionDesignVersion",
    action: "createVersion",
    record: true,
  },
  "POST /admin/transactionDesign/findVersion": {
    controller: "TransactionDesignVersion",
    action: "findVersion",
  },
  "POST /admin/transactionDesign/updateVersion": {
    controller: "TransactionDesignVersion",
    action: "updateVersion",
    record: true,
  },
  "POST /admin/transactionDesign/activeVersion": {
    controller: "TransactionDesignVersion",
    action: "activeVersion",
    record: true,
  },
  "POST /admin/transactionDesign/deleteVersion": {
    controller: "TransactionDesignVersion",
    action: "deleteVersion",
    record: true,
  },
  "POST /admin/transactionDesign/pushBackVersion": {
    controller: "TransactionDesignHistory",
    action: "pushBackVersion",
    record: true,
  },
  "POST /admin/transactionDesign/findHistory": {
    controller: "TransactionDesignHistory",
    action: "findHistory",
  },

  "POST /apiMerchant/shop/getListShop": {
    controller: "ShopController",
    action: "getListShop",
  },

  // Dev02 add 25/06/2020
  "POST /admin/aggregator/find": {
    controller: "AggregatorController",
    action: "findAggregator",
  },

  "POST /admin/aggregator/create": {
    controller: "AggregatorController",
    action: "createAggregator",
  },

  "POST /admin/aggregator/update": {
    controller: "AggregatorController",
    action: "updateAggregator",
  },

  "POST /admin/aggregator/delete": {
    controller: "AggregatorController",
    action: "deleteAggregator",
  },

  "POST /admin/aggregator/active": {
    controller: "AggregatorController",
    action: "activeAggregator",
  },

  "POST /admin/aggregator/lock": {
    controller: "AggregatorController",
    action: "lockAggregator",
  },

  "POST /admin/aggregator/export": {
    controller: "AggregatorController",
    action: "exportAggregator",
  },

  "POST /admin/aggregator/ownerAggregatorBiller": {
    controller: "AggregatorController",
    action: "ownerAggregatorBiller",
  },

  "POST /admin/aggregator/referrerAggregatorBiller": {
    controller: "AggregatorController",
    action: "referrerAggregatorBiller",
  },

  // Dev02 add 26/06/2020
  "POST /admin/aggregator/searchAggregator": {
    controller: "AggregatorController",
    action: "searchAggregator",
  },

  "POST /admin/clientRole/getRoleForUser": {
    controller: "Core/ClientRoleController",
    action: "getRoleForUser",
  },
  "POST /admin/biller/getList": {
    controller: "BillerController",
    action: "getListBiller",
  },

  "POST /admin/trans/findTransBillerToAggregator": {
    controller: "TransactionController",
    action: "findTransBillerToAggregator",
  },

  "POST /admin/trans/exportTransBillerToAggregator": {
    controller: "TransactionController",
    action: "exportTransBillerToAggregator",
  },

  // Dev02 add 06/07/2020
  "POST /admin/trans/findTransAggregatorToBank": {
    controller: "TransactionController",
    action: "findTransAggregatorToBank",
  },

  "POST /admin/trans/exportTransAggregatorToBank": {
    controller: "TransactionController",
    action: "exportTransAggregatorToBank",
  },

  "POST /admin/config/getCfTransAggregator": {
    controller: "Core/ConfigController",
    action: "getCfTransAggregator",
  },

  "POST /admin/report/aggregatorBillerBalance": {
    controller: "AggregatorController",
    action: "aggregatorBillerBalance",
  },

  //OpenApi for Merchant Portal
  "POST /openapi/merchant/merchantBalance": {
    controller: "OpenApiMerchantController",
    action: "merchantBalance",
  },

  "POST /openapi/merchant/merchantSaleReport": {
    controller: "OpenApiMerchantController",
    action: "merchantSaleReport",
  },

  "POST /openapi/merchant/shopSaleReport": {
    controller: "OpenApiMerchantController",
    action: "shopSaleReport",
  },

  "POST /openapi/merchant/topSellingSubmerchant": {
    controller: "OpenApiMerchantController",
    action: "topSellingSubmerchant",
  },

  "POST /openapi/merchant/transactionByService": {
    controller: "OpenApiMerchantController",
    action: "transactionByService",
  },

  "POST /openapi/merchant/findTransactions": {
    controller: "OpenApiMerchantController",
    action: "findTransactions",
  },

  "POST /openapi/merchant/detailTransaction": {
    controller: "OpenApiMerchantController",
    action: "detailTransaction",
  },

  "POST /openapi/merchant/findShops": {
    controller: "OpenApiMerchantController",
    action: "findShops",
  },

  "POST /openapi/merchant/findShops": {
    controller: "OpenApiMerchantController",
    action: "findShops",
  },

  "POST /openapi/merchant/shopDetail": {
    controller: "OpenApiMerchantController",
    action: "shopDetail",
  },

  "POST /openapi/merchant/createShop": {
    controller: "OpenApiMerchantController",
    action: "createShop",
  },

  "POST /openapi/merchant/updateShop": {
    controller: "OpenApiMerchantController",
    action: "updateShop",
  },

  "POST /openapi/merchant/lockShop": {
    controller: "OpenApiMerchantController",
    action: "lockShop",
  },

  "POST /openapi/merchant/activeShop": {
    controller: "OpenApiMerchantController",
    action: "activeShop",
  },

  "POST /openapi/merchant/findSubmerchants": {
    controller: "OpenApiMerchantController",
    action: "findSubmerchants",
  },

  "POST /openapi/merchant/findSubmerchantList": {
    controller: "OpenApiMerchantController",
    action: "findSubmerchantList",
  },

  "POST /openapi/merchant/submerchantDetail": {
    controller: "OpenApiMerchantController",
    action: "submerchantDetail",
  },

  "POST /openapi/merchant/lockSubmerchant": {
    controller: "OpenApiMerchantController",
    action: "lockSubmerchant",
  },

  "POST /openapi/merchant/activeSubmerchant": {
    controller: "OpenApiMerchantController",
    action: "activeSubmerchant",
  },

  "POST /openapi/merchant/createSubmerchant": {
    controller: "OpenApiMerchantController",
    action: "createSubmerchant",
  },

  "POST /openapi/merchant/updateSubmerchant": {
    controller: "OpenApiMerchantController",
    action: "updateSubmerchant",
  },
  "POST /openapi/merchant/login": {
    controller: "OpenApiMerchantController",
    action: "login",
  },

  "POST /openapi/merchant/verifyLogin": {
    controller: "OpenApiMerchantController",
    action: "verifyLogin",
  },

  "POST /openapi/merchant/uploadImage": {
    controller: "OpenApiMerchantController",
    action: "uploadImage",
  },

  "POST /openapi/merchant/findConfig": {
    controller: "OpenApiMerchantController",
    action: "findConfig",
  },

  "POST /openapi/merchant/findServiceList": {
    controller: "OpenApiMerchantController",
    action: "findServiceList",
  },

  "POST /openapi/merchant/findShopList": {
    controller: "OpenApiMerchantController",
    action: "findShopList",
  },

  "POST /openapi/merchant/shopList": {
    controller: "OpenApiMerchantController",
    action: "shopList",
  },

  "POST /openapi/merchant/getPoint": {
    controller: "OpenApiMerchantController",
    action: "getPoint",
  },

  "POST /openapi/merchant/earnPointHistory": {
    controller: "OpenApiMerchantController",
    action: "earnPointHistory",
  },

  "POST /openapi/merchant/settlementPointHistory": {
    controller: "OpenApiMerchantController",
    action: "settlementPointHistory",
  },

  "POST /openapi/merchant/settlementPoint": {
    controller: "OpenApiMerchantController",
    action: "settlementPoint",
  },

  "POST /openapi/merchant/createApiKey": {
    controller: "OpenApiMerchantController",
    action: "createApiKey",
  },

  "POST /openapi/merchant/findApiKeys": {
    controller: "OpenApiMerchantController",
    action: "findApiKeys",
  },

  "POST /openapi/merchant/onlineMerchantApis": {
    controller: "OpenApiMerchantController",
    action: "onlineMerchantApis",
  },

  "POST /openapi/merchant/detailApiKey": {
    controller: "OpenApiMerchantController",
    action: "detailApiKey",
  },

  "POST /openapi/merchant/updateApiKey": {
    controller: "OpenApiMerchantController",
    action: "updateApiKey",
  },

  "POST /openapi/merchant/enableApiKey": {
    controller: "OpenApiMerchantController",
    action: "enableApiKey",
  },

  "POST /openapi/merchant/revokeApiKey": {
    controller: "OpenApiMerchantController",
    action: "revokeApiKey",
  },

  "POST /openapi/merchant/deviceList": {
    controller: "OpenApiMerchantController",
    action: "deviceList",
  },

  "POST /openapi/merchant/removeDevice": {
    controller: "OpenApiMerchantController",
    action: "removeDevice",
  },

  "POST /openapi/merchant/createDevice": {
    controller: "OpenApiMerchantController",
    action: "createDevice",
  },

  "POST /openapi/merchant/changePassword": {
    controller: "OpenApiMerchantController",
    action: "changePassword",
  },
  "POST /openapi/merchant/logout": {
    controller: "OpenApiMerchantController",
    action: "logout",
  },

  "POST /openapi/merchant/findChannels": {
    controller: "OpenApiMerchantController",
    action: "findChannels",
  },

  "POST /corporate/v1/user/exportCashCode": {
    controller: "CorporateChannelController",
    action: "exportCashCode",
  },

  "POST /corporate/v1/transaction/GetTransWithServiceCode": {
    controller: "CorporateChannelController",
    action: "getReportTransToCorporate",
  },

  "POST /corporate/v1/user/getCashCollectionList": {
    controller: "CorporateChannelController",
    action: "getCashCollectionList",
  },

  "POST /corporate/v1/user/exportCashCollectionList": {
    controller: "CorporateChannelController",
    action: "exportCashCollectionList",
  },
  "POST /corporate/v1/user/inquiryAccountBalance": {
    controller: "CorporateChannelController",
    action: "inquiryAccountBalance",
  },
  "POST /corporate/v1/user/calculateFee": {
    controller: "CorporateChannelController",
    action: "calculateFee",
  },

  //OpenApi for Merchant Portal

  "POST /admin/authHistory/listHistory": {
    controller: "Core/AuthHistoryController",
    action: "listHistory",
  },
  "POST /admin/authHistory/detailHistory": {
    controller: "Core/AuthHistoryController",
    action: "detailHistory",
  },
  "POST /admin/authHistory/logOutDevice": {
    controller: "Core/AuthHistoryController",
    action: "logOutDeviceAdmin",
    record: true,
  },

  //Auth History
  "POST /admin/auth/list": {
    controller: "Core/AuthController",
    action: "listAuth",
  },
  "POST /admin/auth/detail": {
    controller: "Core/AuthController",
    action: "detailAuth",
  },
  "POST /admin/auth/removeDevice": {
    controller: "Core/AuthController",
    action: "removeDeviceAuth",
    record: true,
  },
  "POST /admin/auth/removeEvent": {
    controller: "Core/AuthController",
    action: "removeEventAuth",
    record: true,
  },
  "POST /admin/auth/unlockAuth": {
    controller: "Core/AuthController",
    action: "unlockAuth",
    record: true,
  },

  "POST /corporate/v1/user/login": {
    controller: "CorporateChannelController",
    action: "login",
  },
  "POST /corporate/v1/user/listCorporate": {
    controller: "CorporateChannelController",
    action: "listCorporate",
  },
  "POST /corporate/v1/user/detailCorporate": {
    controller: "CorporateChannelController",
    action: "detailCorporate",
  },
  "POST /corporate/v1/user/bankAccount": {
    controller: "CorporateChannelController",
    action: "findBankAccount",
  },
  "POST /corporate/v1/transaction/confirmTransaction": {
    controller: "CorporateChannelController",
    action: "confirmTransaction",
  },
  "POST /corporate/v1/transaction/requestTransaction": {
    controller: "CorporateChannelController",
    action: "requestTransaction",
  },
  "POST /corporate/v1/transaction/verifyTransaction": {
    controller: "CorporateChannelController",
    action: "verifyTransaction",
  },
  "POST /corporate/v1/user/checkPhone": {
    controller: "CorporateChannelController",
    action: "checkPhone",
  },
  "POST /corporate/v1/transaction/history": {
    controller: "CorporateChannelController",
    action: "transHistory",
  },
  "POST /corporate/v1/user/profile": {
    controller: "CorporateChannelController",
    action: "profile",
  },
  "POST /corporate/v1/user/listCashCode": {
    controller: "CorporateChannelController",
    action: "listCashCode",
  },
  "POST /corporate/v1/user/checkBankAccount": {
    controller: "CorporateChannelController",
    action: "checkBankAccount",
  },
  "POST /corporate/v1/customer/checkExistedByPhone": {
    controller: "CorporateChannelController",
    action: "checkExistedCustomerByPhone",
  },
  // Dev02 ADD 22/01/2021
  "POST /api/paymentGateway/callback": {
    controller: "PaymentGateWayController",
    action: "pgwCallback",
  },
  // Dev02 ADD 27/01/2021
  "POST /admin/mpu/requestInquiry": {
    controller: "PaymentGateWayController",
    action: "inquiryTransForMPU",
  },

  "POST /admin/mpu/requestVoid": {
    controller: "PaymentGateWayController",
    action: "voidTransForMPU",
  },

  // GL Settlement - Dev02 add 20/01/2021
  "POST /admin/glsettlement/getService": {
    controller: "GLSettlementController",
    action: "getServiceForGLSettlement",
  },
  "POST /admin/glsettlement/findTrans": {
    controller: "GLSettlementController",
    action: "findTransGLSettlement",
  },
  "POST /admin/glsettlement/exportTrans": {
    controller: "GLSettlementController",
    action: "exportTransGLSettlement",
  },
  "POST /admin/glsettlement/getAccountInform": {
    controller: "GLSettlementController",
    action: "getAccountInform",
  },
  // End

  // Dev02 add 26/01/2021
  "POST /admin/report/findTxnPaymentGateway": {
    controller: "ReportController",
    action: "findTxnPaymentGateway",
  },

  "POST /admin/report/exportTxnPaymentGateway": {
    controller: "ReportController",
    action: "exportTxnPaymentGateway",
  },

  "POST /admin/report/getInformTransPaymentGateway": {
    controller: "ReportController",
    action: "getInformTransPaymentGateway",
  },
  //Data Sourcode
  "POST /admin/sources/list": {
    controller: "DataSourceController",
    action: "listSource",
  },

  "POST /api/paymentGateway/reverseTxn": {
    controller: "PaymentGateWayController",
    action: "reverseTxnPaymentGateway",
    record: true,
  },

  "POST /admin/report/findGlDetailPMG": {
    controller: "ReportController",
    action: "findGlDetailPMG",
  },

  "POST /admin/report/expGlDetailPMG": {
    controller: "ReportController",
    action: "expGlDetailPMG",
  },

  // Dev02 add 02/02/2021
  "POST /admin/report/getReport": {
    controller: "RPReportController",
    action: "adminGetReport",
    record: true,
  },

  "POST /admin/report/retryGetReport": {
    controller: "RPReportController",
    action: "retryGetReport",
  },

  "POST /admin/report/findReport": {
    controller: "RPReportController",
    action: "findCBMReport",
  },

  "POST /admin/officer/updateFirebaseToken": {
    controller: "OfficerController",
    action: "updateFirebaseToken",
  },

  // WORKFLOW

  "POST /admin/workflow/createRequest": {
    controller: "WFRequestController",
    action: "createWFRequest",
    record: true,
  },
  "POST /admin/workflow/createWFRequestMultiple": {
    controller: "WFRequestController",
    action: "createWFRequestMultiple",
    record: true,
  },

  "POST /admin/workflow/verifyRequest": {
    controller: "WFRequestController",
    action: "verifyWFRequest",
    record: true,
  },

  "POST /admin/workflow/resendOTP": {
    controller: "WFRequestController",
    action: "resendOTP",
  },

  "POST /admin/workflow/processRequest": {
    controller: "WFRequestController",
    action: "processRequest",
    record: true,
  },
  "POST /admin/workflow/processVerification": {
    controller: "WFRequestController",
    action: "processVerification",
    record: true,
  },
  "POST /admin/workflow/getListTask": {
    controller: "WFRequestController",
    action: "getListTask",
  },
  "POST /admin/workflow/detailTask": {
    controller: "WFRequestController",
    action: "detailTask",
    record: true,
  },
  "POST /admin/workflow/detailBatchRevesal": {
    controller: "WFRequestController",
    action: "detailBatchRevesal",
    record: true,
  },
  "POST /admin/workflow/detailBatchLockSubscriber": {
    controller: "WFRequestController",
    action: "detailBatchLockSubscriber",
  },
  "POST /admin/workflow/detailBatchCloseAgent": {
    controller: "WFRequestController",
    action: "detailBatchCloseAgent",
  },
  "POST /admin/workflow/detailBatchDisableSecretCode": {
    controller: "WFRequestController",
    action: "detailBatchDisableSecretCode",
  },
  "POST /admin/workflow/detailOperatorCashInByBatch": {
    controller: "WFRequestController",
    action: "detailOperatorCashInByBatch",
  },
  "POST /admin/workflow/detailOperatorCashOutByBatch": {
    controller: "WFRequestController",
    action: "detailOperatorCashOutByBatch",
  },

  "POST /admin/workflow/getFlow": {
    controller: "WFFlowController",
    action: "getFlow",
  },
  "POST /admin/workflow/detailFlow": {
    controller: "WFFlowController",
    action: "detailFlow",
  },
  "POST /admin/workflow/getMyFlow": {
    controller: "WFFlowController",
    action: "getMyFlow",
  },
  "POST /admin/workflow/userGetFlow": {
    controller: "WFFlowController",
    action: "userGetDetailFlow",
  },
  "POST /admin/workflow/enquiryAPI": {
    controller: "WFFlowController",
    action: "enquiryAPI",
    record: true,
  },
  "POST /admin/workflow/createFlow": {
    controller: "WFFlowController",
    action: "createFlow",
    record: true,
  },
  "POST /admin/workflow/updateFlow": {
    controller: "WFFlowController",
    action: "updateFlow",
    record: true,
  },
  "POST /admin/workflow/deleteFlow": {
    controller: "WFFlowController",
    action: "deleteFlow",
    record: true,
  },
  "POST /admin/workflow/deleteFlow": {
    controller: "WFFlowController",
    action: "deleteFlow",
    record: true,
  },
  "POST /admin/workflow/activeFlow": {
    controller: "WFFlowController",
    action: "activeFlow",
    record: true,
  },
  "POST /admin/workflow/lockFlow": {
    controller: "WFFlowController",
    action: "lockFlow",
    record: true,
  },

  "POST /admin/workflow/getMyRequest": {
    controller: "WFRequestController",
    action: "getMyRequest",
  },

  "POST /admin/workflow/adminGetRequest": {
    controller: "WFRequestController",
    action: "adminGetRequest",
  },

  "POST /admin/workflow/adminGetOverviewRequest": {
    controller: "WFRequestController",
    action: "adminGetOverviewRequest",
  },

  "POST /admin/workflow/adminGetRequestSummary": {
    controller: "WFRequestController",
    action: "adminGetRequestSummary",
  },

  "POST /admin/workflow/getNotification": {
    controller: "Core/NotificationController",
    action: "getNtfForWorkflow",
  },

  "POST /admin/workflow/getFlowConfig": {
    controller: "WFFlowConfigController",
    action: "getFlowConfig",
  },

  "POST /admin/workflow/createOrUpdateFlowConfig": {
    controller: "WFFlowConfigController",
    action: "createOrUpdateFlowConfig",
    record: true,
  },

  "POST /admin/file/uploadMultiple": {
    controller: "Core/ImageController",
    action: "uploadMultipleFile",
  },

  "POST /admin/workflow/detailRequest": {
    controller: "WFRequestController",
    action: "detailRequest",
  },
  "POST /admin/config/getConfigFirebase": {
    controller: "Core/ConfigController",
    action: "getConfigFirebase",
  },

  "POST /api/beneficiary/list": {
    controller: "BeneficiaryController",
    action: "listBeneficiary",
  },
  "POST /api/beneficiary/remove": {
    controller: "BeneficiaryController",
    action: "removeBeneficiary",
  },
  "POST /api/beneficiary/sort": {
    controller: "BeneficiaryController",
    action: "sortBeneficiary",
  },
  "POST /api/beneficiary/rename": {
    controller: "BeneficiaryController",
    action: "setFavouriteNameBeneficiary",
  },
  "POST /api/beneficiary/create": {
    controller: "BeneficiaryController",
    action: "createBeneficiary",
  },
  "POST /api/beneficiary/edit": {
    controller: "BeneficiaryController",
    action: "updateBeneficiary",
  },

  // Dev02 add 19/04/2021
  "POST /admin/agent/advanceConfig": {
    controller: "AgentController",
    action: "fnUpdateAdvanceConfig",
  },

  "POST /admin/aggregator/advanceConfig": {
    controller: "AggregatorController",
    action: "fnUpdateAdvanceConfig",
  },

  "POST /admin/biller/advanceConfig": {
    controller: "BillerController",
    action: "fnUpdateAdvanceConfig",
  },

  "POST /admin/customer/advanceConfig": {
    controller: "CustomerController",
    action: "fnUpdateAdvanceConfig",
  },

  "POST /admin/merchant/advanceConfig": {
    controller: "MerchantController",
    action: "fnUpdateAdvanceConfig",
    record: true,
  },

  "POST /admin/accountConfig/getConfig": {
    controller: "AccountConfigController",
    action: "getConfig",
  },

  "POST /admmin/service/getListServiceOprtCashOut": {
    controller: "ServiceController",
    action: "getListServiceOprtCashOut",
  },

  "POST /admin/trans/findTxnoprtCashOut": {
    controller: "TransHistoryController",
    action: "findTxnoprtCashOut",
  },

  "POST /admin/transaction/agentDailyTxnReport": {
    controller: "ReportController",
    action: "agentDailyTxnReport",
  },

  "POST /admin/service/getListServiceRelatedAgent": {
    controller: "ServiceController",
    action: "getListServiceRelatedAgent",
  },

  "POST /admin/transaction/exportAgentDailyTxnReport": {
    controller: "ReportController",
    action: "exportAgentDailyTxnReport",
  },

  "POST /admin/country/create": {
    controller: "CountryController",
    action: "createCountry",
    record: true,
  },

  "POST /admin/country/update": {
    controller: "CountryController",
    action: "updateCountry",
    record: true,
  },

  "POST /admin/country/delete": {
    controller: "CountryController",
    action: "deleteCountry",
    record: true,
  },

  "POST /admin/country/find": {
    controller: "CountryController",
    action: "findCountry",
  },

  "POST /admin/district/create": {
    controller: "DistrictController",
    action: "createDistrict",
    record: true,
  },

  "POST /admin/district/update": {
    controller: "DistrictController",
    action: "updateDistrict",
    record: true,
  },

  "POST /admin/district/delete": {
    controller: "DistrictController",
    action: "deleteDistrict",
    record: true,
  },

  "POST /admin/district/getAllDistrict": {
    controller: "DistrictController",
    action: "getAllDistrict",
  },

  "POST /admin/agentCategory/update": {
    controller: "AgentCategoryController",
    action: "updateAgentCategory",
  },

  "POST /admin/agentCategory/delete": {
    controller: "AgentCategoryController",
    action: "deleteCategory",
  },

  "POST /admin/agentCategory/lock": {
    controller: "AgentCategoryController",
    action: "lockAgentCategory",
  },

  "POST /admin/agentCategory/active": {
    controller: "AgentCategoryController",
    action: "activeAgentCategory",
  },

  "POST /api/country/clientGetCountry": {
    controller: "CountryController",
    action: "clientGetCountry",
  },

  "POST /admin/config/getConfigPasswordOfficer": {
    controller: "Core/ConfigController",
    action: "getConfigPasswordOfficer",
  },

  "POST /admin/cashin/findTxnOprtCashInToCorporate": {
    controller: "CashInController",
    action: "findTxnOprtCashInToCorporate",
  },

  "POST /admin/cashin/getServiceOperatorCashInToCorporate": {
    controller: "CashInController",
    action: "getServiceOperatorCashInToCorporate",
  },

  "POST /admin/corporate/advanceConfig": {
    controller: "CorporateCustomerController",
    action: "fnUpdateAdvanceConfig",
  },

  "POST /admin/version/findVersion": {
    controller: "VersionController",
    action: "findVersions",
    record: true,
  },

  "POST /admin/version/versionHistory": {
    controller: "VersionController",
    action: "versionHistory",
  },

  "POST /admin/permission/getAllWebMerchantPermission": {
    controller: "MerchantPermissionController",
    action: "getAllWebMerchantPermission",
  },

  "POST /admin/clientMenu/find": {
    controller: "ClientMenuController",
    action: "findClientMenu",
  },

  "POST /admin/clientMenu/create": {
    controller: "ClientMenuController",
    action: "createClientMenu",
  },

  "POST /admin/clientMenu/update": {
    controller: "ClientMenuController",
    action: "updateClientMenu",
  },

  "POST /admin/clientMenu/delete": {
    controller: "ClientMenuController",
    action: "deleteClientMenu",
  },

  "POST /admin/clientMenu/active": {
    controller: "ClientMenuController",
    action: "activeClientMenu",
  },

  "POST /admin/clientMenu/inactive": {
    controller: "ClientMenuController",
    action: "inactiveClientMenu",
  },

  "POST /admin/clientMenu/getAll": {
    controller: "ClientMenuController",
    action: "adminGetAllClientMenu",
  },

  "POST /admin/config/getConfigByCode": {
    controller: "Core/ConfigController",
    action: "getConfigByCode",
  },

  "POST /admin/transaction/operatorFindAdjustmentTxn": {
    controller: "TransactionController",
    action: "operatorFindAdjustmentTxn",
  },

  "POST /admmin/service/getListServiceOprtCashIn": {
    controller: "ServiceController",
    action: "getListServiceOprtCashIn",
  },

  "POST /admin/trans/findTxnoprtCashIn": {
    controller: "TransHistoryController",
    action: "findTxnoprtCashIn",
  },

  "POST /admin/transaction/merchantDailyTxnReport": {
    controller: "ReportController",
    action: "merchantDailyTxnReport",
  },

  "POST /admin/service/getListServiceRelatedMerchant": {
    controller: "ServiceController",
    action: "getListServiceRelatedMerchant",
  },

  "POST /admin/transaction/exportMerchantDailyTxnReport": {
    controller: "ReportController",
    action: "exportMerchantDailyTxnReport",
  },

  "POST /api/transaction/checkTransaction": {
    controller: "TransactionController",
    action: "checkTransaction",
  },

  "POST /api/transaction/calculateAmountByVoucher": {
    controller: "TransactionController",
    action: "calculateAmountByVoucher",
  },

  // batch job management
  "POST /admin/runner/createRunner": {
    controller: "batchmng/RunnerController",
    action: "createRunner",
    record: true,
  },

  "POST /admin/runner/updateRunner": {
    controller: "batchmng/RunnerController",
    action: "updateRunner",
    record: true,
  },

  "POST /admin/batch/createBatch": {
    controller: "batchmng/RunnerController",
    action: "createBatch",
    record: true,
  },

  "POST /admin/batch/updateBatch": {
    controller: "batchmng/RunnerController",
    action: "updateBatch",
    record: true,
  },

  "POST /admin/job/createJob": {
    controller: "batchmng/RunnerController",
    action: "createJob",
    record: true,
  },

  "POST /admin/job/updateJob": {
    controller: "batchmng/RunnerController",
    action: "updateJob",
    record: true,
  },

  "POST /admin/job/findJobs": {
    controller: "batchmng/JobController",
    action: "findJobs",
  },

  "POST /admin/job/allJobs": {
    controller: "batchmng/JobController",
    action: "getAllJobs",
  },

  "POST /admin/batch/findBatchJobs": {
    controller: "batchmng/BatchJobController",
    action: "findBatchJobs",
  },

  "POST /admin/runner/findRunners": {
    controller: "batchmng/RunnerController",
    action: "findRunners",
  },

  "POST /admin/batch/allBatchJobs": {
    controller: "batchmng/BatchJobController",
    action: "getAllBatchJobs",
  },

  "POST /admin/batch/detailBatch": {
    controller: "batchmng/BatchJobController",
    action: "detailBatchJobs",
  },

  "POST /admin/runner/history": {
    controller: "batchmng/RunnerController",
    action: "findRunnerHistory",
  },

  "POST /admin/runner/retry": {
    controller: "batchmng/RunnerController",
    action: "retryRunner",
  },

  "POST /admin/job/retry": {
    controller: "batchmng/RunnerController",
    action: "retryJob",
  },

  "POST /admin/batch/retry": {
    controller: "batchmng/RunnerController",
    action: "retryBatch",
  },

  "POST /admin/runner/historyDetail": {
    controller: "batchmng/RunnerController",
    action: "runnerHistoryDetail",
  },

  "POST /admin/batch/findBatchHistory": {
    controller: "batchmng/BatchJobController",
    action: "findBatchHistory",
  },

  "POST /admin/batch/batchHistoryDetail": {
    controller: "batchmng/BatchJobController",
    action: "batchHistoryDetail",
  },

  "POST /admin/job/findJobHistory": {
    controller: "batchmng/JobController",
    action: "findJobHistory",
  },

  "POST /admin/runner/activeRunner": {
    controller: "batchmng/RunnerController",
    action: "activeRunner",
    record: true,
  },

  "POST /admin/runner/inactiveRunner": {
    controller: "batchmng/RunnerController",
    action: "inactiveRunner",
    record: true,
  },

  "POST /admin/batch/activeBatchJob": {
    controller: "batchmng/BatchJobController",
    action: "activeBatchJob",
    record: true,
  },

  "POST /admin/batch/inactiveBatchJob": {
    controller: "batchmng/BatchJobController",
    action: "inactiveBatchJob",
    record: true,
  },

  "POST /admin/job/activeJob": {
    controller: "batchmng/JobController",
    action: "activeJob",
    record: true,
  },

  "POST /admin/job/inactiveJob": {
    controller: "batchmng/JobController",
    action: "inactiveJob",
    record: true,
  },
  // end batch job management

  "POST /admin/corporateCustomer/findCorpProduct": {
    controller: "CorporateCustomerController",
    action: "findCorpProduct",
  },

  "POST /admin/corporateCustomer/createCorpProduct": {
    controller: "CorporateCustomerController",
    action: "createCorpProduct",
  },

  "POST /admin/corporateCustomer/updateCorpProduct": {
    controller: "CorporateCustomerController",
    action: "updateCorpProduct",
  },

  "POST /admin/corporateCustomer/deleteCorpProduct": {
    controller: "CorporateCustomerController",
    action: "deleteCorpProduct",
  },

  "POST /admin/corporateCustomer/updateStatusCorpProduct": {
    controller: "CorporateCustomerController",
    action: "updateStatusCorpProduct",
  },

  "POST /admin/corporateCustomer/getMISScheduler": {
    controller: "CorporateCustomerController",
    action: "getMISScheduler",
  },

  "POST /admin/corporateCustomer/updateMISScheduler": {
    controller: "CorporateCustomerController",
    action: "updateMISScheduler",
  },

  "POST /admin/corporateCustomer/getCorporateFee": {
    controller: "CorporateCustomerController",
    action: "getCorporateFee",
  },
  "POST /admin/corporateCustomer/updateCorporateFee": {
    controller: "CorporateCustomerController",
    action: "updateCorporateFee",
  },

  "POST /admin/service/getServiceForCashCollection": {
    controller: "ServiceController",
    action: "getServiceForCashCollection",
  },

  "POST /admin/billerForm/adminGetBFCorp": {
    controller: "BillerFormController",
    action: "adminGetBFCorp",
  },

  "POST /api/user/getCorpProd": {
    controller: "CorpProductController",
    action: "getCorpProd",
  },

  "POST /api/user/getCollectionForm": {
    controller: "CorpProductController",
    action: "getCollectionForm",
  },

  "POST /api/user/getFavouriteCorporate": {
    controller: "CorpProductController",
    action: "getFavouriteCorporate",
  },

  "POST /api/user/updateFavouriteCorporate": {
    controller: "UserController",
    action: "updateFavouriteCorporate",
  },

  "POST /admin/user/queryUserBankLinkage": {
    controller: "UserController",
    action: "queryUserBankLinkage",
  },

  "POST /admin/user/queryBankInfo": {
    controller: "UserController",
    action: "queryBankInfo",
  },

  "POST /api/user/getBankInfo": {
    controller: "UserController",
    action: "userGetBankInfo",
  },

  "POST /admin/request/findBankLinkageReq": {
    controller: "WFRequestController",
    action: "adminFindBankLinkageRequest",
  },

  "POST /admin/request/uploadFile": {
    controller: "WFRequestController",
    action: "uploadFile",
  },

  "POST /api/user/getCorporateList": {
    controller: "UserController",
    action: "userGetCorporateList",
  },

  "POST /api/user/getDepartment": {
    controller: "UserController",
    action: "userGetDepartment",
  },

  "POST /api/user/getEmployeeInfo": {
    controller: "UserController",
    action: "userGetEmployeeInfo",
  },

  "POST /api/user/getEmployeeInfoV2": {
    controller: "UserController",
    action: "userGetEmployeeInfoV2",
  },

  "POST /api/user/getEmployeeInfoV3": {
    controller: "UserController",
    action: "userGetEmployeeInfoV3",
  },

  "POST /openapi/transactionHistory/inquiryTransaction": {
    controller: "TransHistoryController",
    action: "inquiryTransaction",
  },

  "POST /admin/report/customerBalance": {
    controller: "ReportController",
    action: "customerBalanceReport",
  },

  "POST /admin/report/exportCustomerBalance": {
    controller: "ReportController",
    action: "exportCustomerBalanceReport",
  },

  "POST /api/user/getPartiesList": {
    controller: "UserController",
    action: "getPartiesList",
  },

  "POST /api/user/checkUserInOtherParty": {
    controller: "UserController",
    action: "checkUserInOtherParty",
  },

  "POST /api/user/getCustomBucket": {
    controller: "UserController",
    action: "getCustomBucket",
  },
  "POST /api/user/userGetTownship": {
    controller: "UserController",
    action: "userGetTownship",
  },

  "POST /admin/blacklist/list": {
    controller: "BlacklistController",
    action: "listBlacklist",
    record: true,
  },
  "POST /admin/blacklist/add": {
    controller: "BlacklistController",
    action: "addBlacklist",
    record: true,
  },
  "POST /admin/blacklist/update": {
    controller: "BlacklistController",
    action: "updateBlacklist",
    record: true,
  },
  "POST /admin/blacklist/delete": {
    controller: "BlacklistController",
    action: "deleteBlacklist",
    record: true,
  },

  // security question
  "POST /admin/securityQuestion/find": {
    controller: "SecurityQuestionController",
    action: "findSecurityQuestion",
  },
  "POST /admin/securityQuestion/create": {
    controller: "SecurityQuestionController",
    action: "createSecurityQuestion",
  },
  "POST /admin/securityQuestion/update": {
    controller: "SecurityQuestionController",
    action: "updateSecurityQuestion",
  },
  "POST /admin/securityQuestion/activate": {
    controller: "SecurityQuestionController",
    action: "activateSecurityQuestion",
  },
  "POST /admin/securityQuestion/inactivate": {
    controller: "SecurityQuestionController",
    action: "inactivateSecurityQuestion",
  },
  "POST /admin/securityQuestion/delete": {
    controller: "SecurityQuestionController",
    action: "deleteSecurityQuestion",
  },
  "POST /admin/securityQuestion/saveAdvanceSecurityQuestion": {
    controller: "SecurityQuestionController",
    action: "saveAdvanceSecurityQuestion",
  },

  //Dataset management
  "POST /admin/dataset/findDataset": {
    controller: "DataSetController",
    action: "findDataset",
  },

  "POST /admin/dataset/createDataset": {
    controller: "DataSetController",
    action: "createDataset",
    record: true,
  },

  "POST /admin/dataset/updateDataset": {
    controller: "DataSetController",
    action: "updateDataset",
    record: true,
  },

  "POST /admin/dataset/deleteDataset": {
    controller: "DataSetController",
    action: "deleteDataset",
    record: true,
  },
  "POST /admin/dataset/detailDataset": {
    controller: "DataSetController",
    action: "detailDataset",
    record: true,
  },

  //CRUD records
  "POST /admin/dataset/findRecords": {
    controller: "DataSetController",
    action: "findRecords",
  },
  "POST /admin/dataset/createRecords": {
    controller: "DataSetController",
    action: "createRecords",
  },
  "POST /admin/dataset/updateRecords": {
    controller: "DataSetController",
    action: "updateRecords",
  },
  "POST /admin/dataset/deleteRecords": {
    controller: "DataSetController",
    action: "deleteRecords",
  },
  "POST /admin/dataset/getRecords": {
    controller: "DataSetController",
    action: "getDatasetRecords",
  },

  // Tax
  "POST /admin/tax/createTax": {
    controller: "TaxController",
    action: "createTax",
    record: true,
  },
  "POST /admin/tax/updateTax": {
    controller: "TaxController",
    action: "updateTax",
    record: true,
  },
  "POST /admin/tax/findTaxs": {
    controller: "TaxController",
    action: "findTaxs",
  },
  "POST /admin/tax/activateTax": {
    controller: "TaxController",
    action: "activateTax",
    record: true,
  },
  "POST /admin/tax/lockTax": {
    controller: "TaxController",
    action: "lockTax",
    record: true,
  },
  "POST /admin/tax/deleteTax": {
    controller: "TaxController",
    action: "deleteTax",
    record: true,
  },
  "POST /api/user/requestService": "TransactionController.requestService",
  "POST /api/config/export": {
    controller: "Core/ConfigController",
    action: "exportConfig",
  },

  "POST /api/config/import": {
    controller: "Core/ConfigController",
    action: "importConfig",
  },
  "POST /admin/transaction/requestTransaction": {
    controller: "TransactionController",
    action: "adminRequestTransaction",
    record: true,
  },
  "POST /admin/consent/getListConsent": {
    controller: "ConsentController",
    action: "getListConsent",
    record: true,
  },
  "POST /admin/consent/getListTypeCurency": {
    controller: "ConsentController",
    action: "getListTypeCurency",
    record: true,
  },
  "POST /api/user/requestVerifyEmail": {
    controller: "EmailVerificationController",
    action: "requestVerifyEmail",
  },
  "GET /api/user/verifyEmail": {
    controller: "EmailVerificationController",
    action: "verifyEmail",
  },

  "POST /admin/workflow/detailBatchAdjustment": {
    controller: "WFRequestController",
    action: "detailBatchAdjustment",
  },

  "POST /admin/fraudManagement/findFrauds": {
    controller: "FraudManagementController",
    action: "findFrauds",
  },

  "POST /admin/fraudManagement/getTransactions": {
    controller: "FraudManagementController",
    action: "getTransactions",
    record: true,
  },

  "POST /admin/fraudManagement/updateStatusFraud": {
    controller: "FraudManagementController",
    action: "updateStatusFraud",
    record: true,
  },

  "POST /admin/fraudManagement/exportListFrauds": {
    controller: "FraudManagementController",
    action: "exportListFrauds",
    record: true,
  },

  "POST /api/user/newUseRequestVerifyEmail": {
    controller: "EmailVerificationController",
    action: "newUseRequestVerifyEmail",
  },
  "GET /api/user/newUserVerifyEmail": {
    controller: "EmailVerificationController",
    action: "newUserVerifyEmail",
  },

  "POST /admin/config/list": {
    controller: "GlobalConfigController",
    action: "getListGlbConfig",
  },
  "POST /admin/config/detail": {
    controller: "GlobalConfigController",
    action: "getDetailGlbConfig",
  },
  "POST /admin/config/create": {
    controller: "GlobalConfigController",
    action: "createGlbConfig",
    record: true,
  },

  "POST /admin/config/update": {
    controller: "GlobalConfigController",
    action: "updateGlbConfig",
    record: true,
  },

  "POST /admin/config/activate": {
    controller: "GlobalConfigController",
    action: "activateGlbConfig",
  },
  "POST /admin/config/delete": {
    controller: "GlobalConfigController",
    action: "deleteGlbConfig",
  },

  "POST /api/transaction/getMerchantTransHistory": {
    controller: "TransactionController",
    action: "customerGetHistoryMerchant",
  },
  "POST /api/transaction/getDetailMerchantTransHistory": {
    controller: "TransactionController",
    action: "customerGetDetailTransMerchant",
  },

  "POST /api/errorMessage/refreshCache": {
    controller: "ErrorMessage",
    action: "refreshCache",
  },
  "POST /admin/errorMessage/getListErrorMessage": {
    controller: "ErrorMessageController",
    action: "getListErrorMessage",
  },
  "POST /admin/errorMessage/createErrorMessage": {
    controller: "ErrorMessageController",
    action: "createErrorMessage",
    record: true,
  },
  "POST /admin/errorMessage/updateErrorMessage": {
    controller: "ErrorMessageController",
    action: "updateErrorMessage",
    record: true,
  },
  "POST /admin/errorMessage/deleteErrorMessage": {
    controller: "ErrorMessageController",
    action: "deleteErrorMessage",
    record: true,
  },
  "POST /api/user/checkMpin": {
    controller: "UserController",
    action: "checkMpin",
  },
  "POST /api/user/validatePassword": {
    controller: "UserController",
    action: "validatePassword",
  },
  "POST /api/user/forceValidatePassword": {
    controller: "UserController",
    action: "forceValidatePassword",
  },
  "POST /admin/corporate/getDetailCorporate": {
    controller: "CorporateCustomerController",
    action: "getDetailCorporate",
  },
  "POST /api/user/validateUniqueKYC": {
    controller: "UserController",
    action: "validateUniqueKYC",
  },
  "POST /api/user/newUserValidatePassword": {
    controller: "UserController",
    action: "newUserValidatePassword",
  },
  "POST /api/user/customerValidateUniqueKYC": {
    controller: "UserController",
    action: "customerValidateUniqueKYC",
  },
  "POST /admin/corporate/lockCorporate": {
    controller: "CorporateCustomerController",
    action: "lockCorporate",
    record: true,
  },
  "POST /admin/corporate/activeCorporate": {
    controller: "CorporateCustomerController",
    action: "activeCorporate",
    record: true,
  },
  "POST /admin/corporate/closedCorporate": {
    controller: "CorporateCustomerController",
    action: "closedCorporate",
    record: true,
  },
  "POST /admin/corporate/corporatePockets": {
    controller: "CorporateCustomerController",
    action: "corporatePockets",
    record: true,
  },
  "POST /api/agent/agentValidateUniqueKYC": {
    controller: "UserController",
    action: "agentValidateUniqueKYC",
  },

  "POST /api/user/auth": {
    controller: "UserController",
    action: "auth",
  },

  // custom function
  "POST /admin/custom/testFn": {
    controller: "CustomFunctionController",
    action: "testFunction",
  },
  "POST /admin/custom/listFn": {
    controller: "CustomFunctionController",
    action: "listFunctions",
  },
  "POST /admin/custom/createFn": {
    controller: "CustomFunctionController",
    action: "createFunction",
  },
  "POST /admin/custom/updateFn": {
    controller: "CustomFunctionController",
    action: "updateFunction",
  },

  "POST /admin/custom/activateFn": {
    controller: "CustomFunctionController",
    action: "activateFunction",
  },

  "POST /admin/custom/deactivateFn": {
    controller: "CustomFunctionController",
    action: "deactivateFunction",
  },
  "POST /admin/dashboard/getUrlDashboardSurvey": {
    controller: "ReportController",
    action: "getUrlDashboardSurvey",
  },
  //end custom function

  // Savings
  "POST /api/savings/getAccountOfCustomer": {
    controller: "CBS/SavingsController",
    action: "getAccountOfCustomer",
  },
  "POST /api/savings/detailDepositAccount": {
    controller: "CBS/SavingsController",
    action: "detailDepositAccount",
  },
  "POST /api/savings/getInterestRate": {
    controller: "CBS/SavingsController",
    action: "getInterestRate",
  },

  "POST /api/savings/getEstimateInterestRate": {
    controller: "CBS/SavingsController",
    action: "estimateInterestRate",
  },

  "POST /api/savings/getListSavingAccounts": {
    controller: "CBS/SavingsController",
    action: "getListSavingAccounts",
  },

  "POST /api/savings/exportListSavingAccounts": {
    controller: "CBS/SavingsController",
    action: "exportListSavingAccounts",
  },
  //end saving

  // Employee Loan

  "POST /api/user/getLoanProducts": {
    controller: "CBS/LoanController",
    action: "getLoanProducts",
  },

  "POST /api/user/getProvince": {
    controller: "CBS/LoanController",
    action: "userGetProvince",
  },

  "POST /api/user/getDistrict": {
    controller: "CBS/LoanController",
    action: "userGetDistrict",
  },

  "POST /api/user/getLoanProductDetail": {
    controller: "CBS/LoanController",
    action: "getLoanProductDetail",
  },

  "POST /api/user/loanCalculator": {
    controller: "CBS/LoanController",
    action: "loanCalculator",
  },

  "POST /api/user/getApplicationStatus": {
    controller: "CBS/LoanController",
    action: "getApplicationStatus",
  },

  "POST /api/user/getLoanHistory": {
    controller: "CBS/LoanController",
    action: "getLoanHistory",
  },

  "POST /api/user/getLoanRepaymentSchedule": {
    controller: "CBS/LoanController",
    action: "getLoanRepaymentSchedule",
  },

  "POST /api/user/getLoanActiveByProduct": {
    controller: "CBS/LoanController",
    action: "getLoanActiveByProduct",
  },

  "POST /api/user/userCheckApplication": {
    controller: "CBS/LoanController",
    action: "userCheckApplication",
  },
  "POST /api/user/userGetDivision": {
    controller: "CBS/LoanController",
    action: "userGetDivision",
  },
  "POST /api/user/userGetLoanPurpose": {
    controller: "CBS/LoanController",
    action: "userGetLoanPurpose",
  },

  "POST /api/user/getWorkingDay": {
    controller: "CBS/LoanController",
    action: "userGetWorkingDay",
  },
  // End employee loan
};
