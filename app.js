/* ─────────────────────────────────────────────────────────────────
   Dev.fm — Developer Playlist
   The audio comes from a hidden YouTube iframe. Everything visible
   is our own chrome — terminal aesthetic, glowing accents.
   ───────────────────────────────────────────────────────────────── */

'use strict';

const $ = (id) => document.getElementById(id);

const el = {
  player:      $('player'),
  cover:       $('cover'),
  title:       $('title'),
  artist:      $('artist'),
  seek:        $('seek'),
  seekFill:    $('seekFill'),
  seekKnob:    $('seekKnob'),
  tCur:        $('tCur'),
  tDur:        $('tDur'),
  play:        $('play'),
  prev:        $('prev'),
  next:        $('next'),
  shuffle:     $('shuffle'),
  listBtn:     $('listBtn'),
  list:        $('list'),
  listItems:   $('listItems'),
  listCount:   $('listCount'),
  clock:       $('clock'),
  bumperText:  $('bumperText'),
  bumperNext:  $('bumperNext'),
  terminalCmd: $('terminalCmd'),
  terminalOutput: $('terminalOutput'),
  logo:        $('logo'),
  canvas:      $('particles'),
};

const state = {
  tracks:   [],
  order:    [],
  pos:      0,
  shuffle:  true,
  ready:    false,
  playing:  false,
  started:  false,
  scrubbing: false,
};

let yt = null;

/* ── Helpers ─────────────────────────────────────────────────────── */

