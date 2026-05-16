/**
 * AI 音乐电台 — 主应用逻辑
 * 管理视图切换、API 通信、事件协调
 */
class MusicRadioApp {
  constructor() {
    this.library = [];
    this.playlists = [];
    this.apiBase = '/api';

    this.player = new MusicPlayer();
    this.chat = new ChatModule();
    window.player = this.player;
    window.library = this.library;

    this._init();
  }

  async _init() {
    this._bindNav();
    this._bindQuickActions();
    this._bindSettings();
    this._bindLibraryEvents();

    // 聊天发送回调
    this.chat.onSend = (text, mood) => this._handleChat(text, mood);

    this._updateScene();
    await this._loadLibrary();

    // 定时刷新场景信息
    setInterval(() => this._updateScene(), 5 * 60 * 1000);
  }

  // ===== 视图切换 =====
  _bindNav() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        const viewName = btn.dataset.view;
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        document.getElementById(`view-${viewName}`).classList.add('active');

        if (viewName === 'playlists') this._loadPlaylists();
        if (viewName === 'library') this._renderLibrary();
        if (viewName === 'settings') this._loadSettings();
      });
    });
  }

  // ===== 快捷操作 =====
  _bindQuickActions() {
    document.querySelectorAll('.quick-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const prompt = btn.dataset.prompt;
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        document.querySelector('[data-view="home"]').classList.add('active');
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        document.getElementById('view-home').classList.add('active');
        this.chat.addPrompt(prompt);
      });
    });
  }

  // ===== 聊天处理 =====
  async _handleChat(text, mood) {
    try {
      const res = await fetch(`${this.apiBase}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, mood }),
      });

      const data = await res.json();

      if (data.error && data.error.includes('API Key')) {
        // API 未配置时使用本地引擎
        this._handleLocalChat(text, mood);
        return;
      }

      this.chat.addMessage('assistant', data.message || data.rawText || '...', {
        type: data.type,
        songs: data.songs,
        name: data.name,
        description: data.description,
      });

      // 有歌单时更新歌单列表
      if (data.type === 'playlist' && data.songs) {
        this.playlists.unshift({
          name: data.name || 'AI 歌单',
          description: data.description || '',
          songCount: data.songs.length,
          songs: data.songs,
        });
      }

      // 尝试播放 TTS 语音
      if (data.audioUrl) {
        this._playTTS(data.audioUrl);
      }
    } catch (err) {
      console.error('API 请求失败:', err);
      this._handleLocalChat(text, mood);
    }
  }

  // 本地后备聊天（无 API 时）
  _handleLocalChat(text, mood) {
    const recommendations = this._getLocalRecommendations(text, mood);
    let reply;

    if (/推荐|来首歌|想听|推荐一首/.test(text)) {
      const song = recommendations[0] || this.library[Math.floor(Math.random() * this.library.length)];
      reply = `根据当前场景，为你推荐这首：`;
      this.chat.addMessage('assistant', reply, { songs: [{ title: song.title, artist: song.artist, reason: '场景匹配推荐' }] });
      return;
    }

    if (/歌单|来一组/.test(text)) {
      const songs = recommendations.slice(0, 8);
      reply = `为你生成了一个基于当前场景的歌单，包含 ${songs.length} 首歌曲：`;
      this.chat.addMessage('assistant', reply, { songs: songs.map(s => ({ title: s.title, artist: s.artist })) });
      return;
    }

    if (/心情低落|难过|伤心/.test(text) || mood === '低落') {
      reply = '听起来你今天情绪有些低落...让我为你选一首温暖的歌吧。音乐有时是最好的疗愈。💚';
      this.chat.addMessage('assistant', reply, {
        songs: [{
          title: '卡农', artist: 'Pachelbel',
          reason: '经典治愈旋律，让心灵平静下来',
        }],
      });
      return;
    }

    if (/早安|早上/.test(text)) {
      reply = '早上好！新的一天开始了，配上这首清新的音乐，开启元气满满的一天吧。';
    } else if (/晚安|睡了/.test(text)) {
      reply = '夜深了，让这首舒缓的音乐陪你入眠。晚安，好梦。🌙';
    } else if (/运动|跑步/.test(text)) {
      reply = '运动时间到！给你准备了一份充满活力的歌单，让节奏带动你的步伐～';
      this.chat.addMessage('assistant', reply, {
        songs: [{ title: 'Blinding Lights', artist: 'The Weeknd' }],
      });
      return;
    } else {
      reply = '你好！我是 AI DJ 小音。我可以根据天气、时间和心情为你推荐音乐。试试说「推荐一首歌」或「来一份歌单」吧～';
    }

    this.chat.addMessage('assistant', reply);
  }

  _getLocalRecommendations(text, mood) {
    const sceneReq = this._getSceneRequest();
    return this.library
      .map(song => {
        let score = 0;
        const tags = song.tags || {};
        const tagMoods = tags.mood || [];
        const tagScenes = tags.scene || [];

        if (mood && tagMoods.includes(mood)) score += 10;
        if (sceneReq.mood && tagMoods.includes(sceneReq.mood)) score += 8;
        if (sceneReq.scene && tagScenes.includes(sceneReq.scene)) score += 6;
        if (song.liked) score += 5;
        score += Math.min((song.playCount || 0) / 20, 5);

        return { ...song, score };
      })
      .sort((a, b) => b.score - a.score);
  }

  _playTTS(audioUrl) {
    try {
      const audio = new Audio(audioUrl);
      audio.volume = this.player.volume;
      audio.play().catch(() => {});
    } catch { /* 静默失败 */ }
  }

  // ===== 场景信息 =====
  async _updateScene() {
    try {
      const res = await fetch(`${this.apiBase}/scene`);
      const data = await res.json();

      const weatherEl = document.getElementById('sceneWeather');
      const timeEl = document.getElementById('sceneTime');
      const suggestionEl = document.getElementById('sceneSuggestion');

      const weatherIcons = { '晴': '☀️', '多云': '⛅', '阴': '☁️', '雨': '🌧️', '雪': '❄️' };
      weatherEl.textContent = `${weatherIcons[data.weather?.condition] || '🌤️'} ${data.weather?.condition || '晴'} ${data.weather?.temp || '--'}°C`;
      timeEl.textContent = `周${data.dayOfWeek} ${data.time?.slice(0, 2) || ''}时`;
      suggestionEl.textContent = this._getSceneSuggestion(data);
    } catch {
      document.getElementById('sceneWeather').textContent = '🌤️ 本地模式';
    }
  }

  _getSceneSuggestion(data) {
    const tags = data.tags || {};
    const genres = tags.genre || [];
    const moods = tags.mood || [];
    if (genres[0] && moods[0]) return `适合 ${moods[0]} 的 ${genres[0]}`;
    return '来点音乐吧～';
  }

  _getSceneRequest() {
    const now = new Date();
    const hour = now.getHours();
    const isWeekend = now.getDay() === 0 || now.getDay() === 6;

    if (hour < 12 && !isWeekend) return { mood: '清新', scene: '工作' };
    if (hour < 12 && isWeekend) return { mood: '慵懒', scene: '早晨' };
    if (hour < 18 && !isWeekend) return { mood: '振奋', scene: '工作' };
    if (hour < 18 && isWeekend) return { mood: '欢快', scene: '聚会' };
    if (hour < 22) return { mood: '舒缓', scene: '阅读' };
    return { mood: '宁静', scene: '深夜' };
  }

  // ===== 音乐库 =====
  async _loadLibrary() {
    try {
      const res = await fetch(`${this.apiBase}/library`);
      this.library = await res.json();
      window.library = this.library;
      this._renderLibrary();
    } catch (err) {
      console.error('加载音乐库失败:', err);
    }
  }

  _renderLibrary() {
    const container = document.getElementById('songList');
    const searchTerm = document.getElementById('librarySearch')?.value?.toLowerCase() || '';
    const genreFilter = document.getElementById('genreFilter')?.value || '';

    let songs = this.library;
    if (searchTerm) {
      songs = songs.filter(s =>
        s.title.toLowerCase().includes(searchTerm) ||
        s.artist.toLowerCase().includes(searchTerm)
      );
    }
    if (genreFilter) {
      songs = songs.filter(s => (s.tags?.genre || []).includes(genreFilter));
    }

    container.innerHTML = songs.map((s, i) => {
      const tags = s.tags?.genre?.map(g => `<span class="si-tag">${g}</span>`).join('') || '';
      const mins = Math.floor((s.duration || 0) / 60);
      const secs = String((s.duration || 0) % 60).padStart(2, '0');
      return `
        <div class="song-item" data-index="${i}">
          <div class="si-num">${i + 1}</div>
          <div class="si-title">${this._esc(s.title)}</div>
          <div class="si-artist">${this._esc(s.artist)}</div>
          <div class="si-tags">${tags}</div>
          <div class="si-duration">${mins}:${secs}</div>
          <div class="si-play">▶️</div>
        </div>`;
    }).join('');

    // 绑定点击事件
    container.querySelectorAll('.song-item').forEach(item => {
      item.addEventListener('click', () => {
        const idx = parseInt(item.dataset.index);
        const song = songs[idx];
        this.player.loadQueue(songs, idx);
        this.player.play(idx);
      });
    });
  }

  _bindLibraryEvents() {
    document.getElementById('librarySearch')?.addEventListener('input', () => this._renderLibrary());
    document.getElementById('genreFilter')?.addEventListener('change', () => this._renderLibrary());
  }

  // ===== 歌单 =====
  async _loadPlaylists() {
    const container = document.getElementById('playlistGrid');
    if (this.playlists.length === 0) {
      try {
        const res = await fetch(`${this.apiBase}/playlist`);
        const data = await res.json();
        if (data.songs) {
          this.playlists = [{
            name: data.name || '场景歌单',
            description: data.description || '',
            songCount: data.songs.length,
            songs: data.songs,
          }];
        }
      } catch { /* 使用已缓存数据 */ }
    }

    container.innerHTML = this.playlists.map((pl, i) => `
      <div class="playlist-card" data-pl="${i}">
        <div class="pl-cover">🎶</div>
        <div class="pl-name">${this._esc(pl.name)}</div>
        <div class="pl-desc">${this._esc(pl.description || '')}</div>
        <div class="pl-count">${pl.songCount || pl.songs?.length || 0} 首</div>
      </div>
    `).join('') || '<p style="color:var(--text-secondary)">点击下方按钮生成你的专属歌单</p>';

    container.querySelectorAll('.playlist-card').forEach(card => {
      card.addEventListener('click', () => {
        const pl = this.playlists[parseInt(card.dataset.pl)];
        if (pl.songs?.length > 0) {
          this.player.loadQueue(pl.songs);
          this.player.play(0);
        }
      });
    });

    document.getElementById('generatePlaylistBtn')?.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      document.querySelector('[data-view="home"]').classList.add('active');
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      document.getElementById('view-home').classList.add('active');
      this.chat.addPrompt('生成一个适合现在的歌单');
    });
  }

  // ===== 设置 =====
  _loadSettings() {
    // 填充风格标签
    const genres = ['流行', '摇滚', '民谣', '电子', '古典', '爵士', '嘻哈', 'R&B', '轻音乐', '国风', '独立', '氛围', '金属', '朋克'];
    document.getElementById('genreTagSelect').innerHTML = genres.map(g =>
      `<span class="tag${g === '民谣' || g === '摇滚' || g === '电子' ? ' selected' : ''}" data-val="${g}">${g}</span>`
    ).join('');
    document.getElementById('dislikeTagSelect').innerHTML = genres.map(g =>
      `<span class="tag" data-val="${g}">${g}</span>`
    ).join('');
    document.getElementById('langTagSelect').innerHTML = ['中文', '英文', '日文', '韩文', '纯音乐'].map(l =>
      `<span class="tag${l === '中文' || l === '英文' ? ' selected' : ''}" data-val="${l}">${l}</span>`
    ).join('');

    // 标签切换事件
    document.querySelectorAll('.tag-select').forEach(sel => {
      sel.querySelectorAll('.tag').forEach(tag => {
        tag.addEventListener('click', () => tag.classList.toggle('selected'));
      });
    });
  }

  _bindSettings() {
    document.getElementById('saveSettingsBtn')?.addEventListener('click', async () => {
      const getSelected = (sel) =>
        [...sel.querySelectorAll('.tag.selected')].map(t => t.dataset.val);

      const body = {
        nickname: document.getElementById('settingNickname').value,
        preferredGenres: getSelected(document.getElementById('genreTagSelect')),
        preferredLanguages: getSelected(document.getElementById('langTagSelect')),
        dislikedGenres: getSelected(document.getElementById('dislikeTagSelect')),
      };

      try {
        await fetch(`${this.apiBase}/profile`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        alert('设置已保存 ✅');
      } catch (err) {
        console.error('保存设置失败:', err);
      }
    });
  }

  _esc(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
}

// 应用启动
document.addEventListener('DOMContentLoaded', () => {
  window.app = new MusicRadioApp();
});
