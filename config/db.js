const mysql = require('mysql2/promise');
require('dotenv').config();

const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: parseInt(process.env.DB_PORT || '3306'),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
};

const dbName = process.env.DB_NAME || 'smartkidvn';

let pool;

async function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      ...dbConfig,
      database: dbName,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    });
  }
  return pool;
}

async function initDb() {
  let connection;
  try {
    console.log(`[DB] Đang kết nối tới MySQL tại ${dbConfig.host}:${dbConfig.port}...`);
    connection = await mysql.createConnection(dbConfig);
    
    // Create database if not exists
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
    console.log(`[DB] Đã kiểm tra/tạo cơ sở dữ liệu: '${dbName}'`);
    await connection.end();

    const poolInstance = await getPool();
    
    // 1. Users table
    await poolInstance.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(100) UNIQUE NOT NULL,
        password VARCHAR(100) NOT NULL,
        email VARCHAR(100) NOT NULL,
        name VARCHAR(100) NOT NULL,
        role ENUM('parent', 'teacher', 'admin') NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB;
    `);

    // 2. Children table with link_code
    await poolInstance.query(`
      CREATE TABLE IF NOT EXISTS children (
        id INT AUTO_INCREMENT PRIMARY KEY,
        parent_id INT NOT NULL,
        name VARCHAR(100) NOT NULL,
        pin VARCHAR(10) DEFAULT '1234',
        age INT NOT NULL,
        gender VARCHAR(10) NOT NULL,
        points INT DEFAULT 0,
        mascot_type VARCHAR(50) DEFAULT 'Cáo Mầm',
        target_reward_id INT DEFAULT NULL,
        link_code VARCHAR(50) UNIQUE NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (parent_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB;
    `);

    // 3. Quests library table
    await poolInstance.query(`
      CREATE TABLE IF NOT EXISTS quests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        description TEXT,
        category VARCHAR(100) NOT NULL,
        points INT NOT NULL DEFAULT 10,
        age_group VARCHAR(20) DEFAULT 'All',
        created_by_user_id INT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
      ) ENGINE=InnoDB;
    `);

    // 4. Assigned Child Quests
    await poolInstance.query(`
      CREATE TABLE IF NOT EXISTS child_quests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        child_id INT NOT NULL,
        quest_id INT NOT NULL,
        assigned_date DATE NOT NULL,
        status ENUM('pending', 'completed', 'approved', 'rejected') DEFAULT 'pending',
        image_proof TEXT,
        notes TEXT,
        parent_feedback TEXT,
        completed_at TIMESTAMP NULL,
        approved_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (child_id) REFERENCES children(id) ON DELETE CASCADE,
        FOREIGN KEY (quest_id) REFERENCES quests(id) ON DELETE CASCADE
      ) ENGINE=InnoDB;
    `);

    // 5. Rewards library
    await poolInstance.query(`
      CREATE TABLE IF NOT EXISTS rewards (
        id INT AUTO_INCREMENT PRIMARY KEY,
        parent_id INT DEFAULT NULL,
        title VARCHAR(255) NOT NULL,
        category VARCHAR(100) NOT NULL,
        points INT NOT NULL DEFAULT 50,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (parent_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB;
    `);

    // 6. Purchased Rewards
    await poolInstance.query(`
      CREATE TABLE IF NOT EXISTS child_rewards (
        id INT AUTO_INCREMENT PRIMARY KEY,
        child_id INT NOT NULL,
        reward_id INT NOT NULL,
        status ENUM('pending', 'claimed') DEFAULT 'pending',
        claimed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (child_id) REFERENCES children(id) ON DELETE CASCADE,
        FOREIGN KEY (reward_id) REFERENCES rewards(id) ON DELETE CASCADE
      ) ENGINE=InnoDB;
    `);

    // 7. Classrooms
    await poolInstance.query(`
      CREATE TABLE IF NOT EXISTS classrooms (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(150) NOT NULL,
        code VARCHAR(50) UNIQUE NOT NULL,
        teacher_id INT NOT NULL,
        description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB;
    `);

    // 8. Classroom enrollment
    await poolInstance.query(`
      CREATE TABLE IF NOT EXISTS classroom_students (
        id INT AUTO_INCREMENT PRIMARY KEY,
        classroom_id INT NOT NULL,
        child_id INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_class_child (classroom_id, child_id),
        FOREIGN KEY (classroom_id) REFERENCES classrooms(id) ON DELETE CASCADE,
        FOREIGN KEY (child_id) REFERENCES children(id) ON DELETE CASCADE
      ) ENGINE=InnoDB;
    `);

    // 9. Weekly AI reports
    await poolInstance.query(`
      CREATE TABLE IF NOT EXISTS weekly_reports (
        id INT AUTO_INCREMENT PRIMARY KEY,
        child_id INT NOT NULL,
        week_start_date DATE NOT NULL,
        quests_assigned INT DEFAULT 0,
        quests_completed INT DEFAULT 0,
        strength_summary TEXT,
        weakness_summary TEXT,
        suggestions TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (child_id) REFERENCES children(id) ON DELETE CASCADE
      ) ENGINE=InnoDB;
    `);

    // Schema upgrades check (dynamic column additions)
    try {
      const [cols] = await poolInstance.query(`SHOW COLUMNS FROM children LIKE 'link_code'`);
      if (cols.length === 0) {
        console.log('[DB] Cột link_code bị thiếu trong bảng children. Đang tự động nâng cấp...');
        await poolInstance.query(`ALTER TABLE children ADD COLUMN link_code VARCHAR(50) UNIQUE DEFAULT NULL`);
        await poolInstance.query(`UPDATE children SET link_code = CONCAT(UPPER(name), '-', FLOOR(1000 + RAND() * 9000)) WHERE link_code IS NULL`);
        await poolInstance.query(`ALTER TABLE children MODIFY COLUMN link_code VARCHAR(50) NOT NULL UNIQUE`);
        console.log('[DB] Nâng cấp bảng children thành công!');
      }
    } catch (err) {
      console.log('[DB] Bỏ qua nâng cấp children column (hoặc cột đã tồn tại):', err.message);
    }

    console.log('[DB] Đã khởi tạo cấu trúc bảng thành công.');
    await seedData(poolInstance);

  } catch (error) {
    console.error('[DB ERROR] Lỗi cấu hình/khởi tạo cơ sở dữ liệu:');
    console.error(error.message);
    throw error;
  }
}

async function seedData(poolInstance) {
  const [users] = await poolInstance.query('SELECT COUNT(*) as count FROM users');
  if (users[0].count > 0) {
    console.log('[DB] Dữ liệu đã có sẵn, bỏ qua bước seed.');
    return;
  }

  console.log('[DB] Bảng rỗng. Đang nạp dữ liệu mẫu...');

  // 1. Seed Users
  await poolInstance.query(`
    INSERT INTO users (id, username, password, email, name, role) VALUES
    (1, 'parent_lan', '123456', 'lan.nguyen@example.com', 'Mẹ Nguyễn Thị Lan', 'parent'),
    (2, 'teacher_nam', '123456', 'nam.tran@example.com', 'Thầy Trần Hoàng Nam', 'teacher');
  `);

  // 2. Seed Default Quests Library
  await poolInstance.query(`
    INSERT INTO quests (id, title, description, category, points, age_group, created_by_user_id) VALUES
    (1, 'Đọc sách 15 phút', 'Đọc một cuốn sách/truyện bổ ích và tóm tắt lại 3 câu với bố mẹ.', 'Học tập', 10, '6-8', NULL),
    (2, 'Tự gấp chăn sau khi ngủ dậy', 'Tự lập thói quen xếp phòng ngủ gọn gàng mỗi sáng.', 'Tự lập', 5, 'All', NULL),
    (3, 'Hoàn thành bài tập Tiếng Anh', 'Hoàn thành bài tập về nhà trên lớp hoặc trên phần mềm tiếng Anh.', 'Học tập', 15, 'All', NULL),
    (4, 'Giúp bố mẹ dọn bàn ăn', 'Dọn bát đĩa sau khi ăn xong và giúp lau bàn sạch sẽ.', 'Việc nhà', 10, 'All', NULL),
    (5, 'Tự chuẩn bị cặp sách', 'Chuẩn bị đầy đủ sách vở, bút thước và bình nước cho ngày mai trước khi đi ngủ.', 'Tự lập', 10, '6-8', NULL),
    (6, 'Biết nói cảm ơn/xin lỗi', 'Thực hành cư xử lễ phép, chủ động nói cảm ơn khi nhận quà và xin lỗi khi làm sai.', 'Kỹ năng', 5, '6-8', NULL),
    (7, 'Luyện tập thể thao 30 phút', 'Đạp xe, chạy bộ, nhảy dây hoặc chơi bóng rổ giúp khỏe mạnh.', 'Sức khỏe', 15, 'All', NULL),
    (8, 'Chia tiền tiết kiệm vào 3 hũ', 'Học cách phân chia điểm/tiền thành 3 phần: Tiêu dùng - Tiết kiệm - Chia sẻ.', 'Kỹ năng', 15, '9-11', NULL),
    (9, 'Viết nhật ký cảm xúc', 'Ghi chép lại những niềm vui hoặc nỗi buồn trong ngày và cách tự cân bằng.', 'Kỹ năng', 10, '12-14', NULL);
  `);

  // 3. Seed Default Rewards
  await poolInstance.query(`
    INSERT INTO rewards (id, parent_id, title, category, points) VALUES
    (1, 1, 'Đồ chơi lắp ráp Lego City', 'Vật chất', 300),
    (2, 1, 'Chọn món ăn tối thứ Bảy cho cả nhà', 'Gia đình', 80),
    (3, 1, 'Sách truyện tranh khoa học mới', 'Học tập', 150),
    (4, 1, 'Đi chơi công viên nước cuối tuần', 'Trải nghiệm', 120),
    (5, 1, '30 phút chơi game/xem TV cùng bố mẹ', 'Trải nghiệm', 50);
  `);

  // 4. Seed Children (Minh has link_code 'MINH-1234')
  await poolInstance.query(`
    INSERT INTO children (id, parent_id, name, pin, age, gender, points, mascot_type, target_reward_id, link_code) VALUES
    (1, 1, 'Minh', '1234', 8, 'Nam', 185, 'Cáo Mầm', 1, 'MINH-1234');
  `);

  // 5. Seed Classrooms
  await poolInstance.query(`
    INSERT INTO classrooms (id, name, code, teacher_id, description) VALUES
    (1, 'Lớp English Starters A1', 'ENGSTARTER', 2, 'Lớp học kỹ năng giao tiếp tiếng Anh cơ bản cho các con từ 7-9 tuổi.');
  `);

  // 6. Enroll Child
  await poolInstance.query(`
    INSERT INTO classroom_students (classroom_id, child_id) VALUES
    (1, 1);
  `);

  // 7. Seed Past Child Quests
  await poolInstance.query(`
    INSERT INTO child_quests (child_id, quest_id, assigned_date, status, notes, completed_at, approved_at, parent_feedback) VALUES
    (1, 2, '2026-07-12', 'approved', 'Con đã gấp chăn gọn gàng ạ!', '2026-07-12 07:30:00', '2026-07-12 18:00:00', 'Giỏi quá con yêu!'),
    (1, 4, '2026-07-12', 'approved', 'Con dọn bàn ăn sạch bong.', '2026-07-12 19:30:00', '2026-07-12 20:00:00', 'Bố mẹ tự hào về con.'),
    (1, 1, '2026-07-13', 'approved', 'Con đọc xong truyện Doremon.', '2026-07-13 15:45:00', '2026-07-13 18:30:00', 'Rất tốt con.'),
    (1, 2, '2026-07-13', 'approved', 'Gấp chăn xong rồi ạ!', '2026-07-13 07:15:00', '2026-07-13 18:30:00', 'Duy trì tốt con nhé.'),
    (1, 7, '2026-07-13', 'approved', 'Con đã đạp xe 5 vòng công viên.', '2026-07-13 17:30:00', '2026-07-13 18:35:00', 'Tốt lắm, nâng cao sức khỏe!'),
    
    -- Today Quests
    (1, 1, '2026-07-14', 'completed', 'Con đã đọc xong sách khoa học về vũ trụ và kể cho bố nghe!', '2026-07-14 20:15:00', NULL, NULL),
    (1, 2, '2026-07-14', 'approved', 'Con tự gấp chăn ngăn nắp.', '2026-07-14 07:10:00', '2026-07-14 08:00:00', 'Ngoan lắm!'),
    (1, 3, '2026-07-14', 'pending', NULL, NULL, NULL, NULL),
    (1, 4, '2026-07-14', 'pending', NULL, NULL, NULL, NULL);
  `);

  // 8. Seed past weekly report
  await poolInstance.query(`
    INSERT INTO weekly_reports (child_id, week_start_date, quests_assigned, quests_completed, strength_summary, weakness_summary, suggestions) VALUES
    (1, '2026-07-05', 21, 18, 
     'Minh rất tự giác làm các việc nhà như dọn bàn ăn và chuẩn bị đồ đi học. Con hoàn thành 100% nhiệm vụ tự lập.',
     'Duy trì thói quen đọc sách buổi tối còn chưa đều (chỉ đạt 3/7 ngày). Con hay bỏ qua bài đọc khi mệt.',
     'Gợi ý cho bố mẹ: Tuần tới nên chuyển giờ đọc sách lên sớm hơn (khoảng 30 phút sau khi ăn tối) thay vì sát giờ đi ngủ. Hãy khích lệ cụ thể bằng lời khen như \"Mẹ thấy con cầm sách là mẹ rất vui\" thay vì chỉ cộng điểm.');
  `);

  console.log('[DB] Đã seed dữ liệu mẫu thành công!');
}

module.exports = {
  getPool,
  initDb
};
