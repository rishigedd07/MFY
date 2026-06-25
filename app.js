/**
 * ==========================================================================
 * MADE FOR YOU - CONFIGURATION & CONSTANTS
 * ==========================================================================
 */
const CONFIG = {
  HER_NAME: "Charitha",
  BIRTHDAY_PASSWORD: "30062005",
  NICKNAME: "Madam Garu",
  MUSIC_FILE_PATH: "vidssave.com The Metro Proposal 256kbps.webm", // Place your bg music / audio file path here
  // Fallback video path for special screening:
  VIDEO_FILE_PATH: "vidssave.com The Metro Proposal 256kbps.webm"
};

/**
 * ==========================================================================
 * GLOBAL APP STATE
 * ==========================================================================
 */
const state = {
  currentScene: 1,
  audioPlaying: false,
  audioElement: null,
  mouse: { x: 0, y: 0, targetX: 0, targetY: 0 },
  canvasParticles: null,
  atmosphereLevel: 1, // 1 to 4: controls density of stars/lanterns
  skylineActive: false,
  
  // Scene progress flags
  viewedCards: new Set(),
  realizationsCount: 0,
  viewedHotspots: new Set(),
  openedCapsulesCount: 0,
  viewedVersions: new Set(),
  noButtonAttempts: 0,
  enteredPasscode: "",
  candlesBlown: false
};

/**
 * ==========================================================================
 * SOUND ENGINE — Procedural Web Audio API (no external files needed)
 * ==========================================================================
 */
const SoundEngine = {
  ctx: null,

  // Lazily create AudioContext on first user gesture
  _init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },

  // ── White-noise buffer helper ──────────────────────────────────────────
  _noise(duration, filterFreq = 2000, filterQ = 1, volume = 0.3) {
    const ctx = this._init();
    const rate = ctx.sampleRate;
    const len  = Math.ceil(rate * duration);
    const buf  = ctx.createBuffer(1, len, rate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      // Exponential decay envelope baked into buffer
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    }
    const src    = ctx.createBufferSource();
    src.buffer   = buf;
    const filter = ctx.createBiquadFilter();
    filter.type  = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = filterQ;
    const gain   = ctx.createGain();
    gain.gain.value = volume;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    return src;
  },

  // ── Oscillator helper ─────────────────────────────────────────────────
  _osc(type, freqStart, freqEnd, duration, volume = 0.15, startTime = 0) {
    const ctx  = this._init();
    const now  = ctx.currentTime + startTime;
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  },

  // ── PUBLIC SOUNDS ──────────────────────────────────────────────────────

  // Soft click for nav / generic buttons
  playClick() {
    this._osc('sine', 900, 450, 0.09, 0.12);
  },

  // Enter / start button — warmer, fuller click
  playEnter() {
    this._osc('sine', 600, 300, 0.14, 0.18);
    setTimeout(() => this._osc('sine', 900, 600, 0.1, 0.1), 60);
  },

  // Yes button — ascending happy chime arpeggio
  playYes() {
    [523, 659, 784, 1047].forEach((freq, i) => {
      setTimeout(() => this._osc('sine', freq, freq, 0.45, 0.18), i * 80);
    });
  },

  // No button click — descending comic blip (runs away sound)
  playNo() {
    this._osc('sawtooth', 480, 160, 0.22, 0.09);
  },

  // No button final vanish — sad trombone descend
  playNoVanish() {
    [340, 270, 210, 165].forEach((freq, i) => {
      setTimeout(() => this._osc('sawtooth', freq, freq * 0.85, 0.35, 0.12), i * 130);
    });
  },

  // Spark crackle — short burst of shaped noise
  playSpark(intensity = 1) {
    this._noise(0.18, 1500 + Math.random() * 3500, 0.6, 0.28 * intensity);
    // Tiny high ping on top
    this._osc('sine', 2800 + Math.random() * 1200, 800, 0.1, 0.08 * intensity);
  },

  // Big firework — multiple overlapping crackles
  playFirework() {
    const count = 4 + Math.floor(Math.random() * 4);
    for (let i = 0; i < count; i++) {
      setTimeout(() => this.playSpark(0.45 + Math.random() * 0.6), i * 28);
    }
  },

  // Candle blow — soft whoosh
  playCandleBlow() {
    const ctx  = this._init();
    const rate = ctx.sampleRate;
    const len  = Math.ceil(rate * 0.35);
    const buf  = ctx.createBuffer(1, len, rate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.2);
    }
    const src    = ctx.createBufferSource();
    src.buffer   = buf;
    const filter = ctx.createBiquadFilter();
    filter.type  = 'lowpass';
    filter.frequency.setValueAtTime(800, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.35);
    const gain   = ctx.createGain();
    gain.gain.value = 0.35;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  },

  // Scene transition — airy rising swoosh
  playTransition() {
    this._osc('sine', 180, 520, 0.32, 0.07);
  },

  // Keypad press — short mechanical tick
  playKeypad() {
    this._osc('square', 1100, 700, 0.055, 0.055);
  },

  // Keypad unlock success
  playUnlock() {
    [523, 659, 784, 1047, 1568].forEach((f, i) =>
      setTimeout(() => this._osc('sine', f, f, 0.4, 0.14), i * 90)
    );
  },

  // Gallery card open — soft bubbly pop
  playPop() {
    this._osc('sine', 280, 90, 0.14, 0.2);
  },

  // Ending Happy Birthday chime
  playEndingChime() {
    // Happy Birthday melody (first 6 notes)
    [523, 523, 587, 523, 698, 659].forEach((f, i) =>
      setTimeout(() => this._osc('sine', f, f, 0.55, 0.15), i * 320)
    );
  }
};

/**
 * ==========================================================================
 * PARTICLE ENGINE (Stars, Lanterns, Sparks, Text-Constellations)
 * ==========================================================================
 */
class ParticleEngine {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext("2d");
    this.stars = [];
    this.lanterns = [];
    this.sparks = [];
    this.constellationParticles = [];
    
    this.width = 0;
    this.height = 0;
    this.resize();
    
    window.addEventListener("resize", () => this.resize());
    
