const db = require('../config/db');

async function getParentRewards(req, res) {
  const { parentId } = req.params;
  try {
    const pool = await db.getPool();
    // Return default library rewards (parent_id is NULL) and custom parent rewards
    const [rows] = await pool.query(
      'SELECT * FROM rewards WHERE parent_id IS NULL OR parent_id = ? ORDER BY points ASC',
      [parentId]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function createCustomReward(req, res) {
  const { parentId, title, category, points } = req.body;
  if (!title || !points) {
    return res.status(400).json({ error: 'Tên quà và điểm thưởng không được bỏ trống.' });
  }
  try {
    const pool = await db.getPool();
    const [result] = await pool.query(
      'INSERT INTO rewards (parent_id, title, category, points) VALUES (?, ?, ?, ?)',
      [parentId, title, category || 'Vật chất', parseInt(points)]
    );
    res.status(201).json({
      id: result.insertId,
      parentId,
      title,
      category,
      points
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function getChildRewards(req, res) {
  const { childId } = req.params;
  try {
    const pool = await db.getPool();
    const [rows] = await pool.query(`
      SELECT cr.id as child_reward_id, cr.status, cr.claimed_at,
             r.id as reward_id, r.title, r.category, r.points
      FROM child_rewards cr
      JOIN rewards r ON cr.reward_id = r.id
      WHERE cr.child_id = ?
      ORDER BY cr.claimed_at DESC
    `, [childId]);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function claimReward(req, res) {
  const { childId, rewardId } = req.body;
  if (!childId || !rewardId) {
    return res.status(400).json({ error: 'Thiếu mã bé (childId) hoặc mã quà (rewardId).' });
  }
  try {
    const pool = await db.getPool();
    
    // Check points
    const [child] = await pool.query('SELECT points FROM children WHERE id = ?', [childId]);
    if (child.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy thông tin của trẻ.' });
    }

    const [reward] = await pool.query('SELECT points, title FROM rewards WHERE id = ?', [rewardId]);
    if (reward.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy phần thưởng yêu cầu.' });
    }

    const kidPoints = child[0].points;
    const cost = reward[0].points;

    if (kidPoints < cost) {
      return res.status(400).json({ error: `Con không đủ điểm. Cần tích lũy thêm ${cost - kidPoints} điểm nữa nhé!` });
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      // 1. Create redemption
      await conn.query(
        'INSERT INTO child_rewards (child_id, reward_id, status) VALUES (?, ?, ?)',
        [childId, rewardId, 'pending']
      );

      // 2. Deduct points
      await conn.query(
        'UPDATE children SET points = points - ? WHERE id = ?',
        [cost, childId]
      );

      await conn.commit();
      res.json({ success: true, remainingPoints: kidPoints - cost });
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

async function deliverReward(req, res) {
  const { childRewardId } = req.body;
  if (!childRewardId) {
    return res.status(400).json({ error: 'Thiếu mã yêu cầu nhận quà (childRewardId).' });
  }
  try {
    const pool = await db.getPool();
    await pool.query(
      'UPDATE child_rewards SET status = ? WHERE id = ?',
      ['claimed', childRewardId]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = {
  getParentRewards,
  createCustomReward,
  getChildRewards,
  claimReward,
  deliverReward
};
