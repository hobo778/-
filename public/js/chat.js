/**
 * 聊天模块
 * 管理聊天消息的显示和互动
 */
class ChatModule {
  constructor() {
    this.messagesEl = document.getElementById('chatMessages');
    this.inputEl = document.getElementById('chatInput');
    this.sendBtn = document.getElementById('sendBtn');
    this.moodTags = document.getElementById('moodTags');
    this.currentMood = null;
    this.onSend = null;

    this._bindEvents();
  }

  _bindEvents() {
    this.sendBtn.addEventListener('click', () => this._send());
    this.inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this._send();
    });

    this.moodTags.querySelectorAll('.mood-tag').forEach(tag => {
      tag.addEventListener('click', () => {
        const mood = tag.dataset.mood;
        this.moodTags.querySelectorAll('.mood-tag').forEach(t => t.classList.remove('active'));
        if (this.currentMood === mood) {
          this.currentMood = null;
        } else {
          tag.classList.add('active');
          this.currentMood = mood;
        }
      });
    });
  }

  _send() {
    const text = this.inputEl.value.trim();
    if (!text) return;

    this.addMessage('user', text);
    this.inputEl.value = '';

    if (this.onSend) {
      this.onSend(text, this.currentMood);
    }
  }

  addMessage(role, content, extra = {}) {
    const msgEl = document.createElement('div');
    msgEl.className = `message ${role}`;

    const avatar = document.createElement('div');
    avatar.className = 'msg-avatar';
    avatar.textContent = role === 'assistant' ? '🎙️' : '👤';
    msgEl.appendChild(avatar);

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';

    // 文本内容
    const p = document.createElement('p');
    p.textContent = content;
    bubble.appendChild(p);

    // 歌曲推荐卡片
    if (extra.songs && extra.songs.length > 0) {
      extra.songs.forEach(song => {
        const card = document.createElement('div');
        card.className = 'song-card';
        card.innerHTML = `
          <div class="sc-cover">🎵</div>
          <div class="sc-info">
            <div class="sc-title">${this._escape(song.title)}</div>
            <div class="sc-artist">${this._escape(song.artist)}</div>
          </div>
        `;
        card.addEventListener('click', () => {
          if (window.player && window.library) {
            const songData = window.library.find(s => s.title === song.title) || song;
            window.player.loadQueue([songData]);
            window.player.play(0);
          }
        });
        bubble.appendChild(card);
      });
    }

    // 歌单类型
    if (extra.type === 'playlist' && extra.name) {
      const plInfo = document.createElement('div');
      plInfo.style.cssText = 'margin-top:8px;padding:10px;background:rgba(124,92,252,0.1);border-radius:8px;font-size:13px;';
      plInfo.textContent = `📋 歌单「${extra.name}」已生成，可在"场景歌单"中查看`;
      bubble.appendChild(plInfo);
    }

    msgEl.appendChild(bubble);
    this.messagesEl.appendChild(msgEl);
    this.messagesEl.scrollTop = this.messagesEl.scrollHeight;
  }

  addPrompt(promptText) {
    this.inputEl.value = promptText;
    this._send();
  }

  _escape(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
}

window.ChatModule = ChatModule;
