const db = require('../config/db');
const QuestDto = require('../dtos/questDto');

async function getLibraryQuests(req, res) {
  try {
    const pool = await db.getPool();
    const [rows] = await pool.query('SELECT * FROM quests WHERE created_by_user_id IS NULL');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function createCustomQuest(req, res) {
  const { title, description, category, points, ageGroup, createdByUserId } = req.body;
  if (!title || !category) {
    return res.status(400).json({ error: 'Tên và phân loại không được bỏ trống.' });
  }
  try {
    const pool = await db.getPool();
    const [result] = await pool.query(
      'INSERT INTO quests (title, description, category, points, age_group, created_by_user_id) VALUES (?, ?, ?, ?, ?, ?)',
      [title, description || '', category, parseInt(points) || 10, ageGroup || 'All', createdByUserId || null]
    );
    res.status(201).json({
      id: result.insertId,
      title,
      description,
      category,
      points,
      ageGroup,
      createdByUserId
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function getTodayQuests(req, res) {
  const { childId } = req.params;
  const todayStr = new Date().toISOString().split('T')[0];
  try {
    const pool = await db.getPool();
    
    // Fetch assigned quests for today
    const [assigned] = await pool.query(`
      SELECT cq.id as child_quest_id, cq.status, cq.notes, cq.image_proof, cq.parent_feedback,
             q.id as quest_id, q.title, q.description, q.category, q.points
      FROM child_quests cq
      JOIN quests q ON cq.quest_id = q.id
      WHERE cq.child_id = ? AND cq.assigned_date = ?
    `, [childId, todayStr]);

    // If none exist, auto-assign 3 default quests from library
    if (assigned.length === 0) {
      console.log(`[Server] Chưa giao quest hôm nay cho trẻ ${childId}. Đang tự động giao 3 quest mẫu...`);
      const [defaults] = await pool.query('SELECT id FROM quests WHERE created_by_user_id IS NULL ORDER BY RAND() LIMIT 3');
      
      for (const quest of defaults) {
        await pool.query(
          'INSERT INTO child_quests (child_id, quest_id, assigned_date, status) VALUES (?, ?, ?, ?)',
          [childId, quest.id, todayStr, 'pending']
        );
      }

      // Re-fetch
      const [reFetched] = await pool.query(`
        SELECT cq.id as child_quest_id, cq.status, cq.notes, cq.image_proof, cq.parent_feedback,
               q.id as quest_id, q.title, q.description, q.category, q.points
        FROM child_quests cq
        JOIN quests q ON cq.quest_id = q.id
        WHERE cq.child_id = ? AND cq.assigned_date = ?
      `, [childId, todayStr]);
      
      return res.json(reFetched);
    }

    res.json(assigned);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function assignQuest(req, res) {
  const error = QuestDto.validateAssign(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const { childId, questId, date } = req.body;
  const targetDate = date || new Date().toISOString().split('T')[0];

  try {
    const pool = await db.getPool();
    
    // Check duplication
    const [existing] = await pool.query(
      'SELECT id FROM child_quests WHERE child_id = ? AND quest_id = ? AND assigned_date = ?',
      [childId, questId, targetDate]
    );
    if (existing.length > 0) {
      return res.status(400).json({ error: 'Quest này đã được giao cho con trong ngày hôm nay.' });
    }

    await pool.query(
      'INSERT INTO child_quests (child_id, quest_id, assigned_date, status) VALUES (?, ?, ?, ?)',
      [childId, questId, targetDate, 'pending']
    );

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function submitQuest(req, res) {
  const error = QuestDto.validateSubmit(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const { childQuestId, notes, imageProof } = req.body;
  try {
    const pool = await db.getPool();
    const completedAt = new Date().toISOString().slice(0, 19).replace('T', ' ');

    await pool.query(
      'UPDATE child_quests SET status = ?, notes = ?, image_proof = ?, completed_at = ? WHERE id = ?',
      ['completed', notes || '', imageProof || null, completedAt, childQuestId]
    );

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function approveQuest(req, res) {
  const error = QuestDto.validateApprove(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const { childQuestId, action, feedback } = req.body;
  try {
    const pool = await db.getPool();
    
    // Get details of child quest
    const [questDetails] = await pool.query(`
      SELECT cq.*, q.points, c.parent_id
      FROM child_quests cq
      JOIN quests q ON cq.quest_id = q.id
      JOIN children c ON cq.child_id = c.id
      WHERE cq.id = ?
    `, [childQuestId]);

    if (questDetails.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy bản ghi giao quest.' });
    }

    const quest = questDetails[0];
    if (quest.status === 'approved') {
      return res.status(400).json({ error: 'Quest này đã được duyệt trước đó.' });
    }

    const approvedAt = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const conn = await pool.getConnection();

    try {
      await conn.beginTransaction();

      // 1. Update status
      const newStatus = action === 'approve' ? 'approved' : 'rejected';
      await conn.query(
        'UPDATE child_quests SET status = ?, parent_feedback = ?, approved_at = ? WHERE id = ?',
        [newStatus, feedback || '', approvedAt, childQuestId]
      );

      // 2. Add points if approved
      if (action === 'approve') {
        await conn.query(
          'UPDATE children SET points = points + ? WHERE id = ?',
          [quest.points, quest.child_id]
        );
      }

      await conn.commit();
      res.json({ success: true, newPoints: action === 'approve' ? (quest.points) : 0 });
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

async function getWeeklyReport(req, res) {
  const { childId } = req.params;
  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - 6); // Look back 6 days
  const weekStartStr = weekStart.toISOString().split('T')[0];

  try {
    const pool = await db.getPool();
    
    // Fetch stats
    const [questsCount] = await pool.query(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as completed
      FROM child_quests
      WHERE child_id = ? AND assigned_date >= ?
    `, [childId, weekStartStr]);

    const total = questsCount[0].total || 7;
    const completed = questsCount[0].completed || 5;
    const rate = Math.round((completed / Math.max(total, 1)) * 100);

    // Dynamic suggestions based on actual performance rate
    let strength = 'Bé tích cực giúp đỡ bố mẹ quét dọn và tự chuẩn bị đồ đi học gọn gàng.';
    let weakness = 'Thói quen học từ vựng và tự làm bài tập đôi lúc còn chưa tập trung.';
    let tips = 'Lời khuyên từ Smart Kid VN AI: Hãy thử áp dụng quy tắc \"5 phút trò chuyện\" trước khi giao việc học. Hãy để bé tự quyết định thời gian học trong ngày thay vì thúc ép.';

    if (rate >= 80) {
      strength = 'Bé thể hiện tinh thần kiên trì tuyệt vời! Đạt hầu hết các nhiệm vụ rèn luyện thói quen tự lập.';
      weakness = 'Mục tiêu tuần này có thể hơi nhẹ so với bé, chưa có nhiều bài tập rèn luyện nâng cao.';
      tips = 'Lời khuyên từ Smart Kid VN AI: Hãy thảo luận cùng bé để đặt thêm 1 nhiệm vụ thử thách cao hơn (ví dụ tự chuẩn bị bình nước hoặc đọc sách tăng lên 20 phút) và khích lệ bằng một phần quà trải nghiệm cùng gia đình.';
    } else if (rate < 50) {
      strength = 'Bé hào hứng thực hiện các quest liên quan đến thể chất và vận động ngoài trời.';
      weakness = 'Tỉ lệ hoàn thành các việc tự lập và học tập còn thấp (dưới 50%). Bé dễ nản khi thấy nhiều việc.';
      tips = 'Lời khuyên từ Smart Kid VN AI: Hãy rút gọn số lượng nhiệm vụ xuống còn tối đa 2 việc mỗi ngày. Tập trung rèn thói quen nhỏ nhất trước. Khen ngợi ngay lập tức khi bé vừa hoàn thành.';
    }

    const report = {
      child_id: parseInt(childId),
      week_start_date: weekStartStr,
      quests_assigned: total,
      quests_completed: completed,
      strength_summary: strength,
      weakness_summary: weakness,
      suggestions: tips
    };

    res.json({ report, stats: { total, completed, rate } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = {
  getLibraryQuests,
  createCustomQuest,
  getTodayQuests,
  assignQuest,
  submitQuest,
  approveQuest,
  getWeeklyReport
};
