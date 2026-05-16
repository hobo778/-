/**
 * TTS 语音合成服务
 * 将 AI DJ 的文字回复转为语音
 */
const axios = require('axios');
const config = require('../config');

class TTSService {
  constructor() {
    this.apiKey = config.tts.apiKey;
    this.voiceId = config.tts.voiceId;
    this.baseUrl = config.tts.baseUrl;
  }

  /**
   * 文字转语音
   * @param {string} text 要转换的文字
   * @returns {Promise<Buffer|null>} 音频数据
   */
  async synthesize(text) {
    if (!this.apiKey) {
      console.warn('TTS API Key 未配置，跳过语音合成');
      return null;
    }

    try {
      const res = await axios.post(
        `${this.baseUrl}/tts`,
        {
          text,
          voice_id: this.voiceId,
          format: 'mp3',
        },
        {
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          responseType: 'arraybuffer',
          timeout: 30000,
        }
      );
      return Buffer.from(res.data);
    } catch (err) {
      console.error('TTS 合成失败:', err.message);
      return null;
    }
  }

  /**
   * 将文字转为 base64 编码的音频，可直接在前端播放
   */
  async synthesizeToBase64(text) {
    const buffer = await this.synthesize(text);
    if (!buffer) return null;
    return `data:audio/mp3;base64,${buffer.toString('base64')}`;
  }
}

module.exports = TTSService;
