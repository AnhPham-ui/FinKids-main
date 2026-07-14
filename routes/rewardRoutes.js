const express = require('express');
const router = express.Router();
const rewardController = require('../controllers/rewardController');

router.get('/parent/:parentId', rewardController.getParentRewards);
router.post('/custom', rewardController.createCustomReward);
router.get('/child/:childId', rewardController.getChildRewards);
router.post('/claim', rewardController.claimReward);
router.post('/deliver', rewardController.deliverReward);

module.exports = router;