    // Initialize base stars
    this.initStars(120);
    this.initLanterns(8);
  }
  
  resize() {
    this.width = this.canvas.width = window.innerWidth;
    this.height = this.canvas.height = window.innerHeight;
    this.ctx.textBaseline = "middle";
    this.ctx.textAlign = "center";
  }
  
  initStars(count) {
    this.stars = [];
    for (let i = 0; i < count; i++) {
      this.stars.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        size: Math.random() * 1.5 + 0.5,
        alpha: Math.random() * 0.7 + 0.3,
        twinkleSpeed: Math.random() * 0.02 + 0.005,
        parallax: Math.random() * 0.03 + 0.01 // deeper stars move slower
      });
    }
  }
  
  initLanterns(count) {
    for (let i = 0; i < count; i++) {
      this.lanterns.push(this.createLantern(true)); // create initially scattered
    }
  }
  
  createLantern(scatter = false) {
    return {
      x: Math.random() * this.width,
      y: scatter ? Math.random() * this.height : this.height + 50 + Math.random() * 100,
      size: Math.random() * 15 + 8,
      speedY: -(Math.random() * 0.4 + 0.2),
      swayAmplitude: Math.random() * 20 + 10,
      swaySpeed: Math.random() * 0.01 + 0.005,
      angle: Math.random() * Math.PI * 2,
      opacity: Math.random() * 0.5 + 0.4,
      glowColor: Math.random() > 0.5 ? "rgba(255, 190, 59, 0.3)" : "rgba(255, 128, 8, 0.25)"
    };
  }
  
  spawnSpark(x, y, count = 20, force = 5) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * force + 1;
      this.sparks.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5, // drift upward slightly
        size: Math.random() * 2.5 + 1,
        alpha: 1,
        decay: Math.random() * 0.015 + 0.01,
        color: `hsl(${Math.random() * 30 + 35}, 100%, ${Math.random() * 20 + 60}%)`, // Golden sparks
        gravity: 0.05
      });
    }
  }
  
  // Set target atmosphere levels (increase lanterns/stars density)
  updateAtmosphere(level) {
    state.atmosphereLevel = level;
    let targetStars = 120;
    let targetLanterns = 8;
    
    if (level === 2) {
      targetStars = 180;
      targetLanterns = 15;
    } else if (level === 3) {
      targetStars = 240;
      targetLanterns = 22;
    } else if (level === 4) {
      targetStars = 320;
      targetLanterns = 35;
    }
    
    // Add additional stars smoothly
    const diffStars = targetStars - this.stars.length;
    if (diffStars > 0) {
      for (let i = 0; i < diffStars; i++) {
        this.stars.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          size: Math.random() * 1.5 + 0.5,
          alpha: 0, // fade in
          twinkleSpeed: Math.random() * 0.02 + 0.005,
          parallax: Math.random() * 0.03 + 0.01
        });
      }
    }
    
    // Add additional lanterns
    const diffLanterns = targetLanterns - this.lanterns.length;
    if (diffLanterns > 0) {
      for (let i = 0; i < diffLanterns; i++) {
        this.lanterns.push(this.createLantern());
      }
    }
  }
  
  // Spawns text reveal using spark-constellation particles
  spawnTextConstellation(text, delay = 0) {
    setTimeout(() => {
      // Create offscreen canvas to scan text pixel positions
      const offCanvas = document.createElement("canvas");
      const offCtx = offCanvas.getContext("2d");
      
      // Responsive font size
      const fontSize = Math.min(this.width * 0.08, 70);
      offCanvas.width = this.width;
      offCanvas.height = 200;
      
      offCtx.font = `600 ${fontSize}px 'Playfair Display', serif`;
      offCtx.fillStyle = "#ffffff";
      offCtx.textAlign = "center";
      offCtx.textBaseline = "middle";
      offCtx.fillText(text, this.width / 2, 100);
      
      const imgData = offCtx.getImageData(0, 0, this.width, 200);
      const points = [];
      const step = Math.min(5, Math.ceil(this.width / 250)); // scan resolution step
      
      for (let y = 0; y < 200; y += step) {
        for (let x = 0; x < this.width; x += step) {
          const index = (y * this.width + x) * 4;
          if (imgData.data[index + 3] > 128) {
            points.push({ x: x, y: y + this.height * 0.3 }); // Position text in upper sky
          }
        }
      }
      
      // Transform active sparks or spawn new ones to move towards points
      this.constellationParticles = [];
      points.forEach(pt => {
        // Spawn particle at the bottom/cake position
        const startX = this.width / 2 + (Math.random() - 0.5) * 100;
        const startY = this.height * 0.7;
        
        this.constellationParticles.push({
          x: startX,
          y: startY,
          targetX: pt.x,
          targetY: pt.y,
          size: Math.random() * 2 + 0.8,
          alpha: 0,
          color: Math.random() > 0.3 ? "#ffbe3b" : "#ff8008",
          speed: Math.random() * 0.03 + 0.015,
          easeDelay: Math.random() * 50,
          wiggleOffset: Math.random() * Math.PI * 2,
          wiggleSpeed: Math.random() * 0.02 + 0.01
        });
      });
      
      // Spawn extra explosion sparks
      this.spawnSpark(this.width / 2, this.height * 0.6, 60, 8);
    }, delay);
  }
  
  clearConstellation(delay = 0) {
    setTimeout(() => {
      this.constellationParticles.forEach(p => {
        // Disperse and let fall
        p.vx = (Math.random() - 0.5) * 3;
        p.vy = Math.random() * 2 + 1;
        p.decay = Math.random() * 0.02 + 0.01;
      });
      // Transfer to standard sparks list so they drift off
      this.constellationParticles.forEach(p => {
        this.sparks.push({
          x: p.x,
          y: p.y,
          vx: p.vx || (Math.random() - 0.5) * 4,
          vy: p.vy || Math.random() * 2,
          size: p.size,
          alpha: p.alpha,
          decay: p.decay || 0.02,
          color: p.color,
          gravity: 0.02
        });
      });
      this.constellationParticles = [];
    }, delay);
  }
  
  updateAndDraw() {
    this.ctx.clearRect(0, 0, this.width, this.height);
    
    // Draw magical auroral sky backdrop during climax
    if (state.candlesBlown) {
      const grad = this.ctx.createRadialGradient(
        this.width / 2, this.height * 0.5, 0,
        this.width / 2, this.height * 0.5, this.width * 0.9
      );
      grad.addColorStop(0, "rgba(55, 12, 115, 0.45)"); // Deep glowing purple center
      grad.addColorStop(0.4, "rgba(255, 128, 8, 0.12)"); // Subtle warm gold transition halo
      grad.addColorStop(1, "rgba(5, 2, 12, 0)");
      this.ctx.fillStyle = grad;
      this.ctx.fillRect(0, 0, this.width, this.height);
    }
    
    // Parallax factor from mouse
    const mouseOffsetX = (state.mouse.x - this.width / 2) * 0.05;
    const mouseOffsetY = (state.mouse.y - this.height / 2) * 0.05;
    
    // 1. Draw Stars
    this.stars.forEach(s => {
      // Twinkle
      s.alpha += s.twinkleSpeed;
      if (s.alpha > 1 || s.alpha < 0.2) {
        s.twinkleSpeed = -s.twinkleSpeed;
      }
      // Apply fade-in for new stars
      if (s.alpha < 0) s.alpha += 0.01;
      
      // Draw with parallax offset
      const posX = (s.x + mouseOffsetX * s.parallax + this.width) % this.width;
      const posY = (s.y + mouseOffsetY * s.parallax + this.height) % this.height;
      
      this.ctx.fillStyle = `rgba(240, 236, 250, ${s.alpha})`;
      this.ctx.beginPath();
      this.ctx.arc(posX, posY, s.size, 0, Math.PI * 2);
      this.ctx.fill();
    });
    
    // 2. Draw Lanterns
    this.lanterns.forEach(l => {
      l.y += l.speedY;
      l.angle += l.swaySpeed;
      const posX = l.x + Math.sin(l.angle) * l.swayAmplitude * 0.05 + mouseOffsetX * 0.08;
      
      // Loop lanterns back to bottom
      if (l.y < -50) {
        Object.assign(l, this.createLantern(false));
      }
      
      // Lantern glow effect
      const glowGrad = this.ctx.createRadialGradient(posX, l.y, 0, posX, l.y, l.size * 2);
      glowGrad.addColorStop(0, "rgba(255, 200, 80, 0.8)");
      glowGrad.addColorStop(0.3, "rgba(255, 140, 30, 0.4)");
      glowGrad.addColorStop(1, "rgba(255, 100, 10, 0)");
      
      this.ctx.fillStyle = glowGrad;
      this.ctx.beginPath();
      this.ctx.arc(posX, l.y, l.size * 2, 0, Math.PI * 2);
      this.ctx.fill();
      
      // Draw Lantern Body (solid golden core)
      this.ctx.fillStyle = "rgba(255, 235, 180, 0.95)";
      this.ctx.beginPath();
      // Draw a subtle rounded trapizoid/lantern vector
      this.ctx.moveTo(posX - l.size * 0.5, l.y - l.size * 0.6);
      this.ctx.quadraticCurveTo(posX, l.y - l.size * 0.9, posX + l.size * 0.5, l.y - l.size * 0.6);
      this.ctx.lineTo(posX + l.size * 0.4, l.y + l.size * 0.7);
      this.ctx.quadraticCurveTo(posX, l.y + l.size * 0.9, posX - l.size * 0.4, l.y + l.size * 0.7);
      this.ctx.closePath();
      this.ctx.fill();
      
      // Dark base collar of lantern
      this.ctx.strokeStyle = "rgba(100, 40, 5, 0.5)";
      this.ctx.lineWidth = 1.5;
      this.ctx.stroke();
    });
    
    // 3. Draw Constellation Particles
    this.constellationParticles.forEach(p => {
      if (p.easeDelay > 0) {
        p.easeDelay--;
        return;
      }
      
      // Smoothly ease towards target
      p.x += (p.targetX - p.x) * p.speed;
      p.y += (p.targetY - p.y) * p.speed;
      
      if (p.alpha < 1) p.alpha += 0.05;
      
      // Gentle wiggle hover once it gets close
      p.wiggleOffset += p.wiggleSpeed;
      const hoverX = p.x + Math.sin(p.wiggleOffset) * 2;
      const hoverY = p.y + Math.cos(p.wiggleOffset) * 2;
      
      this.ctx.fillStyle = p.color;
      this.ctx.globalAlpha = p.alpha;
      this.ctx.beginPath();
      this.ctx.arc(hoverX, hoverY, p.size, 0, Math.PI * 2);
      this.ctx.fill();
      
      // Star flare cross lines (renders on subset for star realism)
      if (Math.random() > 0.82) {
        this.ctx.strokeStyle = "rgba(255, 235, 180, 0.4)";
        this.ctx.lineWidth = 0.5;
        this.ctx.beginPath();
        this.ctx.moveTo(hoverX - p.size * 3.5, hoverY);
        this.ctx.lineTo(hoverX + p.size * 3.5, hoverY);
        this.ctx.moveTo(hoverX, hoverY - p.size * 3.5);
        this.ctx.lineTo(hoverX, hoverY + p.size * 3.5);
        this.ctx.stroke();
      }
      this.ctx.globalAlpha = 1;
    });
    
    // 4. Draw Sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vy += s.gravity;
      s.alpha -= s.decay;
      
      if (s.alpha <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      
      this.ctx.fillStyle = s.color;
      this.ctx.globalAlpha = s.alpha;
      this.ctx.beginPath();
      this.ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.globalAlpha = 1;
    }
    
    requestAnimationFrame(() => this.updateAndDraw());
  }
}

