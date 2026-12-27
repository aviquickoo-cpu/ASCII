(() => {
  const YT_VIDEO_ID = "EsipM7y36bk";

  const CHARSETS = {
    detailed: "$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\\|()1{}[]?-_+~<>i!lI;:,\"^`'. ",
    classic: "@%#*+=-:. ",
    binary: "10101100 ",
    iloveyou: "i love you "
  };

  const QUOTES = [
    "In a room full of art, I'd still stare at your eyes.",
    "Some eyes hold an entire universe inside them.",
    "Even in monochrome, your gaze is my favorite color.",
    "Every character on screen, yet all I see is you."
  ];

  const PALETTE_ACCENTS = {
    amber: "245, 185, 113",
    rose: "235, 108, 138",
    truecolor: "245, 185, 113",
    emerald: "94, 234, 160",
    mono: "225, 225, 230"
  };

  const PALETTES = {
    amber: (lum) => {
      const r = Math.min(255, Math.round(lum * 1.15 + 18));
      const g = Math.min(255, Math.round(lum * 0.78 + 8));
      const b = Math.min(255, Math.round(lum * 0.36));
      return `rgb(${r},${g},${b})`;
    },
    rose: (lum) => {
      const r = Math.min(255, Math.round(lum * 1.18 + 20));
      const g = Math.min(255, Math.round(lum * 0.42 + 6));
      const b = Math.min(255, Math.round(lum * 0.56 + 10));
      return `rgb(${r},${g},${b})`;
    },
    emerald: (lum) => {
      const r = Math.min(255, Math.round(lum * 0.25));
      const g = Math.min(255, Math.round(lum * 1.12 + 16));
      const b = Math.min(255, Math.round(lum * 0.65));
      return `rgb(${r},${g},${b})`;
    },
    mono: (lum) => {
      const v = Math.min(255, Math.round(lum * 1.05 + 10));
      return `rgb(${v},${v},${v})`;
    }
  };

  const canvas = document.getElementById("asciiCanvas");
  const ctx = canvas.getContext("2d");
  const particleCanvas = document.getElementById("particleCanvas");
  const pCtx = particleCanvas.getContext("2d");
  const offscreen = document.createElement("canvas");
  const offCtx = offscreen.getContext("2d", { willReadFrequently: true });

  const introOverlay = document.getElementById("introOverlay");
  const enterBtn = document.getElementById("enterBtn");
  const enterMutedBtn = document.getElementById("enterMutedBtn");
  const asciiFrame = document.getElementById("asciiFrame");

  const focusToggle = document.getElementById("focusToggle");
  const paletteSelect = document.getElementById("paletteSelect");
  const charsetSelect = document.getElementById("charsetSelect");
  const densityRange = document.getElementById("densityRange");
  const contrastRange = document.getElementById("contrastRange");
  const glowRange = document.getElementById("glowRange");
  const densityVal = document.getElementById("densityVal");
  const contrastVal = document.getElementById("contrastVal");
  const glowVal = document.getElementById("glowVal");
  const fileInput = document.getElementById("fileInput");
  const copyAsciiBtn = document.getElementById("copyAsciiBtn");
  const savePngBtn = document.getElementById("savePngBtn");
  const nextQuoteBtn = document.getElementById("nextQuoteBtn");
  const replayRevealBtn = document.getElementById("replayRevealBtn");
  const toggleUiBtn = document.getElementById("toggleUiBtn");
  const toggleUiLabel = document.getElementById("toggleUiLabel");
  const controlDock = document.getElementById("controlDock");
  const musicPill = document.getElementById("musicPill");
  const typewriterText = document.getElementById("typewriterText");

  const playPauseBtn = document.getElementById("playPauseBtn");
  const eqBars = document.getElementById("eqBars");
  const trackLabel = document.getElementById("trackLabel");
  const volumeRange = document.getElementById("volumeRange");
  const mp3Input = document.getElementById("mp3Input");
  const localAudio = document.getElementById("localAudio");

  const state = {
    focus: "eyes",
    palette: "amber",
    charset: "detailed",
    cols: 140,
    contrast: 1.3,
    glow: 12,
    customSrc: null,
    grid: [],
    rows: 0,
    cellW: 8,
    cellH: 13,
    mouse: { x: -9999, y: -9999, active: false },
    quoteIndex: 0,
    revealStart: performance.now(),
    revealDuration: 1800,
    audioMode: "youtube", // "youtube" | "mp3"
    isPlaying: false,
    ytPlayer: null,
    ytReady: false,
    pendingPlay: false,
    analyser: null,
    freqData: null,
    audioCtx: null
  };

  // --- Floating Stardust / Ember Particles ---
  const particles = Array.from({ length: 48 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.8 + Math.random() * 2.1,
    vx: (Math.random() - 0.5) * 0.00018,
    vy: -0.00012 - Math.random() * 0.00028,
    alpha: 0.15 + Math.random() * 0.55,
    phase: Math.random() * Math.PI * 2
  }));

  function resizeParticles() {
    particleCanvas.width = window.innerWidth;
    particleCanvas.height = window.innerHeight;
  }

  function renderParticles(t, energy) {
    const w = particleCanvas.width;
    const h = particleCanvas.height;
    pCtx.clearRect(0, 0, w, h);
    const rgb = PALETTE_ACCENTS[state.palette] || "245, 185, 113";
    const speedBoost = 1 + energy * 1.4;

    for (const p of particles) {
      p.x += p.vx * speedBoost;
      p.y += p.vy * speedBoost;
      if (p.y < -0.02) {
        p.y = 1.02;
        p.x = Math.random();
      }
      if (p.x < -0.02) p.x = 1.02;
      if (p.x > 1.02) p.x = -0.02;

      const twinkle = 0.65 + 0.35 * Math.sin(t * 1.5 + p.phase);
      const a = p.alpha * twinkle * (0.75 + energy * 0.5);
      pCtx.beginPath();
      pCtx.arc(p.x * w, p.y * h, p.r * (1 + energy * 0.3), 0, Math.PI * 2);
      pCtx.fillStyle = `rgba(${rgb}, ${a.toFixed(3)})`;
      pCtx.fill();
    }
  }

  // --- YouTube IFrame API & Local MP3 Audio ---
  function loadYouTubeAPI() {
    if (window.YT && window.YT.Player) {
      initYTPlayer();
      return;
    }
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
  }

  window.onYouTubeIframeAPIReady = () => {
    initYTPlayer();
  };

  function initYTPlayer() {
    if (state.ytPlayer) return;
    state.ytPlayer = new window.YT.Player("ytPlayer", {
      height: "1",
      width: "1",
      videoId: YT_VIDEO_ID,
      playerVars: {
        autoplay: 0,
        controls: 0,
        loop: 1,
        playlist: YT_VIDEO_ID,
        playsinline: 1
      },
      events: {
        onReady: () => {
          state.ytReady = true;
          state.ytPlayer.setVolume(Number(volumeRange.value));
          if (state.pendingPlay && state.audioMode === "youtube") {
            state.ytPlayer.playVideo();
            state.pendingPlay = false;
          }
        },
        onStateChange: (e) => {
          if (state.audioMode !== "youtube") return;
          const playing = e.data === window.YT.PlayerState.PLAYING;
          setPlayingUI(playing);
        }
      }
    });
  }

  function setPlayingUI(playing) {
    state.isPlaying = playing;
    playPauseBtn.textContent = playing ? "❚❚" : "▶";
    eqBars.classList.toggle("playing", playing);
  }

  function startMusic() {
    if (state.audioMode === "mp3") {
      if (state.audioCtx && state.audioCtx.state === "suspended") {
        state.audioCtx.resume();
      }
      localAudio.play().then(() => setPlayingUI(true)).catch(() => {});
    } else {
      if (state.ytReady && state.ytPlayer) {
        state.ytPlayer.setVolume(Number(volumeRange.value));
        state.ytPlayer.playVideo();
        setPlayingUI(true);
      } else {
        state.pendingPlay = true;
        setPlayingUI(true);
      }
    }
  }

  function pauseMusic() {
    if (state.audioMode === "mp3") {
      localAudio.pause();
      setPlayingUI(false);
    } else if (state.ytReady && state.ytPlayer) {
      state.ytPlayer.pauseVideo();
      setPlayingUI(false);
    } else {
      state.pendingPlay = false;
      setPlayingUI(false);
    }
  }

  function toggleMusic() {
    if (state.isPlaying) pauseMusic();
    else startMusic();
  }

  function setupLocalAnalyser() {
    if (state.analyser) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const audioCtx = new AudioCtx();
    const src = audioCtx.createMediaElementSource(localAudio);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 64;
    src.connect(analyser);
    analyser.connect(audioCtx.destination);
    state.audioCtx = audioCtx;
    state.analyser = analyser;
    state.freqData = new Uint8Array(analyser.frequencyBinCount);
  }

  function getAudioEnergy(t) {
    if (!state.isPlaying) return 0;
    if (state.audioMode === "mp3" && state.analyser && state.freqData) {
      state.analyser.getByteFrequencyData(state.freqData);
      let sum = 0;
      for (let i = 0; i < 8; i++) sum += state.freqData[i];
      return Math.min(1, sum / (8 * 210));
    }
    // Gentle simulated heartbeat rhythm for YouTube iframe mode
    return 0.18 + 0.15 * Math.sin(t * 2.4) * Math.sin(t * 1.2);
  }

  // --- Image Loading & ASCII Grid ---
  const img = new Image();

  function triggerReveal() {
    state.revealStart = performance.now();
  }

  function loadImage(src) {
    img.onload = () => {
      buildGrid();
      triggerReveal();
    };
    img.src = src;
  }

  function getActiveSrc() {
    if (state.customSrc) return state.customSrc;
    if (window.ASCII_EYE_ASSETS) {
      return state.focus === "eyes"
        ? window.ASCII_EYE_ASSETS.eyes
        : window.ASCII_EYE_ASSETS.portrait;
    }
    return state.focus === "eyes"
      ? "eyes-crop.png"
      : "Screenshot 2026-11-01 125219.png";
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function buildGrid() {
    if (!img.naturalWidth || !img.naturalHeight) return;

    const cols = state.cols;
    const aspect = img.naturalHeight / img.naturalWidth;
    const rows = Math.max(12, Math.round(cols * aspect * 0.56));
    state.rows = rows;

    offscreen.width = cols;
    offscreen.height = rows;
    offCtx.drawImage(img, 0, 0, cols, rows);

    const { data } = offCtx.getImageData(0, 0, cols, rows);
    const chars = CHARSETS[state.charset];
    const grid = [];

    for (let y = 0; y < rows; y++) {
      const row = [];
      for (let x = 0; x < cols; x++) {
        const idx = (y * cols + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];

        let lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        lum = clamp((lum - 128) * state.contrast + 128, 0, 255);

        const norm = lum / 255;
        let ch;
        if (state.charset === "iloveyou") {
          ch = lum < 22 ? " " : chars[(x + y * 3) % chars.length];
        } else {
          const charIdx = Math.min(
            chars.length - 1,
            Math.floor((1 - norm) * (chars.length - 1))
          );
          ch = chars[charIdx];
        }

        row.push({
          ch,
          r,
          g,
          b,
          lum,
          phase: (x * 0.37 + y * 0.61) % (Math.PI * 2),
          revealOrder: (x / cols) * 0.65 + (y / rows) * 0.35
        });
      }
      grid.push(row);
    }

    state.grid = grid;
    resizeCanvas();
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const maxW = Math.min(window.innerWidth * 0.9, 1060);
    const cellW = clamp(maxW / state.cols, 4.2, 11);
    const cellH = cellW * 1.68;

    state.cellW = cellW;
    state.cellH = cellH;

    const width = Math.ceil(state.cols * cellW);
    const height = Math.ceil(state.rows * cellH);

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function render(now) {
    const t = now * 0.0018;
    const energy = getAudioEnergy(t);
    renderParticles(t, energy);

    const width = state.cols * state.cellW;
    const height = state.rows * state.cellH;
    const revealProgress = clamp(
      (now - state.revealStart) / state.revealDuration,
      0,
      1
    );

    ctx.fillStyle = "#060609";
    ctx.fillRect(0, 0, width, height);

    if (state.grid.length > 0) {
      const fontSize = Math.max(7, Math.round(state.cellH * 0.92));
      ctx.font = `600 ${fontSize}px "JetBrains Mono", Consolas, monospace`;
      ctx.textBaseline = "top";

      const colorFn = PALETTES[state.palette];
      const rgbAccent = PALETTE_ACCENTS[state.palette] || "245, 185, 113";
      asciiFrame.style.boxShadow = `0 24px 80px rgba(0,0,0,0.8), 0 0 ${Math.round(55 + energy * 45)}px rgba(${rgbAccent}, ${(0.06 + energy * 0.12).toFixed(3)})`;

      for (let y = 0; y < state.rows; y++) {
        const row = state.grid[y];
        const py = y * state.cellH;

        for (let x = 0; x < state.cols; x++) {
          const cell = row[x];
          if (revealProgress < cell.revealOrder) continue;
          if (cell.ch === " " && !state.mouse.active) continue;

          const px = x * state.cellW;
          const shimmer = Math.sin(t + cell.phase) * 9 + energy * 16;
          let lum = clamp(cell.lum + shimmer, 12, 255);

          let boost = 0;
          if (state.mouse.active) {
            const dx = px - state.mouse.x;
            const dy = py - state.mouse.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 100) {
              boost = (1 - dist / 100) * 70;
              lum = clamp(lum + boost, 0, 255);
            }
          }

          if (state.palette === "truecolor") {
            const factor = (lum / Math.max(1, cell.lum)) * (1 + boost / 220);
            const r = clamp(Math.round(cell.r * factor), 0, 255);
            const g = clamp(Math.round(cell.g * factor), 0, 255);
            const b = clamp(Math.round(cell.b * factor), 0, 255);
            ctx.fillStyle = `rgb(${r},${g},${b})`;
          } else {
            ctx.fillStyle = colorFn(lum);
          }

          const dynamicGlow = state.glow + energy * 6;
          if (dynamicGlow > 0 && lum > 150) {
            ctx.shadowColor = ctx.fillStyle;
            ctx.shadowBlur = dynamicGlow * 0.72;
          } else {
            ctx.shadowBlur = 0;
          }

          ctx.fillText(cell.ch, px, py);
        }
      }
      ctx.shadowBlur = 0;
    }

    requestAnimationFrame(render);
  }

  // --- Typewriter Quote ---
  let typeTimer = null;
  function playQuote(index) {
    if (typeTimer) clearTimeout(typeTimer);
    const quote = QUOTES[index % QUOTES.length];
    typewriterText.textContent = "";
    let i = 0;
    function step() {
      if (i <= quote.length) {
        typewriterText.textContent = quote.slice(0, i);
        i++;
        typeTimer = setTimeout(step, 36);
      }
    }
    step();
  }

  // --- Intro Dismiss ---
  function dismissIntro(withSound) {
    introOverlay.classList.add("dismissed");
    triggerReveal();
    playQuote(state.quoteIndex);
    if (withSound) startMusic();
  }

  enterBtn.addEventListener("click", () => dismissIntro(true));
  enterMutedBtn.addEventListener("click", () => dismissIntro(false));

  // --- Controls ---
  playPauseBtn.addEventListener("click", toggleMusic);

  volumeRange.addEventListener("input", (e) => {
    const v = Number(e.target.value);
    localAudio.volume = v / 100;
    if (state.ytReady && state.ytPlayer) {
      state.ytPlayer.setVolume(v);
    }
  });

  mp3Input.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (state.ytReady && state.ytPlayer) state.ytPlayer.pauseVideo();
    state.audioMode = "mp3";
    trackLabel.textContent = file.name.replace(/\.[^/.]+$/, "");
    localAudio.src = URL.createObjectURL(file);
    localAudio.volume = Number(volumeRange.value) / 100;
    setupLocalAnalyser();
    startMusic();
  });

  focusToggle.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-focus]");
    if (!btn) return;
    state.customSrc = null;
    state.focus = btn.dataset.focus;
    focusToggle.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    loadImage(getActiveSrc());
  });

  paletteSelect.addEventListener("change", (e) => {
    state.palette = e.target.value;
    const rgb = PALETTE_ACCENTS[state.palette] || "245, 185, 113";
    document.documentElement.style.setProperty("--accent", `rgb(${rgb})`);
  });

  charsetSelect.addEventListener("change", (e) => {
    state.charset = e.target.value;
    buildGrid();
  });

  densityRange.addEventListener("input", (e) => {
    state.cols = Number(e.target.value);
    densityVal.textContent = state.cols;
    buildGrid();
  });

  contrastRange.addEventListener("input", (e) => {
    state.contrast = Number(e.target.value);
    contrastVal.textContent = state.contrast.toFixed(2);
    buildGrid();
  });

  glowRange.addEventListener("input", (e) => {
    state.glow = Number(e.target.value);
    glowVal.textContent = state.glow;
  });

  fileInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      state.customSrc = reader.result;
      loadImage(state.customSrc);
    };
    reader.readAsDataURL(file);
  });

  replayRevealBtn.addEventListener("click", () => {
    triggerReveal();
    playQuote(state.quoteIndex);
  });

  nextQuoteBtn.addEventListener("click", () => {
    state.quoteIndex = (state.quoteIndex + 1) % QUOTES.length;
    playQuote(state.quoteIndex);
  });

  copyAsciiBtn.addEventListener("click", async () => {
    const text = state.grid.map((row) => row.map((c) => c.ch).join("")).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      copyAsciiBtn.textContent = "Copied!";
      setTimeout(() => (copyAsciiBtn.textContent = "Copy ASCII"), 1500);
    } catch {
      copyAsciiBtn.textContent = "Copy failed";
      setTimeout(() => (copyAsciiBtn.textContent = "Copy ASCII"), 1500);
    }
  });

  savePngBtn.addEventListener("click", () => {
    const link = document.createElement("a");
    link.download = `ascii-eye-${state.focus}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  });

  function toggleControls() {
    const hidden = controlDock.classList.toggle("hidden");
    musicPill.classList.toggle("hidden", hidden);
    toggleUiLabel.textContent = hidden ? "Show UI" : "Controls";
  }

  toggleUiBtn.addEventListener("click", toggleControls);
  window.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() === "h") toggleControls();
    if (e.key.toLowerCase() === "m") toggleMusic();
  });

  canvas.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = e.clientX - rect.left;
    state.mouse.y = e.clientY - rect.top;
    state.mouse.active = true;
  });

  canvas.addEventListener("mouseleave", () => {
    state.mouse.active = false;
  });

  window.addEventListener("resize", () => {
    resizeParticles();
    resizeCanvas();
  });

  // Initialize
  resizeParticles();
  loadYouTubeAPI();
  loadImage(getActiveSrc());
  requestAnimationFrame(render);
})();
