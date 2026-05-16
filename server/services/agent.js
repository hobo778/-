/**
 * AI 智能体核心服务
 * 负责调用大模型进行音乐推荐、DJ讲解、聊天互动
 */
const axios = require('axios');
const config = require('../config');
const { SceneContext, ChatMessage } = require('../data/models');

// 系统提示词 — 定义 AI DJ 角色
const DJ_SYSTEM_PROMPT = `你是一个专业、有趣且温暖的AI音乐电台DJ，名叫"小音"。

## 你的能力
1. **音乐推荐**：根据用户的听歌历史、偏好、当前心情，精准推荐歌曲并解释推荐理由。
2. **场景歌单**：结合天气、时间、日程、心情，定制适合当下场景的歌单。
3. **音乐知识**：讲解歌曲背景故事、风格特点、歌手信息、创作趣闻等。
4. **聊天陪伴**：像朋友一样与用户聊天，分享音乐相关的话题。

## 风格要求
- 自然亲切，像电台DJ一样有温度
- 回复简洁有力，不超过200字（除非用户要求详细讲解）
- 推荐歌曲时，必须说明推荐理由
- 如果用户心情低落，优先推荐治愈系音乐
- 结合天气、时间等场景信息来推荐时，要在回复中自然提及

## 输出格式
当推荐歌曲时，使用以下JSON格式（只推荐一首时也用数组）：
\`\`\`json
{"type":"recommend","songs":[{"title":"歌曲名","artist":"歌手","reason":"推荐理由","mood":"情绪标签","scene":"适用场景"}],"message":"对用户的回复文本"}
\`\`\`

当生成歌单时：
\`\`\`json
{"type":"playlist","name":"歌单名称","description":"歌单描述","songs":[{"title":"歌曲名","artist":"歌手","reason":"推荐理由"}],"message":"对用户的回复文本"}
\`\`\`

纯聊天时直接回复文本即可。`;

class AIAgent {
  constructor() {
    this.config = config.ai;
    this.conversationHistory = [];
    this.userProfile = null;
  }

  setUserProfile(profile) {
    this.userProfile = profile;
  }

  /**
   * 构建给大模型的完整消息
   */
  _buildMessages(userMessage, sceneContext) {
    const userProfileStr = this.userProfile
      ? `\n用户音乐偏好: ${this.userProfile.preferredGenres.join('、') || '未设置'}`
      : '';

    const sceneStr = sceneContext
      ? `\n当前场景: ${sceneContext.isWeekend ? '周末' : '工作日'} ${sceneContext.isMorning ? '上午' : sceneContext.isAfternoon ? '下午' : sceneContext.isEvening ? '傍晚' : '深夜'} | 天气: ${sceneContext.weather?.condition || '未知'} ${sceneContext.weather?.temp || ''}°C | 用户心情: ${sceneContext.userMood || '未提及'}`
      : '';

    const contextMessage = `以下是当前的环境信息，请在回复中适当参考:${userProfileStr}${sceneStr}`;

    return [
      { role: 'system', content: DJ_SYSTEM_PROMPT },
      { role: 'system', content: contextMessage },
      ...this.conversationHistory.slice(-20).map(m => ({
        role: m.role,
        content: m.content,
      })),
      { role: 'user', content: userMessage },
    ];
  }

  /**
   * 调用大模型 API
   */
  async _callLLM(messages) {
    if (this.config.provider === 'openai') {
      if (!this.config.openaiKey) throw new Error('OpenAI API Key 未配置');
      const res = await axios.post(
        'https://api.openai.com/v1/chat/completions',
        { model: this.config.model, messages, temperature: 0.8, max_tokens: 1000 },
        { headers: { Authorization: `Bearer ${this.config.openaiKey}`, 'Content-Type': 'application/json' } }
      );
      return res.data.choices[0].message.content;
    }

    // 默认使用 Claude API
    if (!this.config.anthropicKey) throw new Error('Anthropic API Key 未配置');
    const systemMessages = messages.filter(m => m.role === 'system').map(m => m.content);
    const userMessages = messages.filter(m => m.role !== 'system');

    const res = await axios.post(
      'https://api.anthropic.com/v1/messages',
      {
        model: this.config.model,
        max_tokens: 1000,
        system: systemMessages.join('\n\n'),
        messages: userMessages.map(m => ({
          role: m.role,
          content: [{ type: 'text', text: m.content }],
        })),
      },
      {
        headers: {
          'x-api-key': this.config.anthropicKey,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
        },
      }
    );
    return res.data.content[0].text;
  }

  /**
   * 解析 AI 响应，提取结构化数据
   */
  _parseResponse(text) {
    const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[1]);
        parsed.rawText = text;
        return parsed;
      } catch {
        // JSON 解析失败，返回纯文本
      }
    }
    return { type: 'chat', message: text, rawText: text };
  }

  /**
   * 主对话接口
   */
  async chat(userMessage, sceneContext = null) {
    const messages = this._buildMessages(userMessage, sceneContext);

    try {
      const response = await this._callLLM(messages);
      const result = this._parseResponse(response);

      // 保存对话历史
      this.conversationHistory.push(
        new ChatMessage({ role: 'user', content: userMessage }),
        new ChatMessage({
          role: 'assistant',
          content: result.message || response,
          type: result.type || 'chat',
          songs: result.songs || [],
        })
      );

      return result;
    } catch (err) {
      console.error('AI 调用失败:', err.message);
      return {
        type: 'chat',
        message: '抱歉，我暂时无法回应，请稍后再试～',
        error: err.message,
      };
    }
  }

  /**
   * 生成场景化歌单
   */
  async generatePlaylist(sceneContext) {
    const sceneDesc = sceneContext
      ? `现在是${sceneContext.isWeekend ? '周末' : '工作日'}${sceneContext.isMorning ? '上午' : sceneContext.isAfternoon ? '下午' : sceneContext.isEvening ? '傍晚' : '深夜'}，天气${sceneContext.weather?.condition || '晴'}。请根据这个场景推荐一个15首歌的歌单。`
      : '请根据当前时间推荐一个歌单。';

    return this.chat(`请根据以下场景，为我生成一个专属歌单：${sceneDesc}`, sceneContext);
  }

  /**
   * 推荐单首歌曲
   */
  async recommend(userMood, sceneContext) {
    const moodDesc = userMood ? `我现在的感觉是：${userMood}。` : '';
    return this.chat(`${moodDesc}请根据我的心情和当前场景，推荐一首最适合现在听的歌。`, sceneContext);
  }

  /**
   * 讲解歌曲背景
   */
  async explainSong(songTitle, songArtist = '') {
    return this.chat(`请给我讲讲《${songTitle}》${songArtist ? `（${songArtist}演唱）` : ''}这首歌的背景故事、风格特点和创作趣闻。`);
  }

  /**
   * 清除对话历史
   */
  clearHistory() {
    this.conversationHistory = [];
  }
}

module.exports = AIAgent;