/**
 * ==========================================================================
 * AUDIO MANAGEMENT SYSTEM
 * ==========================================================================
 */
const AudioController = {
  init() {
    state.audioElement = new Audio(CONFIG.MUSIC_FILE_PATH);
    state.audioElement.loop = true;
    state.audioElement.volume = 0.5;
    
    // Wire up events
    const playToggle = document.getElementById("music-toggle");
    const volumeSlider = document.getElementById("music-volume");
    
    playToggle.addEventListener("click", () => {
      this.togglePlay();
    });
    
    volumeSlider.addEventListener("input", (e) => {
      const vol = parseFloat(e.target.value);
      state.audioElement.volume = vol;
      this.updateUI();
    });
    
    // Click page to unlock audio context in some browsers
    document.addEventListener("click", () => {
      if (state.audioPlaying && state.audioElement.paused) {
        state.audioElement.play().catch(err => console.log("Audio play deferred", err));
      }
    }, { once: true });

    this.updateUI();
  },
  
  togglePlay() {
    if (state.audioPlaying) {
      this.fadeOut();
    } else {
      this.fadeIn();
    }
  },
  
  fadeIn() {
    state.audioPlaying = true;
    state.audioElement.play()
      .then(() => {
        let currentVol = 0;
        state.audioElement.volume = 0;
        const targetVol = parseFloat(document.getElementById("music-volume").value);
        
        const interval = setInterval(() => {
          if (currentVol < targetVol) {
            currentVol += 0.05;
            state.audioElement.volume = Math.min(currentVol, targetVol);
          } else {
            clearInterval(interval);
          }
        }, 50);
        this.updateUI();
      })
      .catch(err => {
        console.warn("Audio play blocked by browser. Will try on next click", err);
        state.audioPlaying = false;
        this.updateUI();
      });
  },
  
  fadeOut(callback = null) {
    let currentVol = state.audioElement.volume;
    const interval = setInterval(() => {
      if (currentVol > 0.05) {
        currentVol -= 0.05;
        state.audioElement.volume = currentVol;
      } else {
        clearInterval(interval);
        state.audioElement.pause();
        state.audioPlaying = false;
        if (callback) callback();
        this.updateUI();
      }
    }, 50);
  },
  
  fadeToVolume(targetVol, duration = 1000) {
    if (!state.audioPlaying) return;
    const step = (targetVol - state.audioElement.volume) / (duration / 50);
    let count = 0;
    const interval = setInterval(() => {
      if (count < (duration / 50)) {
        state.audioElement.volume = Math.max(0, Math.min(1, state.audioElement.volume + step));
        count++;
      } else {
        state.audioElement.volume = targetVol;
        clearInterval(interval);
      }
    }, 50);
  },
  
  updateUI() {
    const btn = document.getElementById("music-toggle");
    const volIcon = btn.querySelector(".volume-icon");
    if (state.audioPlaying) {
      volIcon.innerHTML = `<path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>`;
      btn.style.boxShadow = "0 0 10px var(--accent-purple-glow)";
    } else {
      volIcon.innerHTML = `<path fill="currentColor" d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.21.05-.42.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/>`;
      btn.style.boxShadow = "none";
    }
  }
};

/**
 * ==========================================================================
 * SCENE ENGINE & NAVIGATION
 * ==========================================================================
 */
function transitionToScene(sceneNum) {
  const currentSceneEl = document.querySelector(`.scene[data-scene="${state.currentScene}"]`);
  const nextSceneEl = document.querySelector(`.scene[data-scene="${sceneNum}"]`);
  
  SoundEngine.playTransition();
  
  if (currentSceneEl) {
    currentSceneEl.classList.remove("active");
  }
  
  // Update state
  state.currentScene = sceneNum;
  
  // Set atmospheric density according to scenes
  if (sceneNum >= 12) {
    state.canvasParticles.updateAtmosphere(4);
    document.querySelector(".skyline-overlay").style.opacity = "0.75";
  } else if (sceneNum >= 9) {
    state.canvasParticles.updateAtmosphere(3);
    document.querySelector(".skyline-overlay").style.opacity = "0.45";
  } else if (sceneNum >= 5) {
    state.canvasParticles.updateAtmosphere(2);
    document.querySelector(".skyline-overlay").style.opacity = "0.35";
  } else {
    state.canvasParticles.updateAtmosphere(1);
    document.querySelector(".skyline-overlay").style.opacity = "0.2";
  }
  
  // Wait brief moment for transition fade
  setTimeout(() => {
    if (nextSceneEl) {
      nextSceneEl.classList.add("active");
      
      // Initialize scene logic
      initializeScene(sceneNum);
    }
  }, 300);
}

