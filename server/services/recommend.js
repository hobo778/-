/**
 * 推荐引擎服务
 * 基于规则 + 用户偏好进行音乐推荐
 * 当大模型 API 不可用时作为后备方案
 */
const { MUSIC_TAGS } = require('../data/models');

// 场景 → 推荐音乐属性 映射表
const SCENE_RULES = [
  {
    condition: (ctx) => ctx.isMorning && !ctx.isWeekend,
    description: '工作日上午',
    preference: { genre: ['流行', '轻音乐'], mood: ['清新', '振奋'], tempo: '中速' },
  },
  {
    condition: (ctx) => ctx.isMorning && ctx.isWeekend,
    description: '周末上午',
    preference: { genre: ['民谣', '独立', '轻音乐'], mood: ['慵懒', '温暖'], tempo: '中速' },
  },
  {
    condition: (ctx) => ctx.isAfternoon && !ctx.isWeekend,
    description: '工作日下午',
    preference: { genre: ['电子', '流行', '后摇'], mood: ['振奋', '激昂'], tempo: '中速' },
  },
  {
    condition: (ctx) => ctx.isAfternoon && ctx.isWeekend,
    description: '周末下午',
    preference: { genre: ['摇滚', '民谣', 'R&B'], mood: ['欢快', '温暖'], tempo: '快板' },
  },
  {
    condition: (ctx) => ctx.isEvening,
    description: '傍晚',
    preference: { genre: ['爵士', 'R&B', '氛围'], mood: ['浪漫', '舒缓'], tempo: '慢板' },
  },
  {
    condition: (ctx) => ctx.isNight,
    description: '深夜',
    preference: { genre: ['轻音乐', '氛围', '古典'], mood: ['宁静', '深沉'], tempo: '慢板' },
  },
];

// 天气 → 音乐情绪 映射
const WEATHER_MOOD_MAP = {
  '晴': ['欢快', '清新', '温暖'],
  '多云': ['舒缓', '温暖', '慵懒'],
  '阴': ['深沉', '舒缓', '宁静'],
  '雨': ['治愈', '忧伤', '宁静'],
  '雪': ['浪漫', '宁静', '温暖'],
  '雾': ['氛围', '深沉', '慵懒'],
};

// 用户心情 → 推荐标签 映射
const MOOD_MUSIC_MAP = {
  '低落': { mood: ['治愈', '温暖', '振奋'], genre: ['流行', '民谣', '轻音乐'] },
  '焦虑': { mood: ['宁静', '舒缓'], genre: ['轻音乐', '古典', '氛围'] },
  '开心': { mood: ['欢快', '激昂'], genre: ['流行', '电子', '摇滚'] },
  '疲惫': { mood: ['舒缓', '治愈', '清新'], genre: ['民谣', '轻音乐', '爵士'] },
  '浪漫': { mood: ['浪漫', '温暖'], genre: ['爵士', 'R&B', '民谣'] },
  '专注': { mood: ['宁静', '振奋'], genre: ['轻音乐', '电子', '古典'] },
  '运动': { mood: ['激昂', '振奋'], genre: ['摇滚', '电子', '嘻哈'] },
};

class RecommendEngine {
  /**
   * 根据场景上下文获取推荐标签
   */
  getSceneTags(sceneContext) {
    let tags = { genre: [], mood: [], tempo: '中速' };

    // 匹配场景规则
    for (const rule of SCENE_RULES) {
      if (rule.condition(sceneContext)) {
        tags = { ...tags, ...rule.preference };
        break;
      }
    }

    // 叠加天气影响
    const weather = sceneContext.weather?.condition || '晴';
    const weatherMoods = WEATHER_MOOD_MAP[weather] || WEATHER_MOOD_MAP['晴'];
    if (!tags.mood.some(m => weatherMoods.includes(m))) {
      tags.mood = [...tags.mood, ...weatherMoods].slice(0, 3);
    }

    // 叠加用户心情
    if (sceneContext.userMood) {
      const moodConfig = MOOD_MUSIC_MAP[sceneContext.userMood];
      if (moodConfig) {
        tags.mood = [...new Set([...moodConfig.mood, ...tags.mood])];
        tags.genre = [...new Set([...moodConfig.genre, ...tags.genre])];
      }
    }

    return tags;
  }

  /**
   * 根据用户偏好过滤和排序歌曲
   */
  rankSongs(songs, userProfile, sceneContext) {
    const sceneTags = this.getSceneTags(sceneContext);
    const preferredGenres = userProfile?.preferredGenres || [];
    const dislikedGenres = userProfile?.dislikedGenres || [];

    return songs
      .filter(song => {
        // 排除不喜欢的风格
        const songGenres = song.tags?.genre || [];
        if (songGenres.some(g => dislikedGenres.includes(g))) return false;
        return true;
      })
      .map(song => {
        let score = 0;
        const songTags = song.tags || {};

        // 场景匹配加分
        const genreMatch = (songTags.genre || []).filter(g => sceneTags.genre.includes(g)).length;
        const moodMatch = (songTags.mood || []).filter(m => sceneTags.mood.includes(m)).length;
        score += genreMatch * 10 + moodMatch * 8;

        // 符合场景节奏
        if (songTags.tempo === sceneTags.tempo) score += 5;

        // 用户偏好加分
        if (preferredGenres.some(g => (songTags.genre || []).includes(g))) score += 15;

        // 播放次数加成
        score += Math.min((song.playCount || 0) / 10, 5);

        return { ...song, score };
      })
      .sort((a, b) => b.score - a.score);
  }

  /**
   * 生成场景歌单
   */
  generatePlaylist(name, songs, sceneContext, userProfile) {
    const ranked = this.rankSongs(songs, userProfile, sceneContext);
    const playlistSongs = ranked.slice(0, 20);

    return {
      name: name || `${sceneContext?.weather?.condition || ''}的${sceneContext?.isMorning ? '早晨' : sceneContext?.isAfternoon ? '午后' : sceneContext?.isEvening ? '黄昏' : '深夜'}歌单`,
      description: `基于当前天气${sceneContext?.weather?.condition || '晴'}和${sceneContext?.isWeekend ? '周末' : '工作日'}场景自动生成`,
      songs: playlistSongs,
      sceneTags: this.getSceneTags(sceneContext),
    };
  }
}

module.exports = RecommendEngine;
