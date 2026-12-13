// 两路画面在导出时上下拼合，共用一帧。离线播放只需一个解码器。
(() => {
  'use strict';
  if (!window.HTMLDialogElement?.prototype.showModal) return;
  const folder = document.currentScript.src;
  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  const pairs = {
    opening: {src:'assets/duo-opening.mp4', length:3, a:'15 秒贴片', b:'终极预告', title:'同一秒，两种开场', note:'同样三秒，先点题，还是先给人物？'},
    dialogue: {src:'assets/duo-dialogue.mp4', length:5, a:'产品广告篇', b:'劫持版', title:'亲人对话', note:'同一场对话里，劫持版多出一条青色的消息。拖动分界线，查看它如何打断广告。'},
    write: {src:'assets/duo-write.mp4', length:2.7, a:'产品广告篇', b:'劫持版', title:'印迹写入', note:'看左下角的青色消息。向右拖动，回到原版的写入画面。'},
    vault: {src:'assets/duo-vault.mp4', length:4.5, a:'内部档案篇', b:'重构版', title:'神舆', note:'内部档案用文字解释空间，重构版让标题和镜头一起向深处推进。'}
  };
  const room = document.createElement('dialog');
  room.className = 'duo';
  room.setAttribute('aria-labelledby','duo-title');
  room.innerHTML = `
    <header><h2 id="duo-title"></h2><button type="button" data-exit>关闭 <span>×</span></button></header>
    <div class="duo-scenes" role="group" aria-label="比较场景">
      <button data-scene="dialogue">亲人对话</button><button data-scene="write">印迹写入</button><button data-scene="vault">神舆</button>
    </div>
    <video muted playsinline preload="none" hidden></video>
    <div class="duo-body">
      <figure><figcaption><span>A</span><b></b><em></em></figcaption><canvas width="1280" height="720"></canvas></figure>
      <figure><figcaption><span>B</span><b></b><em></em></figcaption><canvas width="1280" height="720"></canvas></figure>
      <div class="divider"><i aria-hidden="true"></i><input type="range" min="0" max="100" aria-label="左右画面分界线"></div>
    </div>
    <div class="duo-controls">
      <button type="button" data-run></button>
      <input aria-label="同步预览进度" type="range" step="any" min="0" value="0">
      <output></output>
    </div>
    <div class="duo-caption"><p class="duo-note"></p><small>进度条上用 ← → 逐帧查看</small></div>
    <p class="duo-error" role="alert" hidden>对比片段未能加载，请关闭后从项目中观看各版本。</p>`;
  document.body.append(room);
  const $ = s => room.querySelector(s);
  const video=$('video'), toggle=$('[data-run]'), rail=$('.duo-controls input'), line=$('.divider input');
  const views = [...room.querySelectorAll('canvas')].map(c=>c.getContext('2d'));
  const labels = room.querySelectorAll('figcaption b');
  const scenes = [...room.querySelectorAll('[data-scene]')];
  const notify = () => document.dispatchEvent(new Event('portfolio:overlay'));
  let pair, raf, last = -1, resume = false;
  const annotations = [...room.querySelectorAll('figcaption em')];
  const fps = 30;
  let reveal = 0, introduced = false;
  function stopDemo() {
    cancelAnimationFrame(reveal);
    reveal = 0;
  }
  function demonstrate() {
    if (introduced || pair !== pairs.write || reduce.matches || !room.open) return;
    introduced = true;
    const start = performance.now();
    function sweep(now) {
      const p = Math.max(0, Math.min(1, (now - start - 180) / 690));
      line.value = Math.round(3 + 47 * (1-p)**3);
      balance();
      if (p<1) reveal=requestAnimationFrame(sweep);
    }
    reveal=requestAnimationFrame(sweep);
  }
  function sync() {
    const time = Math.min(pair.length,video.currentTime);
    room.classList.toggle('at-decision',pair===pairs.opening && time>=pair.length-.001);
    toggle.textContent = !video.paused ? '暂停' : time >= pair.length-.001 ? '重播' : '同步播放';
    rail.value = time;
    rail.style.setProperty('--progress',time/pair.length*100+'%');
    $('output').textContent = time.toFixed(2)+' / '+pair.length.toFixed(2)+' s';
  }
  function draw() {
    if (!room.open || video.readyState < 2 || video.seeking) return;
    const frame = Math.floor(video.currentTime * fps + 1e-5);
    if (frame !== last || video.paused) {
      const w=video.videoWidth,h=video.videoHeight/2;
      views.forEach((ctx,i)=>ctx.drawImage(video,0,i*h,w,h,0,0,1280,720));
      last = frame;
    }
    sync();
  }
  function loop() {
    cancelAnimationFrame(raf);
    draw();
    if (!video.paused && room.open) raf=requestAnimationFrame(loop);
  }
  function play() {
    if (video.currentTime >= pair.length-.001) video.currentTime = 0;
    video.play().catch(e => { if (e.name !== 'AbortError') sync(); });
  }
  function balance() {
    room.style.setProperty('--cut', line.value+'%');
    line.setAttribute('aria-valuetext',pair.a+' '+line.value+'%，'+pair.b+' '+(100-line.value)+'%');
  }
  function load(id) {
    stopDemo();
    room.classList.remove('at-decision');
    const dual = id === 'opening';
    annotations[0].textContent = dual ? '字卡点题' : '';
    annotations[1].textContent = dual ? '人物留悬念' : '';
    pair = pairs[id]; last=-1; resume=false;
    video.pause();
    room.classList.toggle('split',!dual);
    room.style.setProperty('--accent',dual?'#ffba54':'#ff7156');
    $('#duo-title').textContent = dual ? pair.title : 'RELIC  /  版本对比';
    $('.duo-scenes').hidden = $('.divider').hidden = dual;
    scenes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.scene===id)));
    labels[0].textContent=pair.a; labels[1].textContent=pair.b;
    views.forEach((ctx,i)=>{
      ctx.clearRect(0,0,1280,720);
      ctx.canvas.setAttribute('aria-label',labels[i].textContent+' · '+pair.title);
    });
    $('.duo-note').textContent=pair.note;
    $('.duo-error').hidden=true;
    line.value = id === 'write' && (introduced || reduce.matches) ? 3 : id === 'dialogue' ? 37 : 50; balance();
    rail.max=pair.length;
    video.src = new URL(pair.src,folder).href;
    video.preload='auto';
    video.load();
    sync();
    if (!reduce.matches) play();
  }
  video.addEventListener('loadedmetadata',()=>{
    if (reduce.matches && video.paused) video.currentTime=pair.length;
  });
  video.addEventListener('playing',loop);
  video.addEventListener('playing',demonstrate);
  for (const event of ['loadeddata','seeked','ended','pause']) video.addEventListener(event,draw);
  video.addEventListener('error',()=>{ if (room.open && video.hasAttribute('src')) $('.duo-error').hidden=false; });
  toggle.addEventListener('click',()=>video.paused ? play() : video.pause());
  function takeControl() {
    if (pair === pairs.write) introduced = true;
    stopDemo();
  }
  line.addEventListener('pointerdown',takeControl);
  line.addEventListener('input',()=>{takeControl();balance()});
  room.addEventListener('keydown',e=>{
    if (e.altKey || e.ctrlKey || e.metaKey || e.target === line) return;
    if (e.code === 'Space' && !e.target.closest('button')) {
      e.preventDefault();
      if (!e.repeat) toggle.click();
      return;
    }
    const dir = {ArrowLeft:-1,ArrowRight:1}[e.key];
    if (!dir || video.readyState < 1) return;
    e.preventDefault();
    video.pause();
    const frame = Math.round(video.currentTime * fps) + dir * (e.shiftKey ? 15 : 1);
    video.currentTime = Math.max(0,Math.min(pair.length,frame/fps));
    sync();
  });
  rail.addEventListener('pointerdown',()=>{resume=!video.paused;video.pause()});
  rail.addEventListener('input',()=>{video.currentTime=+rail.value;sync()});
  const release=()=>{ if (resume && +rail.value<pair.length-.001) play(); resume=false; };
  rail.addEventListener('pointerup',release);
  rail.addEventListener('pointercancel',release);
  scenes.forEach(btn=>btn.onclick=()=>load(btn.dataset.scene));
  $('[data-exit]').onclick=()=>room.close();
  room.addEventListener('click', e=>{
    const r=room.getBoundingClientRect();
    if (e.target===room && (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)) room.close();
  });
  room.addEventListener('close',()=>{
    if (room.open) return;
    cancelAnimationFrame(raf);
    stopDemo();
    video.pause();video.removeAttribute('src');video.load();
    notify();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden) video.pause()});
  reduce.addEventListener('change',()=>{ if(reduce.matches) { video.pause(); if (reveal) { stopDemo(); line.value=3; balance(); } } });
  document.querySelectorAll('[data-duo]').forEach(btn=>{
    btn.hidden=false;
    btn.addEventListener('click',()=>{
      document.querySelector('[data-film]')?.pause();
      room.showModal();
      const tab = document.querySelector('#relic [role="tab"][aria-selected=true]')?.dataset.path;
      const byTab = {reconstruction:'vault',file:'vault',ad:'write',hijack:'dialogue'};
      notify();load(btn.closest('#relic') ? byTab[tab] || btn.dataset.duo : btn.dataset.duo);
      if (!reduce.matches) room.animate([{transform:'translateY(14px) scale(.98)',opacity:0},{transform:'none',opacity:1}],{duration:280,easing:'cubic-bezier(.16,1,.3,1)'});
    });
  });
})();