function initializeScene(sceneNum) {
  console.log(`Entering Scene ${sceneNum}`);
  
  switch(sceneNum) {
    case 1:
      // Typewriter opening sequence
      runOpeningTypewriter();
      break;
    case 2:
      // Scene 2 cards flip logic handled in setup
      break;
    case 3:
      // Realizations fade in sequentially
      runRealizationsSequence();
      break;
    case 4:
      // Mumbai map pins logic
      break;
    case 5:
      // Vending Machine
      break;
    case 6:
      // Different versions
      break;
    case 7:
      // Imagination
      break;
    case 8:
      // Auto-start Suriya voice + captions
      setTimeout(() => {
        if (window._suriyaStartPlayback) window._suriyaStartPlayback();
      }, 600);
      break;
    case 9:
      // Future Question
      resetFutureQuestion();
      break;
    case 10:
      // Letter Lock
      state.enteredPasscode = "";
      updatePasscodeDots();
      break;
    case 11:
      // Cake
      break;
    case 12:
      // Candle blowing sequence
      runCandleBlowClimax();
      break;
    case 13:
      // Final message sequence
      runFinalEmotionalMessages();
      break;
  }
}

/**
 * ==========================================================================
 * SCENE 1 — OPENING SCREEN TYPEWRITER
 * ==========================================================================
 */
function runOpeningTypewriter() {
  const lines = document.querySelectorAll("#scene-opening .typewriter-line");
  const enterBtn = document.getElementById("opening-enter-btn");
  const subtext = document.getElementById("opening-subtext");
  
  let delay = 1000;
  
  lines.forEach((line, index) => {
    setTimeout(() => {
      line.classList.add("visible");
      state.canvasParticles.spawnSpark(window.innerWidth / 2, window.innerHeight * 0.4 + index * 40, 10, 2);
    }, delay);
    
    // Add longer pause for emotional punctuation
    if (index === 0) delay += 2000;
    else if (index === 1) delay += 1800;
    else delay += 2500;
  });
  
  setTimeout(() => {
    enterBtn.classList.add("visible");
    subtext.classList.add("visible");
  }, delay + 500);
}

/**
 * ==========================================================================
 * SCENE 2 — THINGS VERY YOU FLIP CARDS
 * ==========================================================================
 */
function setupScene2() {
  const cards = document.querySelectorAll("#scene-2-cards .note-card-container");
  const nextBtn = document.getElementById("next-btn-2");
  
  cards.forEach(card => {
    card.addEventListener("click", () => {
      if (!card.classList.contains("flipped")) {
        card.classList.add("flipped");
        
        // Spawn sparks
        const rect = card.getBoundingClientRect();
        state.canvasParticles.spawnSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, 15, 3);
        
        // Track viewed cards
        state.viewedCards.add(card.dataset.card);
        
        if (state.viewedCards.size === cards.length) {
          setTimeout(() => {
            nextBtn.classList.add("visible");
          }, 800);
        }
      }
    });
  });
}

/**
 * ==========================================================================
 * SCENE 3 — REALIZATIONS BUBBLE FADE IN
 * ==========================================================================
 */
function runRealizationsSequence() {
  const bubbles = document.querySelectorAll("#scene-3-bubbles .realization-bubble");
  const nextBtn = document.getElementById("next-btn-3");
  
  let delay = 800;
  bubbles.forEach((bubble, idx) => {
    setTimeout(() => {
      bubble.classList.add("visible");
      const rect = bubble.getBoundingClientRect();
      state.canvasParticles.spawnSpark(rect.left + 20, rect.top + rect.height / 2, 8, 1.5);
      
      // When the last bubble has shown, display continue button
      if (idx === bubbles.length - 1) {
        setTimeout(() => {
          nextBtn.classList.add("visible");
        }, 1500);
      }
    }, delay);
    delay += 2500;
  });
}

/**
 * ==========================================================================
 * SCENE 4 — IF YOU MOVED TO MUMBAI TOMORROW MAP
 * ==========================================================================
 */
const MUMBAI_DETAILS = {
  cafe: {
    title: "The First Mumbai Café",
    desc: "You'd walk in, pretend to be a local, look at the menu, and then order whatever coffee is the most complicated. Then you'd spend the next 20 minutes taking a picture of the mug with the perfect city window lighting in the background. Vibe check: Passed."
  },
  marine: {
    title: "Marine Drive Sunset",
    desc: "You'd treat Marine Drive like it's a scene in a movie made specifically for you. You'd act very calm, quiet, and reflective, while internally screaming: 'I actually live here!' We'd sit there, you'd talk about the sea breeze, and then admit you are hungry 5 minutes later."
  },
  train: {
    title: "The Local Train Challenge",
    desc: "You'd confidently stand at the platform, see the packed crowd, and immediately decide that walking is a much better life option. If you did board, you'd hold on for dear life, make a hilarious face, and treat it like an Olympic sport. Madam Garu vs. Mumbai Trains: 0-1."
  },
  moving: {
    title: "The 'I Live Here' Realization",
    desc: "A random Thursday morning, carrying groceries or keys, looking at the street chaotic flow, and realizing: this isn't a vacation anymore. You're part of the city. Your posture gets taller. You look extremely proud. You've earned this independent life."
  },
  nightwalk: {
    title: "Late Night Marine Promenade Walk",
    desc: "When the heat settles and the yellow street lamps paint the sea walls in gold. You'd talk about dreams, stubborn goals, and how you want life to feel. It's the quietest you'd ever be, but it's where you feel the most yourself."
  },
  shopping: {
    title: "Colaba Shopping Chaos",
    desc: "You would promise you are 'just looking' and then proceed to bargain with stall owners with a level of stubborn focus that deserves a scientific study. You'd buy something totally random, feel very victorious, and carry it around like a trophy."
  }
};

function setupScene4() {
  const pins = document.querySelectorAll("#mumbai-map .hotspot-pin");
  const modal = document.getElementById("mumbai-detail-modal");
  const modalTitle = modal.querySelector(".mumbai-modal-title");
  const modalDesc = modal.querySelector(".mumbai-modal-desc");
  const closeBtn = modal.querySelector(".mumbai-modal-close");
  const nextBtn = document.getElementById("next-btn-4");
  
  pins.forEach(pin => {
    pin.addEventListener("click", () => {
      const spot = pin.dataset.spot;
      const data = MUMBAI_DETAILS[spot];
      
      if (data) {
        modalTitle.textContent = data.title;
        modalDesc.textContent = data.desc;
        modal.classList.add("open");
        
        // Spawn sparks
        const rect = pin.getBoundingClientRect();
        state.canvasParticles.spawnSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, 15, 3);
        
        state.viewedHotspots.add(spot);
        if (state.viewedHotspots.size === pins.length) {
          nextBtn.classList.add("visible");
        }
      }
    });
  });
  
  closeBtn.addEventListener("click", () => {
    modal.classList.remove("open");
  });
}

/**
 * ==========================================================================
 * SCENE 5 — MEMORY CAPSULES MACHINE
 * ==========================================================================
 */
