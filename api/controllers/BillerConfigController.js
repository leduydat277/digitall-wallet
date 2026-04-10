/**
 * BillerConfigController
 *
 * @description :: Server-side logic for managing Billerconfigs
 * @help        :: See http://sailsjs.org/#!/documentation/concepts/Controllers
 */

module.exports = {
	updateConfig: (req, res) => {
	    let {bid, reference, buyPrice, sellPrice, requestReferenceInfoUrl, submitPayBillUrl, incomeGL, expenseGL, category} = req.body;
	    let {user, client} = req.info;

	    if(!bid)
	        return res.badRequest();

	    try{
	        if(reference) reference = typeof reference === 'string' ? JSON.parse(reference) : reference;
            if(category) category = typeof category === 'string' ? JSON.parse(category) : category;

        }catch (e) {
            return res.badRequest();
        }

        let valueToSet = {
            reference, buyPrice, sellPrice, requestReferenceInfoUrl, submitPayBillUrl, incomeGL, expenseGL, category
        }

        Object.keys(valueToSet).forEach(key => {!valueToSet[key] && delete valueToSet[key]});

	    BillerConfig.update({biller: bid}, valueToSet).then(rs => {
	        pubsub.publish('BILLER_UPDATED', {biller: rs[0]});
	        res.ok({data: rs[0]});
        }, err => {
	        res.serverError({message: err.message})
        })
    }
};