const fmt = (s) => {
  if (!Number.isFinite(s) || s < 0) s = 0;
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildOrder() {
  const seq = Array.from({ length: state.tracks.length }, (_, i) => i);
  return state.shuffle ? shuffle(seq) : seq;
}

const currentTrack = () => state.tracks[state.order[state.pos]];

/* ── Background color extraction ─────────────────────────────────── */

let bgLayers = [];
let bgIndex = 0;

function applyAlbumColorBg(track) {
  // Use the track cover to tint the background
  if (!track || !track.cover) return;

  // Update layers with the cover image
  const layer = bgLayers[bgIndex % bgLayers.length];
  if (layer) {
    layer.style.backgroundImage = `url('${track.cover}')`;
    layer.classList.add('is-active');
    bgLayers.forEach((l, i) => {
      l.classList.toggle('is-active', i === bgIndex % bgLayers.length);
    });
  }
  bgIndex++;
}

function initBgLayers() {
  bgLayers = [...document.querySelectorAll('.bg__layer')];
}

/* ── Rendering ───────────────────────────────────────────────────── */

let swapTimer = null;

function renderTrack() {
  const t = currentTrack();
  if (!t) return;

  if (el.title.dataset.rendered) {
    el.player.classList.add('is-swapping');
    clearTimeout(swapTimer);
    swapTimer = setTimeout(() => el.player.classList.remove('is-swapping'), 40);
  }
  el.title.dataset.rendered = '1';

  el.title.textContent = t.title;
  el.artist.textContent = t.artist || t.rawTitle || '';
  el.cover.src = t.cover || '';
  el.cover.alt = `${t.title} artwork`;
  el.cover.classList.toggle('is-letterboxed', (t.cover || '').includes('ytimg.com'));

  if (state.started) document.title = `${t.title} — Dev.fm`;

  // Update terminal display
  updateTerminal(t);

  // Apply background tint
  applyAlbumColorBg(t);

  [...el.listItems.children].forEach((li, i) =>
    li.classList.toggle('is-current', i === state.pos)
  );
  const active = el.listItems.children[state.pos];
  if (active && el.list.classList.contains('is-open')) {
    active.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

const TERMINAL_CMDS = [
  'npm start',
  'git push origin main',
  'npm run build',
  'docker-compose up',
  'yarn dev',
  'code .',
  'node server.js',
  'npm test',
  'git commit -m "feat"',
  'cargo build',
  'python manage.py runserver',
  'rails server',
  'go run main.go',
  'webpack --watch',
  'npm run dev',
];

const TERMINAL_OUTPUTS = [
  '✓ ready to ship',
  '✓ build successful',
  '▶ server running',
  '✓ all tests pass',
  '◉ watching files...',
  '✓ deployed',
  '◈ compiling...',
  '✓ linting clean',
  '▷ hot reload',
  '✓ bundle complete',
];

function updateTerminal(track) {
  const cmd = TERMINAL_CMDS[Math.floor(Math.random() * TERMINAL_CMDS.length)];
  const out = TERMINAL_OUTPUTS[Math.floor(Math.random() * TERMINAL_OUTPUTS.length)];
  if (el.terminalCmd) el.terminalCmd.textContent = cmd;
  if (el.terminalOutput) el.terminalOutput.textContent = out;
}

function renderList() {
  el.listItems.innerHTML = '';
  state.order.forEach((trackIdx, i) => {
    const t = state.tracks[trackIdx];
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';

    const title = document.createElement('span');
    title.className = 't-title';
    title.textContent = t.title;

    const artist = document.createElement('span');
    artist.className = 't-artist';
    artist.textContent = t.artist || '';

    btn.append(title, artist);
    btn.addEventListener('click', () => go(i));
    li.append(btn);
    el.listItems.append(li);
  });

  if (el.listCount) {
    el.listCount.textContent = `${state.tracks.length} tracks`;
  }
}

/* ── Playback ─────────────────────────────────────────────────────── */

function go(newPos) {
  const n = state.order.length;
  state.pos = ((newPos % n) + n) % n;
  renderTrack();
  if (!yt) return;
  state.started = true;
  yt.loadVideoById(currentTrack().id);
}

function toggle() {
  if (!yt || !state.ready) return;
  if (state.playing) {
    yt.pauseVideo();
  } else {
    state.started = true;
    yt.playVideo();
  }
}

function renderPlaying(on) {
  state.playing = on;
  el.player.classList.toggle('is-playing', on);
  el.play.setAttribute('aria-label', on ? 'Pause' : 'Play');
}

/* ── Progress loop ────────────────────────────────────────────────── */

const poll = { at: 0, time: 0, duration: 0 };
let lastSecond = -1;
let lastDuration = -1;

function samplePlayer() {
  if (!yt || typeof yt.getCurrentTime !== 'function') return;
  poll.time = yt.getCurrentTime() || 0;
  poll.duration = yt.getDuration() || 0;
  poll.at = performance.now();
}

function paintProgress() {
  requestAnimationFrame(paintProgress);
  if (!yt || state.scrubbing || !poll.duration) return;

  const drift = state.playing ? (performance.now() - poll.at) / 1000 : 0;
  const cur = Math.min(poll.duration, poll.time + drift);
  const frac = Math.min(1, Math.max(0, cur / poll.duration));

  el.seekFill.style.transform = `scaleX(${frac})`;
  el.seekKnob.style.transform = `translate(-50%, -50%) translateX(${
    frac * el.seek.clientWidth
  }px)`;

  const second = Math.floor(cur);
  if (second !== lastSecond) {
    lastSecond = second;
    el.tCur.textContent = fmt(cur);
    el.seek.setAttribute('aria-valuenow', String(Math.round(frac * 100)));
  }
  if (poll.duration !== lastDuration) {
    lastDuration = poll.duration;
    el.tDur.textContent = fmt(poll.duration);
  }
}

/* ── Seeking ──────────────────────────────────────────────────────── */

function fractionFromEvent(e) {
  const r = el.seek.getBoundingClientRect();
  return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
}

function previewSeek(frac) {
  el.seekFill.style.transform = `scaleX(${frac})`;
  el.seekKnob.style.transform = `translate(-50%, -50%) translateX(${
    frac * el.seek.clientWidth
  }px)`;
  if (yt && typeof yt.getDuration === 'function') {
    el.tCur.textContent = fmt((yt.getDuration() || 0) * frac);
  }
}

el.seek.addEventListener('pointerdown', (e) => {
  if (!yt) return;
  state.scrubbing = true;
  el.seek.setPointerCapture(e.pointerId);
  previewSeek(fractionFromEvent(e));
});

el.seek.addEventListener('pointermove', (e) => {
  if (state.scrubbing) previewSeek(fractionFromEvent(e));
});

el.seek.addEventListener('pointerup', (e) => {
  if (!state.scrubbing) return;
  state.scrubbing = false;
  el.seek.releasePointerCapture(e.pointerId);
  const dur = yt?.getDuration?.() || 0;
  if (dur) yt.seekTo(dur * fractionFromEvent(e), true);
  samplePlayer();
});

el.seek.addEventListener('keydown', (e) => {
  const step = e.key === 'ArrowRight' ? 5 : e.key === 'ArrowLeft' ? -5 : 0;
  if (!step || !yt) return;
  e.preventDefault();
  yt.seekTo(Math.max(0, (yt.getCurrentTime() || 0) + step), true);
});

/* ── Controls ─────────────────────────────────────────────────────── */

el.play.addEventListener('click', toggle);

el.prev.addEventListener('click', () => {
  if (yt && (yt.getCurrentTime() || 0) > 3) yt.seekTo(0, true);
  else go(state.pos - 1);
});

el.next.addEventListener('click', () => go(state.pos + 1));

el.shuffle.addEventListener('click', () => {
  const keep = currentTrack();
  state.shuffle = !state.shuffle;
  el.shuffle.classList.toggle('is-on', state.shuffle);
  el.shuffle.setAttribute('aria-pressed', String(state.shuffle));

  state.order = buildOrder();
  state.pos = Math.max(0, state.order.indexOf(state.tracks.indexOf(keep)));
  renderList();
  renderTrack();
});

el.listBtn.addEventListener('click', () => {
  const open = !el.list.classList.contains('is-open');
  el.list.classList.toggle('is-open', open);
  el.listBtn.classList.toggle('is-on', open);
  el.listBtn.setAttribute('aria-expanded', String(open));
  if (open) {
    el.listItems.children[state.pos]?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
});

// Close playlist when clicking outside
document.addEventListener('click', (e) => {
  if (
    el.list.classList.contains('is-open') &&
    !el.list.contains(e.target) &&
    e.target !== el.listBtn &&
    !el.listBtn.contains(e.target)
  ) {
    el.list.classList.remove('is-open');
    el.listBtn.classList.remove('is-on');
    el.listBtn.setAttribute('aria-expanded', 'false');
  }
});

document.addEventListener('keydown', (e) => {
  if (e.target.matches('input, textarea, [contenteditable]')) return;
  if (e.key === ' ' || e.key === 'k') {
    e.preventDefault();
    toggle();
  } else if (e.key === 'n' || (e.key === 'ArrowRight' && e.target !== el.seek)) {
    go(state.pos + 1);
  } else if (e.key === 'p' || (e.key === 'ArrowLeft' && e.target !== el.seek)) {
    go(state.pos - 1);
  }
});

/* ── Bumper/dev quotes ────────────────────────────────────────────── */

const DEV_QUOTES = [
  '// TODO: ship something great',
  '/* works on my machine */',
  '// it\'s not a bug, it\'s a feature',
  '// if in doubt, comment it out',
  '// always code as if the next dev is a serial killer',
  '/* TODO: fix before prod */',
  '// 99 bugs in the code, take one down, patch it around — 127 bugs in the code',
  '// clean code is its own documentation',
  '/* this took 6 hours, do not touch */',
  '// why is this working? I\'m scared to ask',
  '// commit early, commit often',
  '/* the cloud is just someone else\'s computer */',
  '// i have no idea why this works',
  '// move fast, break things, fix things',
  '/* any fool can write code a computer can understand */',
  '// make it work, make it right, make it fast',
  '/* simplicity is the soul of efficiency */',
  '// deleted 500 lines, app still works. progress.',
  '/* wrote the test after the code. no regrets. */',
  '// you ain\'t gonna need it (YAGNI)',
  '/* shipping > perfection */',
  '// stay in the zone 🎧',
  '/* music + coffee + code = ❤️ */',
  '// deep work requires deep focus',
  '/* flow state activated */',
  '// debugging: removing the needles from the haystack',
  '/* code is read more than it is written */',
  '// first solve the problem, then write the code',
  '/* it\'s dangerous to go alone — take music */',
  '// the best debugger is a rubber duck',
  '/* don\'t repeat yourself (DRY) */',
  '// one more feature and then I sleep',
  '/* future me will understand this */',
  '// shipping in 3... 2... 1...',
  '/* caffeine.exe is not responding */',
  '// undefined is not a function',
  '/* error: cannot read properties of undefined */',
  '// git blame: it was me. it was always me.',
  '/* in case of fire: git commit, git push, leave building */',
  '// documentation? the code IS the documentation',
];

let bumperOrder = [];
let bumperPos = 0;
let bumperTimer = null;

function shuffleQuotes() {
  bumperOrder = shuffle(DEV_QUOTES.map((_, i) => i));
}

function nextBumper() {
  bumperPos++;
  if (bumperPos >= bumperOrder.length) {
    const last = bumperOrder[bumperOrder.length - 1];
    shuffleQuotes();
    if (bumperOrder[0] === last && bumperOrder.length > 1) {
      [bumperOrder[0], bumperOrder[1]] = [bumperOrder[1], bumperOrder[0]];
    }
    bumperPos = 0;
  }

  el.bumperText.classList.add('is-swapping');
  setTimeout(() => {
    el.bumperText.textContent = DEV_QUOTES[bumperOrder[bumperPos]];
    el.bumperText.classList.remove('is-swapping');
  }, 250);

  clearInterval(bumperTimer);
  bumperTimer = setInterval(nextBumper, 10000);
}

shuffleQuotes();
el.bumperText.textContent = DEV_QUOTES[bumperOrder[0]];
bumperTimer = setInterval(nextBumper, 10000);
el.bumperNext.addEventListener('click', nextBumper);

/* ── Clock ────────────────────────────────────────────────────────── */

function tickClock() {
  el.clock.textContent = new Date()
    .toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
}
tickClock();
setInterval(tickClock, 15000);

/* ── Particle system ─────────────────────────────────────────────── */

(function initParticles() {
  const canvas = el.canvas;
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  let particles = [];
  const PARTICLE_COUNT = 55;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  class Particle {
    constructor() { this.reset(true); }

    reset(randomY = false) {
      this.x = Math.random() * canvas.width;
      this.y = randomY ? Math.random() * canvas.height : canvas.height + 10;
      this.vy = -(Math.random() * 0.4 + 0.1);
      this.vx = (Math.random() - 0.5) * 0.15;
      this.radius = Math.random() * 1.5 + 0.3;
      this.alpha = Math.random() * 0.5 + 0.1;
      this.life = Math.random() * 0.003 + 0.001;
      this.maxAlpha = this.alpha;
      this.age = 0;
    }

    update() {
      this.x += this.vx;
      this.y += this.vy;
      this.age += this.life;

      if (this.age < 0.3) {
        this.alpha = this.maxAlpha * (this.age / 0.3);
      } else if (this.age > 0.7) {
        this.alpha = this.maxAlpha * ((1 - this.age) / 0.3);
      }

      if (this.y < -10 || this.age >= 1) this.reset();
    }

    draw() {
      ctx.save();
      ctx.globalAlpha = Math.max(0, this.alpha);
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#00f5a0';
      ctx.fill();
      ctx.restore();
    }
  }

  function initParticleList() {
    particles = Array.from({ length: PARTICLE_COUNT }, () => new Particle());
  }

  function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => { p.update(); p.draw(); });
    requestAnimationFrame(animate);
  }

  resize();
  window.addEventListener('resize', () => { resize(); initParticleList(); });
  initParticleList();
  animate();
})();

/* ── YouTube iframe API ───────────────────────────────────────────── */

function preferAudio() {
  try { yt?.setPlaybackQuality?.('tiny'); } catch { /* noop */ }
}

window.onYouTubeIframeAPIReady = () => {
  yt = new YT.Player('yt-player', {
    height: '1',
    width: '1',
    videoId: currentTrack()?.id || '',
    playerVars: {
      playsinline: 1,
      controls: 0,
      disablekb: 1,
      modestbranding: 1,
      rel: 0,
    },
    events: {
      onReady: () => {
        state.ready = true;
        el.play.disabled = false;
        preferAudio();
      },
      onStateChange: (e) => {
        const S = YT.PlayerState;
        if (e.data === S.PLAYING) {
          renderPlaying(true);
          preferAudio();
        } else if (e.data === S.PAUSED || e.data === S.BUFFERING) {
          renderPlaying(e.data === S.BUFFERING && state.playing);
        } else if (e.data === S.ENDED) {
          go(state.pos + 1);
        }
      },
      onError: () => {
        if (state.started) go(state.pos + 1);
      },
    },
  });

  setInterval(samplePlayer, 250);
  requestAnimationFrame(paintProgress);
};

/* ── Init ─────────────────────────────────────────────────────────── */

(async function init() {
  initBgLayers();

  try {
    const res = await fetch('tracks.json');
    state.tracks = await res.json();
  } catch {
    el.title.textContent = 'Could not load tracks.json';
    el.artist.textContent = 'Check your server';
    return;
  }

  if (!state.tracks.length) {
    el.title.textContent = 'No tracks';
    el.artist.textContent = 'Add tracks to tracks.json';
    return;
  }

  state.order = buildOrder();
  renderList();
  renderTrack();

  // Load YouTube IFrame API
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  document.head.append(s);
})();