const CAPSULE_MEMORIES = [
  "That one late night conversation that somehow lasted much longer than expected, where sleep lost to comfort.",
  "The day Mumbai became the topic again. Which, to be fair, narrows it down to almost every single week.",
  "One of those random, silly talks that quietly became a favorite memory without either of us planning it.",
  "A normal moment that looked totally ordinary at the time, and then stubbornly refused to leave my head.",
  "The time you made a funny face or crack, and I realized how easily you manage to turn chaotic days into light ones.",
  "Every time you spoke about your dream of an independent life, glowing with that quiet strength of yours."
];

function setupScene5() {
  const dial = document.getElementById("capsule-dial");
  const droppedCapsule = document.getElementById("dropped-capsule-item");
  const scroll = document.getElementById("capsule-memory-scroll");
  const scrollText = scroll.querySelector(".scroll-text");
  const nextBtn = document.getElementById("next-btn-5");
  
  let memoryIndex = 0;
  let isDispensing = false;
  
  dial.addEventListener("click", () => {
    if (isDispensing) return;
    isDispensing = true;
    
    // Hide previous note
    scroll.classList.remove("reveal");
    
    // 1. Rotate dial 360 deg
    dial.style.transform = `rotate(${360 * (memoryIndex + 1)}deg)`;
    
    // 2. Animate capsule drop
    setTimeout(() => {
      droppedCapsule.style.display = "block";
      droppedCapsule.classList.add("drop");
      state.canvasParticles.spawnSpark(dial.getBoundingClientRect().left + 30, dial.getBoundingClientRect().top + 100, 10, 2);
    }, 800);
    
    // 3. Capsule ready to click in tray
    setTimeout(() => {
      droppedCapsule.addEventListener("click", openCapsule, { once: true });
    }, 2000);
  });
  
  function openCapsule() {
    // Spark burst when clicked
    const rect = droppedCapsule.getBoundingClientRect();
    state.canvasParticles.spawnSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, 25, 4);
    
    // Hide capsule ball
    droppedCapsule.classList.remove("drop");
    droppedCapsule.style.display = "none";
    
    // Reveal parchment
    scrollText.textContent = `" ${CAPSULE_MEMORIES[memoryIndex % CAPSULE_MEMORIES.length]} "`;
    scroll.classList.add("reveal");
    
    memoryIndex++;
    state.openedCapsulesCount = Math.max(state.openedCapsulesCount, memoryIndex);
    isDispensing = false;
    
    // Show next scene button after unlocking 3 memories
    if (state.openedCapsulesCount >= 3) {
      nextBtn.classList.add("visible");
    }
  }
}

/**
 * ==========================================================================
 * SCENE 6 — DIFFERENT VERSIONS OF YOU
 * ==========================================================================
 */
function setupScene6() {
  const tabs = document.querySelectorAll("#scene-6-tabs .version-tab-btn");
  const panes = document.querySelectorAll("#scene-6-panes .version-text-pane");
  const nextBtn = document.getElementById("next-btn-6");
  
  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      const ver = tab.dataset.ver;
      
      // Switch active tab
      tabs.forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      
      // Switch text pane
      panes.forEach(pane => {
        pane.classList.remove("active");
        if (pane.dataset.ver === ver) {
          pane.classList.add("active");
          const rect = pane.getBoundingClientRect();
          state.canvasParticles.spawnSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, 10, 2);
        }
      });
      
      // Track progress
      state.viewedVersions.add(ver);
      if (state.viewedVersions.size >= 3) {
        nextBtn.classList.add("visible");
      }
    });
  });
}

/**
 * ==========================================================================
 * SCENE 7 — THROUGH MY IMAGINATION (NOTE + GALLERY)
 * ==========================================================================
 */
function setupScene7() {
  const envelope = document.getElementById("folded-note-envelope");
  const modal = document.getElementById("imagination-note-modal");
  const closeBtn = modal.querySelector(".parchment-close-btn");
  const mainSection = document.getElementById("imagination-intro");
  const gallerySection = document.getElementById("imagination-gallery");
  const nextBtn = document.getElementById("next-btn-7");
  
  // Gallery zoom elements
  const zoomModal = document.getElementById("gallery-zoom-modal");
  const zoomImg = document.getElementById("zoom-modal-img");
  const zoomTitle = document.getElementById("zoom-modal-title");
  const zoomDesc = document.getElementById("zoom-modal-desc");
  const closeZoomBtn = document.getElementById("close-zoom-btn");
  
  envelope.addEventListener("click", () => {
    envelope.classList.add("open");
    
    setTimeout(() => {
      modal.classList.add("open");
      const rect = envelope.getBoundingClientRect();
      state.canvasParticles.spawnSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, 20, 3);
    }, 800);
  });
  
  closeBtn.addEventListener("click", () => {
    modal.classList.remove("open");
    envelope.classList.remove("open");
    
    // Transition intro note area out, fade in gallery
    setTimeout(() => {
      mainSection.style.display = "none";
      gallerySection.style.display = "flex";
      
      // Spawn gallery cards sparkle
      const cards = gallerySection.querySelectorAll(".gallery-card");
      cards.forEach((card, index) => {
        setTimeout(() => {
          const rect = card.getBoundingClientRect();
          state.canvasParticles.spawnSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, 8, 2);
        }, index * 200);
        
        // Add zoom modal click listener
        card.addEventListener("click", () => {
          SoundEngine.playPop();
          const title = card.dataset.title;
          const desc = card.dataset.desc;
          const imgSrc = card.querySelector(".gallery-card-img").src;
          
          zoomImg.src = imgSrc;
          zoomTitle.textContent = title;
          zoomDesc.textContent = desc;
          zoomModal.classList.add("open");
          
          const rect = card.getBoundingClientRect();
          state.canvasParticles.spawnSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, 15, 3);
        });
      });
      
      setTimeout(() => {
        nextBtn.classList.add("visible");
      }, 1000);
    }, 500);
  });
  
  closeZoomBtn.addEventListener("click", () => {
    zoomModal.classList.remove("open");
  });
}

/**
 * ==========================================================================
 * SCENE 8 — SPECIAL SCREENING VIDEO & SURIYA WISH SHOW
 * Audio: art.m4a synced to caption lines
 * ==========================================================================
 */

// Each line has a [startTime, endTime] in seconds to match the art.m4a audio.
// Adjust these timestamps to match the actual audio pacing.
const SURIYA_WISH_LINES = [
  { text: "Anbulla Charitha...",                                                            start: 0,    end: 1.43  },
  { text: "I heard today is your 21st birthday.",                                           start: 1.43,  end: 3.82  },
  { text: "I hear you love Mumbai deeply, and dream of a strong, independent life.",         start: 3.82,  end: 9.85 },
  { text: "Chasing your dreams in a big city takes courage. You have that strength.",        start: 9.85, end: 14.41 },
  { text: "'Success is not about what you achieve, it's about who you become.'",            start: 14.41, end: 21.12 },
  { text: "Keep smiling, keep dreaming, and may Mumbai welcome you as you always imagined.",start: 21.12, end: 26.62 },
  { text: "Have a beautiful year ahead, Charitha. Stay stubborn, stay you.",                start: 26.62, end: 30.22 },
  { text: "Happy Birthday! 🎂",                                                             start: 30.22, end: 31.33 }
];

