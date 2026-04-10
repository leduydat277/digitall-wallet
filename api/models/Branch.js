/**
 * Branches of bank
 *
 * @description :: Branch of bank
 */

module.exports = {
  cache: {},
  PUBLIC_LOCATION: ['name', 'phone', 'status', 'province', 'township', 'openHoursType', 'openHours', 'openClosed', 'lat', 'long', 'images', 'address'],

  attributes: {

    terminalID: { type: 'string' },
    no: { type: 'string', required: true },

    /**
     * @description name of branch
     */
    name: { type: 'string', required: true },
    name_pt: { type: 'string', required: false },
    name_tet: { type: 'string', required: false },
    /**
     * @description divisionId of the branch, refer to Province model
     * @value select from Province list
     */
    township: { type: 'json', required: true }, // {code:1, name: "abg"}
    province: { type: 'json', required: true }, //{code:1, name: "yagon"}    /**

    district: { type: 'string', allowNull: true },
    /**
     * @description address of the branch
     */
    address: { type: 'string', required: true },
    /**
     * @description contact numbers of the branch, a branch may have many numbers
     */
    phone: { type: 'string', defaultsTo: '', allowNull: true },
    /**
     * @description fax number of the branch
     */
    faxNo: { type: 'string', defaultsTo: '', allowNull: true },
    /**
     * @description latitude of the branch on map
     * @value get from google api
     */
    lat: { type: 'number', required: true, columnType: 'float' },
    /**
     * @description longitude of the branch on map
     * @value get from google api
     */
    long: { type: 'number', required: true, columnType: 'float' },
    /**
     * @description thumb images of the branch
     */
    images: { type: 'string', allowNull: true },
    /**
     * @description person who manage the branch, not user of System
     * @format {name, phone}
     */
    manager: { type: 'json' },

    /**
     * @description status of the branch, active or inactive
     * @value a integer in range [0, 1], refer to constant.STATUS_INT
     */
    status: { type: 'string', defaultsTo: 'active' },
    lockedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    activatedBy: { type: 'json', defaultsTo: {} },//{id, name, roles}
    statusChangedAt: { type: 'ref', columnType: 'datetime' },
    openHoursType: { type: 'string', defaultsTo: 'customHour' }, //24/7 or customHour
    openHours: { type: 'json', defaultsTo: [], columnType: 'array' },

    /**
     * @description admin user who insert the branch's info
     * @format {id, name, client, roles}
     */
    createdBy: { type: 'json' },
    /**
     * @description admin user who update the branch's info
     * @format {id, name, client, roles}
     */
    updatedBy: { type: 'json' },
    openClosed: { type: 'string', defaultsTo: '8h30-3h30' },

    divisions: { type: 'string' },
    zones: { type: 'string' },
    locationCategories: { type: 'string' },
    sites: { type: 'string' },
    ATMModels: { type: 'string' },
    replenishedBy: { type: 'string' },
    cashFillAmount: { type: 'string' },
    systemDate: { type: 'ref', columnType: 'datetime' },
    country: { type: 'json', required: true },
    district: { type: 'json', required: true },

  },

  validateFields: [
    { field: 'no', fieldMapping: "no", isRequired: true, regex: 'CODE_RULE', message: respCode.INVALID_BRANCH_NO.message },
    { field: 'name', fieldMapping: "name", isRequired: true, regex: 'NAME_BRANCH', message: respCode.WRONG_FORMAT_NAME_EN.message },
    { field: 'name_pt', fieldMapping: "name_pt", isRequired: false, regex: 'NAME_BRANCH', message: respCode.WRONG_FORMAT_NAME_PT.message },
    { field: 'name_tet', fieldMapping: "name_tet", isRequired: false, regex: 'NAME_BRANCH', message: respCode.WRONG_FORMAT_NAME_TET.message },
    { field: 'country', fieldMapping: "country", isRequired: true, message: respCode.WRONG_FORMAT_COUNTRY.message },
    { field: 'province', fieldMapping: "province", isRequired: true, message: respCode.WRONG_FORMAT_PROVINCE.message },
    { field: 'district', fieldMapping: "district", isRequired: true, message: respCode.WRONG_FORMAT_DISTRICT.message },
    { field: 'township', fieldMapping: "township", isRequired: true, message: respCode.WRONG_FORMAT_TOWNSHIP.message },
    { field: 'address', fieldMapping: "address", isRequired: true, message: respCode.WRONG_ADDRESS.message },
    { field: 'address', fieldMapping: "address", isRequired: true, message: respCode.WRONG_ADDRESS.message },
    { fieldMapping: 'lat', field: "lat", isRequired: true, dataType: 'number', message: respCode.INVALID_BRANCH_LAT.message },
    { fieldMapping: 'long', field: "long", isRequired: true, dataType: 'number', message: respCode.INVALID_BRANCH_LONG.message },
  ],
  validateUniqueFields: [
    { field: 'no', message: respCode.ERR_EXISTED_BRANCH_NO.message, model: 'branch', fieldsDiff: ['id'] },
    { field: 'name', message: respCode.ERR_NAME_EN_EXIST.message, model: 'branch', fieldsDiff: ['id'] }
  ],
  bootstrap: () => {
    pubsub.subscribe('BRANCH_CREATED', refreshBranch);
    pubsub.subscribe('BRANCH_UPDATED', refreshBranch);
    pubsub.subscribe('BRANCH_DELETED', refreshBranch);
   

  },
};
let refreshBranch = (msg, data) => {
  Branch.find({ select: Branch.PUBLIC_FIELDS }).then(dt => {
    Branch.cache = {};
    if (dt.images && dt.images.length > 0) {
      dt.images.forEach(item => {
        item = Config.data.AMAZONE_S3.subConfigs.LINK_STATIC.value + item;
      })
    }
    dt.forEach(f => {
      Branch.cache[f.code] = f;

    });
  })
}


