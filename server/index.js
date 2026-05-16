/**
 * 音乐 AI 电台 — 主服务器入口
 */
const express = require('express');
const cors = require('cors');
const path = require('path');
const config = require('./config');

const app = express();

// 中间件
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

// 路由
app.use('/api', require('./routes/api'));

// SPA fallback — 所有非 API 请求返回前端页面
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// 启动服务器
const PORT = config.port;
app.listen(PORT, () => {
  console.log(`🎵 AI 音乐电台已启动: http://localhost:${PORT}`);
  console.log(`   AI 引擎: ${config.ai.provider === 'claude' ? 'Claude' : 'OpenAI'} (${config.ai.model})`);
  console.log(`   天气服务: ${config.weather.apiKey ? '已配置' : '⚠ 模拟模式'}`);
  console.log(`   TTS 服务: ${config.tts.apiKey ? '已配置' : '⚠ 未启用'}`);
  console.log(`   音乐平台: ${config.music.spotify.clientId ? 'Spotify 已配置' : '⚠ 本地模式'}`);
});
