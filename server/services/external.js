/**
 * 外部服务集成模块
 * 统一管理天气、日历、设备控制、音乐平台 API 调用
 */
const axios = require('axios');
const config = require('../config');

// ===== 天气服务 =====
class WeatherService {
  async getCurrentWeather(city = null, lat = null, lon = null) {
    const apiKey = config.weather.apiKey;
    if (!apiKey) {
      return { condition: '晴', temp: 22, icon: '01d', source: 'mock' };
    }

    try {
      const params = lat && lon
        ? { lat, lon, appid: apiKey, units: 'metric', lang: 'zh_cn' }
        : { q: city || config.weather.city, appid: apiKey, units: 'metric', lang: 'zh_cn' };

      const res = await axios.get('https://api.openweathermap.org/data/2.5/weather', { params, timeout: 10000 });
      return {
        condition: res.data.weather[0]?.description || '晴',
        temp: Math.round(res.data.main?.temp || 22),
        icon: res.data.weather[0]?.icon || '01d',
        humidity: res.data.main?.humidity,
        windSpeed: res.data.wind?.speed,
        source: 'openweather',
      };
    } catch (err) {
      console.warn('天气 API 获取失败，使用模拟数据:', err.message);
      return { condition: '晴', temp: 22, icon: '01d', source: 'mock' };
    }
  }
}

// ===== 日历服务 =====
class CalendarService {
  async getTodayEvents() {
    const feishu = config.calendar.feishu;
    if (!feishu.appId || !feishu.appSecret) {
      return []; // 返回空日程，等待用户配置
    }

    try {
      // 飞书 tenant_access_token
      const tokenRes = await axios.post(
        'https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal',
        { app_id: feishu.appId, app_secret: feishu.appSecret }
      );
      const token = tokenRes.data?.tenant_access_token;
      if (!token) return [];

      // 获取今日日程
      const today = new Date();
      const startTime = Math.floor(new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() / 1000);
      const endTime = startTime + 86400;

      const calRes = await axios.get('https://open.feishu.cn/open-apis/calendar/v4/events', {
        headers: { Authorization: `Bearer ${token}` },
        params: { start_time: startTime.toString(), end_time: endTime.toString(), page_size: 10 },
      });

      return (calRes.data?.data?.items || []).map(e => ({
        summary: e.summary || '日程',
        startTime: e.start_time?.timestamp,
        endTime: e.end_time?.timestamp,
        location: e.location || '',
      }));
    } catch (err) {
      console.warn('日历 API 获取失败:', err.message);
      return [];
    }
  }
}

// ===== 设备控制服务 (UPnP/智能音响) =====
class DeviceService {
  async getStatus() {
    if (!config.device.host) {
      return { connected: false, reason: '设备未配置' };
    }
    return { connected: false, reason: '设备连接需用户配置后启用', host: config.device.host };
  }

  async play(url) {
    // TODO: UPnP/DLNA 协议实现
    console.log(`[Device] 播放: ${url}`);
    return { success: false, reason: '设备控制模块待配置' };
  }

  async pause() {
    return { success: false, reason: '设备控制模块待配置' };
  }
}

// ===== 音乐平台服务 (聚合层) =====
class MusicPlatformService {
  /**
   * 搜索歌曲（聚合多个平台）
   */
  async searchSongs(query, limit = 10) {
    const results = [];
    // 当 API 未配置时返回空，由前端 mock 数据填充
    const spotify = config.music.spotify;
    if (spotify.clientId && spotify.clientSecret) {
      try {
        const token = await this._getSpotifyToken();
        const res = await axios.get('https://api.spotify.com/v1/search', {
          headers: { Authorization: `Bearer ${token}` },
          params: { q: query, type: 'track', limit },
        });
        results.push(...this._normalizeSpotifyTracks(res.data?.tracks?.items || []));
      } catch (err) {
        console.warn('Spotify 搜索失败:', err.message);
      }
    }
    return results;
  }

  async _getSpotifyToken() {
    const { clientId, clientSecret } = config.music.spotify;
    const res = await axios.post(
      'https://accounts.spotify.com/api/token',
      'grant_type=client_credentials',
      {
        headers: {
          Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );
    return res.data.access_token;
  }

  _normalizeSpotifyTracks(items) {
    return items.map(t => ({
      id: t.id,
      title: t.name,
      artist: t.artists.map(a => a.name).join(', '),
      album: t.album?.name || '',
      duration: Math.round((t.duration_ms || 0) / 1000),
      coverUrl: t.album?.images?.[0]?.url || '',
      sourceUrl: t.preview_url || '',
      platform: 'spotify',
    }));
  }
}

module.exports = {
  WeatherService,
  CalendarService,
  DeviceService,
  MusicPlatformService,
};
