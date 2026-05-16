require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });

module.exports = {
  port: process.env.PORT || 3000,
  ai: {
    provider: process.env.AI_PROVIDER || 'claude',
    model: process.env.AI_MODEL || 'claude-sonnet-4-6',
    anthropicKey: process.env.ANTHROPIC_API_KEY,
    openaiKey: process.env.OPENAI_API_KEY,
  },
  music: {
    netease: {
      phone: process.env.NETEASE_PHONE,
      password: process.env.NETEASE_PASSWORD,
    },
    spotify: {
      clientId: process.env.SPOTIFY_CLIENT_ID,
      clientSecret: process.env.SPOTIFY_CLIENT_SECRET,
      refreshToken: process.env.SPOTIFY_REFRESH_TOKEN,
    },
  },
  tts: {
    apiKey: process.env.FISH_AUDIO_API_KEY,
    voiceId: process.env.TTS_VOICE_ID || 'default',
    baseUrl: 'https://api.fish.audio/v1',
  },
  weather: {
    apiKey: process.env.OPENWEATHER_API_KEY,
    city: process.env.WEATHER_CITY || 'Beijing',
    lat: process.env.WEATHER_LAT || '39.9042',
    lon: process.env.WEATHER_LON || '116.4074',
  },
  calendar: {
    feishu: {
      appId: process.env.FEISHU_APP_ID,
      appSecret: process.env.FEISHU_APP_SECRET,
    },
  },
  device: {
    type: process.env.DEVICE_TYPE || 'upnp',
    host: process.env.DEVICE_HOST,
    port: process.env.DEVICE_PORT || 8080,
  },
};
