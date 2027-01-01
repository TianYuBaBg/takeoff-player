(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const DATA_URL = params.get('data') || 'albums.json';
  const JOBS_URL = 'jobs.json';
  const GUIDES_URL = 'job-guides.json';
  const RESOURCES_URL = 'language-resources.json';
  const STORAGE_KEY = 'takeoff-player-state-v2';
  const RATES = [0.75, 1, 1.25, 1.5, 1.75, 2];
  const audio = $('audio');

  const els = {
    viewVideos: $('viewVideos'), viewJobs: $('viewJobs'), viewMusic: $('viewMusic'),
    modeVideos: $('modeVideos'), modeJobs: $('modeJobs'), modeMusic: $('modeMusic'), brandLink: $('brandLink'),
    issueDate: $('issueDate'), statVideos: $('statVideos'), statLangs: $('statLangs'), statSources: $('statSources'),
    heroCard: $('heroCard'), randomPick: $('randomPick'), library: $('library'),
    langFilters: $('langFilters'), topicFilters: $('topicFilters'), levelFilters: $('levelFilters'),
    videoSearch: $('videoSearch'), resultMeta: $('resultMeta'), videoGrid: $('videoGrid'), emptyVideos: $('emptyVideos'),
    statMusic: $('statMusic'), musicGroupFilters: $('musicGroupFilters'), musicSearch: $('musicSearch'),
    musicMeta: $('musicMeta'), trackList: $('trackList'), emptyMusic: $('emptyMusic'),
    languageGrid: $('languageGrid'),
    statJobs: $('statJobs'), statJobsFull: $('statJobsFull'), statJobsCities: $('statJobsCities'),
    jobCityFilters: $('jobCityFilters'), jobTrackFilters: $('jobTrackFilters'), jobFullFilters: $('jobFullFilters'),
    jobSearch: $('jobSearch'), jobPageSize: $('jobPageSize'), jobMeta: $('jobMeta'), jobGrid: $('jobGrid'), emptyJobs: $('emptyJobs'), jobPagination: $('jobPagination'),
    toast: $('toast'), dock: $('dock'), playBtn: $('playBtn'), prevBtn: $('prevBtn'), nextBtn: $('nextBtn'),
    seek: $('seek'), curEl: $('cur'), durEl: $('dur'), nowTitle: $('nowTitle'), nowMeta: $('nowMeta'),
    downloadLink: $('downloadLink'), speedSelect: $('speedSelect'), installBtn: $('installBtn')
  };

  let allVideos = [], allMusic = [], allJobs = [], allResources = [], active = null, pendingSeek = null;
  let jobGuides = {};
  let filter = { lang: '全部', category: '全部', level: '全部', query: '' };
  let jobFilter = { city: '全部', track: '全部', full: '全部', query: '' };
  let jobPage = 1;
  const JOB_PAGE_SIZES = [3, 6, 12, 24, 48];
  let jobPageSize = 3;
  let musicFilter = { group: '全部', query: '' };
  let playIntent = false, switchingTrack = false, resumeTimer = 0;
  let toastTimer = 0, saveAt = 0, deferredInstallPrompt = null;
  let state = { positions: {}, last: null, lastAlbum: null, speed: 1, view: 'videos', jobPageSize: 3 };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    state = { ...state, ...saved };
    if (!state.positions || typeof state.positions !== 'object') state.positions = {};
  } catch (e) {}
  if (!RATES.includes(Number(state.speed))) state.speed = 1;
  if (!JOB_PAGE_SIZES.includes(Number(state.jobPageSize))) state.jobPageSize = 3;
  jobPageSize = Number(state.jobPageSize);

  const LANG_COLORS = {
    English: { cls: 'lang-en', code: 'EN', label: 'English' },
    '日本語': { cls: 'lang-ja', code: 'JA', label: '日本語' },
    'Español': { cls: 'lang-es', code: 'ES', label: 'Español' },
    '中文': { cls: 'lang-zh', code: 'ZH', label: '中文' }
  };
  function langMeta(language) {
    const key = String(language || '').trim();
    if (LANG_COLORS[key]) return LANG_COLORS[key];
    const low = key.toLowerCase();
    if (low.startsWith('en') || key === '英语') return LANG_COLORS.English;
    if (low.startsWith('ja') || key === '日语') return LANG_COLORS['日本語'];
    if (low.startsWith('es') || key === '西语' || key === '西班牙语') return LANG_COLORS['Español'];
    if (key === '汉语' || low === 'chinese') return LANG_COLORS['中文'];
    return { cls: 'lang-other', code: (key || '??').slice(0, 2).toUpperCase(), label: key || '其他' };
  }
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function safeUrl(url) {
    return /^https?:\/\//i.test(String(url || '').trim()) ? String(url).trim() : '';
  }
  function unique(values) {
    return [...new Set(values.map((v) => String(v || '').trim()).filter(Boolean))];
  }
  function fmt(sec) {
    if (!Number.isFinite(sec) || sec < 0) sec = 0;
    sec = Math.floor(sec);
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
  }
  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { els.toast.hidden = true; }, 4800);
  }
  function saveState() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {} }
  function savedTime(id) { const n = Number(state.positions[id]); return Number.isFinite(n) && n > 0 ? n : 0; }

  /* ---------- video discovery ---------- */
  function videoMatches(v) {
    if (filter.lang !== '全部' && v.language !== filter.lang) return false;
    if (filter.category !== '全部' && (v.category || '其他') !== filter.category) return false;
    if (filter.level !== '全部' && (v.level || '未标注') !== filter.level) return false;
    if (filter.query) {
      const hay = [v.title, v.channel, v.platform, v.topic, v.category, v.level, v.reason, v.language, v.date].join(' ').toLowerCase();
      if (!hay.includes(filter.query)) return false;
    }
    return true;
  }
  function filteredVideos() { return allVideos.filter(videoMatches); }
  function renderChips(el, values, activeValue, onPick) {
    if (!el) return;
    el.replaceChildren();
    values.forEach((value) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = value;
      b.setAttribute('aria-pressed', String(value === activeValue));
      b.addEventListener('click', () => onPick(value));
      el.appendChild(b);
    });
  }
  function renderVideoFilters() {
    const langs = ['全部', ...unique(allVideos.map((v) => v.language))];
    const cats = ['全部', ...unique(allVideos.map((v) => v.category || '其他'))];
    const levels = ['全部', ...unique(allVideos.map((v) => v.level || '未标注'))];
    renderChips(els.langFilters, langs, filter.lang, (v) => { filter.lang = v; renderVideoFilters(); renderVideos(); });
    renderChips(els.topicFilters, cats, filter.category, (v) => { filter.category = v; renderVideoFilters(); renderVideos(); });
    renderChips(els.levelFilters, levels, filter.level, (v) => { filter.level = v; renderVideoFilters(); renderVideos(); });
  }
  function videoLink(v, cls) {
    const url = safeUrl(v.url);
    return url ? `<a class="${cls || 'watch'}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">去观看 <span>↗</span></a>` : '';
  }
  function featureHTML(v) {
    const lm = langMeta(v.language);
    const code = String(v._num || 1).padStart(2, '0');
    const why = v.reason || '围绕当前技术主线精选。';
    return `<article class="feature-card ${lm.cls}">
      <div class="feature-poster">
        <span class="poster-kicker">Today's Pick · ${esc(v.date || '')}</span>
        <span class="poster-lang">${esc(lm.label)}</span>
        <span class="poster-code" aria-hidden="true">${esc(lm.code)}</span>
        <span class="poster-num" aria-hidden="true">${code}</span>
      </div>
      <div class="feature-body">
        <div class="card-kicker"><span>${esc(v.category || '技术')}</span><span>${esc(v.level || '')}</span></div>
        <h3>${esc(v.title)}</h3>
        <p class="meta">${esc(v.channel || '')}${v.platform ? ' · ' + esc(v.platform) : ''}${v.durationLabel ? ' · ' + esc(v.durationLabel) : ''}</p>
        <p class="reason">${esc(why)}</p>
        <div class="feature-foot"><span class="tag">${esc(v.topic || v.language || '')}</span>${videoLink(v)}</div>
      </div>
    </article>`;
  }
  function videoCardHTML(v) {
    const lm = langMeta(v.language);
    const code = String(v._num || 1).padStart(2, '0');
    const why = v.reason || '围绕当前技术主线精选。';
    return `<article class="video-card ${lm.cls}">
      <div class="video-poster">
        <span class="lang">${esc(lm.label)}</span>
        <span class="code" aria-hidden="true">${esc(lm.code)}</span>
        <span class="num" aria-hidden="true">${code}</span>
      </div>
      <div class="video-body">
        <div class="card-kicker"><span>${esc(v.date || '')}</span><span>${esc(v.category || '技术')}</span></div>
        <h3>${esc(v.title)}</h3>
        <p class="meta">${esc(v.channel || '')}${v.platform ? ' · ' + esc(v.platform) : ''}${v.durationLabel ? ' · ' + esc(v.durationLabel) : ''}</p>
        <p class="reason">${esc(why)}</p>
        <div class="video-foot"><span class="tag">${esc(v.level || '')}${v.topic ? ' · ' + esc(v.topic) : ''}</span>${videoLink(v)}</div>
      </div>
    </article>`;
  }
  function renderVideos() {
    const list = filteredVideos();
    const activeTags = [];
    if (filter.lang !== '全部') activeTags.push(filter.lang);
    if (filter.category !== '全部') activeTags.push(filter.category);
    if (filter.level !== '全部') activeTags.push(filter.level);
    if (filter.query) activeTags.push(`“${els.videoSearch.value.trim()}”`);
    els.resultMeta.textContent = `显示 ${list.length} / ${allVideos.length} 个片目${activeTags.length ? ' · ' + activeTags.join(' / ') : ''}`;
    if (!list.length) {
      els.heroCard.innerHTML = `<article class="feature-card lang-other"><div class="feature-body"><div class="card-kicker"><span>NO SCREENING</span><span>—</span></div><h3>这一组筛选没有排片。</h3><p class="reason">换个语言、主题或清空搜索再试。</p></div></article>`;
      els.videoGrid.innerHTML = '';
      els.emptyVideos.hidden = false;
      return;
    }
    els.emptyVideos.hidden = true;
    const [feature, ...rest] = list;
    els.heroCard.innerHTML = featureHTML(feature);
    els.videoGrid.innerHTML = rest.map(videoCardHTML).join('');
  }
  function cityMain(city) { return String(city || '').split('·')[0].trim() || '未知'; }
  function trackClass(track) {
    if (track === '研发') return 'track-dev';
    if (track === '数据') return 'track-data';
    if (track === '实施/支持') return 'track-support';
    return 'track-other';
  }
  function renderJobsFilters() {
    const counts = new Map();
    allJobs.forEach((j) => { const c = cityMain(j.city); counts.set(c, (counts.get(c) || 0) + 1); });
    const cities = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh')).map((x) => x[0]);
    const cityValues = ['全部', ...cities];
    const trackValues = ['全部', ...unique(allJobs.map((j) => j.track))];
    const fullValues = ['全部', '有完整 JD', '仅卡片'];
    renderChips(els.jobCityFilters, cityValues, jobFilter.city, (v) => { jobFilter.city = v; jobPage = 1; renderJobsFilters(); renderJobs(); });
    renderChips(els.jobTrackFilters, trackValues, jobFilter.track, (v) => { jobFilter.track = v; jobPage = 1; renderJobsFilters(); renderJobs(); });
    renderChips(els.jobFullFilters, fullValues, jobFilter.full, (v) => { jobFilter.full = v; jobPage = 1; renderJobsFilters(); renderJobs(); });
  }
  function jobMatches(j) {
    if (jobFilter.city !== '全部' && cityMain(j.city) !== jobFilter.city) return false;
    if (jobFilter.track !== '全部' && j.track !== jobFilter.track) return false;
    if (jobFilter.full === '有完整 JD' && !j.hasFullJd) return false;
    if (jobFilter.full === '仅卡片' && j.hasFullJd) return false;
    if (jobFilter.query) {
      const hay = [j.title, j.company, j.city, j.salary, j.experience, j.education, j.track, j.requirements].join(' ').toLowerCase();
      if (!hay.includes(jobFilter.query)) return false;
    }
    return true;
  }
  function jobReqHTML(j) {
    const kind = j.requirementsKind || 'card_only';
    const detail = kind !== 'card_only' && j.requirements;
    const facts = [j.experience ? `经验 ${j.experience}` : '', j.education ? `学历 ${j.education}` : ''].filter(Boolean).join(' · ') || '经验与学历未标注';
    if (!detail) {
      return `<div class="job-req is-brief">
        <div class="job-req-head"><span class="job-req-label">岗位要求</span><span class="job-req-src">仅搜索卡片</span></div>
        <p class="job-req-facts">${esc(facts)}</p>
        <p class="job-req-text">未读取完整 JD，具体职责与技能要求暂缺；点右下角 BOSS 查看原岗位。</p>
      </div>`;
    }
    const source = kind === 'jd_requirements' ? '完整 JD · 任职要求' : '完整 JD · 原文摘要';
    const expandable = j.requirements.length > 220;
    return `<div class="job-req${expandable ? ' is-clamp' : ''}">
      <div class="job-req-head"><span class="job-req-label">岗位要求</span><span class="job-req-src">${source}</span></div>
      <p class="job-req-facts">${esc(facts)}</p>
      <p class="job-req-text">${esc(j.requirements)}</p>
      ${expandable ? '<button class="job-req-toggle" type="button" aria-expanded="false">展开全部要求</button>' : ''}
    </div>`;
  }
  function jobCardHTML(j) {
    const url = safeUrl(j.url);
    const guide = jobGuides[j.id];
    const guideHref = guide && /^guides\/[A-Za-z0-9._-]+\.html$/.test(String(guide.url || '')) ? String(guide.url) : '';
    const title = esc(j.title || '未命名岗位');
    const titleHTML = guideHref ? `<a class="job-guide-title" href="${esc(guideHref)}">${title}</a>` : title;
    const guideMinutes = guide && guide.readingMinutes ? ` · 约 ${esc(guide.readingMinutes)} 分钟` : '';
    const guideCTA = guideHref ? `<a class="job-guide-cta" href="${esc(guideHref)}"><span class="job-guide-badge">小白拆解${guideMinutes}</span><span>从零看懂这个岗位，准备面试</span><span class="job-guide-arrow" aria-hidden="true">→</span></a>` : '';
    return `<article class="job-card ${trackClass(j.track)}">
      <div class="job-top"><span class="job-track">${esc(j.track || '其他')}</span><span>${esc(j.date || '')}</span></div>
      <h3>${titleHTML}</h3>
      <p class="job-company">${esc(j.company || '')}</p>
      <p class="job-meta">${esc(j.city || '城市未标注')}${j.salary ? ' · ' + esc(j.salary) : ''}</p>
      ${guideCTA}
      ${jobReqHTML(j)}
      <div class="job-foot"><span class="job-badge${j.hasFullJd ? ' is-full' : ''}">${j.hasFullJd ? '有完整 JD' : '仅搜索卡片'}</span>${url ? `<a class="job-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">BOSS <span>↗</span></a>` : ''}</div>
    </article>`;
  }
  function paginationItems(totalPages, current) {
    if (totalPages <= 1) return [];
    const pages = new Set([1, totalPages, current - 1, current, current + 1]);
    if (current <= 3) [2, 3, 4].forEach((p) => pages.add(p));
    if (current >= totalPages - 2) [totalPages - 1, totalPages - 2, totalPages - 3].forEach((p) => pages.add(p));
    const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
    const items = [];
    let prev = 0;
    sorted.forEach((p) => {
      if (p - prev > 1) items.push('ellipsis');
      items.push(p);
      prev = p;
    });
    return items;
  }
  function jobPaginationHTML(totalPages) {
    if (totalPages <= 1) return '';
    const prev = `<button class="page-btn page-step" type="button" data-page="${jobPage - 1}" aria-label="上一页"${jobPage <= 1 ? ' disabled' : ''}>← 上一页</button>`;
    const nums = paginationItems(totalPages, jobPage).map((item) => {
      if (item === 'ellipsis') return '<span class="page-ellipsis" aria-hidden="true">…</span>';
      if (item === jobPage) return `<span class="page-num is-current" aria-current="page" aria-label="第 ${item} 页，当前页">${item}</span>`;
      return `<button class="page-num" type="button" data-page="${item}" aria-label="第 ${item} 页">${item}</button>`;
    }).join('');
    const next = `<button class="page-btn page-step" type="button" data-page="${jobPage + 1}" aria-label="下一页"${jobPage >= totalPages ? ' disabled' : ''}>下一页 →</button>`;
    return prev + nums + next;
  }
  function scrollToJobsTop() {
    const titleEl = $('jobsTitle');
    if (!titleEl) return;
    const top = titleEl.getBoundingClientRect().top + window.scrollY - 84;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }
  function renderJobs() {
    const list = allJobs.filter(jobMatches);
    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / jobPageSize));
    jobPage = Math.min(Math.max(1, jobPage), totalPages);
    const start = (jobPage - 1) * jobPageSize;
    const shown = list.slice(start, start + jobPageSize);
    const bits = [];
    if (jobFilter.city !== '全部') bits.push(jobFilter.city);
    if (jobFilter.track !== '全部') bits.push(jobFilter.track);
    if (jobFilter.full !== '全部') bits.push(jobFilter.full);
    if (jobFilter.query) bits.push(`“${els.jobSearch.value.trim()}”`);
    const detailedCount = allJobs.filter((j) => (j.requirementsKind || 'card_only') !== 'card_only').length;
    const pageText = total ? `第 ${jobPage} / ${totalPages} 页 · 显示 ${start + 1}–${start + shown.length} / ${total} 个匹配` : '第 1 / 1 页 · 没有匹配';
    els.jobMeta.textContent = `${pageText} · 全部 ${allJobs.length} 个 · ${detailedCount} 个有完整 JD${bits.length ? ' · ' + bits.join(' / ') : ''}`;
    els.jobGrid.innerHTML = shown.map(jobCardHTML).join('');
    els.emptyJobs.hidden = list.length > 0;
    els.jobPagination.innerHTML = jobPaginationHTML(totalPages);
    els.jobPagination.hidden = total === 0 || totalPages <= 1;
  }
  function renderLanguageResources() {
    if (!allResources.length) {
      els.languageGrid.innerHTML = '<div class="empty">外语学习资料暂时不可用。</div>';
      return;
    }
    els.languageGrid.innerHTML = allResources.map((r) => {
      const lm = langMeta(r.language);
      const url = safeUrl(r.url);
      return `<article class="resource-card ${lm.cls}">
        <div class="resource-top"><span class="tag">${esc(r.type || '学习资料')}</span><span class="resource-lang">${esc(lm.label)}</span></div>
        <h3>${esc(r.title)}</h3>
        <p class="resource-level">${esc(r.level || '')}${r.platform ? ' · ' + esc(r.platform) : ''}${r.fee ? ' · ' + esc(r.fee) : ''}</p>
        <p class="resource-reason">${esc(r.reason || '')}</p>
        ${url ? `<a class="watch" href="${esc(url)}" target="_blank" rel="noopener noreferrer">开始学习 <span>↗</span></a>` : ''}
      </article>`;
    }).join('');
  }
  function loadJobGuides() {
    fetch(GUIDES_URL, { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then((data) => {
      const next = {};
      (Array.isArray(data.guides) ? data.guides : []).forEach((g) => {
        if (g && g.job_id && /^guides\/[A-Za-z0-9._-]+\.html$/.test(String(g.url || ''))) next[g.job_id] = g;
      });
      jobGuides = next;
      if (allJobs.length) renderJobs();
    }).catch(() => { jobGuides = {}; });
  }
  function loadJobs() {
    fetch(JOBS_URL, { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then((data) => {
      allJobs = Array.isArray(data.jobs) ? data.jobs : [];
      els.statJobs.textContent = String(allJobs.length);
      els.statJobsFull.textContent = String(allJobs.filter((j) => j.hasFullJd).length);
      els.statJobsCities.textContent = String(unique(allJobs.map((j) => cityMain(j.city))).length);
      renderJobsFilters();
      renderJobs();
    }).catch((e) => {
      els.jobMeta.textContent = '岗位数据加载失败';
      els.jobGrid.innerHTML = '';
      els.emptyJobs.hidden = false;
      els.emptyJobs.textContent = '岗位卡片加载失败：' + (e.message || e);
    });
  }
  function loadResources() {
    fetch(RESOURCES_URL, { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then((data) => {
      allResources = Array.isArray(data.resources) ? data.resources : [];
      renderLanguageResources();
    }).catch((e) => {
      els.languageGrid.innerHTML = `<div class="empty">外语学习资料加载失败：${esc(e.message || e)}</div>`;
    });
  }
  function updateIssueAndStats() {
    const latest = allVideos.map((v) => v.date || '').sort().pop() || '';
    if (latest) els.issueDate.textContent = `ISSUE ${latest.replace(/-/g, '.')}`;
    els.statVideos.textContent = String(allVideos.length);
    els.statLangs.textContent = String(unique(allVideos.map((v) => v.language)).length);
    els.statSources.textContent = String(unique(allVideos.map((v) => v.platform || v.channel)).length);
  }

  /* ---------- music library ---------- */
  function musicMatches(t) {
    if (musicFilter.group !== '全部' && t._group !== musicFilter.group) return false;
    if (musicFilter.query) {
      const hay = [t.title, t.artist, t.meta, t._group].join(' ').toLowerCase();
      if (!hay.includes(musicFilter.query)) return false;
    }
    return true;
  }
  function filteredMusic() { return allMusic.filter(musicMatches); }
  function renderMusicFilters() {
    const groups = ['全部', ...unique(allMusic.map((t) => t._group))];
    renderChips(els.musicGroupFilters, groups, musicFilter.group, (v) => { musicFilter.group = v; renderMusicFilters(); renderMusic(); });
  }
  function musicRowHTML(t) {
    const isActive = active && active.id === t.id;
    const sub = [t.artist || '', t._group || ''].filter(Boolean).join(' · ');
    return `<button class="music-row${isActive ? ' is-active' : ''}" type="button" data-id="${esc(t.id)}">
      <span class="idx" aria-hidden="true">${String(t._num || 1).padStart(2, '0')}</span>
      <span class="music-main"><span class="music-title">${esc(t.title)}</span><span class="music-sub">${esc(sub)}</span></span>
      <span class="music-duration">${t.duration ? fmt(t.duration) : '--:--'}</span>
    </button>`;
  }
  function renderMusic() {
    const list = filteredMusic();
    els.musicMeta.textContent = `显示 ${list.length} / ${allMusic.length} 首音乐${musicFilter.group !== '全部' ? ' · ' + musicFilter.group : ''}${musicFilter.query ? ' · 搜索中' : ''}`;
    els.emptyMusic.hidden = list.length > 0;
    els.trackList.innerHTML = list.map(musicRowHTML).join('');
    els.trackList.querySelectorAll('.music-row').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = allMusic.find((t) => t.id === btn.dataset.id);
        if (item) playTrack(item);
      });
    });
    if (active) updateActiveRows();
  }
  function updateActiveRows() {
    els.trackList.querySelectorAll('.music-row').forEach((row) => {
      row.classList.toggle('is-active', !!(active && row.dataset.id === active.id));
    });
  }
  function step(delta) {
    const list = filteredMusic();
    const queue = list.some((t) => active && t.id === active.id) ? list : allMusic;
    if (!queue.length) return;
    let idx = active ? queue.findIndex((t) => t.id === active.id) : -1;
    if (idx < 0) idx = delta > 0 ? -1 : 0;
    idx = (idx + delta + queue.length) % queue.length;
    playTrack(queue[idx]);
  }

  /* ---------- playback + background resilience ---------- */
  function savePosition(clear) {
    if (!active) return;
    if (clear || audio.ended) delete state.positions[active.id];
    else if (Number.isFinite(audio.currentTime) && audio.currentTime > 1) state.positions[active.id] = audio.currentTime;
    state.last = active.id;
    if (active._group) state.lastAlbum = active._group;
    saveState();
  }
  function clearResumeTimer() {
    if (resumeTimer) { clearTimeout(resumeTimer); resumeTimer = 0; }
  }
  function syncMediaSessionState() {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = active ? (audio.paused ? 'paused' : 'playing') : 'none';
    } catch (e) {}
  }
  function updatePlayIcon() {
    const paused = audio.paused;
    els.playBtn.textContent = paused ? '▶' : '⏸';
    els.playBtn.setAttribute('aria-label', paused ? '播放' : '暂停');
    document.body.classList.toggle('is-playing', !paused && !!active);
    syncMediaSessionState();
  }
  function resumeAudio(reason, attempt) {
    attempt = attempt || 0;
    if (!playIntent || switchingTrack || !active || audio.ended || !audio.paused) return;
    clearResumeTimer();
    const delay = attempt === 0 ? 420 : Math.min(12000, 700 * Math.pow(1.8, attempt - 1));
    resumeTimer = window.setTimeout(async () => {
      resumeTimer = 0;
      if (!playIntent || switchingTrack || !active || audio.ended || !audio.paused) return;
      try { await audio.play(); }
      catch (e) {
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
    if (!active || !Number.isFinite(audio.duration)) return;
    audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + delta));
  }
  function setActiveUI() {
    if (!active) return;
    document.body.classList.add('has-track');
    els.nowTitle.textContent = active.title || '音乐';
    els.nowMeta.textContent = [active.artist, active._group].filter(Boolean).join(' · ') || '音乐库';
    if (active.src) {
      els.downloadLink.hidden = false;
      els.downloadLink.href = active.src;
      els.downloadLink.setAttribute('download', (active.src.split('?')[0].split('/').pop() || 'music.mp3'));
    } else {
      els.downloadLink.hidden = true;
    }
    if ('mediaSession' in navigator && 'MediaMetadata' in window) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({ title: active.title || '音乐', artist: active.artist || '王天宇 · TAKEOFF', album: active._group || '音乐库' });
      } catch (e) {}
    }
    updateActiveRows();
    updatePlayIcon();
  }
  async function playTrack(t) {
    if (!t || !t.src) return;
    if (active && active.id === t.id) {
      if (audio.paused) {
        playIntent = true; clearResumeTimer();
        try { await audio.play(); }
        catch (e) { playIntent = false; showToast('播放失败：' + (e.message || e)); updatePlayIcon(); }
      } else pauseByUser();
      return;
    }
    savePosition();
    switchingTrack = true;
    playIntent = true;
    clearResumeTimer();
    active = t;
    pendingSeek = savedTime(t.id) || null;
    audio.defaultPlaybackRate = Number(state.speed); audio.playbackRate = Number(state.speed);
    setActiveUI();
    audio.src = t.src;
    audio.load();
    try { await audio.play(); }
    catch (e) { playIntent = false; showToast('播放失败：' + (e.message || e)); updatePlayIcon(); }
    finally { switchingTrack = false; if (playIntent && audio.paused) resumeAudio('start-interrupted'); }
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
    if (Number.isFinite(audio.duration)) { els.durEl.textContent = fmt(audio.duration); els.seek.max = String(audio.duration); }
    if (pendingSeek !== null) {
      const p = pendingSeek; pendingSeek = null;
      if (Number.isFinite(audio.duration) && p > 5 && p < audio.duration - 3) {
        audio.currentTime = p;
        showToast(`已续播到 ${fmt(p)}`);
      }
    }
    audio.defaultPlaybackRate = Number(state.speed); audio.playbackRate = Number(state.speed);
  });
  audio.addEventListener('timeupdate', () => {
    els.curEl.textContent = fmt(audio.currentTime);
    const d = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : (active ? active.duration : 0);
    if (d > 0) {
      els.seek.max = String(d);
      els.seek.value = String(audio.currentTime);
      els.seek.style.setProperty('--p', (audio.currentTime / d * 100).toFixed(2) + '%');
      els.durEl.textContent = fmt(d);
    }
    if (!audio.paused && active && Date.now() - saveAt > 4000) { savePosition(); saveAt = Date.now(); }
  });
  audio.addEventListener('ended', () => {
    playIntent = false; clearResumeTimer(); updatePlayIcon(); savePosition(true);
    if (allMusic.length > 1) step(1);
    else { els.seek.value = '0'; els.seek.style.setProperty('--p', '0%'); els.curEl.textContent = '0:00'; }
  });
  audio.addEventListener('error', () => { if (!switchingTrack) { playIntent = false; clearResumeTimer(); } updatePlayIcon(); showToast('音频加载失败，请刷新或检查网络'); });
  els.playBtn.addEventListener('click', () => {
    if (!active) {
      const first = filteredMusic()[0] || allMusic[0];
      if (first) playTrack(first); else showToast('音乐库为空');
    } else if (audio.paused) {
      playIntent = true; clearResumeTimer();
      audio.play().catch((e) => { playIntent = false; showToast('播放失败：' + (e.message || e)); updatePlayIcon(); });
    } else pauseByUser();
  });
  els.prevBtn.addEventListener('click', () => step(-1));
  els.nextBtn.addEventListener('click', () => step(1));
  els.seek.addEventListener('input', () => {
    if (active && Number.isFinite(audio.duration)) {
      audio.currentTime = Number(els.seek.value);
      const d = audio.duration;
      els.seek.style.setProperty('--p', (audio.currentTime / d * 100).toFixed(2) + '%');
      els.curEl.textContent = fmt(audio.currentTime);
    }
  });
  els.speedSelect.value = String(state.speed);
  els.speedSelect.addEventListener('change', () => {
    const r = Number(els.speedSelect.value);
    if (!RATES.includes(r)) return;
    state.speed = r; audio.defaultPlaybackRate = r; audio.playbackRate = r; saveState(); showToast(`倍速 ${r}×`);
  });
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
    setHandler('seekbackward', (d) => seekBy(-(d.seekOffset || 10)));
    setHandler('seekforward', (d) => seekBy(d.seekOffset || 10));
    setHandler('seekto', (d) => { if (Number.isFinite(d.seekTime)) audio.currentTime = Math.max(0, Math.min(audio.duration || d.seekTime, d.seekTime)); });
  }

  /* ---------- views, search, filters, install ---------- */
  function setView(view) {
    if (view !== 'jobs' && view !== 'music') view = 'videos';
    els.viewVideos.hidden = view !== 'videos';
    els.viewJobs.hidden = view !== 'jobs';
    els.viewMusic.hidden = view !== 'music';
    els.modeVideos.setAttribute('aria-selected', String(view === 'videos'));
    els.modeJobs.setAttribute('aria-selected', String(view === 'jobs'));
    els.modeMusic.setAttribute('aria-selected', String(view === 'music'));
    state.view = view; saveState();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  els.modeVideos.addEventListener('click', () => setView('videos'));
  els.modeJobs.addEventListener('click', () => setView('jobs'));
  els.modeMusic.addEventListener('click', () => setView('music'));
  els.brandLink.addEventListener('click', () => setView('videos'));
  els.videoSearch.addEventListener('input', () => { filter.query = els.videoSearch.value.trim().toLowerCase(); renderVideos(); });
  els.jobSearch.addEventListener('input', () => { jobFilter.query = els.jobSearch.value.trim().toLowerCase(); jobPage = 1; renderJobs(); });
  els.jobPageSize.addEventListener('change', () => {
    const next = Number(els.jobPageSize.value);
    if (!JOB_PAGE_SIZES.includes(next)) return;
    jobPageSize = next;
    jobPage = 1;
    state.jobPageSize = next;
    saveState();
    renderJobs();
  });
  els.jobPagination.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-page]');
    if (!btn || btn.disabled) return;
    const page = Number(btn.dataset.page);
    if (!Number.isFinite(page) || page === jobPage) return;
    jobPage = page;
    renderJobs();
    scrollToJobsTop();
  });
  els.jobGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('.job-req-toggle');
    if (!btn) return;
    const box = btn.closest('.job-req');
    if (!box) return;
    const expanded = box.classList.toggle('is-open');
    btn.setAttribute('aria-expanded', String(expanded));
    btn.textContent = expanded ? '收起要求' : '展开全部要求';
  });
  els.musicSearch.addEventListener('input', () => { musicFilter.query = els.musicSearch.value.trim().toLowerCase(); renderMusic(); });
  els.randomPick.addEventListener('click', () => {
    const list = filteredVideos();
    if (!list.length) { showToast('当前筛选没有片目'); return; }
    const pick = list[Math.floor(Math.random() * list.length)];
    const url = safeUrl(pick.url);
    if (url) window.open(url, '_blank', 'noopener');
    else showToast('这个片目暂无可用链接');
  });
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstallPrompt = e; if (els.installBtn) els.installBtn.hidden = false; });
  if (els.installBtn) {
    els.installBtn.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      try { await deferredInstallPrompt.userChoice; } catch (e) {}
      deferredInstallPrompt = null; els.installBtn.hidden = true;
    });
  }
  window.addEventListener('appinstalled', () => { if (els.installBtn) els.installBtn.hidden = true; showToast('已安装到手机桌面：TAKEOFF'); });
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', async () => {
      try { const regs = await navigator.serviceWorker.getRegistrations(); for (const reg of regs) await reg.unregister(); } catch (e) {}
    });
  }

  /* ---------- boot ---------- */
  els.jobPageSize.value = String(jobPageSize);
  loadJobGuides();
  loadJobs();
  loadResources();
  fetch(DATA_URL, { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then((data) => {
    const albums = Array.isArray(data.albums) ? data.albums : [];
    const base = new URL(DATA_URL, location.href);
    const videosAlbum = albums.find((a) => a.id === 'videos');
    allVideos = ((videosAlbum && videosAlbum.episodes) || []).map((e, i) => ({
      ...e,
      _num: i + 1,
      url: e.externalUrl || e.url || '',
      channel: e.artist || e.channel || e.source || '',
      category: e.category || '其他',
      level: e.level || '未标注',
      date: e.date || ''
    })).filter((v) => v.title);
    allVideos.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    allVideos.forEach((v, i) => { v._num = i + 1; });
    let musicNum = 0;
    allMusic = [];
    albums.filter((a) => a.id !== 'videos').forEach((a) => {
      (a.episodes || []).forEach((e) => {
        if (!e || e.linkOnly || !e.src) return;
        let src = e.src;
        try { src = new URL(e.src, base).href; } catch (err) {}
        musicNum += 1;
        allMusic.push({ ...e, src, _num: musicNum, _group: a.title });
      });
    });
    updateIssueAndStats();
    els.statMusic.textContent = `${allMusic.length} 首音乐 · ${unique(allMusic.map((t) => t._group)).length} 张歌单 · 仅保留音乐音频`;
    renderVideoFilters();
    renderVideos();
    renderMusicFilters();
    renderMusic();
    const last = state.last ? allMusic.find((t) => t.id === state.last) : null;
    if (last) {
      active = last;
      pendingSeek = savedTime(last.id) || null;
      audio.defaultPlaybackRate = Number(state.speed); audio.playbackRate = Number(state.speed);
      audio.src = last.src;
      audio.load();
      setActiveUI();
    }
    const wantedView = params.get('view') || params.get('album') || '';
    setView(wantedView === 'music' ? 'music' : wantedView === 'jobs' ? 'jobs' : 'videos');
  }).catch((e) => {
    if (els.heroCard) els.heroCard.innerHTML = `<article class="feature-card lang-other"><div class="feature-body"><div class="card-kicker"><span>OFFLINE</span><span>—</span></div><h3>片单加载失败</h3><p class="reason">${esc(e.message || e)}，请刷新重试。</p></div></article>`;
    if (els.resultMeta) els.resultMeta.textContent = '无法读取 albums.json';
    if (els.emptyVideos) { els.emptyVideos.hidden = false; els.emptyVideos.textContent = '片单加载失败，请刷新或检查网络。'; }
    if (els.trackList) els.trackList.innerHTML = '';
    if (els.emptyMusic) { els.emptyMusic.hidden = false; els.emptyMusic.textContent = '音乐库加载失败，请刷新或检查网络。'; }
    if (els.statMusic) els.statMusic.textContent = '音乐库加载失败';
  });
})();
