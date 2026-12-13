/* 刘奕行 · 作品详情页（监视器）—— 交互与动效 */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const reduce = () => motionPreference.matches;
  const FPS = 25;
  const pad = n => String(n).padStart(2, '0');
  const tc = sec => { const f = Math.floor((sec % 1) * FPS), s = Math.floor(sec); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(f)}`; };
  const mmss = sec => `${pad(Math.floor(sec / 60))}:${pad(Math.floor(sec % 60))}`;

  /* ---------- 拆字 & 入场 ---------- */
  $$('[data-split]').forEach(el => {
    const text = el.textContent; el.setAttribute('aria-label', text); el.textContent = '';
    const splitAt = text.indexOf('：') + 1;
    const parts = splitAt ? [text.slice(0, splitAt), text.slice(splitAt)] : [text];
    if (parts.length > 1) el.classList.add('has-subtitle');
    else if (text.length > 10) el.classList.add('long-title');
    if (parts.length === 1 && text.length >= 8 && text.length <= 10) el.classList.add('medium-title');
    if (parts[1]?.length > 7) el.classList.add('long-sub');
    let i = 0;
    for (const part of parts) {
      const group = document.createElement('span');
      group.className = 'title-part';
      el.append(group);
      for (const ch of part) {
        const o = document.createElement('span');
        o.className = 'split-ch';
        o.setAttribute('aria-hidden', 'true');
        o.style.setProperty('--i', i++ * Math.min(1, 8 / text.length));
        const n = document.createElement('span');
        n.textContent = ch === ' ' ? '\u00a0' : ch;
        o.append(n);
        group.append(o);
      }
    }
  });
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in'); io.unobserve(e.target);
  }), { threshold: .12 });
  $$('[data-split], [data-in], .monitor, .d-visual').forEach(el => io.observe(el));

  /* ---------- 监视器 ---------- */
  const tcEl = $('[data-tc]');
  const video = $('[data-film]');
  const track = $('[data-track]');
  const cur = $('[data-cur]'), durEl = $('[data-duration-label]');
  const err = $('[data-player-error]');
  const errorLink = $('[data-player-error] a');
  let pendingSeek = null;
  const editions = $$('[data-edition][data-src]');

  function durationOf() { return (video && isFinite(video.duration) && video.duration) || +(video && video.dataset.dur) || 0; }

  function placeMarks() {
    if (!track) return;
    const d = durationOf();
    const ed = video.dataset.ed || '';
    $$('.monitor__mark', track).forEach(m => {
      const show = !m.dataset.for || m.dataset.for === ed;
      m.hidden = !show || !d;
      if (d) m.style.setProperty('--at', (clamp(+m.dataset.seek / d) * 100) + '%');
    });
  }
  function paint() {
    if (!video) return;
    const d = durationOf(), t = video.currentTime || 0;
    if (track) track.style.setProperty('--p', (d ? clamp(t / d) * 100 : 0) + '%');
    if (cur && cur.textContent !== mmss(t)) cur.textContent = mmss(t);
    const label = d ? mmss(d) : '—';
    if (durEl && durEl.textContent !== label) durEl.textContent = label;
    if (tcEl) tcEl.textContent = tc(t);
  }
  function seek(sec, play = true) {
    if (!video) return;
    if (!Number.isFinite(sec)) return;
    pendingSeek = { sec, play };
    applySeek();
  }
  function applySeek() {
    if (!pendingSeek || video.readyState < 1) return;
    const { sec, play } = pendingSeek;
    pendingSeek = null;
    video.currentTime = clamp(sec, 0, durationOf());
    if (play) video.play().catch(() => {});
  }
  function setEdition(btn, keepTime = false) {
    if (!video || !btn) return;
    if (video.dataset.ed === btn.dataset.edition) return;
    editions.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    const t = keepTime ? video.currentTime : 0, wasPlaying = !video.paused;
    pendingSeek = null;
    if (!reduce()) {
      const panel = video.closest('.monitor__frame');
      panel.classList.remove('changed');
      void panel.offsetWidth;
      panel.classList.add('changed');
    }
    video.src = btn.dataset.src;
    if (errorLink) errorLink.href = btn.dataset.src;
    video.poster = btn.dataset.poster || video.poster;
    video.dataset.dur = btn.dataset.dur || '';
    video.dataset.ed = btn.dataset.edition;
    video.setAttribute('aria-label', btn.dataset.label || btn.textContent);
    if (err) err.hidden = true;
    if (t || wasPlaying) seek(t, wasPlaying);
    placeMarks(); paint();
  }

  if (video) {
    // 仅播放时逐帧推进轨道和顶部时间码。
    let raf = 0;
    function paintPlayback() {
      raf = 0;
      paint();
      if (!video.paused && !document.hidden && !reduce()) raf = requestAnimationFrame(paintPlayback);
    }
    function syncClock() {
      cancelAnimationFrame(raf);
      paintPlayback();
    }
    video.addEventListener('playing', syncClock);
    video.addEventListener('pause', syncClock);
    motionPreference.addEventListener('change', syncClock);
    document.addEventListener('visibilitychange', syncClock);
    video.addEventListener('timeupdate', () => { if (!raf) paint(); });
    video.addEventListener('seeked', paint);
    video.addEventListener('loadedmetadata', () => { applySeek(); placeMarks(); paint(); });
    function showFilmError() {
      pendingSeek = null;
      if (!err) return;
      err.hidden = false;
      $('[data-alternate]',err)?.remove();
      const spare = editions.find(btn => btn.dataset.keepTime && video.dataset.ed !== btn.dataset.edition);
      const original = $('.monitor__note:not([data-player-error]) a[href$=".mp4"]');
      if (!spare && !original) return;
      const button = document.createElement('button');
      button.dataset.alternate = '';
      button.type = 'button';
      button.textContent = spare ? '切换到' + spare.textContent : '改播 4K 原片';
      button.addEventListener('click',() => {
        if (spare) setEdition(spare);
        else {
          video.src = original.href;
          errorLink.href = original.href;
          video.setAttribute('aria-label','4K 原片');
          err.hidden = true;
        }
        video.play().catch(()=>{});
      });
      if (spare || original.href !== video.src) err.prepend(button);
    }
    video.addEventListener('error',showFilmError);
    if (video.error) showFilmError();
    editions.forEach(b => b.addEventListener('click', () => setEdition(b, !!b.dataset.keepTime)));
    if (track) {
      track.addEventListener('click', e => {
        if (e.target.closest('.monitor__mark')) return;
        const r = track.getBoundingClientRect(), d = durationOf();
        if (!d || !r.width) return;
        const pos = clamp((e.clientX - r.left) / r.width);
        if (e.pointerType === 'touch' || matchMedia('(pointer:coarse),(max-width:820px)').matches) {
          let hit = null, distance = 15;
          for (const mark of $$('.monitor__mark:not([hidden])',track)) {
            const dx = Math.abs(+mark.dataset.seek / d - pos) * r.width;
            if (dx < distance) { distance = dx; hit = mark; }
          }
          if (hit) { hit.click(); return; }
        }
        seek(pos * d, !video.paused);
      });
      $$('.monitor__mark', track).forEach(m => m.addEventListener('click', () => seek(+m.dataset.seek)));
    }
    // 关键镜头：跳到对应版本与时间
    $$('[data-jump]').forEach(f => f.addEventListener('click', () => {
      if (f.dataset.edition) setEdition(editions.find(b => b.dataset.edition === f.dataset.edition));
      $('.monitor').scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'center' });
      seek(+f.dataset.jump);
    }));
    // 先选择页面上已有的版本，再应用时间参数。
    const params = new URLSearchParams(location.search);
    setEdition(editions.find(b => b.dataset.edition === params.get('edition')));
    const q = params.get('t');
    if (q && !isNaN(+q)) seek(+q, false);
    placeMarks(); paint();
  } else if (tcEl) {
    const onScroll = () => { const p = clamp(scrollY / (document.documentElement.scrollHeight - innerHeight || 1)); tcEl.textContent = tc(p * 60); };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }

  /* ---------- 大字幕（读取页面内 WEBVTT） ---------- */
  const vtt = $('script[type="text/vtt"]');
  const strip = $('[data-caption-strip]');
  if (vtt && strip && video) {
    const toSec = s => { const [h, m, x] = s.trim().split(':'); return +h * 3600 + +m * 60 + parseFloat(x); };
    const cues = vtt.textContent.split(/\n\s*\n/).map(b => {
      const m = /([\d:.]+)\s*-->\s*([\d:.]+)\s*\n([\s\S]+)/.exec(b);
      return m && { a: toSec(m[1]), b: toSec(m[2]), t: m[3].trim() };
    }).filter(Boolean);
    let size = 'original';
    const update = () => {
      if (size === 'original') return;
      const t = video.currentTime, c = cues.find(c => t >= c.a && t <= c.b);
      strip.textContent = c ? c.t : ' ';
    };
    video.addEventListener('timeupdate', update);
    $$('[data-caption-size]').forEach(b => b.addEventListener('click', () => {
      size = b.dataset.captionSize;
      $$('[data-caption-size]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      strip.hidden = size === 'original'; strip.dataset.size = size; update();
    }));
  }

  // file:// 也能跨页延续同一块画幅。仅在本标签刚从作品集点入时使用。
  const surface = $('.monitor__frame, .d-visual');
  let localArrival = false;
  try {
    const entry = JSON.parse(sessionStorage.getItem('resume:return'));
    if (entry?.page === location.pathname && entry.shot && Date.now()-entry.time<4500 &&
        performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
      localArrival = location.protocol === 'file:' && history.length > 1;
      const a = entry.shot, b = surface?.getBoundingClientRect();
      if (!reduce() && b?.width && a.width && a.bottom>0 && a.top<innerHeight && b.top<innerHeight) {
        surface.classList.add('arrived');
        const transform = 'translate(' + (a.left-b.left+(a.width-b.width)/2) + 'px,' +
          (a.top-b.top+(a.height-b.height)/2) + 'px) scale(' + a.width/b.width + ',' + a.height/b.height + ')';
        const effect = surface.animate([{transform},{transform:'none'}],{duration:495,easing:'cubic-bezier(.2,.8,.25,1)'});
        motionPreference.addEventListener('change', () => effect.finish(),{once:true});
      }
    }
  } catch {}
  addEventListener('pagehide', () => {
    if (!surface || reduce()) return;
    const rect = surface.getBoundingClientRect();
    if (!rect.width || rect.bottom<0 || rect.top>=innerHeight) return;
    try {
      sessionStorage.setItem('resume:backshot', JSON.stringify({page:location.pathname,rect:rect.toJSON(),time:Date.now()}));
    } catch {}
  });

  /* ---------- 仅返回按钮可回到来源卡片 ---------- */
  $('.d-back')?.addEventListener('click', e => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    try {
      const source = document.referrer ? new URL(document.referrer) : null;
      const fallback = new URL(e.currentTarget.href);
      const entry = JSON.parse(sessionStorage.getItem('resume:return') || 'null');
      const homePath = fallback.pathname.replace(/index\.html$/, '');
      const fromHome = source ? source.origin === fallback.origin &&
        (source.pathname === fallback.pathname || source.pathname === homePath) : localArrival;
      if (!fromHome || entry?.page !== location.pathname) return;
      e.preventDefault();
      history.back();
    } catch {}
  });

  /* ---------- 长卷横移 ---------- */
  const pan = $('[data-pan]');
  if (pan) {
    const f = () => { if (reduce()) return; const r = pan.getBoundingClientRect(); pan.style.setProperty('--pan', (-25.9 * clamp((innerHeight - r.top) / (innerHeight + r.height))).toFixed(2) + '%'); };
    addEventListener('scroll', f, { passive: true });
    addEventListener('resize', f); f();
  }
  document.documentElement.classList.add('js');
})();
