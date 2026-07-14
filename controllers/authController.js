const db = require('../config/db');
const AuthDto = require('../dtos/authDto');

async function register(req, res) {
  const error = AuthDto.validateRegister(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const { username, password, email, name, role } = req.body;
  try {
    const pool = await db.getPool();
    
    // Check if username already exists
    const [existing] = await pool.query('SELECT id FROM users WHERE username = ?', [username]);
    if (existing.length > 0) {
      return res.status(400).json({ error: 'Tên đăng nhập này đã được sử dụng.' });
    }

    const [result] = await pool.query(
      'INSERT INTO users (username, password, email, name, role) VALUES (?, ?, ?, ?, ?)',
      [username, password, email, name, role]
    );

    res.status(201).json({
      id: result.insertId,
      username,
      name,
      role
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function login(req, res) {
  const error = AuthDto.validateLogin(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const { username, password } = req.body;
  try {
    const pool = await db.getPool();
    const [rows] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
    
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Tên đăng nhập không đúng.' });
    }
    
    const user = rows[0];
    if (user.password !== password) {
      return res.status(401).json({ error: 'Mật khẩu nhập không chính xác.' });
    }

    res.json({
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = {
  register,
  login
};
