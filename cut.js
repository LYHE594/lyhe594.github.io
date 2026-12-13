/* 刘奕行 · 剪辑台版简历 —— 交互与动效 */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
  let reduce = reduceMQ.matches;
  // 运行时切换「减少动态效果」时需要立即收束的动效
  let syncReel = () => {}, heroVisible = false;
  let portraitStop = false;
  const FPS = 25;
  const RUNTIME = 217; // 整页 = 3′37″，致敬主片片长
  const pad = n => String(n).padStart(2, '0');
  const tc = sec => {
    const f = Math.floor((sec % 1) * FPS), s = Math.floor(sec);
    return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(f)}`;
  };

  /* ---------- 逐字拆分 ---------- */
  $$('[data-split]').forEach(el => {
    const text = el.textContent;
    el.setAttribute('aria-label', text);
    el.textContent = '';
    [...text].forEach((ch, i) => {
      const outer = document.createElement('span');
      outer.className = 'split-ch'; outer.setAttribute('aria-hidden', 'true');
      outer.style.setProperty('--i', i);
      const inner = document.createElement('span');
      inner.textContent = ch === ' ' ? '\u00a0' : ch;
      outer.append(inner); el.append(outer);
    });
  });
  $$('[data-in-group]').forEach(g => [...g.children].forEach((c, i) => c.style.setProperty('--i', i)));

  /* ---------- 入场观察 ---------- */
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      reveal(e.target); io.unobserve(e.target);
    });
  }, { threshold: .18, rootMargin: '0px 0px -6% 0px' });
  function reveal(el) {
    el.classList.add('is-in');
  }
  $$('[data-in], [data-in-group], [data-split], .case, .about__grid').forEach(el => io.observe(el));
  // 首屏内容不等待任何转场，立即可见
  $$('.hero [data-split]').forEach(reveal);

  /* 只用节目监视器的解码帧。投影采样降至 15 fps，暂停和逐帧定位仍精确刷新。 */
  function projection(video) {
    const canvas = $('.projection canvas'), ctx = canvas.getContext('2d');
    let last = -1;
    return (t, force = false) => {
      if (!ctx || video.readyState < 2 || video.seeking || (!force && Math.abs(last - t) < .065)) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.parentElement.style.setProperty('--sweep', (reduce ? 0 : Math.sin(t * Math.PI / 3) * 12) + '%');
      last = t;
    };
  }
  const easeOut = 'cubic-bezier(.21,.8,.23,1)';
  function opening() {
    if (reduce || scrollY > 0 || location.hash ||
        performance.getEntriesByType('navigation')[0]?.type === 'back_forward' || !Element.prototype.animate) return;
    const windowEl = $('.program__image'), hero = $('.hero');
    const box = windowEl.getBoundingClientRect();
    if (!box.width || $('.assembly').hidden) return;
    const zoom = Math.max(innerWidth / box.width, innerHeight * 1.33 / box.height);
    // 竖屏时把男主角落在画面中心，初始位置与预载画面一致。
    const offset = innerHeight > innerWidth ? (box.width * zoom - innerWidth) * .075 : 0;
    const from = 'translate(' + (innerWidth / 2 + offset - box.left - box.width / 2) + 'px,' +
      (innerHeight / 2 - box.top - box.height / 2) + 'px) scale(' + zoom + ')';
    const group = [], controller = new AbortController();
    function play(node, frames, delay, duration, easing = easeOut) {
      group.push(node.animate(frames, {delay, duration, easing, fill:'backwards'}));
    }
    function fade(selector, delay, time = 300) {
      $$(selector).forEach(el => play(el, [{opacity:0},{opacity:1}], delay, time));
    }
    hero.classList.add('opening');
    play(windowEl, [{transform:from},{transform:'none'}], 365, 805, 'cubic-bezier(.46,0,.2,1)');
    // 原片上下黑边带发行字，等镜头接近完整宽度再揭开。
    play(windowEl, [{clipPath:'inset(12.3% 0)'},{clipPath:'inset(0)'}], 900, 265);
    fade('.hud', 570);
    fade('.open-film,.program__title,.transport', 970);
    $$('.signature__cn .split-ch > span').forEach((el,i) =>
      play(el, [{transform:'translateY(103%)'},{transform:'none'}], 610+i*89, 385));
    play($('.signature__en'), [{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0)'}], 795, 465);
    fade('.specialties,.pitch,.actions', 880, 385);
    fade('.assembly__bar,.ruler,.lanes', 980);
    $$('.segment').forEach((el,i) => play(el, [{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0)'}], 1050+i*48, 295));
    fade('.needle', 1230, 160);
    play($('.audio-track'), [{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0)'}], 1190, 565);
    function finish() {
      controller.abort();
      hero.classList.remove('opening');
      group.forEach(a => a.cancel());
    }
    const size = [innerWidth, innerHeight];
    addEventListener('resize', () => {
      if (innerWidth !== size[0] || innerHeight !== size[1]) finish();
    }, {signal:controller.signal});
    addEventListener('scroll', () => { if (scrollY > 0) finish(); }, {passive:true, signal:controller.signal});
    ['pointerdown','wheel','keydown','pagehide'].forEach(type =>
      addEventListener(type, finish, {capture:true, passive:true, signal:controller.signal}));
    reduceMQ.addEventListener('change', finish, {signal:controller.signal});
    group.at(-1).onfinish = finish;
  }


  /* 片头 9 × 3 秒。时间码、波形、作品入口和播放头都以实际视频时间为准。 */
  function startReel() {
    const v = $('[data-reel]'), desk = $('.hero'), rail = $('.rail');
    const strip = $('.filmstrip'), needle = $('.needle'), range = $('input', rail);
    const transport = $('.transport'), toggle = $('[data-reel-toggle]'), sound = $('[data-mute]');
    const clock = $('[data-reel-time]'), number = $('[data-cut-index]');
    const title = $('[data-reel-title]'), role = $('[data-reel-role]'), watch = $('[data-watch]');
    const locate = $('[data-locate]'), flash = $('.hero__flash');
    const launch = $('[data-watch-button]');
    // 狭窄的监视器把闪白设置移到轨道标题旁，播放控件保持原有大小。
    const bar = $('.assembly__bar'), switches = $('.switches');
    const moveFlash = () => {
      const compact = transport.clientWidth < 374;
      if (compact && flashBtn.parentElement !== bar) bar.append(flashBtn);
      if (!compact && flashBtn.parentElement !== switches) switches.insertBefore(flashBtn,sound);
    };
    new ResizeObserver(moveFlash).observe(transport);
    if (!window.portfolioSequence) {
      $('.deck-error').hidden = false;
      return;
    }
    const {shots, step, fps, peaks} = window.portfolioSequence;
    const cuts = shots.map(([name, role, hash, file, tint]) => {
      const selector = '[data-play="assets/' + file + '.mp4"]';
      const card = $(hash);
      if (!card) return {name,role,hash,tint,target:null};
      const target = $('[data-version]' + selector, card) || $('a' + selector, card);
      return {name,role,hash,tint,target};
    });
    const duration = step * cuts.length;
    const timecode = t => {
      const f = Math.floor(t * fps + 1e-5);
      return '00:' + pad(Math.floor(f / (60 * fps))) + ':' + pad(Math.floor(f / fps) % 60) + ':' + pad(f % fps);
    };
    $('[data-reel-duration]').textContent = ' / ' + timecode(duration);
    $('[data-cut-count]').textContent = pad(cuts.length);
    if (cuts.some(c => !c.target)) {
      $('.deck-error').hidden = false;
      return;
    }
    rail.style.setProperty('--cuts', cuts.length);
    rail.style.setProperty('--seconds', duration);
    range.max = duration - 1 / fps;
    const buttons = cuts.map((cut, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'segment';
      b.style.setProperty('--order', i);
      b.style.setProperty('--y', (100 * i / (cuts.length - 1)) + '%');
      b.style.setProperty('--tint', cut.tint);
      b.setAttribute('aria-label', '预览' + cut.name);
      b.title = cut.name;
      const label = document.createElement('b');
      label.textContent = cut.name;
      label.dataset.num = pad(i + 1);
      b.append(label, document.createElement('i'));
      strip.append(b);
      const tick = document.createElement('span');
      tick.textContent = '00:' + pad(i * step);
      $('.ruler').append(tick);
      b.addEventListener('click', () => jump(i));
      return b;
    });
    const wave = $('.audio-track');
    wave.width = peaks.length * 2;
    const ctx = wave.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#62cca6';
      peaks.forEach((p, i) => {
        const h = Math.max(1, Math.round(p * .33));
        ctx.fillRect(i * 2, 34 - h, 1.6, 2 * h);
      });
    }
    const paint = projection(v);
    const scroller = $('.film-scroll');
    const locks = new Set();
    let held = null, atCutEnd = false, browsingUntil = 0, lastFrame = -1;
    function center(i) {
      if (scroller.clientWidth >= rail.clientWidth || performance.now() < browsingUntil || drag !== null) return;
      const left = (i + .5) * rail.clientWidth / cuts.length - scroller.clientWidth / 2;
      scroller.scrollTo({left, behavior: reduce ? 'instant' : 'smooth'});
    }
    scroller.addEventListener('touchmove', () => { browsingUntil = performance.now() + 4500; }, {passive:true});
    scroller.addEventListener('wheel', e => {
      if (e.deltaX) browsingUntil = performance.now() + 4500;
    }, {passive:true});
    let index = -1, visible = false, paused = reduce, reduced = reduce;
    let raf = 0, drag = null, width = rail.clientWidth, broken = false;
    let creditEffects = [];
    function frame(time, animate = true) {
      // 减少动态效果时等解码器完成定位，避免新署名先于对应的静帧出现。
      if (reduce && v.seeking) return;
      const t = clamp(time, 0, duration - 1 / fps);
      const i = Math.floor(t / step), cut = cuts[i];
      needle.style.transform = 'translateX(' + (t * width / duration) + 'px)';
      paint(t);
      const f = Math.floor(t * fps + 1e-5);
      if (f !== lastFrame) {
        clock.textContent = timecode(t);
        lastFrame = f;
      }
      range.value = t;
      if (index === i) return;
      const previous = index;
      index = i;
      center(i);
      buttons.forEach((el, j) => el.setAttribute('aria-pressed', String(i === j)));
      desk.style.setProperty('--shot', cut.tint);
      number.textContent = pad(i + 1);
      const source = cut.target;
      title.textContent = (source.dataset.playTitle || cut.name).replace(' · 15 秒选段', '');
      role.textContent = cut.role;
      launch.setAttribute('aria-label', '播放选段 ' + title.textContent);
      creditEffects.forEach(effect => effect.cancel());
      creditEffects = [];
      if (previous !== -1 && animate && !reduce && !drag) {
        creditEffects = [title,role].map((el,n) => el.animate([
          {clipPath:'inset(0 100% 0 0)',transform:'translateX(-5px)'},
          {clipPath:'inset(0)',transform:'none'}
        ], {duration:265,delay:n*65,easing:easeOut,fill:'backwards'}));
      }
      locate.href = cut.hash;
      watch.href = source.getAttribute('href');
      watch.dataset.play = source.dataset.play;
      watch.dataset.playTitle = title.textContent + ' · 15 秒选段';
      watch.dataset.poster = source.dataset.poster || $('video', source)?.poster || $('img', source)?.src || '';
      watch.setAttribute('aria-label', '播放' + title.textContent);
      if (source.dataset.playWarn) watch.dataset.playWarn = source.dataset.playWarn;
      else delete watch.dataset.playWarn;
      if (animate && !reduce && previous !== -1 && !drag) {
        if (flashOn) flash.animate([{opacity:.45},{opacity:0}], {duration:170});
      }
    }
    function tick() {
      raf = 0;
      if (held !== null && (v.currentTime >= held + step - .08 || v.currentTime < held - .1)) {
        paused = true;
        const last = held + step - .1;
        held = null;
        syncReel();
        seek(last);
        atCutEnd = true;
        return;
      }
      frame(v.currentTime);
      if (!v.paused && visible && !document.hidden && !drag) raf = requestAnimationFrame(tick);
    }
    function controls() {
      const label = paused ? '播放混剪' : '暂停混剪';
      toggle.setAttribute('aria-label', label);
      toggle.title = label;
      sound.title = v.muted ? '开启混剪声音' : '关闭混剪声音';
      sound.setAttribute('aria-label', sound.title);
      transport.classList.toggle('playing', !paused);
      transport.classList.toggle('audible', !v.muted);
      flashBtn.hidden = reduce;
    }
    syncReel = () => {
      if (reduce !== reduced) {
        reduced = reduce;
        if (reduce) paused = true;
      }
      controls();
      if (!visible || paused || document.hidden || drag !== null || locks.size || overlayOpen() || broken) {
        v.pause();
        cancelAnimationFrame(raf); raf = 0;
      } else if (v.paused) {
        v.play().catch(e => {
          if (e.name === 'AbortError') return;
          paused = true;
          controls();
        });
      }
    };
    function currentCut() {
      return v.seeking ? Math.min(cuts.length - 1,Math.floor(v.currentTime / step)) : index;
    }
    function seek(time) {
      held = null;
      atCutEnd = false;
      const t = clamp(time, 0, duration - 1 / fps);
      v.currentTime = t;
      frame(t);
    }
    function jump(i) {
      browsingUntil = 0;
      if (atCutEnd && !reduce) paused = false;
      atCutEnd = false;
      const start = ((i + cuts.length) % cuts.length) * step;
      seek(start);
      if (!paused) held = start;
      if (!reduce) center(index);
      syncReel();
    }
    // 鼠标瞄准按钮、键盘聚焦、按下到松开期间，片名和两个入口保持一致。
    function lock(key, on) {
      if (on) locks.add(key);
      else locks.delete(key);
      syncReel();
    }
    launch.addEventListener('click', () => watch.click());
    for (const link of [watch,launch,locate]) {
      const cue = link === watch ? null : link;
      cue?.addEventListener('pointerenter', e => {
        if (e.pointerType === 'mouse' && !desk.classList.contains('opening')) lock('hover',true);
      });
      cue?.addEventListener('pointerleave', () => lock('hover',false));
      link.addEventListener('focus', () => { if (link.matches(':focus-visible')) lock('keys',true); });
      link.addEventListener('blur', () => lock('keys',false));
      link.addEventListener('pointerdown', e => {
        if (!e.isPrimary) return;
        lock('press',true);
        const done = () => {
          removeEventListener('pointerup',done,true);
          removeEventListener('pointercancel',done,true);
          removeEventListener('blur',done);
          setTimeout(() => lock('press',false), 50);
        };
        addEventListener('pointerup',done,true);
        addEventListener('pointercancel',done,true);
        addEventListener('blur',done);
      });
    }
    v.addEventListener('playing', () => { if (!raf) tick(); });
    v.addEventListener('loadeddata', () => paint(v.currentTime,true));
    v.addEventListener('seeked', () => { frame(v.currentTime, false); paint(v.currentTime,true); });
    function fail() {
      broken = true;
      paused = true;
      syncReel();
      transport.hidden = $('.assembly').hidden = true;
      $('.deck-error').hidden = false;
    }
    v.addEventListener('error', fail);
    if (v.error) { fail(); return; }
    toggle.addEventListener('click', () => { held = null; atCutEnd = false; paused = !paused; syncReel(); });
    sound.addEventListener('click', () => { v.muted = !v.muted; syncReel(); });
    $$('[data-skip]').forEach(b => b.addEventListener('click', () => jump(currentCut() + +b.dataset.skip)));
    locate.addEventListener('click', () => {
      const source = cuts[index].target;
      const panel = source.closest('[data-panel]');
      if (panel) document.getElementById('tab-' + panel.dataset.panel).click();
      if (source.dataset.version) selectVersion(source);
    });
    range.addEventListener('input', () => seek(+range.value));
    range.addEventListener('keydown', e => {
      const delta = {ArrowRight: 1, ArrowLeft: -1, ArrowUp: 1, ArrowDown: -1}[e.key];
      if (!delta) return;
      e.preventDefault();
      seek(v.currentTime + delta * (e.shiftKey ? step : .25));
    });
    // 保留片段按钮原生点击及键盘操作；只在横向拖动后接管指针。
    const peek = $('.peek',rail);
    const cursor = x => clamp((x - rail.getBoundingClientRect().left) / width) * duration;
    const scrub = x => {
      const t = cursor(x), nearest = Math.round(t / step) * step;
      seek(Math.abs(nearest - t) < Math.min(.09, 4 * duration / width) ? nearest : t);
    };
    // 一张 9×9 的预览图，不增加后台视频解码器。
    rail.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || reduce || broken || !visible) return;
      const t = Math.min(cursor(e.clientX), duration - 1/fps);
      const pos = Math.floor(t / duration * 81);
      peek.hidden = false;
      peek.style.left = clamp(t / duration * width, 83, width-83) + 'px';
      $('i',peek).style.backgroundPosition = (pos%9*12.5) + '% ' + (Math.floor(pos/9)*12.5) + '%';
      $('span',peek).textContent = timecode(t);
    });
    for (const type of ['pointerleave','pointercancel','pointerdown'])
      rail.addEventListener(type, () => { peek.hidden = true; });
    document.addEventListener('keydown', e => {
      if (!visible || overlayOpen() || e.altKey || e.metaKey || e.ctrlKey ||
          e.target.closest('input,a,textarea,select,[contenteditable]') || (e.target.closest('button') && !e.target.closest('.shuttle,.segment'))) return;
      if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        if (!e.repeat) watch.click();
        return;
      }
      if (['KeyJ','KeyK','KeyL'].includes(e.code)) {
        e.preventDefault();
        if (e.code === 'KeyK') { if (!e.repeat) toggle.click(); }
        else jump(currentCut() + (e.code === 'KeyJ' ? -1 : 1));
        return;
      }
      const delta = {ArrowLeft:-1,ArrowRight:1}[e.key];
      if (e.code === 'Space') {
        if (e.target.matches('button:focus-visible')) return;
        e.preventDefault();
        if (!e.repeat) toggle.click();
      } else if (delta) {
        e.preventDefault();
        if (!paused && !e.shiftKey) jump(currentCut()+delta);
        else {
          paused = true; syncReel();
          seek((Math.round(v.currentTime*fps)+delta)/fps);
        }
      }
    });
    let press = null;
    rail.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0 || broken) return;
      if (e.pointerType === 'touch' && scroller.scrollWidth > scroller.clientWidth && e.target.closest('.segment')) return;
      press = { x:e.clientX, id:e.pointerId };
      if (!e.target.closest('.segment')) {
        e.preventDefault();
        range.focus({preventScroll: true});
        drag = e.pointerId;
        rail.setPointerCapture(drag);
        syncReel();
        scrub(e.clientX);
      }
    });
    rail.addEventListener('pointermove', e => {
      if (press?.id !== e.pointerId || !e.buttons) return;
      if (drag === null && Math.abs(press.x - e.clientX) > 5) {
        drag = e.pointerId;
        rail.setPointerCapture(drag);
        syncReel();
      }
      if (drag !== null) scrub(e.clientX);
    });
    const release = e => {
      if (press?.id !== e.pointerId || (e.type === 'lostpointercapture' && e.target !== rail)) return;
      press = null;
      if (drag === null) return;
      drag = null;
      peek.hidden = true;
      syncReel();
    };
    for (const event of ['pointerup','pointercancel','lostpointercapture']) rail.addEventListener(event, release);
    new ResizeObserver(() => { width = rail.clientWidth; frame(v.currentTime, false); center(index); }).observe(rail);
    transport.hidden = $('.assembly').hidden = false;
    frame(0);
    controls();
    new IntersectionObserver(([entry]) => {
      heroVisible = visible = entry.isIntersecting && entry.intersectionRatio >= .25;
      syncPreviews();
      syncReel();
    }, {threshold:[0,.25]}).observe(watch.parentElement);
  }
  const overlayOpen = () => !!$('dialog[open]');
  const shortcuts = $('#keys');
  if (shortcuts?.showModal) {
    const hint = $('[data-keys]');
    hint.hidden=false;
    const help = () => {
      shortcuts.showModal();
      document.dispatchEvent(new Event('portfolio:overlay'));
    };
    hint.addEventListener('click',help);
    shortcuts.addEventListener('close',()=>document.dispatchEvent(new Event('portfolio:overlay')));
    document.addEventListener('keydown',e=>{
      if (e.key!=='?' || e.repeat || e.ctrlKey || e.metaKey || e.altKey ||
          e.target.closest('input,textarea,select,[contenteditable]')) return;
      if (shortcuts.open) shortcuts.close();
      else if (!overlayOpen()) help();
    });
  }
  /* 只让视口中央的作品预览，主动悬停或键盘聚焦优先。 */
  const previews = $$('video[data-autoplay]');
  const visiblePreviews = new Set(), finished = new WeakSet();
  const story = $('[data-story]'), beats = $$('.story__beats button');
  let spot = null, preferred = null, pending = 0, stopBeat = null;
  function storyPosition(time) {
    const phase = Math.min(2,Math.floor(time / 3.5));
    beats.forEach((el,i) => el.setAttribute('aria-pressed', String(i === phase)));
  }
  function settleStory() {
    stopBeat = null;
    story.pause();
    storyPosition(story.currentTime);
  }
  function syncPreviews() {
    const center = innerHeight * .47;
    let next = null, closest = Infinity;
    for (const v of visiblePreviews) {
      const r = v.getBoundingClientRect();
      if (!r.height || Math.min(innerHeight,r.bottom) - Math.max(0,r.top) < r.height * .34) continue;
      const distance = v === preferred ? -1 : Math.abs((r.top+r.bottom)/2 - center);
      if (distance < closest) { next = v; closest = distance; }
    }
    if (inputPlaying && (next !== story || document.hidden || overlayOpen() || reduce)) stopInput();
    if (spot !== next) {
      spot = next;
      clearTimeout(pending);
      pending = 0;
      onScroll();
    }
    const play = !reduce && !document.hidden && !overlayOpen() && !heroVisible && spot && !inputPlaying && !finished.has(spot);
    for (const v of previews) if ((!play || v !== spot) && !v.paused) v.pause();
    if (!play) { clearTimeout(pending); pending = 0; return; }
    if (pending || !spot.paused) return;
    pending = setTimeout(() => {
      pending = 0;
      if (!spot || inputPlaying || reduce || overlayOpen() || document.hidden || heroVisible || finished.has(spot)) return;
      if (spot.preload === 'none') spot.preload = 'auto';
      const v = spot;
      v.play().catch(e => { if (e.name !== 'AbortError') finished.add(v); });
    }, 115);
  }
  const previewObserver = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.isIntersecting && e.intersectionRatio >= .35) visiblePreviews.add(e.target);
      else {
        visiblePreviews.delete(e.target);
        if (preferred === e.target) preferred = null;
      }
    }
    syncPreviews();
  }, { threshold: [.35] });
  for (const v of previews) {
    const surface = v.closest('.screen');
    function prefer() {
      if (finished.has(v) && !reduce) {
        finished.delete(v);
        if (v === story) stopBeat = null;
        v.currentTime = 0;
      }
      preferred = v;
      syncPreviews();
    }
    const leave = () => { if (preferred === v) { preferred = null; syncPreviews(); } };
    surface.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') prefer(); });
    surface.addEventListener('pointerleave', leave);
    surface.addEventListener('focus', prefer);
    surface.addEventListener('blur', leave);
    v.addEventListener('timeupdate', () => {
      const limit = v === story ? 10.5 : 4.5;
      if (v.duration) surface.style.setProperty('--elapsed',clamp(v.currentTime / Math.min(v.duration,limit)));
      if (v === story) {
        if (stopBeat !== null && v.currentTime >= stopBeat - .12) {
          const t = stopBeat - .12;
          stopBeat = null;
          finished.add(v);
          v.pause();
          v.currentTime = t;
        }
        storyPosition(v.currentTime);
      }
      if (v.currentTime >= limit) { finished.add(v); v.pause(); }
    });
    v.addEventListener('ended', () => finished.add(v));
    previewObserver.observe(v);
  }
  // 首个分段允许手动发出提示词，后两段仍直接使用原片。
  const input = $('.story-input'), send = $('.send-cue');
  let inputPlaying = false, typing, emitTimer;
  function stopInput() {
    inputPlaying = false;
    clearTimeout(emitTimer);
    typing?.cancel();
    send.hidden = input.hidden = true;
    $('.story').classList.remove('composing');
  }
  function sendInput() {
    if (!inputPlaying) return;
    if (document.activeElement === send) beats[0].focus({preventScroll:true});
    stopInput();
    preferred = story; finished.delete(story);
    story.currentTime = 2.68;
    stopBeat = 7;
    syncPreviews();
  }
  function playInput() {
    inputPlaying = true;
    finished.add(story);
    story.currentTime = 2.5;
    stopBeat = null;
    storyPosition(0);
    input.hidden = send.hidden = false;
    $('.story').classList.add('composing');
    const phrase = $('span',input);
    phrase.textContent = 'how would you love me';
    typing = phrase.animate([{width:'0ch'},{width:phrase.textContent.length+'ch'}],
      {duration:1220, easing:'steps('+phrase.textContent.length+', end)',fill:'both'});
    emitTimer = setTimeout(sendInput,1800);
  }
  send.addEventListener('click',sendInput);
  document.addEventListener('portfolio:overlay', () => { syncReel(); syncPreviews(); });
  // 预告版本切换不会改变首页混剪绑定的源链接。
  const qscreen = $('#qing-suan .screen');
  const versions = $$('.versions a');
  function selectVersion(item) {
    if (!item || item.getAttribute('aria-pressed') === 'true') return;
    const v = $('video',qscreen);
    versions.forEach(el => el.setAttribute('aria-pressed',String(el === item)));
    const details = $('#qing-suan a[href^="work/"]');
    if (details) details.setAttribute('href',details.getAttribute('href').split('?')[0] + '?edition=' + encodeURIComponent(item.dataset.version));
    qscreen.href = item.href;
    for (const key of ['play','playTitle','poster']) qscreen.dataset[key] = item.dataset[key];
    $('.screen__play',qscreen).lastChild.textContent = '预览' + $('span',item).textContent;
    v.pause(); finished.delete(v);
    v.poster = item.dataset.poster;
    v.src = item.dataset.excerpt;
    qscreen.style.setProperty('--elapsed','0');
    if (visiblePreviews.has(v) && !reduce) {
      qscreen.animate([{clipPath:'inset(0 85% 0 0)'},{clipPath:'inset(0)'}],{duration:280,easing:easeOut});
      preferred = v;
    }
    syncPreviews();
  }
  versions.forEach((el,i) => {
    el.setAttribute('role','button');
    el.setAttribute('aria-label','切换到' + $('span',el).textContent);
    el.setAttribute('aria-pressed',String(i === 0));
    el.addEventListener('click',e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault(); selectVersion(el);
    });
    el.addEventListener('keydown',e => { if (e.key === ' ') { e.preventDefault(); el.click(); } });
  });
  // 利用底栏同一个入口打开目录，在长页面中快速跳转。
  const picker = $('.pick-list'), pick = $('[data-pick]');
  const narrow = matchMedia('(max-width:820px)');
  const pickLinks = $$('.work .case').map((el,i) => {
    const a = document.createElement('a');
    a.href = '#' + el.id;
    a.style.setProperty('--tint',el.style.getPropertyValue('--c'));
    const num = document.createElement('span');
    num.textContent = pad(i+1);
    a.append(num, $('h3,h4',el).textContent);
    $('nav',picker).append(a);
    return a;
  });
  function pickerState() {
    if (narrow.matches && picker.showModal) {
      pick.setAttribute('aria-haspopup','dialog');
      pick.setAttribute('aria-label','代表作 · 选片目录');
    } else {
      pick.removeAttribute('aria-haspopup');pick.removeAttribute('aria-label');
      if (picker.open) picker.close();
    }
  }
  narrow.addEventListener('change',pickerState);
  pickerState();
  pick.addEventListener('click',e => {
    if (!narrow.matches || !picker.showModal || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    pickLinks.forEach(a => a.toggleAttribute('data-on', $(a.hash).hasAttribute('data-current')));
    picker.showModal();
    if (!reduce) picker.animate([{transform:'translateY(25px)',opacity:0},{transform:'none',opacity:1}],{duration:230,easing:easeOut});
    syncPreviews(); syncReel();
  });
  picker.addEventListener('click',e => {
    if (e.target === picker || e.target.closest('a,[data-dismiss]')) picker.close();
  });
  picker.addEventListener('close',() => { syncPreviews(); syncReel(); });
  $('.story__beats').hidden = false;
  beats.forEach((b,i) => b.addEventListener('click', () => {
    stopInput();
    preferred = story;
    story.preload = 'auto';
    story.pause();
    stopBeat = reduce ? null : (i + 1) * 3.5;
    if (i === 0 && !reduce) { playInput(); return; }
    story.currentTime = i * 3.5 + (reduce ? 1.85 : .02);
    storyPosition(story.currentTime);
    finished.delete(story);
    syncPreviews();
  }));


  /* ---------- 素材箱：悬停拖动预览 ---------- */
  $$('[data-scrub]').forEach(tile => {
    const v = $('video', tile), tcEl = $('.tile__tc', tile), screen = $('.tile__screen', tile);
    tile.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse' || reduce) return;
      if (!v.src) { v.src = v.dataset.src; v.preload = 'auto'; }
    });
    tile.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || reduce) return;
      const r = screen.getBoundingClientRect();
      const p = clamp((e.clientX - r.left) / r.width);
      tile.style.setProperty('--p', (p * 100) + '%');
      if (v.duration) {
        v.currentTime = p * v.duration;
        tile.classList.add('is-scrub');
        tcEl.textContent = `00:0${Math.floor(p * v.duration)}:${pad(Math.floor((p * v.duration % 1) * FPS))}`;
      }
    });
    tile.addEventListener('pointerleave', () => tile.classList.remove('is-scrub'));
  });

  /* ---------- 播放器 ---------- */
  const dlg = $('[data-player]'), pv = $('[data-player-video]');
  const ptitle = $('[data-player-title]'), pwarn = $('[data-player-warn]');
  const modalError = $('[data-modal-error]'), modalFile = $('[data-modal-file]');
  const modalLoading = $('[data-modal-loading]');
  let lastTrigger = null;
  // 用显示中的画面做接片，关闭时读回原位置，兼容浏览期间调整窗口大小。
  function picture(link) {
    return $('.tile__screen',link) || link.closest('.paths__panel')?.querySelector('.screen') || link;
  }
  function freeze(node) {
    const src = $('video',node);
    const frame = src?.readyState >= 2 ? src : $('img',node);
    const c = document.createElement('canvas');
    c.setAttribute('aria-hidden','true');
    c.className = 'splice';
    const context = c.getContext('2d');
    if (frame && context) {
      c.width = Math.min(1440, frame.videoWidth || frame.naturalWidth || 640);
      c.height = Math.round(c.width * (frame.videoHeight || frame.naturalHeight || 360) /
        (frame.videoWidth || frame.naturalWidth || 640));
      context.drawImage(frame,0,0,c.width,c.height);
    } else if (src?.poster) c.style.background = 'center / cover url("' + src.poster + '")';
    return c;
  }
  function delta(a,b) {
    return 'translate(' + (a.left-b.left+(a.width-b.width)/2) + 'px,' +
      (a.top-b.top+(a.height-b.height)/2) + 'px) scale(' + a.width / b.width + ',' + a.height / b.height + ')';
  }
  const stage = $('.player__media'), bar = $('.player__bar');
  let closing = false, flight;
  function cinema(reverse) {
    if (!lastTrigger || reduce || !dlg.open) return false;
    const surface = picture(lastTrigger), a = surface.getBoundingClientRect();
    if (!a.width || a.bottom < 0 || a.top >= innerHeight) return false;
    const start = getComputedStyle(dlg).transform;
    flight?.cancel();
    const b = stage.getBoundingClientRect(), box = dlg.getBoundingClientRect();
    dlg.style.transformOrigin = (b.left-box.left+b.width/2) + 'px ' + (b.top-box.top+b.height/2) + 'px';
    const small = {transform:delta(a,b)};
    const duration = reverse ? 345 : 465;
    const timing = {duration,fill:reverse ? 'forwards' : 'none',easing:reverse ? 'cubic-bezier(.55,0,.25,1)' : easeOut};
    flight = dlg.animate(reverse ? [{transform:start},small] : [small,{transform:'none'}], timing);
    const shot = freeze(surface);
    stage.append(shot);
    // 在画幅展开后再接正片。返程先换回选中的原帧，再让它落回剪辑台。
    const mix = reverse ? [{opacity:0},{opacity:1,offset:.38},{opacity:1}] :
      [{opacity:1},{opacity:1,offset:.64},{opacity:0,offset:.88},{opacity:0}];
    shot.animate(mix, {duration, easing:'linear', fill:'forwards'}).onfinish = () => shot.remove();
    bar.animate({opacity:reverse?[1,0,0]:[0,0,1]}, {...timing,fill:'backwards'});
    return true;
  }
  function leaveCinema() {
    if (closing || !dlg.open) return;
    closing = true;
    pv.pause();
    if (!cinema(true)) { dlg.close(); return; }
    dlg.classList.add('folding');
    flight.onfinish = () => dlg.close();
  }
  if (dlg && dlg.showModal) {
    document.addEventListener('click', e => {
      const t = e.target.closest('a[data-play]');
      if (!t || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      e.preventDefault();
      lastTrigger = t;
      ptitle.textContent = t.dataset.playTitle || '';
      pwarn.hidden = !t.dataset.playWarn;
      pwarn.textContent = t.dataset.playWarn ? '⚠ ' + t.dataset.playWarn : '';
      modalError.hidden = true;
      alt.hidden = true;
      modalLoading.hidden = false;
      modalFile.href = t.href;
      alt.onclick = null;
      const srcVideo = $('video[poster]', t), srcImg = $('img', t);
      const poster = t.dataset.poster || (srcVideo && srcVideo.getAttribute('poster')) || (srcImg && srcImg.getAttribute('src'));
      if (poster) pv.poster = poster;
      else pv.removeAttribute('poster');
      dlg.showModal();
      syncReel();
      syncPreviews();
      cinema(false);
      pv.src = t.href;
      // 带闪烁警示的影片由观众读完提示后主动播放。
      if (!t.dataset.playWarn) pv.play().catch(() => { modalLoading.hidden = true; });
    });
    const alt = $('[data-alt]');
    const alternateSources = new Map();
    function pair(low,high,labelA,labelB) {
      alternateSources.set(low,[high,labelB]);
      alternateSources.set(high,[low,labelA]);
    }
    for (const panel of $$('[data-panel]')) {
      const low = $('.screen',panel), high = $('.paths__source[data-play]',panel);
      if (low && high) pair(low.href, high.href, '1080p','4K');
    }
    const star = $('#hoshi-no-yukue .tile');
    if (star?.dataset.original) pair(star.href,new URL(star.dataset.original,document.baseURI).href,'720p','1080p');
    function showAlternative() {
      const address = new URL(pv.src); address.hash = '';
      const next = alternateSources.get(address.href);
      alt.hidden = !next;
      if (!next) return;
      alt.textContent = '改播 ' + next[1];
      alt.onclick = () => {
        modalFile.href = pv.src = next[0];
        ptitle.textContent = lastTrigger.dataset.playTitle.replace(/ · 4K$/, '') + ' · ' + next[1];
        modalError.hidden = true;
        modalLoading.hidden = false;
        pv.play().catch(() => { modalLoading.hidden = true; });
      };
    }
    $('[data-return]').addEventListener('click',leaveCinema);
    pv.addEventListener('error', () => {
      if (!dlg.open || !pv.hasAttribute('src')) return;
      modalLoading.hidden = true;
      modalError.hidden = false;
      showAlternative();
    });
    pv.addEventListener('waiting', () => {
      if (dlg.open && pv.hasAttribute('src') && modalError.hidden) modalLoading.hidden = false;
    });
    pv.addEventListener('loadedmetadata', () => {
      if (pv.paused && !pwarn.hidden) modalLoading.hidden = true;
    });
    const showVideoReady = () => {
      modalLoading.hidden = true;
      modalError.hidden = true;
    };
    pv.addEventListener('loadeddata', showVideoReady);
    pv.addEventListener('playing', showVideoReady);
    $('[data-player-close]').addEventListener('click', leaveCinema);
    dlg.addEventListener('cancel', e => { e.preventDefault(); leaveCinema(); });
    dlg.addEventListener('click', e => { if (e.target === dlg) leaveCinema(); });
    dlg.addEventListener('close', () => {
      closing = false;
      dlg.classList.remove('folding');
      flight?.cancel();
      $$('.splice', stage).forEach(el => el.remove());
      modalLoading.hidden = true;
      pv.pause();
      pv.removeAttribute('src');
      pv.load();
      if (lastTrigger) lastTrigger.focus({preventScroll:true});
      syncReel();
      syncPreviews();
    });
  }

  // 直接从页面读取联系方式，确保显示、复制和邮件链接内容一致。
  const copyStatus = $('[data-copy-status]');
  $$('[data-copy]').forEach(button => {
    const value = document.getElementById(button.dataset.copy);
    if (!value) return;
    const action = button.textContent;
    let reset;
    button.hidden = false;
    button.addEventListener('click', async () => {
      const label = value.closest('.contact__row').querySelector('.contact__label').textContent;
      clearTimeout(reset);
      copyStatus.textContent = '';
      try {
        const text = value.protocol === 'https:' ? value.href : value.textContent;
        await navigator.clipboard.writeText(text);
        button.textContent = '已复制';
        copyStatus.textContent = label + '已复制';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(value);
        const selected = window.getSelection();
        selected.removeAllRanges();
        selected.addRange(range);
        button.textContent = '手动复制';
        copyStatus.textContent = '已选中' + label + '，请手动复制。';
      }
      button.classList.add('is-copied');
      reset = setTimeout(() => {
        button.textContent = action;
        button.classList.remove('is-copied');
      }, 2200);
    });
  });

  // 定位作品时让监视器中的这一帧落到对应的银幕。远距离跳章不扫过中间所有影片。
  function targetScreen(item) {
    if (item.matches('.tile__meta')) return $('.tile__screen',item.parentElement) || item;
    return $('.paths__panel:not([hidden]) .screen,.screen:not(.paths .screen),.tile__screen',item) || item;
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const item = document.getElementById(a.hash.slice(1));
    if (!item) return;
    const locate = a.hasAttribute('data-locate');
    if (!locate && Math.abs(item.getBoundingClientRect().top) < innerHeight * 1.12) return;
    const from = $('[data-watch]');
    const still = locate && !reduce ? freeze(from) : null;
    const origin = from.getBoundingClientRect();
    e.preventDefault();
    if (location.hash !== a.hash) history.pushState(null,'',a.hash);
    item.scrollIntoView({behavior:'instant',block:'start'});
    if (!item.matches('a[href],button,[tabindex]')) item.tabIndex = -1;
    item.focus({preventScroll:true});
    if (item.matches('.case')) reveal(item);
    if (!still) return;
    const to = targetScreen(item);
    item.classList.add('match-cut','cut-arrival');
    const dest = to.getBoundingClientRect();
    if (!dest.width || dest.top >= innerHeight) { item.classList.remove('match-cut'); return; }
    Object.assign(still.style,{position:'fixed',left:dest.left+'px',top:dest.top+'px',
      width:dest.width+'px',height:dest.height+'px',zIndex:90,objectFit:'cover'});
    document.body.append(still);
    const travel = still.animate([{transform:delta(origin,dest)},{transform:'none'}],{duration:535,easing:easeOut});
    // 目标先占位，等过来的画面靠近终点再交接，避免同屏出现两个播放器。
    const landing = to.animate([{opacity:0},{opacity:0,offset:.71},{opacity:1,offset:.89},{opacity:1}],{duration:535});
    still.animate([{opacity:1},{opacity:1,offset:.81},{opacity:0}],{duration:535});
    const done = () => {
      landing.cancel();
      still.remove();
      item.classList.remove('match-cut');
      removeEventListener('wheel',done);
      removeEventListener('pointerdown',done);
      removeEventListener('keydown',done);
    };
    addEventListener('wheel',done,{passive:true});
    addEventListener('pointerdown',done);
    addEventListener('keydown',done);
    travel.onfinish = travel.oncancel = done;
  });


  /* ---------- 返回定位：记住从哪张卡片进入详情页 ---------- */
  const RETURN_KEY = 'resume:return';
  $$('a[href^="work/"]').forEach((a, i) => {
    if (!a.id) a.id = 'ret-' + a.getAttribute('href').replace(/[^\w]+/g, '-') + '-' + i;
  });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const url = new URL(a.href);
    if (a.target || a.hasAttribute('download') || url.origin !== location.origin ||
        !/\/work\/[^/]+\.html$/.test(url.pathname)) return;
    const card = a.closest('.case,.tile') || a;
    const source = targetScreen(card).getBoundingClientRect();
    const entry = { page:url.pathname, y:scrollY, id:a.id, href:a.getAttribute('href'),
      shot:source.toJSON(), version:a.closest('#qing-suan') && $('.versions [aria-pressed=true]')?.dataset.version, tab:a.closest('[data-panel]')?.dataset.panel, time:Date.now() };
    try {
      history.replaceState({ ...history.state, resumeReturn: entry }, '');
      sessionStorage.setItem(RETURN_KEY, JSON.stringify(entry));
    } catch {}
  });
  addEventListener('pageshow', e => {
    const st = history.state;
    const entry = st && st.resumeReturn;
    const navEntry = performance.getEntriesByType('navigation')[0];
    const back = e.persisted || (navEntry && navEntry.type === 'back_forward');
    if (!entry || !back) return;
    if (entry.version) selectVersion($('.versions [data-version="' + entry.version + '"]'));
    if (entry.tab) document.getElementById('tab-' + entry.tab)?.click();
    const link = document.getElementById(entry.id) ||
      $$('a[href^="work/"]').find(a => a.getAttribute('href') === entry.href && a.offsetWidth);
    scrollTo({ top: entry.y, behavior: 'instant' });
    if (link) {
      link.focus({ preventScroll:true });
      try {
        const backShot = JSON.parse(sessionStorage.getItem('resume:backshot'));
        sessionStorage.removeItem('resume:backshot');
        const surface = targetScreen(link.closest('.case,.tile') || link);
        const rect = surface.getBoundingClientRect();
        if (!reduce && backShot?.page === entry.page && Date.now()-backShot.time<4000 && rect.width && rect.bottom>0 && rect.top<innerHeight)
          surface.animate([{transform:delta(backShot.rect,rect)},{transform:'none'}],{duration:435,easing:easeOut});
      } catch {}
    }
  });

  /* ---------- 经历时间线（剪辑轨道） ---------- */
  const T0 = 2021, T1 = 2027, NOW = 2026.94;
  // 非线性刻度：越近的年份占越宽，近两年的工作才看得清
  const STOPS = [[2021, 0], [2022, .07], [2023, .14], [2024, .25], [2025, .45], [2026, .68], [2027, 1]];
  const X = t => {
    for (let i = 1; i < STOPS.length; i++) {
      const [a, xa] = STOPS[i - 1], [b, xb] = STOPS[i];
      if (t <= b) return xa + (t - a) / (b - a) * (xb - xa);
    }
    return 1;
  };
  const Xinv = px => {
    for (let i = 1; i < STOPS.length; i++) {
      const [a, xa] = STOPS[i - 1], [b, xb] = STOPS[i];
      if (px <= xb) return a + (px - xa) / (xb - xa) * (b - a);
    }
    return T1;
  };
  const tl = $('.timeline'), nle = $('[data-nle]');
  const clips = [];
  if (nle) {
    const ruler = $('[data-ruler]', nle), tracks = $('[data-tracks]', nle);
    const trackLabel = $('[data-track-label]', nle);
    for (let y = T0; y < T1; y++) {
      const s = document.createElement('span');
      s.textContent = y; s.style.left = (X(y) * 100) + '%'; s.style.width = ((X(y + 1) - X(y)) * 100) + '%';
      ruler.append(s);
      const g = document.createElement('i');
      g.className = 'nle__year'; g.style.left = (X(y) * 100) + '%';
      $('.nle__body', nle).append(g);
    }
    const rows = [1, 2, 3, 4].map(() => { const r = document.createElement('div'); r.className = 'nle__row'; tracks.append(r); return r; });
    // 轨道顺序：V3 个人 / V2 项目 / V1 工作 / A1 教育
    const rowOf = { 3: 0, 2: 1, 1: 2, 4: 3 };
    $$('[data-tl-list] li').forEach(li => {
      const c = {
        start: +li.dataset.start, end: +li.dataset.end, rank: { 1: 0, 2: 1, 3: 2, 4: 3 }[li.dataset.track],
        title: $('h3', li).textContent, date: $('time', li).textContent,
        org: $('.org', li).textContent, desc: $('p:not(.org)', li),
        color: li.dataset.c, short: li.dataset.short || ''
      };
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'clip';
      el.style.setProperty('--c', `var(--${li.dataset.c})`);
      el.style.setProperty('--l', (X(c.start) * 100) + '%');
      el.style.setProperty('--w', ((X(c.end) - X(c.start)) * 100) + '%');
      const label = document.createElement('span');
      label.textContent = c.short || c.title.replace(/^电影|^文艺微电影|^实验短片/, '');
      el.append(label);
      el.title = c.title;
      el.setAttribute('aria-pressed', 'false');
      el.setAttribute('aria-label', `${c.title}，${c.date}`);
      el.addEventListener('focus', () => {
        trackLabel.textContent = c.title + ' · ' + c.date;
        trackLabel.hidden = false;
      });
      el.addEventListener('blur', () => { trackLabel.hidden = true; });
      el.addEventListener('click', () => setPinned(c));
      rows[rowOf[li.dataset.track]].append(el);
      c.el = el; clips.push(c);
    });
    // 真正没有片段的轨道给出占位，避免看起来像渲染失败
    rows.forEach(r => {
      if (r.children.length) return;
      const s = document.createElement('span');
      s.className = 'nle__empty'; s.textContent = '— 无 —';
      r.append(s);
    });
  }
  const head = $('[data-head]'), headDate = $('[data-head-date]');
  const insp = $('[data-inspector]');
  const modeEl = $('[data-i-mode]'), unpinBtn = $('[data-unpin]');
  const moreBox = $('[data-i-more]'), chipsBox = $('[data-i-chips]');
  let current = null, pinned = null;
  function paintClip(c) {
    current = c;
    $('[data-i-date]', insp).textContent = c.date;
    $('[data-i-title]', insp).textContent = c.title;
    $('[data-i-org]', insp).textContent = c.org;
    $('[data-i-desc]', insp).replaceChildren(...c.desc.cloneNode(true).childNodes);
    insp.classList.remove('is-swap'); void insp.offsetWidth; insp.classList.add('is-swap');
  }
  function paintChips(c) {
    const others = clips.filter(x => x !== c && x.start <= c.end + .02 && c.start <= x.end + .02);
    moreBox.hidden = !others.length;
    chipsBox.replaceChildren(...others.map(x => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = x.short || x.title;
      b.style.setProperty('--c', `var(--${x.color})`);
      b.addEventListener('click', () => setPinned(x));
      return b;
    }));
  }
  function setPinned(c) {
    pinned = c;
    clips.forEach(x => { x.el.classList.toggle('is-pinned', x === c); x.el.setAttribute('aria-pressed', String(x === c)); });
    if (modeEl) { modeEl.textContent = c ? '已固定 · 手动选择' : '跟随播放头'; modeEl.classList.toggle('is-pinned', !!c); }
    if (unpinBtn) unpinBtn.hidden = !c;
    if (c) { paintClip(c); paintChips(c); }
  }
  if (unpinBtn) unpinBtn.addEventListener('click', () => { setPinned(null); current = null; updateTimeline(); });
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && pinned && !overlayOpen()) { setPinned(null); current = null; updateTimeline(); }
  });
  function updateTimeline() {
    if (!nle || !nle.offsetParent || tl.classList.contains('is-list-open')) return;
    const r = tl.getBoundingClientRect();
    if (r.top > innerHeight || r.bottom < 0) return;
    const p = clamp(-r.top / (r.height - innerHeight) / .94);
    // 进入区块时先落在「现在」，向下滚动即倒带回到 2021：履历按由近及远读
    const t = NOW - p * (NOW - T0 - .3);
    const body = $('.nle__body', nle);
    const x = X(t) * body.clientWidth;
    head.style.setProperty('--x', x + 'px');
    const yr = Math.floor(t), mo = Math.min(12, Math.floor((t - yr) * 12) + 1);
    headDate.textContent = p <= 0 ? '现在' : `${yr}.${pad(mo)}`;
    let pick = null;
    clips.forEach(c => {
      const on = c.start <= t && t <= c.end + .02;
      c.el.classList.toggle('is-past', c.start <= t);
      c.el.classList.toggle('is-active', on);
      // 同时有多段时：工作 > 项目 > 个人创作 > 教育，同轨取最新开始的
      if (on && (!pick || c.rank < pick.rank || (c.rank === pick.rank && c.start > pick.start))) pick = c;
    });
    if (!pick) pick = clips.filter(c => c.start <= t).sort((a, b) => b.end - a.end)[0] || clips[clips.length - 1];
    if (pinned) return; // 手动选择时固定该段说明
    if (pick && pick !== current) { paintClip(pick); paintChips(pick); }
  }
  // 播放头拖动：横向拖动轨道区即可移动播放头
  if (nle) {
    const body = $('.nle__body', nle);
    let dragging = false;
    const scrubTo = clientX => {
      const r = body.getBoundingClientRect();
      const t = Xinv(clamp((clientX - r.left) / r.width));
      const p = clamp((NOW - t) / (NOW - T0 - .3));
      const top = tl.getBoundingClientRect().top + scrollY;
      scrollTo({ top: top + p * (tl.offsetHeight - innerHeight) * .94, behavior: 'instant' });
    };
    body.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0 || e.target.closest('.clip') || tl.classList.contains('is-list-open')) return; // 点片段是选中，不是拖播放头
      if (pinned) { setPinned(null); current = null; }
      dragging = true;
      try { body.setPointerCapture(e.pointerId); } catch {}
      scrubTo(e.clientX); e.preventDefault();
    });
    body.addEventListener('pointermove', e => { if (dragging) scrubTo(e.clientX); });
    const stop = () => { dragging = false; };
    body.addEventListener('pointerup', stop);
    body.addEventListener('pointercancel', stop);
  }

  /* ---------- 桌面端：展开 / 收起完整履历 ---------- */
  const tlToggle = $('[data-tl-toggle]');
  if (tlToggle && tl) {
    let savedY = 0;
    tlToggle.addEventListener('click', () => {
      const open = tl.classList.toggle('is-list-open');
      tlToggle.setAttribute('aria-expanded', String(open));
      tlToggle.textContent = open ? '收起完整履历' : '查看完整履历';
      // 展开后固定区不再吸顶、页面高度骤减：把视口对回时间线顶部；收起时回到原位
      if (open) { savedY = scrollY; scrollTo({ top: tl.getBoundingClientRect().top + scrollY, behavior: 'instant' }); }
      else scrollTo({ top: savedY, behavior: 'instant' });
      sizeMarks(); onScroll();
    });
  }

  /* ---------- RELIC 系列影片 ---------- */
  let hijackShown = false;
  function spliceEdition(previous, panel, key) {
    const surface = $('.screen',panel);
    const takeover = key === 'hijack' && previous.closest('[data-panel]').dataset.panel === 'ad' && !hijackShown;
    if (takeover) {
      hijackShown = true;
      const line = document.createElement('i');
      line.className = 'paths__scan';
      line.dataset.fx = '';
      Object.assign(line.style,{zIndex:5,background:'#92fff1',boxShadow:'0 0 20px #00c8b8'});
      surface.append(line);
      line.animate([{transform:'translateY(0)',opacity:0},{opacity:.9,offset:.28},
        {transform:'translateY('+previous.offsetHeight+'px)',opacity:0}],{duration:590,easing:'ease-in-out'}).onfinish=()=>line.remove();
    }
    const layers = key === 'reconstruction' ? 4 : key === 'hijack' ? 5 : 1;
    for (let i = 0; i < layers; i++) {
      const old = freeze(previous);
      surface.append(old);
      let frames, duration;
      if (key === 'hijack') {
        duration = 270;
        old.style.clipPath = 'inset(' + i*20 + '% 0 ' + (80-i*20) + '% 0)';
        const drift = (i%2 ? -1 : 1) * (3+i);
        frames = [
          {transform:'none',opacity:1},
          {transform:'translateX(' + drift + '%)',filter:'sepia(.45) hue-rotate(310deg)',offset:.25},
          {transform:'translateX(' + (-drift/2) + '%)',filter:'sepia(.55) hue-rotate(130deg)',offset:.5,opacity:.7},
          {transform:'none',opacity:0}
        ];
      } else if (key === 'reconstruction') {
        duration = 345;
        old.style.clipPath = 'inset(' + 25*i + '% 0 ' + (75-25*i) + '% 0)';
        frames = [{transform:'none'},{transform:'translateX('+(i%2 ? 101 : -101)+'%)'}];
      } else if (key === 'ad') {
        duration = 440;
        frames = [{clipPath:'inset(0)'},{clipPath:'inset(0 0 0 100%)'}];
      } else {
        duration = 465;
        frames = [{clipPath:'inset(0)'},{clipPath:'inset(100% 0 0 0)'}];
        const scan = document.createElement('i');
        scan.className = 'paths__scan'; scan.dataset.fx = '';
        scan.style.zIndex = 4;
        surface.append(scan);
        scan.animate([{transform:'translateY(0)',opacity:.9},{transform:'translateY(' + previous.offsetHeight + 'px)',opacity:.4}],{duration,easing:easeOut}).onfinish = () => scan.remove();
      }
      old.animate(frames,{duration,delay:i*43+(takeover?100:0),easing:key==='hijack'?'linear':easeOut,fill:'backwards'}).onfinish = () => old.remove();
    }
  }


  const paths = $('[data-paths]');
  if (paths) {
    const tabs = $$('[role="tab"]', paths);
    const panels = $$('[role="tabpanel"]', paths);
    const show = key => {
      const previous = panels.find(p => !p.hidden), panel = panels.find(p => p.dataset.panel === key);
      if (previous === panel) return;
      $$('.splice,.paths__scan[data-fx]',paths).forEach(el => el.remove());
      if (!reduce && previous && paths.getBoundingClientRect().bottom > 0 && paths.getBoundingClientRect().top < innerHeight)
        spliceEdition($('.screen',previous),panel,key);
      tabs.forEach(t => {
        const selected = t.dataset.path === key;
        t.setAttribute('aria-selected', String(selected));
        t.tabIndex = selected ? 0 : -1;
      });
      panels.forEach(p => { p.hidden = p.dataset.panel !== key; });
      syncPreviews();
      sizeMarks(); onScroll();
    };
    const tablist = $('[role="tablist"]', paths);
    // 窄屏折成两列时，上下方向键按列数移动
    const cols = () => getComputedStyle(tablist).gridTemplateColumns.split(' ').length || 1;
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => show(t.dataset.path));
      t.addEventListener('keydown', e => {
        const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols(), ArrowUp: -cols() }[e.key];
        if (!step) return;
        e.preventDefault();
        const n = tabs[(i + step + tabs.length) % tabs.length];
        n.focus(); show(n.dataset.path);
      });
    });
    tablist.hidden = false;
  }

  /* 代表作段落复用顶栏的空位，当前镜头由视口中线确定。 */
  const cases = $$('.work .case');
  const cueBar = $('.project-cues');
  const cueLabel = $('[data-cue-label]');
  const cueLinks = $$('a', cueBar);
  let currentCase = -1;
  function followCase(inWork) {
    if (!inWork) {
      if (currentCase !== -1) {
        cases[currentCase].removeAttribute('data-current');
        currentCase = -1;
        cueBar.hidden = true;
      }
      return;
    }
    const mid = innerHeight * .45;
    let next = 0;
    for (const [i, item] of cases.entries()) {
      if (item.getBoundingClientRect().top <= mid) next = i;
    }
    if (spot) next = cases.indexOf(spot.closest('.case'));
    if (next < 0) next = 0;
    if (currentCase === next) return;
    cases[currentCase]?.removeAttribute('data-current');
    currentCase = next;
    const item = cases[next];
    item.setAttribute('data-current','');
    cueBar.hidden = false;
    cueBar.style.setProperty('--c', item.style.getPropertyValue('--c'));
    cueLabel.textContent = pad(next + 1) + ' / ' + pad(cases.length) + '　' + $('h3,h4', item).textContent;
    if (!reduce) cueLabel.animate([{ transform: 'translateY(6px)', opacity: .3 },{transform:'none', opacity:1}],{duration:220});
    cueLinks.forEach((link, i) => {
      const target = cases[(next + (i ? 1 : -1) + cases.length) % cases.length];
      link.href = '#' + target.id;
      link.title = (i ? '下一部 · ' : '上一部 · ') + $('h3,h4',target).textContent;
      link.setAttribute('aria-label',link.title);
    });
  }
  $$('details').forEach(el => el.addEventListener('toggle', () => { sizeMarks(); onScroll(); }));
  /* ---------- 肖像：彩色像素显影（低分辨率彩色像素 → 扫描线 → 细化 → 原色高清） ---------- */
  const portrait = $('[data-portrait]');
  if (portrait && !reduce) {
    const img = $('img', portrait), cv = $('.portrait__canvas', portrait);
    if (img && cv) {
      const ctx = cv.getContext('2d');
      const small = document.createElement('canvas');
      const sctx = small.getContext('2d');
      const canFilter = !!ctx && 'filter' in ctx;
      const lerp = (a, b, p) => a + (b - a) * p;
      const ease = p => p * p * (3 - 2 * p);
      let ran = false;
      // 与 object-fit: cover 一致的取景，保证画布与下方原图重合
      const source = () => {
        const ar = portrait.clientWidth / portrait.clientHeight, ir = img.naturalWidth / img.naturalHeight;
        let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
        if (ir > ar) { sw = Math.round(img.naturalHeight * ar); sx = Math.round((img.naturalWidth - sw) / 2); }
        else { sh = Math.round(img.naturalWidth / ar); sy = Math.round((img.naturalHeight - sh) / 2); }
        return [sx, sy, sw, sh];
      };
      // 按块大小重绘：块越大越"像素化"，块为 1 即原色高清
      const block = size => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const b = Math.max(1, Math.round(size * dpr));
        const w = cv.width, h = cv.height;
        const sw = Math.max(1, Math.ceil(w / b)), sh = Math.max(1, Math.ceil(h / b));
        small.width = sw; small.height = sh;
        sctx.imageSmoothingEnabled = true;
        sctx.drawImage(img, ...source(), 0, 0, sw, sh);
        ctx.imageSmoothingEnabled = b === 1;
        // 低分辨率阶段补一点饱和度，像素块才看得出是彩色的
        if (canFilter) ctx.filter = b > 3 ? 'saturate(1.5) contrast(1.15)' : 'none';
        ctx.drawImage(small, 0, 0, sw, sh, 0, 0, sw * b, sh * b);
        if (canFilter) ctx.filter = 'none';
      };
      const run = () => {
        if (ran || !ctx || !sctx) return; ran = true;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        cv.width = Math.max(1, Math.round(portrait.clientWidth * dpr));
        cv.height = Math.max(1, Math.round(portrait.clientHeight * dpr));
        const DUR = 1.7; // 秒：t 按秒累加
        let t = 0, last = 0;
        const frame = now => {
          if (portraitStop) { block(1); portrait.classList.add('is-developed'); return; }
          // 帧间隔放宽到 0.25 秒：低帧率设备上也在约 1.7 秒内走完，切后台回来不会跳变
          const dt = last ? Math.min(0.25, (now - last) / 1000) : 0;
          last = now; t += dt;
          const p = clamp(t / DUR);
          const w = cv.width, h = cv.height;
          // 01 低分辨率彩色像素
          block(lerp(34, 14, ease(clamp(p / 0.42))));
          // 02 扫描线自上而下，扫过之处细化
          const scan = clamp((p - 0.3) / 0.36);
          if (scan > 0) {
            const y = Math.round(scan * h);
            ctx.save();
            ctx.beginPath(); ctx.rect(0, 0, w, y); ctx.clip();
            // 03 细化到原色高清
            block(lerp(9, 1, ease(clamp((p - 0.6) / 0.4))));
            ctx.restore();
            if (scan < 1) {
              const band = 26 * dpr;
              const g = ctx.createLinearGradient(0, y - band, 0, y);
              g.addColorStop(0, 'rgba(236,231,220,0)'); g.addColorStop(1, 'rgba(236,231,220,.3)');
              ctx.fillStyle = g; ctx.fillRect(0, y - band, w, band);
              ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillRect(0, y - dpr, w, 2 * dpr);
            }
          }
          if (p < 1) requestAnimationFrame(frame);
          else { block(1); portrait.classList.add('is-developed'); }
        };
        block(34); // 先画第一帧再显示画布，避免闪出原图
        portrait.classList.add('is-developing');
        requestAnimationFrame(frame);
      };
      const ready = () => { if (img.complete && img.naturalWidth) run(); else img.addEventListener('load', run, { once: true }); };
      new IntersectionObserver(([e], o) => {
        if (!e.isIntersecting) return;
        o.disconnect(); ready();
      }, { threshold: 0.2 }).observe(portrait);
    }
  }

  /* ---------- HUD：时间码 / 章节 / 迷你时间线 ---------- */
  const tcEl = $('[data-tc]'), clipName = $('[data-hud-clip]');
  const sections = $$('[data-clip]');
  const marks = $$('[data-mark]');
  const navLinks = $$('.hud__nav a');
  const scrubHead = $('[data-scrub-head]'), scrubTrack = $('.scrubber__track');
  const endTc = $('[data-tc-end]');
  if (endTc) endTc.textContent = tc(RUNTIME);
  function sizeMarks() {
    const total = document.documentElement.scrollHeight;
    marks.forEach((m, i) => { const s = sections[i]; if (s) m.style.setProperty('--w', (s.offsetHeight / total * 100).toFixed(3)); });
  }
  let activeSection = -1;
  function updateHud() {
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = clamp(scrollY / max);
    if (tcEl) tcEl.textContent = tc(p * RUNTIME);

    let idx = 0;
    sections.forEach((s, i) => { if (s.getBoundingClientRect().top <= innerHeight * .45) idx = i; });
    if (clipName && idx !== activeSection) clipName.textContent = sections[idx].dataset.clip;
    marks.forEach((m, i) => m.classList.toggle('is-on', i === idx));
    const id = sections[idx].id;
    if (scrubHead?.offsetParent && marks[idx]) {
      const s = sections[idx].getBoundingClientRect();
      const end = sections[idx+1]?.getBoundingClientRect().top ?? (s.bottom - innerHeight * .55);
      const progress = clamp((innerHeight * .45 - s.top) / Math.max(1,end - s.top));
      const m = marks[idx];
      scrubHead.style.setProperty('--x', (m.offsetLeft + progress * Math.max(0,m.offsetWidth - 2)) + 'px');
    }
    if (id === 'contact' && idx !== activeSection && !reduce && scrubHead) {
      const end = $('.contact .fin');
      if (end?.offsetWidth && !end.dataset.played) {
        end.dataset.played = '1';
        end.animate([{clipPath:'inset(0 100% 0 0)',opacity:0},{clipPath:'inset(0)',opacity:1}],
          {duration:580,delay:180,fill:'backwards',easing:easeOut});
      }
      scrubHead.animate([{boxShadow:'0 0 0 0 #ff593200'}, {boxShadow:'0 0 0 4px #ff593281'}, {boxShadow:'0 0 0 0 #ff593200'}], {duration:540});
    }
    navLinks.forEach(a => a.classList.toggle('is-on', a.getAttribute('href') === '#' + id));
    followCase(id === 'work');
    // 章节改变时才移动手机底栏，保留手动横滑。
    if (idx === activeSection) return;
    activeSection = idx;
    const on = marks[idx];
    if (on && on.offsetParent && scrubTrack && scrubTrack.scrollWidth > scrubTrack.clientWidth + 4) {
      const target = on.offsetLeft - (scrubTrack.clientWidth - on.offsetWidth) / 2;
      scrubTrack.scrollTo({ left: Math.max(0, target), behavior: reduce ? 'auto' : 'smooth' });
    }
  }

  /* 首屏退场：滚动离开首屏时，混剪收小压暗、文字先离场 */
  const hero = $('.hero');
  function updateHero() {
    $('.scrubber').classList.toggle('shown', hero.getBoundingClientRect().bottom < innerHeight * .72);
    if (hero) hero.style.setProperty('--hero-p', reduce ? 0 : clamp(scrollY / innerHeight).toFixed(3));
  }

  let ticking = false;
  const frame = () => { ticking = false; if (visiblePreviews.size) syncPreviews(); updateHud(); updateTimeline(); updateHero(); };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { sizeMarks(); onScroll(); });
  addEventListener('load', () => { sizeMarks(); onScroll(); });

  /* ---------- 首屏闪白开关（记住选择） ---------- */
  const FLASH_KEY = 'resume:flash';
  const flashBtn = $('[data-flash-toggle]');
  let flashOn = false;
  try { flashOn = localStorage.getItem(FLASH_KEY) === '1'; } catch {}
  const setFlash = on => {
    document.documentElement.classList.toggle('no-flash', !on);
    flashBtn.setAttribute('aria-pressed', String(on));
    $('span', flashBtn).textContent = on ? '闪白：开' : '闪白：关';
  };
  setFlash(flashOn);
  if (flashBtn) flashBtn.addEventListener('click', () => {
    flashOn = !flashOn; setFlash(flashOn);
    try { localStorage.setItem(FLASH_KEY, flashOn ? '1' : '0'); } catch {}
  });

  /* ---------- 运行时切换「减少动态效果」：立即收束进行中的动效 ---------- */
  function applyReduce() {
    syncReel();
    syncPreviews();
    updateHero();
    if (!reduce) return;
    $('.peek').hidden = true;
    $$('[data-scrub]').forEach(el => el.classList.remove('is-scrub'));

    portraitStop = true;
    settleStory();
    if (closing) dlg.close();
    $$('[data-reel-title],[data-reel-role]').forEach(el => el.getAnimations().forEach(a => a.cancel()));
    for (const el of $$('.splice, .paths__scan, .player, .player__bar')) el.getAnimations().forEach(a => a.finish());
  }
  reduceMQ.addEventListener('change', e => { reduce = e.matches; applyReduce(); });

  // 切到后台暂停所有循环动效
  document.addEventListener('visibilitychange', () => {
    document.documentElement.classList.toggle('is-idle', document.hidden);
    syncReel();
    syncPreviews();
  });

  /* ---------- 片尾字幕滚动：课程名跑成一条胶片，只在可视区运行 ---------- */
  const run = $('.ticker__run');
  if (run && !reduce) {
    run.append(...[...run.children].map(c => c.cloneNode(true)));
    run.classList.add('is-marquee');
    new IntersectionObserver(([e]) => run.classList.toggle('is-paused', !e.isIntersecting)).observe(run);
  }

  document.documentElement.classList.add('js');
  sizeMarks(); frame();
  startReel();
  opening();
})();

