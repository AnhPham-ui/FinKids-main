const express = require('express');
const path = require('path');
require('dotenv').config();

const db = require('./config/db');

const app = express();
const PORT = process.env.PORT || 3000;

// Custom CORS Middleware
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve frontend static assets from public folder
app.use(express.static(path.join(__dirname, 'public')));

let isDbConnected = false;

// Graceful Database initialization middleware
async function checkDbConnection(req, res, next) {
  try {
    const pool = await db.getPool();
    await pool.query('SELECT 1');
    isDbConnected = true;
    next();
  } catch (error) {
    isDbConnected = false;
    return res.status(503).json({
      error: 'Cơ sở dữ liệu đang ngoại tuyến. Vui lòng kiểm tra lại cấu hình kết nối MySQL và đảm bảo máy chủ MySQL đã được bật.'
    });
  }
}

// Global DB Check applied to all API endpoints
app.use('/api', checkDbConnection);

// Import Routers
const authRoutes = require('./routes/authRoutes');
const childRoutes = require('./routes/childRoutes');
const questRoutes = require('./routes/questRoutes');
const rewardRoutes = require('./routes/rewardRoutes');
const classroomRoutes = require('./routes/classroomRoutes');

// Mount Routers
app.use('/api/auth', authRoutes);
app.use('/api/children', childRoutes);
app.use('/api/quests', questRoutes);
app.use('/api/rewards', rewardRoutes);
app.use('/api/classrooms', classroomRoutes);

// SPA client router fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server & Initialize Database schema
app.listen(PORT, async () => {
  console.log(`\n==================================================`);
  console.log(`[Smart Kid VN Server] App đang chạy tại http://localhost:${PORT}`);
  
  try {
    await db.initDb();
    isDbConnected = true;
    console.log(`[Status] Kết nối MySQL: SẴN SÀNG`);
  } catch (error) {
    isDbConnected = false;
    console.log(`[Status] Kết nối MySQL: THẤT BẠI (Chạy ở chế độ ngoại tuyến)`);
    console.log(`[Lưu ý] Vui lòng cập nhật thông số tài khoản trong file .env và bật máy chủ MySQL.`);
  }
  
  console.log(`==================================================\n`);
});
