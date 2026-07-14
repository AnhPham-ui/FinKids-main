const express = require('express');
const router = express.Router();
const childController = require('../controllers/childController');

router.post('/', childController.createProfile);
router.get('/parent/:parentId', childController.getChildren);
router.get('/:childId', childController.getChild);
router.post('/:childId/pin', childController.verifyPin);
router.put('/:childId/target-reward', childController.updateTargetReward);

module.exports = router;
