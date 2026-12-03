const jwt = require('jsonwebtoken');
const { readToken } = require('../utils/session');
const UserBehaviorService = require('../services/userBehavior.service');
const { getForYou } = require('../services/forYou.service');

const userIdFromToken = (req) => {
    try {
        const { token } = readToken(req);
        return token ? jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] }).id : null;
    } catch {
        return null;
    }
};

class UserBehaviorController {
    async track(req, res) {
        try {
            const { variant_id, action } = req.body;
            if (!variant_id || !['view', 'add_to_cart', 'purchase'].includes(action)) {
                return res.status(400).json({ success: false, error: 'Dữ liệu không hợp lệ' });
            }
            await UserBehaviorService.trackAction({
                userId: userIdFromToken(req),
                variantId: variant_id,
                action
            });
            res.status(200).json({ success: true });
        } catch (error) {
            res.status(500).json({ success: false, error: process.env.NODE_ENV === 'production' ? undefined : error.message });
        }
    }

    async forYou(req, res) {
        try {
            const data = await getForYou(userIdFromToken(req));
            res.status(200).json({ success: true, data });
        } catch (error) {
            res.status(500).json({ success: false, error: process.env.NODE_ENV === 'production' ? undefined : error.message });
        }
    }

    async getRecommendedProducts(req, res) {
        try {
            const { variantId } = req.params;
            const recommendations = await UserBehaviorService.getRecommendations(variantId);
            res.status(200).json({ success: true, data: recommendations });
        } catch (error) {
            res.status(500).json({ success: false, error: process.env.NODE_ENV === 'production' ? undefined : error.message });
        }
    }
}

module.exports = new UserBehaviorController();