function setupVideoScreening() {
  const playBtn    = document.getElementById("suriya-play-btn");
  const screen     = document.getElementById("suriya-wish-screen");
  const subtitleBox  = document.getElementById("suriya-subtitle-box");
  const subtitleText = document.getElementById("suriya-subtitle-text");
  const nextBtn    = document.getElementById("next-btn-8");

  // Create the audio element for art.m4a
  const suriyaAudio = new Audio("art.m4a");
  suriyaAudio.preload = "auto";

  let rafId        = null;
  let lastLineIdx  = -1;
  let isPlaying    = false;

  // ── Caption sync loop (runs via requestAnimationFrame while audio plays) ──
  function syncCaptions() {
    const t = suriyaAudio.currentTime;
    let foundIdx = -1;

    for (let i = 0; i < SURIYA_WISH_LINES.length; i++) {
      const line = SURIYA_WISH_LINES[i];
      if (t >= line.start && t < line.end) {
        foundIdx = i;
        break;
      }
    }

    if (foundIdx !== lastLineIdx) {
      lastLineIdx = foundIdx;
      if (foundIdx >= 0) {
        // Fade out old text, fade in new text
        subtitleText.style.opacity = "0";
        subtitleText.style.transition = "opacity 0.3s";
        setTimeout(() => {
          subtitleText.textContent = SURIYA_WISH_LINES[foundIdx].text;
          subtitleText.style.opacity = "1";
        }, 300);
      } else {
        subtitleText.style.opacity = "0";
      }
    }

    if (!suriyaAudio.ended && !suriyaAudio.paused) {
      rafId = requestAnimationFrame(syncCaptions);
    }
  }

  // ── When audio ends ──
  function onAudioEnd() {
    cancelAnimationFrame(rafId);
    lastLineIdx = -1;

    // Fade out subtitle
    subtitleBox.style.opacity = "0";
    setTimeout(() => { subtitleBox.style.display = "none"; subtitleBox.style.opacity = "1"; }, 600);

    // Restore background music
    const originalVol = parseFloat(document.getElementById("music-volume").value);
    AudioController.fadeToVolume(originalVol, 1200);

    // Show replay button
    playBtn.textContent  = "🔁 Replay Message";
    playBtn.style.display   = "inline-block";
    playBtn.style.opacity   = "1";
    playBtn.style.pointerEvents = "all";
    isPlaying = false;

    // Spark celebration at end
    const rect = screen.getBoundingClientRect();
    state.canvasParticles.spawnSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, 45, 5);

    // Show continue button
    nextBtn.classList.add("visible");
  }

  // ── Start / Replay playback ──
  function startPlayback() {
    if (isPlaying) return;
    isPlaying = true;
    lastLineIdx = -1;

    // Hide play button
    playBtn.style.opacity = "0";
    playBtn.style.pointerEvents = "none";
    setTimeout(() => { playBtn.style.display = "none"; }, 400);

    // Pan-zoom the image
    screen.classList.add("playing");

    // Dim background music
    AudioController.fadeToVolume(0.08, 1000);

    // Show subtitle box
    subtitleBox.style.display = "block";
    subtitleBox.style.opacity = "1";
    subtitleText.textContent  = "";

    // Reset & play audio
    suriyaAudio.currentTime = 0;
    suriyaAudio.play().catch(() => {
      // Autoplay blocked — still run caption timer as fallback
      console.log("Audio autoplay blocked, running captions by timer.");
    });

    // Start caption sync loop
    rafId = requestAnimationFrame(syncCaptions);

    // Listen for end (once per play)
    suriyaAudio.removeEventListener("ended", onAudioEnd);
    suriyaAudio.addEventListener("ended", onAudioEnd, { once: true });
  }

  playBtn.addEventListener("click", startPlayback);

  // Auto-start when scene becomes active (scene 8)
  // The initializeScene function will call startPlayback below
  window._suriyaStartPlayback = startPlayback;
}


/**
 * ==========================================================================
 * SCENE 9 — THE FUTURE QUESTION (RUNAWAY NO BUTTON)
 * ==========================================================================
 */
const RUNAWAY_TOASTS = [
  "Hmm. Are you sure? That doesn't seem right. 🤔",
  "The No button is feeling very uncomfortable right now. 😅",
  "It literally ran away. Take a hint. 🏃",
  "At this point the No button has filed for relocation. 😂",
  "The No button said 'I can't do this anymore' and left the chat. 👋"
];

const FINAL_VANISH_LINE = "The No button has officially resigned, packed its bags, and moved to a different website. 🧳✈️ Only YES remains.";

function setupScene9() {
  const yesBtn    = document.getElementById("btn-yes-9");
  const noBtn     = document.getElementById("btn-no-9");
  const toast     = document.getElementById("no-toast-9");
  const nextBtn   = document.getElementById("next-btn-9");

  // Make noBtn absolutely positioned inside the scene so it can roam
  noBtn.style.position   = "fixed";
  noBtn.style.transition = "left 0.5s cubic-bezier(0.25, 1, 0.5, 1), top 0.5s cubic-bezier(0.25, 1, 0.5, 1), transform 0.4s ease, opacity 0.5s ease";
  noBtn.style.zIndex     = "9999";

  // Place it at its natural position first
  const initialRect = noBtn.getBoundingClientRect();
  noBtn.style.left = initialRect.left + "px";
  noBtn.style.top  = initialRect.top  + "px";

  function clickNoButton(e) {
    e.preventDefault();
    state.noButtonAttempts++;
    SoundEngine.playNo();

    const btnW  = noBtn.offsetWidth  * Math.max(0.12, 1 - state.noButtonAttempts * 0.18);
    const btnH  = noBtn.offsetHeight * Math.max(0.12, 1 - state.noButtonAttempts * 0.18);
    const pad   = 24; // padding from viewport edges

    // Strictly clamp within the visible viewport — no scroll possible
    const minX = pad;
    const maxX = window.innerWidth  - btnW - pad;
    const minY = pad + 60;             // stay below the audio widget
    const maxY = window.innerHeight - btnH - pad - 60; // stay above footer

    const newX = Math.random() * (maxX - minX) + minX;
    const newY = Math.random() * (maxY - minY) + minY;

    // Move smoothly within viewport
    noBtn.style.left = Math.max(minX, Math.min(maxX, newX)) + "px";
    noBtn.style.top  = Math.max(minY, Math.min(maxY, newY)) + "px";

    // Shrink each click
    const scale   = Math.max(0.12, 1 - state.noButtonAttempts * 0.18);
    noBtn.style.transform = `scale(${scale})`;

    // Show funny toast
    const msg = RUNAWAY_TOASTS[Math.min(state.noButtonAttempts - 1, RUNAWAY_TOASTS.length - 1)];
    toast.textContent = msg;
    toast.classList.add("visible");

    // Spark at old spot
    state.canvasParticles.spawnSpark(
      initialRect.left + btnW / 2,
      initialRect.top  + btnH / 2,
      6, 2
    );

    // Final vanish on 5th click
    if (state.noButtonAttempts >= 5) {
      SoundEngine.playNoVanish();
      noBtn.style.opacity   = "0";
      noBtn.style.transform = "scale(0)";
      noBtn.style.pointerEvents = "none";

      setTimeout(() => {
        noBtn.style.display = "none";
        toast.textContent   = FINAL_VANISH_LINE;
        yesBtn.style.transform = "scale(1.15)";
        yesBtn.style.boxShadow = "0 0 24px rgba(255,190,59,0.6)";
      }, 500);
    }
  }

  noBtn.addEventListener("click", clickNoButton);

  yesBtn.addEventListener("click", () => {
    SoundEngine.playYes();
    const rect = yesBtn.getBoundingClientRect();
    state.canvasParticles.spawnSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, 50, 6);

    toast.textContent = "Good. That feels much better. 💖";
    toast.style.color = "var(--highlight-gold)";
    toast.classList.add("visible");

    yesBtn.style.pointerEvents = "none";
    noBtn.style.display = "none";

    setTimeout(() => { nextBtn.classList.add("visible"); }, 1000);
  });
}

