class ChildDto {
  static validateCreateChild(payload) {
    const { name, age, gender, mascot_type, pin, target_reward_title, target_reward_points } = payload;
    if (!name || name.trim().length === 0) {
      return 'Tên của bé không được bỏ trống.';
    }
    const parsedAge = parseInt(age);
    if (isNaN(parsedAge) || parsedAge <= 0 || parsedAge > 20) {
      return 'Tuổi của bé phải là số nguyên hợp lệ từ 1-20.';
    }
    if (!gender || gender.trim().length === 0) {
      return 'Giới tính không được bỏ trống.';
    }
    if (!mascot_type || mascot_type.trim().length === 0) {
      return 'Vui lòng chọn loại Mascot.';
    }
    if (!pin || pin.trim().length !== 4 || isNaN(parseInt(pin))) {
      return 'Mã PIN của bé phải bao gồm đúng 4 chữ số.';
    }
    if (target_reward_title) {
      if (target_reward_title.trim().length === 0) {
        return 'Tên quà tặng mục tiêu không được bỏ trống.';
      }
      const parsedPoints = parseInt(target_reward_points);
      if (isNaN(parsedPoints) || parsedPoints <= 0) {
        return 'Điểm tích lũy quà tặng mục tiêu phải lớn hơn 0.';
      }
    }
    return null;
  }
}

module.exports = ChildDto;
