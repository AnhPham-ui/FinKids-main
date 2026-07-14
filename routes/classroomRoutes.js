const express = require('express');
const router = express.Router();
const classroomController = require('../controllers/classroomController');

router.get('/teacher/:teacherId', classroomController.getTeacherClassrooms);
router.post('/create', classroomController.createClassroom);
router.post('/link-student', classroomController.linkStudent);
router.get('/students/:classroomId', classroomController.getClassroomStudents);
router.post('/assign-quest', classroomController.assignClassroomQuest);
router.post('/stars', classroomController.addClassroomStars);

module.exports = router;
