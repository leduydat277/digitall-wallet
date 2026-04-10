/**
 * HomeIconController
 *
 * @description :: Server-side actions for handling incoming requests.
 * @help        :: See https://sailsjs.com/docs/concepts/actions
 */

module.exports = {
    createHomeIcon: (req, res) => {
        HomeIcon.createHomeIcon(req, res);
    },
    updateHomeIcon: (req, res) => {
        HomeIcon.updateHomeIcon(req, res);
    },
    detailsHomeIcon: (req, res) => {
        HomeIcon.detailsHomeIcon(req, res);
    },

    deleteHomeIcon: (req, res) => {
        HomeIcon.deleteHomeIcon(req, res);
    },
    setStatusHomeIcon: (req, res) => {
        HomeIcon.setStatusHomeIcon(req, res);
    },
    getParams: (req, res) => {
        HomeIcon.getParams(req, res);
    },
    searchHomeIcon: (req, res) => {
        HomeIcon.searchHomeIcon(req, res);
    },
    listAllHomeIcon: (req, res) => {
        HomeIcon.listAllHomeIcon(req, res);
    },
    getHomeIcons: (req, res) => {
        HomeIcon.getHomeIcons(req, res);
    },
    listOfferService: (req, res) => {
        HomeIcon.listOfferService(req, res);
    },

    getVersion: (req, res) => {
        HomeIcon.getVersion(req, res);
    },

};

