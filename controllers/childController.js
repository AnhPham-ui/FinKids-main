const db = require('../config/db');
const ChildDto = require('../dtos/childDto');

async function createProfile(req, res) {
  const error = ChildDto.validateCreateChild(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const { parentId, name, age, gender, mascot_type, pin, target_reward_title, target_reward_points } = req.body;
  
  try {
    const pool = await db.getPool();
    
    // Check parent exists
    const [parent] = await pool.query('SELECT id FROM users WHERE id = ? AND role = "parent"', [parentId]);
    if (parent.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy tài khoản Phụ huynh tương ứng.' });
    }

    // Generate unique link code
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const linkCode = `${name.replace(/\s+/g, '').toUpperCase()}-${randomSuffix}`;

    // Transaction for atomic child + reward setup
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      let targetRewardId = null;

      // 1. If target reward title is set, create a reward first
      if (target_reward_title) {
        const [rewardResult] = await conn.query(
          'INSERT INTO rewards (parent_id, title, category, points) VALUES (?, ?, ?, ?)',
          [parentId, target_reward_title, 'Vật chất', target_reward_points || 300]
        );
        targetRewardId = rewardResult.insertId;
      }

      // 2. Create child profile
      const [childResult] = await conn.query(
        'INSERT INTO children (parent_id, name, age, gender, mascot_type, pin, target_reward_id, link_code, points) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [parentId, name, parseInt(age), gender, mascot_type, pin, targetRewardId, linkCode, 0]
      );
      
      const childId = childResult.insertId;

      // 3. Auto-assign a default quest to get them started
      // Fetch a random default quest from database
      const [defaultQuests] = await conn.query('SELECT id FROM quests WHERE created_by_user_id IS NULL LIMIT 1');
      if (defaultQuests.length > 0) {
        const todayStr = new Date().toISOString().split('T')[0];
        await conn.query(
          'INSERT INTO child_quests (child_id, quest_id, assigned_date, status) VALUES (?, ?, ?, ?)',
          [childId, defaultQuests[0].id, todayStr, 'pending']
        );
      }

      await conn.commit();

      res.status(201).json({
        id: childId,
        parent_id: parentId,
        name,
        age,
        gender,
        mascot_type,
        pin,
        link_code: linkCode,
        target_reward_id: targetRewardId
      });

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

async function getChildren(req, res) {
  const { parentId } = req.params;
  try {
    const pool = await db.getPool();
    const [rows] = await pool.query(`
      SELECT c.*, r.title as target_reward_title, r.points as target_reward_points 
      FROM children c
      LEFT JOIN rewards r ON c.target_reward_id = r.id
      WHERE c.parent_id = ?
    `, [parentId]);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function getChild(req, res) {
  const { childId } = req.params;
  try {
    const pool = await db.getPool();
    const [rows] = await pool.query(`
      SELECT c.*, r.title as target_reward_title, r.points as target_reward_points 
      FROM children c
      LEFT JOIN rewards r ON c.target_reward_id = r.id
      WHERE c.id = ?
    `, [childId]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy trẻ.' });
    }
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function updateTargetReward(req, res) {
  const { childId } = req.params;
  const { rewardId } = req.body;
  try {
    const pool = await db.getPool();
    
    // Check reward exists
    const [reward] = await pool.query('SELECT id FROM rewards WHERE id = ?', [rewardId]);
    if (reward.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy phần thưởng.' });
    }

    await pool.query('UPDATE children SET target_reward_id = ? WHERE id = ?', [rewardId, childId]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function verifyPin(req, res) {
  const { childId } = req.params;
  const { pin } = req.body;
  try {
    const pool = await db.getPool();
    const [rows] = await pool.query('SELECT pin FROM children WHERE id = ?', [childId]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy trẻ.' });
    }
    if (rows[0].pin === pin) {
      res.json({ success: true });
    } else {
      res.status(401).json({ error: 'Mã PIN không đúng.' });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = {
  createProfile,
  getChildren,
  getChild,
  updateTargetReward,
  verifyPin
};
