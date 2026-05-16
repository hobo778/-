/**
 * API 路由 — 智能体对话与音乐推荐
 */
const express = require('express');
const router = express.Router();
const AIAgent = require('../services/agent');
const RecommendEngine = require('../services/recommend');
const TTSService = require('../services/tts');
const { WeatherService, CalendarService } = require('../services/external');
const { SceneContext, UserProfile } = require('../data/models');

const agent = new AIAgent();
const recommend = new RecommendEngine();
const tts = new TTSService();
const weather = new WeatherService();
const calendar = new CalendarService();

// 用户偏好（内存存储，后续可持久化）
let userProfile = new UserProfile({
  preferredGenres: ['民谣', '摇滚', '电子'],
  preferredLanguages: ['中文', '英文'],
});

// 本地音乐库（mock 数据）
const localLibrary = require('../../data/music/library.json');

// 本地对话处理（API 不可用时的后备）
function localChatResponse(message, mood, sceneContext) {
  const tags = recommend.getSceneTags(sceneContext);
  const ranked = recommend.rankSongs(localLibrary, userProfile, sceneContext);
  const topSongs = ranked.slice(0, 5);
  const pick = topSongs[0];

  if (/推荐|推荐一首|来首歌|想听/.test(message)) {
    return {
      type: 'recommend',
      songs: [{ title: pick.title, artist: pick.artist, reason: `根据当前${sceneContext.weather?.condition || ''}天气和${sceneContext.isNight ? '深夜' : '此刻'}场景为你推荐` }],
      message: `✨ 根据当前场景，为你推荐《${pick.title}》— ${pick.artist}。${sceneContext.weather?.condition === '雨' ? '雨天的旋律，希望你喜欢～' : '希望这首歌陪你度过此刻～'}`,
    };
  }
  if (/歌单|来一组|播放列表/.test(message)) {
    const playlist = recommend.generatePlaylist('', localLibrary, sceneContext, userProfile);
    return {
      type: 'playlist',
      name: playlist.name,
      description: playlist.description,
      songs: playlist.songs.slice(0, 10).map(s => ({ title: s.title, artist: s.artist })),
      message: `📋 为你生成「${playlist.name}」，精选 ${playlist.songs.length} 首歌曲，点击歌单卡片即可播放～`,
    };
  }
  if (/心情低落|难过|伤心/.test(message) || mood === '低落') {
    const heal = localLibrary.find(s => (s.tags?.mood || []).includes('治愈')) || pick;
    return {
      type: 'recommend',
      songs: [{ title: heal.title, artist: heal.artist, reason: '音乐是最好的疗愈' }],
      message: `听起来你今天情绪有些低落...💚 让我为你选一首温暖的歌：《${heal.title}》。音乐有时是最好的疗愈。`,
    };
  }
  if (/早安|早上/.test(message)) {
    return { type: 'chat', message: `早上好！新的一天开始 ☀️ 试试说「推荐一首歌」，让我帮你开启元气满满的一天～` };
  }
  if (/晚安|睡了/.test(message)) {
    const calm = localLibrary.find(s => (s.tags?.mood || []).includes('宁静')) || pick;
    return {
      type: 'recommend',
      songs: [{ title: calm.title, artist: calm.artist, reason: '舒缓的旋律伴你入眠' }],
      message: `夜深了 🌙，让《${calm.title}》的旋律陪你入眠。晚安，好梦。`,
    };
  }
  if (/运动|跑步/.test(message)) {
    const energy = ranked.filter(s => (s.tags?.mood || []).includes('激昂')).slice(0, 3);
    return {
      type: 'recommend',
      songs: energy.map(s => ({ title: s.title, artist: s.artist })),
      message: `运动时间到！🏃 给你准备了充满活力的节奏，让音乐带动你的步伐～`,
    };
  }
  return {
    type: 'chat',
    message: `你好！我是 AI DJ 小音 🎙️。我可以根据天气、时间和心情为你推荐音乐。试试点击快捷按钮，或直接说「推荐一首歌」「生成歌单」吧～当前是${sceneContext.isNight ? '深夜' : '白天'}，天气${sceneContext.weather?.condition || '晴'}，很适合来点音乐哦！`,
  };
}