function resetFutureQuestion() {
  const yesBtn = document.getElementById("btn-yes-9");
  const noBtn  = document.getElementById("btn-no-9");
  const toast  = document.getElementById("no-toast-9");

  state.noButtonAttempts = 0;

  // Reset to natural flow position
  noBtn.style.position    = "relative";
  noBtn.style.left        = "auto";
  noBtn.style.top         = "auto";
  noBtn.style.transform   = "scale(1)";
  noBtn.style.opacity     = "1";
  noBtn.style.pointerEvents = "all";
  noBtn.style.display     = "inline-block";
  noBtn.style.transition  = "";

  yesBtn.style.transform  = "scale(1)";
  yesBtn.style.boxShadow  = "";
  yesBtn.style.pointerEvents = "all";
  toast.style.color       = "";
  toast.classList.remove("visible");
}

/**
 * ==========================================================================
 * SCENE 10 — PASSCODE & ENVELOPE UNLOCK
 * ==========================================================================
 */
function setupScene10() {
  const keypad = document.getElementById("keypad-box");
  const envelope = document.getElementById("birthday-envelope-wrapper");
  const letterModal = document.getElementById("birthday-letter-modal");
  const closeLetterBtn = letterModal.querySelector(".parchment-close-btn");
  const nextBtn = document.getElementById("next-btn-10");
  
  keypad.addEventListener("click", (e) => {
    SoundEngine.playKeypad();
    const btn = e.target.closest(".keypad-btn");
    if (!btn) return;
    
    const key = btn.dataset.key;
    
    if (key === "clear") {
      state.enteredPasscode = "";
    } else if (key === "back") {
      state.enteredPasscode = state.enteredPasscode.slice(0, -1);
    } else if (state.enteredPasscode.length < 8) {
      state.enteredPasscode += key;
    }
    
    updatePasscodeDots();
    
    // Check password match
    if (state.enteredPasscode === CONFIG.BIRTHDAY_PASSWORD) {
      SoundEngine.playUnlock();
      setTimeout(() => {
        // Unlock envelope, hide keypad
        document.getElementById("unlock-input-section").style.display = "none";
        envelope.style.display = "block";
        state.canvasParticles.spawnSpark(window.innerWidth / 2, window.innerHeight / 2, 40, 5);
        SoundEngine.playFirework();
      }, 500);
    } else if (state.enteredPasscode.length === 8) {
      // Error vibration shake
      const display = document.querySelector(".passcode-display");
      display.style.animation = "shake 0.3s";
      setTimeout(() => {
        display.style.animation = "";
        state.enteredPasscode = "";
        updatePasscodeDots();
      }, 300);
    }
  });
  
  // Clicking envelope triggers open animations and opens letter modal
  envelope.addEventListener("click", () => {
    envelope.querySelector(".letter-envelope").classList.add("open");
    
    setTimeout(() => {
      letterModal.classList.add("open");
      const rect = envelope.getBoundingClientRect();
      state.canvasParticles.spawnSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, 20, 3);
    }, 1000);
  });
  
  closeLetterBtn.addEventListener("click", () => {
    letterModal.classList.remove("open");
    nextBtn.classList.add("visible");
  });
}

function updatePasscodeDots() {
  const dots = document.querySelectorAll("#passcode-box .passcode-dot");
  dots.forEach((dot, index) => {
    if (index < state.enteredPasscode.length) {
      dot.classList.add("active");
    } else {
      dot.classList.remove("active");
    }
  });
}

// Shake animation dynamic injector helper
const styleSheet = document.createElement("style");
styleSheet.innerText = `
  @keyframes shake {
    0%, 100% { transform: translateX(0); }
    20%, 60% { transform: translateX(-8px); }
    40%, 80% { transform: translateX(8px); }
  }
`;
document.head.appendChild(styleSheet);

/**
 * ==========================================================================
 * SCENE 11 — GRAND CAKE FINALE INTERACTION
 * ==========================================================================
 */
function setupScene11() {
  const blowBtn = document.getElementById("blow-candles-btn");
  blowBtn.addEventListener("click", () => {
    blowBtn.style.display = "none";
    transitionToScene(12);
  });
}

/**
 * ==========================================================================
 * SCENE 12 — CANDLE BLOW CLIMAX & CONSTALLATIONS
 * ==========================================================================
 */
function runCandleBlowClimax() {
  const flames = document.querySelectorAll(".candle-flame");
  
  // 1. Extinguish candles sequentially — each with a whoosh + crackle
  flames.forEach((flame, index) => {
    setTimeout(() => {
      flame.classList.add("blown");
      SoundEngine.playCandleBlow();
      const rect = flame.getBoundingClientRect();
      state.canvasParticles.spawnSpark(rect.left + rect.width / 2, rect.top, 15, 2);
      setTimeout(() => SoundEngine.playSpark(0.6), 120);
    }, index * 400);
  });
  
  // 2. Climax sky glow transitions
  setTimeout(() => {
    state.candlesBlown = true;
    
    // Big crackle firework burst as the sky lights up
    SoundEngine.playFirework();
    setTimeout(() => SoundEngine.playFirework(), 600);
    setTimeout(() => SoundEngine.playFirework(), 1200);
    
    // Trigger constellation spellout: CHARITHA SRI
    state.canvasParticles.spawnTextConstellation("CHARITHA SRI", 1000);
    
    // Clear first and trigger second name reveal: Madam Garu
    state.canvasParticles.clearConstellation(7000);
    state.canvasParticles.spawnTextConstellation("Madam Garu", 8200);
    // Sparkle sound when name appears
    setTimeout(() => SoundEngine.playSpark(0.8), 8200);
    
    // Transition to scene 13 for final emotional message
    setTimeout(() => {
      transitionToScene(13);
    }, 13500);
    
  }, 1600);
}

/**
 * ==========================================================================
 * SCENE 13 — FINAL EMOTIONAL MESSAGES & CLOSING
 * ==========================================================================
 */
