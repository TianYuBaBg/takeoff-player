(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const DATA_URL = params.get('data') || 'albums.json';
  const STORAGE_KEY = 'takeoff-player-state-v2';
  const RATES = [0.75, 1, 1.25, 1.5, 1.75, 2];
  const audio = $('audio'), listEl = $('list'), tabsEl = $('tabs'), searchEl = $('search');
  const playBtn = $('playBtn'), prevBtn = $('prevBtn'), nextBtn = $('nextBtn'), seek = $('seek');
  const curEl = $('cur'), durEl = $('dur'), nowTitle = $('nowTitle'), nowMeta = $('nowMeta'), dl = $('downloadLink'), toast = $('toast'), nowbar = $('nowbar'), groupDesc = $('groupDesc'), speedSelect = $('speedSelect');
  const installBtn = $('installBtn'), installHint = $('installHint');
  const textBtn = $('textBtn'), readerDialog = $('readerDialog'), readerKicker = $('readerKicker'), readerTitle = $('readerTitle'), readerBody = $('readerBody'), readerSource = $('readerSource'), readerClose = $('readerClose');

  let library = null, albums = [], episodes = [], episodeIndex = new Map(), albumMap = new Map();
  let activeAlbumId = 'all', active = null, queue = [], pendingSeek = null;
  let toastTimer = 0, saveAt = 0, deferredInstallPrompt = null;
  let playIntent = false, switchingTrack = false, resumeTimer = 0;
  let state = { positions: {}, last: null, lastAlbum: null, speed: 1 };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    state = { ...state, ...saved };
    if (!state.positions || typeof state.positions !== 'object') state.positions = {};
  } catch (e) {}
  if (!RATES.includes(Number(state.speed))) state.speed = 1;

  function saveState() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {} }
  function fmt(sec) {
    if (!Number.isFinite(sec) || sec < 0) sec = 0;
    sec = Math.floor(sec);
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return h ? `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}` : `${m}:${String(s).padStart(2,'0')}`;
  }
  function showToast(msg) {
    toast.textContent = msg; toast.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.hidden = true, 4800);
  }
  function isReaderOpen() { return !!(readerDialog && (readerDialog.open || readerDialog.hasAttribute('open'))); }
  function syncReader() {
    if (!readerDialog) return;
    if (!active || !active.text) { if (isReaderOpen()) closeReader(); return; }
    readerKicker.textContent = active.meta || '英文原文';
    readerTitle.textContent = active.title;
    readerBody.textContent = active.text;
    if (active.sourceUrl) { readerSource.hidden = false; readerSource.href = active.sourceUrl; }
    else { readerSource.hidden = true; readerSource.removeAttribute('href'); }
  }
  function openReader() {
    if (!active || !active.text) return;
    syncReader();
    if (typeof readerDialog.showModal === 'function') { if (!readerDialog.open) readerDialog.showModal(); }
    else readerDialog.setAttribute('open', '');
    readerBody.scrollTop = 0;
    try { readerBody.focus({ preventScroll: true }); } catch (e) {}
  }
  function closeReader() {
    if (typeof readerDialog.close === 'function' && readerDialog.open) readerDialog.close();
    else readerDialog.removeAttribute('open');
  }
  function savedTime(id) { const n = Number(state.positions[id]); return Number.isFinite(n) && n > 0 ? n : 0; }
  function savePosition(clear) {
    if (!active || active.linkOnly) return;
    if (clear || audio.ended) delete state.positions[active.id];
    else if (Number.isFinite(audio.currentTime) && audio.currentTime > 1) state.positions[active.id] = audio.currentTime;
    state.last = active.id; saveState();
  }
  function setSpeed(rate, announce) {
    const r = Number(rate);
    if (!RATES.includes(r)) return;
    state.speed = r; audio.defaultPlaybackRate = r; audio.playbackRate = r;
    if (speedSelect) speedSelect.value = String(r);
    saveState();
    if (announce) showToast(`倍速 ${r}×`);
  }
  function getAlbumName(id) { const a = albumMap.get(id); return a ? a.title : id; }
  function filtered() {
    const q = searchEl.value.trim().toLowerCase();
    return episodes.filter(t => (activeAlbumId === 'all' || t.albumId === activeAlbumId) &&
      (!q || (t.title + ' ' + (t.meta || '') + ' ' + (t.albumTitle || '')).toLowerCase().includes(q)));
  }
  function buildTabs() {
    const tabs = [{ id: 'all', title: '全部', icon: '✦' }].concat(albums);
    tabsEl.innerHTML = '';
    tabs.forEach(g => {
      const b = document.createElement('button');
      b.className = 'tab'; b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.group = g.id;
      const n = g.id === 'all' ? episodes.length : g.episodes.length;
      const icon = document.createElement('span'); icon.className = 'ti'; icon.textContent = g.icon || '♪';
      const label = document.createElement('span'); label.textContent = g.title;
      const count = document.createElement('span'); count.className = 'count'; count.textContent = String(n);
      b.append(icon, label, count);
      b.setAttribute('aria-selected', String(g.id === activeAlbumId));
      b.addEventListener('click', () => { activeAlbumId = g.id; state.lastAlbum = g.id; saveState(); searchEl.value = ''; buildTabs(); render(); });
      tabsEl.appendChild(b);
    });
  }
  function render() {
    queue = filtered();
    listEl.innerHTML = '';
    const album = albumMap.get(activeAlbumId);
    groupDesc.textContent = activeAlbumId === 'all'
      ? `全部专辑 · ${albums.length} 张专辑 · ${episodes.length} 个条目（音频 + 入口）`
      : (album ? `${album.icon || ''} ${album.title} · ${album.description || ''} · ${album.episodes.length} 集` : '');
    if (!queue.length) {
      const e = document.createElement('div'); e.className = 'empty'; e.textContent = '没有找到匹配的音频'; listEl.appendChild(e); return;
    }
    queue.forEach((t, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'track' + (active && active.id === t.id ? ' active' : '');
      b.dataset.id = t.id; b.dataset.group = t.albumId; b.style.setProperty('--gc', t.albumAccent || '#79bdff');
      const num = document.createElement('span'); num.className = 'num'; num.textContent = active && active.id === t.id ? '▶' : (t.linkOnly ? '↗' : String(i + 1));
      const txt = document.createElement('span'); txt.className = 'txt';
      const title = document.createElement('span'); title.className = 'title'; title.textContent = t.title;
      const meta = document.createElement('span'); meta.className = 'meta';
      let metaText = t.meta || t.albumTitle || '';
      const pos = savedTime(t.id);
      if (!t.linkOnly && pos > 5) metaText += ` · 续播 ${fmt(pos)}`;
      meta.textContent = metaText;
      txt.append(title, meta);
      const dur = document.createElement('span'); dur.className = 'dur'; dur.textContent = t.linkOnly ? '官方' : (t.duration ? fmt(t.duration) : '--:--');
      b.append(num, txt, dur);
      b.addEventListener('click', () => playTrack(t));
      listEl.appendChild(b);
    });
  }
  function setActiveUI() {
    document.querySelectorAll('.track').forEach((el, idx) => {
      const on = active && el.dataset.id === active.id;
      el.classList.toggle('active', !!on);
      const t = episodeIndex.get(el.dataset.id);
      const n = el.querySelector('.num');
      if (n) n.textContent = on ? '▶' : (t && t.linkOnly ? '↗' : String(idx + 1));
    });
    if (!active) return;
    nowTitle.textContent = active.title;
    let nowMetaText = active.meta || active.albumTitle || '';
    const pos = savedTime(active.id);
    if (pos > 5 && pendingSeek === null) nowMetaText += ` · 断点 ${fmt(pos)}`;
    nowMeta.textContent = nowMetaText;
    dl.hidden = false; dl.href = active.external ? (active.externalUrl || active.src) : active.src;
    if (active.external) {
      dl.textContent = '原文'; dl.removeAttribute('download'); dl.target = '_blank'; dl.rel = 'noopener';
    } else {
      dl.textContent = '下载'; dl.setAttribute('download', active.src.split('/').pop() || 'audio.mp3'); dl.removeAttribute('target'); dl.removeAttribute('rel');
    }
    textBtn.hidden = !active.text;
    if (isReaderOpen()) syncReader();
    if ('mediaSession' in navigator && 'MediaMetadata' in window) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({ title: active.title, artist: active.artist || '王天宇 · 通勤播放器', album: active.albumTitle || '' });
      } catch (e) {}
    }
    document.title = `${active.title} · 王天宇的通勤播放器`;
  }
  async function playTrack(t) {
    if (t.linkOnly) { if (t.externalUrl) window.open(t.externalUrl, '_blank', 'noopener'); return; }
    if (active && audio.src && active.id === t.id) {
      if (audio.paused) {
        playIntent = true; clearResumeTimer();
        try { await audio.play(); } catch (e) { playIntent = false; showToast('播放失败：' + (e.message || e)); updatePlayIcon(); }
      } else pauseByUser();
      return;
    }
    savePosition();
    switchingTrack = true;
    playIntent = true;
    clearResumeTimer();
    active = t;
    if (activeAlbumId !== 'all') state.lastAlbum = activeAlbumId;
    pendingSeek = savedTime(t.id) || null;
    setActiveUI();
    audio.defaultPlaybackRate = Number(state.speed); audio.playbackRate = Number(state.speed);
    audio.src = t.src; audio.load();
    try { await audio.play(); }
    catch (e) { playIntent = false; showToast('点一下播放按钮再试：' + (e.message || e)); updatePlayIcon(); }
    finally { switchingTrack = false; if (playIntent && audio.paused) resumeAudio('start-interrupted'); }
  }
  function updatePlayIcon() {
    playBtn.textContent = audio.paused ? '▶' : '⏸';
    playBtn.setAttribute('aria-label', audio.paused ? '播放' : '暂停');
    nowbar.classList.toggle('playing', !audio.paused);
    syncMediaSessionState();
  }
  function clearResumeTimer() {
    if (resumeTimer) { clearTimeout(resumeTimer); resumeTimer = 0; }
  }
  function syncMediaSessionState() {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = active && !active.linkOnly
        ? (audio.paused ? 'paused' : 'playing')
        : 'none';
    } catch (e) {}
  }
  function resumeAudio(reason, attempt) {
    attempt = attempt || 0;
    if (!playIntent || switchingTrack || !active || active.linkOnly || audio.ended || !audio.paused) return;
    clearResumeTimer();
    const delay = attempt === 0 ? 420 : Math.min(12000, 700 * Math.pow(1.8, attempt - 1));
    resumeTimer = window.setTimeout(async () => {
      resumeTimer = 0;
      if (!playIntent || switchingTrack || !active || active.linkOnly || audio.ended || !audio.paused) return;
      try {
        await audio.play();
      } catch (e) {
        if (attempt < 6) resumeAudio(reason, attempt + 1);
        else { updatePlayIcon(); showToast('播放被系统中断，回到页面或点播放键可继续'); }
      }
    }, delay);
  }
  function pauseByUser() {
    playIntent = false;
    clearResumeTimer();
    audio.pause();
  }
  function seekBy(delta) {
    if (!active || active.linkOnly || !Number.isFinite(audio.duration)) return;
    audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + delta));
  }
  function step(delta) {
    const playable = queue.filter(t => !t.linkOnly);
    if (!playable.length) return;
    let idx = active ? playable.findIndex(t => t.id === active.id) : -1;
    if (idx < 0) idx = delta > 0 ? -1 : 0;
    idx = (idx + delta + playable.length) % playable.length;
    playTrack(playable[idx]);
  }
  audio.addEventListener('play', () => {
    playIntent = true;
    clearResumeTimer();
    updatePlayIcon();
  });
  audio.addEventListener('pause', () => {
    updatePlayIcon();
    savePosition();
    if (playIntent && !switchingTrack && !audio.ended) resumeAudio('unexpected-pause');
  });
  audio.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(audio.duration)) { durEl.textContent = fmt(audio.duration); seek.max = String(audio.duration); }
    if (pendingSeek !== null) {
      const p = pendingSeek; pendingSeek = null;
      if (Number.isFinite(audio.duration) && p > 5 && p < audio.duration - 3) {
        audio.currentTime = p;
        showToast(`已续播到 ${fmt(p)}`);
        if (active) nowMeta.textContent = `${active.meta || active.albumTitle || ''} · 已续播 ${fmt(p)}`;
      }
    }
    audio.defaultPlaybackRate = Number(state.speed); audio.playbackRate = Number(state.speed);
  });
  audio.addEventListener('timeupdate', () => {
    curEl.textContent = fmt(audio.currentTime);
    const d = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : (active ? active.duration : 0);
    if (d > 0) { seek.max = String(d); seek.value = String(audio.currentTime); seek.style.setProperty('--p', (audio.currentTime / d * 100).toFixed(2) + '%'); durEl.textContent = fmt(d); }
    if (!audio.paused && active && !active.linkOnly && Date.now() - saveAt > 4000) { savePosition(); saveAt = Date.now(); }
  });
  audio.addEventListener('ended', () => {
    playIntent = false; clearResumeTimer(); updatePlayIcon(); savePosition(true);
    if (queue.filter(t => !t.linkOnly).length > 1) step(1);
    else { seek.value = '0'; seek.style.setProperty('--p', '0%'); curEl.textContent = '0:00'; }
  });
  audio.addEventListener('error', () => { playIntent = false; clearResumeTimer(); updatePlayIcon(); showToast('音频加载失败，请刷新或检查网络'); });
  playBtn.addEventListener('click', () => {
    if (!active) {
      const first = queue.find(t => !t.linkOnly) || queue[0];
      if (first) playTrack(first); else showToast('没有可播放的音频');
    } else if (audio.paused) {
      playIntent = true; clearResumeTimer();
      audio.play().catch(e => { playIntent = false; showToast('播放失败：' + (e.message || e)); updatePlayIcon(); });
    } else pauseByUser();
  });
  prevBtn.addEventListener('click', () => step(-1));
  nextBtn.addEventListener('click', () => step(1));
  textBtn.addEventListener('click', openReader);
  readerClose.addEventListener('click', closeReader);
  readerDialog.addEventListener('click', (e) => { if (e.target === readerDialog) closeReader(); });
  seek.addEventListener('input', () => {
    if (active && Number.isFinite(audio.duration)) {
      audio.currentTime = Number(seek.value);
      const d = audio.duration; seek.style.setProperty('--p', (audio.currentTime / d * 100).toFixed(2) + '%'); curEl.textContent = fmt(audio.currentTime);
    }
  });
  searchEl.addEventListener('input', render);
  speedSelect.value = String(state.speed);
  speedSelect.addEventListener('change', () => setSpeed(speedSelect.value, true));
  window.addEventListener('pagehide', () => savePosition());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') savePosition();
    else if (playIntent && audio.paused && !switchingTrack) resumeAudio('visible');
  });
  window.addEventListener('focus', () => { if (playIntent && audio.paused && !switchingTrack) resumeAudio('focus'); });
  window.addEventListener('pageshow', () => { if (playIntent && audio.paused && !switchingTrack) resumeAudio('pageshow'); });
  window.addEventListener('online', () => { if (playIntent && audio.paused && !switchingTrack) resumeAudio('online'); });
  if ('mediaSession' in navigator) {
    const ms = navigator.mediaSession;
    const setHandler = (name, fn) => { try { ms.setActionHandler(name, fn); } catch (e) {} };
    setHandler('play', () => { playIntent = true; clearResumeTimer(); audio.play().catch(() => { playIntent = false; updatePlayIcon(); }); });
    setHandler('pause', pauseByUser);
    setHandler('stop', pauseByUser);
    setHandler('previoustrack', () => step(-1));
    setHandler('nexttrack', () => step(1));
    setHandler('seekbackward', d => seekBy(-(d.seekOffset || 10)));
    setHandler('seekforward', d => seekBy(d.seekOffset || 10));
    setHandler('seekto', d => { if (Number.isFinite(d.seekTime)) audio.currentTime = Math.max(0, Math.min(audio.duration || d.seekTime, d.seekTime)); });
  }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstallPrompt = e; installBtn.hidden = false; });
  installBtn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    try { await deferredInstallPrompt.userChoice; } catch (e) {}
    deferredInstallPrompt = null; installBtn.hidden = true;
  });
  window.addEventListener('appinstalled', () => {
    installBtn.hidden = true; installHint.textContent = '已安装到手机桌面，以后直接点图标打开';
    showToast('王天宇的通勤播放器已安装到手机桌面');
  });
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', async () => {
      try { const regs = await navigator.serviceWorker.getRegistrations(); for (const reg of regs) await reg.unregister(); } catch (e) {}
    });
  }

  fetch(DATA_URL, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(data => {
    library = data;
    albums = Array.isArray(data.albums) ? data.albums : [];
    const dataBase = new URL(DATA_URL, location.href);
    albums = albums.map(a => ({ ...a, episodes: (a.episodes || []).map(e => ({ ...e, albumId: a.id, albumTitle: a.title, albumAccent: a.accent, albumIcon: a.icon })) }));
    albumMap = new Map(albums.map(a => [a.id, a]));
    episodes = [];
    albums.forEach(a => a.episodes.forEach(e => {
      if (e.src && !e.linkOnly) { try { e.src = new URL(e.src, dataBase).href; } catch (err) {} }
      episodes.push(e); episodeIndex.set(e.id, e);
    }));
    const audioTracks = episodes.filter(t => !t.linkOnly);
    $('statTracks').textContent = `${audioTracks.length} 个音频 · ${(audioTracks.reduce((s,t)=>s+(t.duration||0),0)/3600).toFixed(1)} 小时`;
    const sectionNote = $('sectionNote');
    if (sectionNote) sectionNote.innerHTML = `${albums.length} 张专辑 · ${episodes.length} 个条目<br>支持专辑目录切换 · 断点续播 · 0.75–2× 倍速`;
    const wanted = params.get('album') || params.get('tab');
    const hasWanted = wanted && (wanted === 'all' || albumMap.has(wanted));
    const last = state.last ? episodeIndex.get(state.last) : null;
    if (last && !last.linkOnly) {
      active = last;
      pendingSeek = savedTime(last.id) || null;
      if (hasWanted) activeAlbumId = wanted;
      else activeAlbumId = state.lastAlbum && (state.lastAlbum === 'all' || albumMap.has(state.lastAlbum)) ? state.lastAlbum : last.albumId;
      audio.defaultPlaybackRate = Number(state.speed); audio.playbackRate = Number(state.speed);
      audio.src = last.src; audio.load();
    } else if (hasWanted) {
      activeAlbumId = wanted;
    } else if (state.lastAlbum && (state.lastAlbum === 'all' || albumMap.has(state.lastAlbum))) {
      activeAlbumId = state.lastAlbum;
    } else if (library.defaultAlbumId && albumMap.has(library.defaultAlbumId)) {
      activeAlbumId = library.defaultAlbumId;
    } else {
      activeAlbumId = albums[0] ? albums[0].id : 'all';
    }
    buildTabs(); render(); setActiveUI();
  }).catch(e => { listEl.innerHTML = '<div class="empty">播放列表加载失败：' + e.message + '<br>请刷新重试</div>'; });
})();
