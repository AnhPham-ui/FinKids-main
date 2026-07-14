const db = require('../config/db');

async function getTeacherClassrooms(req, res) {
  const { teacherId } = req.params;
  try {
    const pool = await db.getPool();
    const [rows] = await pool.query('SELECT * FROM classrooms WHERE teacher_id = ?', [teacherId]);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function createClassroom(req, res) {
  const { name, teacherId, description } = req.body;
  if (!name || !teacherId) {
    return res.status(400).json({ error: 'Tên lớp học và mã giáo viên không được bỏ trống.' });
  }
  
  // Generate unique class code
  const classCode = `CLASS-${Math.floor(100000 + Math.random() * 900000)}`;

  try {
    const pool = await db.getPool();
    const [result] = await pool.query(
      'INSERT INTO classrooms (name, code, teacher_id, description) VALUES (?, ?, ?, ?)',
      [name, classCode, teacherId, description || '']
    );
    res.status(201).json({
      id: result.insertId,
      name,
      code: classCode,
      teacher_id: teacherId,
      description
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function linkStudent(req, res) {
  const { classroomId, linkCode } = req.body;
  if (!classroomId || !linkCode) {
    return res.status(400).json({ error: 'Thiếu mã lớp học (classroomId) hoặc mã liên kết học sinh (linkCode).' });
  }

  try {
    const pool = await db.getPool();
    
    // Find student by link code
    const [student] = await pool.query('SELECT id, name FROM children WHERE link_code = ?', [linkCode.trim()]);
    if (student.length === 0) {
      return res.status(404).json({ error: 'Mã liên kết không hợp lệ. Vui lòng kiểm tra lại mã trên máy của phụ huynh.' });
    }

    const childId = student[0].id;

    // Check if student already linked
    const [existing] = await pool.query(
      'SELECT id FROM classroom_students WHERE classroom_id = ? AND child_id = ?',
      [classroomId, childId]
    );
    if (existing.length > 0) {
      return res.status(400).json({ error: `Học sinh ${student[0].name} đã được liên kết với lớp học này rồi.` });
    }

    // Link student
    await pool.query(
      'INSERT INTO classroom_students (classroom_id, child_id) VALUES (?, ?)',
      [classroomId, childId]
    );

    res.json({ success: true, studentName: student[0].name });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function getClassroomStudents(req, res) {
  const { classroomId } = req.params;
  try {
    const pool = await db.getPool();
    const [rows] = await pool.query(`
      SELECT cs.id as enrollment_id, c.id as child_id, c.name, c.age, c.points, c.mascot_type,
             u.name as parent_name, u.email as parent_email
      FROM classroom_students cs
      JOIN children c ON cs.child_id = c.id
      JOIN users u ON c.parent_id = u.id
      WHERE cs.classroom_id = ?
    `, [classroomId]);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function assignClassroomQuest(req, res) {
  const { classroomId, questId } = req.body;
  if (!classroomId || !questId) {
    return res.status(400).json({ error: 'Thiếu mã lớp học (classroomId) hoặc mã nhiệm vụ (questId).' });
  }

  const todayStr = new Date().toISOString().split('T')[0];

  try {
    const pool = await db.getPool();
    
    // Fetch all students in classroom
    const [students] = await pool.query('SELECT child_id FROM classroom_students WHERE classroom_id = ?', [classroomId]);
    if (students.length === 0) {
      return res.status(400).json({ error: 'Lớp học hiện tại chưa có học sinh nào liên kết.' });
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      for (const student of students) {
        // Check duplicate today
        const [existing] = await conn.query(
          'SELECT id FROM child_quests WHERE child_id = ? AND quest_id = ? AND assigned_date = ?',
          [student.child_id, questId, todayStr]
        );
        
        if (existing.length === 0) {
          await conn.query(
            'INSERT INTO child_quests (child_id, quest_id, assigned_date, status) VALUES (?, ?, ?, ?)',
            [student.child_id, questId, todayStr, 'pending']
          );
        }
      }

      await conn.commit();
      res.json({ success: true, count: students.length });
    } catch (txError) {
      await conn.rollback();
      throw txError;
    } finally {
      conn.release();
    }

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function addClassroomStars(req, res) {
  const { childId, stars } = req.body;
  if (!childId || !stars) {
    return res.status(400).json({ error: 'Thiếu childId hoặc số lượng stars.' });
  }
  try {
    const pool = await db.getPool();
    await pool.query('UPDATE children SET points = points + ? WHERE id = ?', [parseInt(stars), childId]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = {
  getTeacherClassrooms,
  createClassroom,
  linkStudent,
  getClassroomStudents,
  assignClassroomQuest,
  addClassroomStars
};