function runFinalEmotionalMessages() {
  const lines = document.querySelectorAll("#scene-13-messages .final-text-line");
  const wishCardParagraphs = document.querySelectorAll("#scene-13-wishes p");
  const mumbaiWaiting = document.getElementById("mumbai-waiting-line");
  
  let delay = 1000;
  
  // 1. Reveal letter lines one-by-one with typewriter timing
  lines.forEach((line, index) => {
    setTimeout(() => {
      line.classList.add("visible");
      state.canvasParticles.spawnSpark(window.innerWidth / 2, window.innerHeight * 0.4, 5, 1);
    }, delay);
    
    if (index === 0 || index === 1) delay += 3200;
    else if (index === 4) delay += 4000;
    else delay += 2800;
  });
  
  // 2. Reveal final wish card lines
  setTimeout(() => {
    wishCardParagraphs.forEach((p, index) => {
      setTimeout(() => {
        p.classList.add("visible");
        const rect = p.getBoundingClientRect();
        state.canvasParticles.spawnSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, 5, 1);
      }, index * 1800);
    });
  }, delay + 1000);
  
  // 3. Reveal "Mumbai is waiting." golden line
  setTimeout(() => {
    mumbaiWaiting.classList.add("visible");
    state.canvasParticles.spawnSpark(window.innerWidth / 2, window.innerHeight * 0.8, 30, 4);
  }, delay + 1000 + (wishCardParagraphs.length * 1800) + 1500);
  
  // 4. Reveal Restart Journey button
  setTimeout(() => {
    const restartBtn = document.getElementById("restart-journey-btn");
    if (restartBtn) {
      restartBtn.style.opacity = "1";
      restartBtn.style.transform = "translateY(0)";
      restartBtn.style.pointerEvents = "all";
      state.canvasParticles.spawnSpark(window.innerWidth / 2, window.innerHeight * 0.8, 15, 3);
    }
  }, delay + 1000 + (wishCardParagraphs.length * 1800) + 1500 + 1800);
}

function setupRestartJourney() {
  const restartBtn = document.getElementById("restart-journey-btn");
  if (!restartBtn) return;
  
  restartBtn.addEventListener("click", () => {
    // Spark burst
    state.canvasParticles.spawnSpark(window.innerWidth / 2, window.innerHeight * 0.8, 40, 5);
    
    setTimeout(() => {
      // 1. Reset all state values
      state.viewedCards.clear();
      state.viewedHotspots.clear();
      state.openedCapsulesCount = 0;
      state.viewedVersions.clear();
      state.noButtonAttempts = 0;
      state.enteredPasscode = "";
      state.candlesBlown = false;
      
      // 2. Reset HTML classes & styles across scenes
      // Scene 1 typewriter reset
      document.querySelectorAll("#scene-opening .typewriter-line").forEach(line => line.classList.remove("visible"));
      document.getElementById("opening-enter-btn").classList.remove("visible");
      document.getElementById("opening-subtext").classList.remove("visible");
      
      // Scene 2 cards reset
      document.querySelectorAll("#scene-2-cards .note-card-container").forEach(card => card.classList.remove("flipped"));
      document.getElementById("next-btn-2").classList.remove("visible");
      
      // Scene 3 bubble reset
      document.querySelectorAll("#scene-3-bubbles .realization-bubble").forEach(b => b.classList.remove("visible"));
      document.getElementById("next-btn-3").classList.remove("visible");
      
      // Scene 4 map reset
      document.getElementById("mumbai-detail-modal").classList.remove("open");
      document.getElementById("next-btn-4").classList.remove("visible");
      
      // Scene 5 vending machine reset
      document.getElementById("capsule-dial").style.transform = "rotate(0deg)";
      const droppedCapsule = document.getElementById("dropped-capsule-item");
      droppedCapsule.classList.remove("drop");
      droppedCapsule.style.display = "none";
      document.getElementById("capsule-memory-scroll").classList.remove("reveal");
      document.getElementById("next-btn-5").classList.remove("visible");
      
      // Scene 6 versions reset
      const tabs = document.querySelectorAll("#scene-6-tabs .version-tab-btn");
      tabs.forEach(t => t.classList.remove("active"));
      tabs[0].classList.add("active");
      const panes = document.querySelectorAll("#scene-6-panes .version-text-pane");
      panes.forEach(p => p.classList.remove("active"));
      panes[0].classList.add("active");
      document.getElementById("next-btn-6").classList.remove("visible");
      
      // Scene 7 imagination reset
      document.getElementById("folded-note-envelope").classList.remove("open");
      document.getElementById("imagination-intro").style.display = "block";
      document.getElementById("imagination-gallery").style.display = "none";
      document.getElementById("next-btn-7").classList.remove("visible");
      
      // Scene 8 video screening reset
      document.getElementById("suriya-play-btn").style.display = "inline-block";
      document.getElementById("suriya-play-btn").style.opacity = "1";
      document.getElementById("suriya-play-btn").style.pointerEvents = "all";
      document.getElementById("suriya-subtitle-box").style.display = "none";
      document.getElementById("suriya-wish-screen").classList.remove("playing");
      document.getElementById("next-btn-8").classList.remove("visible");
      
      // Scene 9 future reset
      resetFutureQuestion();
      document.getElementById("next-btn-9").classList.remove("visible");
      
      // Scene 10 letter reset
      document.getElementById("unlock-input-section").style.display = "flex";
      document.getElementById("birthday-envelope-wrapper").style.display = "none";
      document.querySelector(".letter-envelope").classList.remove("open");
      document.getElementById("birthday-letter-modal").classList.remove("open");
      document.getElementById("next-btn-10").classList.remove("visible");
      
      // Scene 11 & 12 cake reset
      document.querySelectorAll(".candle-flame").forEach(f => f.classList.remove("blown"));
      document.getElementById("blow-candles-btn").style.display = "inline-block";
      
      // Scene 13 ending reset
      document.querySelectorAll("#scene-13-messages .final-text-line").forEach(line => line.classList.remove("visible"));
      document.querySelectorAll("#scene-13-wishes p").forEach(p => p.classList.remove("visible"));
      document.getElementById("mumbai-waiting-line").classList.remove("visible");
      restartBtn.style.opacity = "0";
      restartBtn.style.transform = "translateY(20px)";
      restartBtn.style.pointerEvents = "none";
      
      // 3. Clear canvas constellation particles & reset backdrop
      state.canvasParticles.clearConstellation();
      
      // 4. Transition back to Scene 1
      transitionToScene(1);
    }, 600);
  });
}

/**
 * ==========================================================================
 * APP INITIALIZATION & BIND EVENTS
 * ==========================================================================
 */
function init() {
  // Initialize canvas particle manager
  state.canvasParticles = new ParticleEngine("ambient-canvas");
  state.canvasParticles.updateAndDraw();
  
  // Init Audio system
  AudioController.init();
  
  // Mouse parallax tracker
  window.addEventListener("mousemove", (e) => {
    state.mouse.x = e.clientX;
    state.mouse.y = e.clientY;
  });
  window.addEventListener("touchmove", (e) => {
    if (e.touches.length > 0) {
      state.mouse.x = e.touches[0].clientX;
      state.mouse.y = e.touches[0].clientY;
    }
  });
  
  // Wire up Enter button on Scene 1
  document.getElementById("opening-enter-btn").addEventListener("click", () => {
    SoundEngine.playEnter();
    // Show audio bar
    document.querySelector(".global-audio-widget").classList.add("visible");
    // Start music
    AudioController.fadeIn();
    transitionToScene(2);
  });
  
  // Wire up all next-scene navigation buttons
  document.querySelectorAll(".next-scene-btn[data-next]").forEach(btn => {
    btn.addEventListener("click", () => {
      SoundEngine.playClick();
      const nextScene = parseInt(btn.dataset.next);
      if (nextScene) transitionToScene(nextScene);
    });
  });
  
  // Setup card, pins, capsules, layout triggers
  setupScene2();
  setupScene4();
  setupScene5();
  setupScene6();
  setupScene7();
  setupVideoScreening();
  setupScene9();
  setupScene10();
  setupScene11();
  setupRestartJourney();
  
  // Set initial scene active
  transitionToScene(1);
}

// Fire up once window loaded
window.addEventListener("DOMContentLoaded", init);
