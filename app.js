/* Street Empire — site shell. Vanilla JS, no dependencies. */
(function () {
  'use strict';

  var buildLabel = '';
  var GAME_FILES = [
    '/game/js/three.module.min.js',
    '/game/js/main.js',
    '/game/js/Sky.js'
  ];
  var TOTAL_BYTES = 718299; // three 670681 + main 40783 + sky 6835

  var $ = function (id) { return document.getElementById(id); };
  function isTouch() { return (window.matchMedia && matchMedia('(pointer:coarse)').matches) || 'ontouchstart' in window; }
  var settings = loadSettings();
  var frame = null;
  var ready = false;
  var paused = false;
  var prefetchPromise = null;
  var deferredInstall = null;
  var inGame = false;

  /* ── settings ───────────────────────────────────────────── */
  function loadSettings() {
    var d = { quality: 'auto', fps: false, fullscreen: false };
    try {
      var raw = localStorage.getItem('se.settings');
      if (raw) { var p = JSON.parse(raw); for (var k in d) if (k in p) d[k] = p[k]; }
    } catch (e) {}
    return d;
  }
  function saveSettings() {
    try { localStorage.setItem('se.settings', JSON.stringify(settings)); } catch (e) {}
  }

  /* ── screens ────────────────────────────────────────────── */
  function show(id) {
    var screens = document.querySelectorAll('.screen');
    for (var i = 0; i < screens.length; i++) screens[i].classList.remove('is-active');
    $(id).classList.add('is-active');
  }

  /* ── toast ──────────────────────────────────────────────── */
  var toastTimer = null;
  function toast(msg, ms) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, ms || 2600);
  }

  /* ── connection hints ───────────────────────────────────── */
  function connection() {
    var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    return c || null;
  }
  function isSlow() {
    var c = connection();
    if (!c) return false;
    if (c.saveData) return true;
    return c.effectiveType === 'slow-2g' || c.effectiveType === '2g' || c.effectiveType === '3g';
  }

  /* ── download the game with real progress ───────────────── */
  function prefetchGame(onProgress) {
    if (prefetchPromise) return prefetchPromise;
    var loaded = 0;
    var jobs = GAME_FILES.map(function (url) {
      return fetch(url, { cache: 'force-cache' }).then(function (res) {
        if (!res.ok) throw new Error(url + ' ' + res.status);
        if (!res.body || !res.body.getReader) {
          return res.arrayBuffer().then(function (b) { loaded += b.byteLength; onProgress && onProgress(loaded); });
        }
        var reader = res.body.getReader();
        function pump() {
          return reader.read().then(function (r) {
            if (r.done) return;
            loaded += r.value.length;
            onProgress && onProgress(loaded);
            return pump();
          });
        }
        return pump();
      });
    });
    prefetchPromise = Promise.all(jobs).catch(function (err) {
      prefetchPromise = null;
      throw err;
    });
    return prefetchPromise;
  }

  /* ── start the game ─────────────────────────────────────── */
  function startGame() {
    var bar = $('load-bar'), barWrap = $('load-bar-wrap'), pct = $('load-pct'), kb = $('load-kb');
    var step = $('load-step');
    show('screen-loading');
    setBar(0);
    step.textContent = 'Loading the preview…';

    function setBar(p) {
      var v = Math.max(0, Math.min(100, Math.round(p)));
      bar.style.width = v + '%';
      barWrap.setAttribute('aria-valuenow', String(v));
      pct.textContent = String(v);
    }

    var started = performance.now();
    prefetchGame(function (bytes) {
      setBar(Math.min(96, (bytes / TOTAL_BYTES) * 88));
      kb.textContent = String(Math.round(bytes / 1024));
    }).then(function () {
      var elapsed = performance.now() - started;
      var wait = Math.max(0, 320 - elapsed);
      setTimeout(function () {
        setBar(92);
        step.textContent = 'Building the city…';
        mountFrame();
      }, wait);
    }).catch(function () {
      step.textContent = 'Download failed — check your connection';
      setBar(0);
      toast('Could not download the game. Try again.');
      setTimeout(function () { show('screen-intro'); }, 1800);
    });
  }

  function mountFrame() {
    var holder = $('frame-holder');
    holder.innerHTML = '';
    frame = document.createElement('iframe');
    frame.title = 'Street Empire game';
    frame.setAttribute('allow', 'fullscreen; autoplay; gamepad; accelerometer; gyroscope');
    frame.setAttribute('allowfullscreen', '');
    frame.src = '/game/index.html?auto=1' + (useLow() ? '&low=1' : '');
    holder.appendChild(frame);

    var tries = 0;
    var poll = setInterval(function () {
      tries++;
      var doc = null;
      try { doc = frame.contentDocument; } catch (e) {}
      var info = doc && doc.getElementById('info');
      var loading = doc && doc.getElementById('load');
      if ((info && /FPS/i.test(info.textContent)) || (doc && doc.body && !loading && doc.querySelector('canvas'))) {
        clearInterval(poll);
        onGameReady();
      } else if (tries > 240) {
        clearInterval(poll);
        $('load-step').textContent = 'This browser could not start the game';
        toast('The game did not start. Try reloading.');
      }
    }, 100);

    frame.addEventListener('load', function () { styleFrame(); }, { once: true });
  }

  function onGameReady() {
    ready = true;
    inGame = true;
    styleFrame();
    var bar = $('load-bar');
    bar.style.width = '100%';
    $('load-pct').textContent = '100';
    $('load-step').textContent = 'Ready';
    setTimeout(function () {
      show('screen-play');
      applyFullscreen(settings.fullscreen);
      if (window.screen && screen.orientation && screen.orientation.lock && isTouch()) {
        try { screen.orientation.lock('landscape').catch(function () {}); } catch (e) {}
      }
      if (isTouch() && window.innerHeight > window.innerWidth) toast('Turn your phone sideways', 3200);
    }, 220);
  }

  function useLow() {
    if (settings.quality === 'low') return true;
    if (settings.quality === 'high') return false;
    return false; // the game auto-detects low-end phones itself
  }

  /* ── theme the embedded game (presentation only) ─────────── */
  function styleFrame() {
    var doc = null;
    try { doc = frame && frame.contentDocument; } catch (e) {}
    if (!doc || !doc.head || doc.getElementById('se-theme')) return;
    var css = [
      ':root{color-scheme:dark}',
      'body{background:#08090c}',
      '#load{background:radial-gradient(90% 60% at 50% 0%,#151a22 0%,#08090c 70%)!important;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}',
      '#load h1{letter-spacing:.16em;font-weight:800;font-size:clamp(22px,4.6vw,34px)!important}',
      '#load p{color:#a7a8ad}',
      '#bar{background:rgba(255,255,255,.09)!important;height:5px!important;border-radius:99px}',
      '#bar i{background:linear-gradient(90deg,#ff3d2e,#ffc247)!important}',
      '#start{background:linear-gradient(180deg,#ff4a38,#e12a1c)!important;border:1px solid rgba(255,255,255,.22)!important;border-radius:14px!important;font-weight:800!important;letter-spacing:.06em;text-transform:uppercase;padding:14px 40px!important;box-shadow:0 12px 34px -10px rgba(255,61,46,.75)!important}',
      '.btn{background:rgba(8,10,14,.42)!important;border:1.5px solid rgba(255,255,255,.34)!important;' +
        'backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);font-weight:800!important;' +
        'letter-spacing:.05em;text-shadow:0 1px 3px rgba(0,0,0,.7);' +
        'box-shadow:0 6px 18px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.14)}',
      '.btn.on{background:rgba(229,57,53,.72)!important;border-color:rgba(255,255,255,.6)!important}',
      '#stickBase{background:rgba(255,255,255,.08)!important;border:2px solid rgba(255,255,255,.32)!important;box-shadow:inset 0 0 30px rgba(0,0,0,.35)}',
      '#stickKnob{background:rgba(255,255,255,.42)!important;border:2px solid rgba(255,255,255,.75)!important;box-shadow:0 4px 14px rgba(0,0,0,.45)}',
      '#hint{background:rgba(8,10,14,.62)!important;border:1px solid rgba(255,255,255,.16);backdrop-filter:blur(6px);' +
        'border-radius:99px!important;padding:7px 16px!important;font-weight:600;letter-spacing:.02em}',
      '#info{display:none}',
      '#info.se-show{display:block!important;font-family:ui-monospace,monospace;background:rgba(8,10,14,.5);padding:4px 8px;border-radius:8px}',
      '#speed{font-variant-numeric:tabular-nums;text-shadow:0 2px 10px rgba(0,0,0,.8)}'
    ].join('\n');
    var style = doc.createElement('style');
    style.id = 'se-theme';
    style.textContent = css;
    doc.head.appendChild(style);
    applyFps();
  }

  function applyFps() {
    var doc = null;
    try { doc = frame && frame.contentDocument; } catch (e) {}
    var info = doc && doc.getElementById('info');
    if (info) info.classList.toggle('se-show', !!settings.fps);
  }

  /* ── fullscreen ─────────────────────────────────────────── */
  function fullscreenSupported() {
    return !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  }
  function applyFullscreen(on) {
    if (!fullscreenSupported()) return;
    var el = document.documentElement;
    var isOn = !!(document.fullscreenElement || document.webkitFullscreenElement);
    try {
      if (on && !isOn) {
        var p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen();
        if (p && p.catch) p.catch(function () {});
      } else if (!on && isOn) {
        var q = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen();
        if (q && q.catch) q.catch(function () {});
      }
    } catch (e) {}
  }
  document.addEventListener('fullscreenchange', function () {
    var on = !!document.fullscreenElement;
    if ($('opt-full').checked !== on) $('opt-full').checked = on;
    settings.fullscreen = on;
    saveSettings();
  });

  /* ── sheets ─────────────────────────────────────────────── */
  function openSheet(id) {
    var wrap = $('sheet-wrap');
    var sheets = wrap.querySelectorAll('.sheet');
    for (var i = 0; i < sheets.length; i++) sheets[i].hidden = sheets[i].id !== id;
    wrap.hidden = false;
    if (id === 'sheet-menu' && inGame) setPaused(true);
  }
  function closeSheets() {
    $('sheet-wrap').hidden = true;
    var sheets = document.querySelectorAll('.sheet');
    for (var i = 0; i < sheets.length; i++) sheets[i].hidden = true;
    if (paused) setPaused(false);
  }
  function setPaused(on) {
    paused = on;
    var holder = $('frame-holder');
    holder.style.display = on ? 'none' : '';
  }

  /* ── wire up ────────────────────────────────────────────── */
  function syncSettingsUi() {
    var seg = $('seg-quality').querySelectorAll('button');
    for (var i = 0; i < seg.length; i++) {
      seg[i].setAttribute('aria-pressed', seg[i].getAttribute('data-q') === settings.quality ? 'true' : 'false');
    }
    $('opt-fps').checked = !!settings.fps;
    $('opt-full').checked = !!(document.fullscreenElement || settings.fullscreen);
    $('q-hint').textContent = settings.quality === 'low'
      ? 'Fewer effects, best on older phones'
      : settings.quality === 'high'
        ? 'Shadows and full detail'
        : 'Balanced for your phone';
    if (!fullscreenSupported()) {
      $('opt-full').disabled = true;
      $('opt-full').closest('.row').style.opacity = '.45';
    }
    $('settings-version').textContent = 'Street Empire · web edition' + (buildLabel ? ' · ' + buildLabel : '');
  }

  var apk = $('btn-apk');
  if (apk) {
    var m = apk.getAttribute('href').match(/street-empire-([0-9.]+)-/);
    var ver = m ? 'v' + m[1] + ' · ' : '';
    $('apk-sub').textContent = 'Android APK · ' + ver + '152 MB';
  }

  $('btn-play').addEventListener('click', function () {
    if (isTouch() && window.innerHeight > window.innerWidth) toast('Turn your phone sideways for the full view', 2600);
    startGame();
  });
  $('btn-cancel-load').addEventListener('click', function () {
    prefetchPromise = null;
    show('screen-intro');
  });
  $('btn-how').addEventListener('click', function () { openSheet('sheet-how'); });
  var btnSettings = $('btn-settings');
  if (btnSettings) btnSettings.addEventListener('click', function () { syncSettingsUi(); openSheet('sheet-settings'); });
  $('btn-settings-top').addEventListener('click', function () { syncSettingsUi(); openSheet('sheet-settings'); });
  $('btn-controls').addEventListener('click', function () { openSheet('sheet-how'); });
  $('sheet-backdrop').addEventListener('click', closeSheets);
  var closers = document.querySelectorAll('[data-close]');
  for (var c = 0; c < closers.length; c++) closers[c].addEventListener('click', closeSheets);

  $('btn-menu').addEventListener('click', function () { openSheet('sheet-menu'); });
  $('btn-resume').addEventListener('click', closeSheets);
  $('btn-menu-settings').addEventListener('click', function () { syncSettingsUi(); openSheet('sheet-settings'); });
  $('btn-menu-restart').addEventListener('click', restart);
  $('btn-restart').addEventListener('click', restart);
  $('btn-exit').addEventListener('click', function () {
    closeSheets();
    inGame = false;
    ready = false;
    setPaused(false);
    $('frame-holder').innerHTML = '';
    frame = null;
    show('screen-intro');
    if (document.fullscreenElement) applyFullscreen(false);
  });

  function restart() {
    closeSheets();
    if (!frame) { startGame(); return; }
    show('screen-loading');
    $('load-step').textContent = 'Rebuilding the city…';
    $('load-bar').style.width = '100%';
    $('load-pct').textContent = '100';
    var holder = $('frame-holder');
    holder.innerHTML = '';
    frame = null;
    ready = false;
    setTimeout(mountFrame, 150);
    toast('City restarted');
  }

  $('seg-quality').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-q]');
    if (!b) return;
    var q = b.getAttribute('data-q');
    if (q === settings.quality) return;
    settings.quality = q;
    saveSettings();
    syncSettingsUi();
    if (inGame) {
      restart();
      toast(q === 'low' ? 'Smooth mode' : q === 'high' ? 'High graphics' : 'Auto graphics');
    }
  });

  $('opt-fps').addEventListener('change', function () {
    settings.fps = this.checked;
    saveSettings();
    applyFps();
  });

  $('opt-full').addEventListener('change', function () {
    settings.fullscreen = this.checked;
    saveSettings();
    applyFullscreen(this.checked);
  });

  /* install prompt */
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredInstall = e;
    $('btn-install').disabled = false;
  });
  var btnShare = $('btn-share');
  if (btnShare) btnShare.addEventListener('click', function () {
    var url = location.origin + '/';
    var data = { title: 'Street Empire', text: 'Open world city game, free. Android download and a browser preview.', url: url };
    if (navigator.share) {
      navigator.share(data).catch(function () {});
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { toast('Link copied'); }, function () { toast('Copy failed'); });
    } else {
      toast(url);
    }
  });

  $('btn-install').addEventListener('click', function () {
    if (!deferredInstall) { toast('Use your browser menu → Add to home screen'); return; }
    deferredInstall.prompt();
    deferredInstall = null;
    this.disabled = true;
  });

  /* build identity, read from the game files themselves so it cannot drift */
  function loadBuildInfo() {
    fetch('/game/js/main.js', { cache: 'force-cache' }).then(function (r) {
      var lastMod = r.headers.get('last-modified');
      return r.text().then(function (text) {
        var m = text.match(/Street Empire\s*·\s*([^·`\n]+?)\s*·/);
        var label = m ? m[1].trim() : '';
        var h = 0;
        for (var i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
        var build = h.toString(36).toUpperCase().slice(0, 5);
        var dateStr = '';
        if (lastMod) {
          var d = new Date(lastMod);
          if (!isNaN(d)) dateStr = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
        }
        buildLabel = label;
        var bits = [];
        if (label) bits.push(label);
        if (dateStr) bits.push('updated ' + dateStr);
        if (!bits.length) return;
        var el = $('whatsnew');
        el.textContent = '';
        var dot = document.createElement('span'); dot.className = 'wn-dot';
        el.appendChild(dot);
        el.appendChild(document.createTextNode("What's new · " + bits.join(' · ') + ' · build ' + build));
        el.hidden = false;
        syncSettingsUi();
      });
    }).catch(function () {});
  }

  /* prefetch quietly when the network can take it */
  function idlePrefetch() {
    if (isSlow()) return;
    var run = function () { prefetchGame(null).catch(function () {}); };
    if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 3000 });
    else setTimeout(run, 2200);
  }

  /* meta line reflects the real build */
  $('intro-meta').textContent = 'Web edition · nothing to install';

  loadBuildInfo();

  if (document.readyState !== 'loading') idlePrefetch();
  else document.addEventListener('DOMContentLoaded', idlePrefetch);

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }
})();
