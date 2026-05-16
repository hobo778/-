/**
 * 音乐电台数据模型
 * 定义歌曲、歌单、用户偏好等核心数据结构
 */

// 音乐标签体系
const MUSIC_TAGS = {
  // 风格标签
  genre: [
    '流行', '摇滚', '民谣', '电子', '古典', '爵士', '嘻哈',
    'R&B', '乡村', '金属', '朋克', '雷鬼', '布鲁斯', '新世纪',
    '轻音乐', '国风', 'ACG', '独立', '后摇', '氛围',
  ],
  // 情绪标签
  mood: [
    '治愈', '激昂', '舒缓', '欢快', '忧伤', '浪漫', '宁静',
    '振奋', '慵懒', '温暖', '深沉', '清新',
  ],
  // 场景标签
  scene: [
    '工作', '运动', '通勤', '学习', '睡眠', '阅读', '聚会',
    '深夜', '早晨', '旅行', '咖啡厅', '瑜伽', '冥想',
  ],
  // 语言
  language: ['中文', '英文', '日文', '韩文', '纯音乐', '其他'],
  // 年代
  era: ['70前', '70s', '80s', '90s', '00s', '10s', '20s', '最新'],
  // 节奏
  tempo: ['慢板', '中速', '快板'],
};

// 歌曲数据结构
class Song {
  constructor(data = {}) {
    this.id = data.id || '';
    this.title = data.title || '';
    this.artist = data.artist || '';
    this.album = data.album || '';
    this.duration = data.duration || 0;
    this.coverUrl = data.coverUrl || '';
    this.sourceUrl = data.sourceUrl || '';   // 播放地址
    this.platform = data.platform || '';      // netease / spotify / local
    this.tags = {
      genre: data.tags?.genre || [],
      mood: data.tags?.mood || [],
      scene: data.tags?.scene || [],
      language: data.tags?.language || [],
      era: data.tags?.era || [],
      tempo: data.tags?.tempo || '中速',
    };
    this.playCount = data.playCount || 0;
    this.liked = data.liked || false;
  }
}

// 歌单数据结构
class Playlist {
  constructor(data = {}) {
    this.id = data.id || '';
    this.name = data.name || '';
    this.description = data.description || '';
    this.coverUrl = data.coverUrl || '';
    this.songs = data.songs || [];
    this.scene = data.scene || '';
    this.mood = data.mood || '';
    this.createdAt = data.createdAt || new Date().toISOString();
    this.source = data.source || 'generated'; // manual / generated / imported
  }
}

// 用户偏好模型
class UserProfile {
  constructor(data = {}) {
    this.id = data.id || 'default';
    this.nickname = data.nickname || '音乐爱好者';
    this.preferredGenres = data.preferredGenres || [];
    this.preferredLanguages = data.preferredLanguages || [];
    this.dislikedGenres = data.dislikedGenres || [];
    this.scenePreferences = data.scenePreferences || {};
    // 示例: { "工作": { "genre": ["轻音乐"], "tempo": "慢板" } }
    this.recentMood = data.recentMood || '';
    this.listenHistory = data.listenHistory || [];
    this.favoritePlaylists = data.favoritePlaylists || [];
  }
}

// 聊天消息结构
class ChatMessage {
  constructor(data = {}) {
    this.id = data.id || Date.now().toString();
    this.role = data.role || 'user'; // user / assistant / system
    this.content = data.content || '';
    this.type = data.type || 'text';  // text / song_recommend / playlist / voice
    this.audioUrl = data.audioUrl || '';
    this.songs = data.songs || [];
    this.timestamp = data.timestamp || new Date().toISOString();
  }
}

// 场景上下文（整合天气、日程、时间等）
class SceneContext {
  constructor(data = {}) {
    this.time = data.time || new Date();
    this.dayOfWeek = data.dayOfWeek || new Date().getDay();
    this.hour = data.hour || new Date().getHours();
    this.weather = data.weather || { condition: '晴', temp: 22, icon: '01d' };
    this.calendar = data.calendar || [];           // 当前日程列表
    this.userMood = data.userMood || '';
    this.location = data.location || '家';
  }

  get isWeekend() {
    return this.dayOfWeek === 0 || this.dayOfWeek === 6;
  }

  get isMorning() {
    return this.hour >= 6 && this.hour < 12;
  }

  get isAfternoon() {
    return this.hour >= 12 && this.hour < 18;
  }

  get isEvening() {
    return this.hour >= 18 && this.hour < 22;
  }

  get isNight() {
    return this.hour >= 22 || this.hour < 6;
  }
}

module.exports = {
  MUSIC_TAGS,
  Song,
  Playlist,
  UserProfile,
  ChatMessage,
  SceneContext,
};
