class AuthDto {
  static validateRegister(payload) {
    const { username, password, email, name, role } = payload;
    if (!username || username.trim().length < 3) {
      return 'Tên đăng nhập phải chứa từ 3 ký tự trở lên.';
    }
    if (!password || password.trim().length < 6) {
      return 'Mật khẩu phải chứa từ 6 ký tự trở lên.';
    }
    if (!email || !email.includes('@')) {
      return 'Email không hợp lệ.';
    }
    if (!name || name.trim().length === 0) {
      return 'Tên hiển thị không được bỏ trống.';
    }
    if (!['parent', 'teacher'].includes(role)) {
      return 'Vai trò không hợp lệ (parent hoặc teacher).';
    }
    return null;
  }

  static validateLogin(payload) {
    const { username, password } = payload;
    if (!username || username.trim().length === 0) {
      return 'Tên đăng nhập không được trống.';
    }
    if (!password || password.trim().length === 0) {
      return 'Mật khẩu không được trống.';
    }
    return null;
  }
}

module.exports = AuthDto;
