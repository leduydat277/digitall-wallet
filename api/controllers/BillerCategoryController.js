/**
 * BillerCategoryController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

module.exports = {
    createBillerCategory: (req, res) => {
        BillerCategory.createBillerCategory(req, res);
    },
    updateBillerCategory: (req, res) => {
        BillerCategory.updateBillerCategory(req, res);
    },
    detailsBillerCategory: (req, res) => {
        BillerCategory.detailsBillerCategory(req, res);
    },

    deleteBillerCategory: (req, res) => {
        BillerCategory.deleteBillerCategory(req, res);
    },
    setStatusBillerCategory: (req, res) => {
        BillerCategory.setStatusBillerCategory(req, res);
    },
    getBillerCategories: (req, res) => {
        BillerCategory.getBillerCategories(req, res);
    },
    searchBillerCategory: (req, res) => {
        BillerCategory.searchBillerCategory(req, res);
    },
    getBillerChannels: (req, res) => {
        BillerCategory.getBillerChannels(req, res);
    },


};