// POST /api/chat — 聊天 / 请求推荐
router.post('/chat', async (req, res) => {
  const { message, mood } = req.body;

  const weatherData = await weather.getCurrentWeather();
  const calendarData = await calendar.getTodayEvents();
  const now = new Date();

  const sceneContext = new SceneContext({
    time: now,
    dayOfWeek: now.getDay(),
    hour: now.getHours(),
    weather: weatherData,
    calendar: calendarData,
    userMood: mood || '',
  });

  let result;
  // 检测是否为推荐请求
  if (message && /推荐|推荐一首|来首歌|想听/.test(message)) {
    result = await agent.recommend(mood || message, sceneContext);
  } else if (message && /歌单|来一组|播放列表/.test(message)) {
    result = await agent.generatePlaylist(sceneContext);
  } else if (message && /讲讲|介绍|背景|故事/.test(message)) {
    const songMatch = message.match(/《(.+?)》|"(.+?)"|介绍(.+)/);
    const title = songMatch ? (songMatch[1] || songMatch[2] || songMatch[3]) : '未知歌曲';
    result = await agent.explainSong(title.trim());
  } else {
    result = await agent.chat(message || '你好', sceneContext);
  }

  // API 不可用时使用本地引擎
  if (result.error) {
    result = localChatResponse(message, mood, sceneContext);
  }

  // 尝试 TTS 合成
  const audioBase64 = await tts.synthesizeToBase64(result.message || result.rawText || '');

  res.json({
    ...result,
    audioUrl: audioBase64,
    scene: {
      weather: weatherData,
      time: now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      dayOfWeek: ['日', '一', '二', '三', '四', '五', '六'][now.getDay()],
    },
  });
});

// POST /api/recommend — 单独推荐接口
router.post('/recommend', async (req, res) => {
  const { mood } = req.body;
  const weatherData = await weather.getCurrentWeather();
  const calendarData = await calendar.getTodayEvents();
  const now = new Date();

  const sceneContext = new SceneContext({
    time: now,
    dayOfWeek: now.getDay(),
    hour: now.getHours(),
    weather: weatherData,
    calendar: calendarData,
    userMood: mood || '',
  });

  const tags = recommend.getSceneTags(sceneContext);
  const ranked = recommend.rankSongs(localLibrary, userProfile, sceneContext);
  const topSongs = ranked.slice(0, 5);

  res.json({ songs: topSongs, sceneTags: tags, scene: sceneContext });
});

// POST /api/playlist — 生成场景歌单
router.post('/playlist', async (req, res) => {
  const weatherData = await weather.getCurrentWeather();
  const now = new Date();

  const sceneContext = new SceneContext({
    time: now,
    dayOfWeek: now.getDay(),
    hour: now.getHours(),
    weather: weatherData,
  });

  const playlist = recommend.generatePlaylist('', localLibrary, sceneContext, userProfile);
  res.json(playlist);
});

// GET /api/scene — 获取当前场景信息
router.get('/scene', async (req, res) => {
  const weatherData = await weather.getCurrentWeather();
  const calendarData = await calendar.getTodayEvents();
  const now = new Date();

  res.json({
    time: now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
    dayOfWeek: ['日', '一', '二', '三', '四', '五', '六'][now.getDay()],
    weather: weatherData,
    calendar: calendarData,
    tags: recommend.getSceneTags(new SceneContext({
      dayOfWeek: now.getDay(),
      hour: now.getHours(),
      weather: weatherData,
    })),
  });
});

// GET /api/library — 获取本地音乐库
router.get('/library', (req, res) => {
  res.json(localLibrary);
});

// POST /api/profile — 更新用户偏好
router.post('/profile', (req, res) => {
  const { preferredGenres, preferredLanguages, dislikedGenres, nickname } = req.body;
  if (preferredGenres) userProfile.preferredGenres = preferredGenres;
  if (preferredLanguages) userProfile.preferredLanguages = preferredLanguages;
  if (dislikedGenres) userProfile.dislikedGenres = dislikedGenres;
  if (nickname) userProfile.nickname = nickname;
  agent.setUserProfile(userProfile);
  res.json({ success: true, profile: userProfile });
});

// POST /api/tts — 单独 TTS 接口
router.post('/tts', async (req, res) => {
  const { text } = req.body;
  const audioBase64 = await tts.synthesizeToBase64(text);
  if (audioBase64) {
    res.json({ audioUrl: audioBase64 });
  } else {
    res.status(503).json({ error: 'TTS 服务不可用' });
  }
});

// DELETE /api/chat/history — 清除对话
router.delete('/chat/history', (req, res) => {
  agent.clearHistory();
  res.json({ success: true });
});

module.exports = router;
