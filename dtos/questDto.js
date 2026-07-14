class QuestDto {
  static validateAssign(payload) {
    const { childId, questId } = payload;
    if (!childId || isNaN(parseInt(childId))) {
      return 'Thiếu mã bé (childId) hợp lệ.';
    }
    if (!questId || isNaN(parseInt(questId))) {
      return 'Thiếu mã nhiệm vụ (questId) hợp lệ.';
    }
    return null;
  }

  static validateSubmit(payload) {
    const { childQuestId } = payload;
    if (!childQuestId || isNaN(parseInt(childQuestId))) {
      return 'Thiếu mã giao việc (childQuestId) hợp lệ.';
    }
    return null;
  }

  static validateApprove(payload) {
    const { childQuestId, action } = payload;
    if (!childQuestId || isNaN(parseInt(childQuestId))) {
      return 'Thiếu mã giao việc (childQuestId) hợp lệ.';
    }
    if (!['approve', 'reject'].includes(action)) {
      return 'Hành động duyệt phải là approve (duyệt) hoặc reject (từ chối).';
    }
    return null;
  }
}

module.exports = QuestDto;
