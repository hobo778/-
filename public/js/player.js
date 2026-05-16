/**
 * 音乐播放器模块
 * 管理播放状态、播放列表和播放控制
 */
class MusicPlayer {
  constructor() {
    this.queue = [];
    this.currentIndex = -1;
    this.isPlaying = false;
    this.volume = 0.7;
    this.audio = null;
    this.onTrackChange = null;
    this.onPlayStateChange = null;

    this._initElements();
    this._bindEvents();
  }

  _initElements() {
    this.el = {
      cover: document.getElementById('playerCover'),
      title: document.getElementById('playerTitle'),
      artist: document.getElementById('playerArtist'),
      like: document.getElementById('playerLike'),
      playBtn: document.getElementById('playBtn'),
      prevBtn: document.getElementById('prevBtn'),
      nextBtn: document.getElementById('nextBtn'),
      volume: document.getElementById('volumeSlider'),
    };
  }

  _bindEvents() {
    this.el.playBtn.addEventListener('click', () => this.toggle());
    this.el.prevBtn.addEventListener('click', () => this.prev());
    this.el.nextBtn.addEventListener('click', () => this.next());
    this.el.volume.addEventListener('input', (e) => {
      this.volume = e.target.value / 100;
      if (this.audio) this.audio.volume = this.volume;
    });
    this.el.like.addEventListener('click', () => {
      const song = this.currentTrack;
      if (song) {
        song.liked = !song.liked;
        this.el.like.textContent = song.liked ? '❤️' : '🤍';
      }
    });
  }

  get currentTrack() {
    return this.queue[this.currentIndex] || null;
  }

  loadQueue(songs, startIndex = 0) {
    this.queue = songs;
    this.currentIndex = startIndex;
    this._loadTrack(this.currentTrack);
  }

  _loadTrack(track) {
    if (!track) return;

    this.el.cover.textContent = '🎵';
    this.el.title.textContent = track.title || '未知歌曲';
    this.el.artist.textContent = track.artist || '未知歌手';
    this.el.like.textContent = track.liked ? '❤️' : '🤍';

    // 停止当前播放
    if (this.audio) {
      this.audio.pause();
      this.audio = null;
    }

    // 尝试播放（如果有音频源）
    if (track.sourceUrl) {
      this.audio = new Audio(track.sourceUrl);
      this.audio.volume = this.volume;
      this.audio.addEventListener('ended', () => this.next());
      this.audio.addEventListener('error', () => {
        console.warn('音频加载失败:', track.title);
      });
    }

    if (this.onTrackChange) this.onTrackChange(track);
    if (this.isPlaying && this.audio) this.audio.play();
  }

  toggle() {
    if (this.currentIndex < 0 && this.queue.length > 0) {
      this.currentIndex = 0;
      this._loadTrack(this.currentTrack);
    }

    if (this.audio) {
      if (this.isPlaying) {
        this.audio.pause();
      } else {
        this.audio.play().catch(() => {});
      }
    }
    this.isPlaying = !this.isPlaying;
    this._updatePlayBtn();
    if (this.onPlayStateChange) this.onPlayStateChange(this.isPlaying);
  }

  play(index) {
    this.currentIndex = index;
    this.isPlaying = true;
    this._loadTrack(this.currentTrack);
    this._updatePlayBtn();
    if (this.onPlayStateChange) this.onPlayStateChange(true);
  }

  next() {
    if (this.queue.length === 0) return;
    this.currentIndex = (this.currentIndex + 1) % this.queue.length;
    this._loadTrack(this.currentTrack);
    if (this.audio) this.audio.play().catch(() => {});
  }

  prev() {
    if (this.queue.length === 0) return;
    this.currentIndex = (this.currentIndex - 1 + this.queue.length) % this.queue.length;
    this._loadTrack(this.currentTrack);
    if (this.audio) this.audio.play().catch(() => {});
  }

  _updatePlayBtn() {
    this.el.playBtn.textContent = this.isPlaying ? '⏸️' : '▶️';
  }
}

window.MusicPlayer = MusicPlayer;
