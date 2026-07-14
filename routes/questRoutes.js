const express = require('express');
const router = express.Router();
const questController = require('../controllers/questController');

router.get('/library', questController.getLibraryQuests);
router.post('/library', questController.createCustomQuest);
router.get('/today/:childId', questController.getTodayQuests);
router.post('/assign', questController.assignQuest);
router.post('/submit', questController.submitQuest);
router.post('/approve', questController.approveQuest);
router.get('/reports/:childId', questController.getWeeklyReport);

module.exports = router;
