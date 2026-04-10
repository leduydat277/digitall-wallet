module.exports = function(req, res, next) {
    if (req.info && req.info.user && req.info.user.offer) {
        if(!req.body.product)
            return res.badRequest({message: 'Missing product param'});
        OfferFactory.findOne({code: req.info.user.offer}).then(offer => {
            if(offer.products.indexOf(Product.cache[req.body.product].id) === -1)
                return res.forbidden();

            req.info.user.offer = offer;
            next();
        })
    } else {
        return res.forbidden({message: 'User has no Offer'});
    }
};