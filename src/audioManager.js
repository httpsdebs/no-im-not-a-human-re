// Referência funcional para src/audioManager.js — Vigília Solar
// Resolve carregamento local via HTMLAudioElement + WebAudio BiquadFilter (sem estourar RAM)
// e codifica caracteres especiais (： e —) nos nomes dos arquivos MP3.

const SCENE_PREFIXES = {
  intro: ['02'],
  menu: ['03', '02'],
  day_house: ['04', '16'],
  inspection_closeup: ['05', '16'],
  gun_decision: ['06'],
  night_peephole_1: ['07'],
  night_peephole_2: ['11'],
  night_peephole_3: ['21'],
  night_peephole_4: ['26'],
  special_pale_visitor: ['05', '24'],
  special_fema: ['09'],
  special_cult: ['19'],
  special_vigilante: ['20'],
  ending_humans: ['08'],
  ending_alone: ['10'],
  ending_visitors: ['12'],
  ending_vigilante: ['23'],
  ending_fema: ['27'],
  credits: ['32']
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.filterNode = null;
    this.trackMap = new Map(); // prefixo ('02'..'34') -> URL (relativa ou ObjectURL)
    this.currentAudio = null;
    this.currentSourceNode = null;
    this.currentScene = 'menu';
    this.volume = 0.75;
    this.muted = false;
    this.manifestChecked = false;
    this.droneOsc = null;
  }

  async initManifest() {
    if (this.manifestChecked) return;
    this.manifestChecked = true;
    const candidates = ['./trilha_manifest.json', './trilha/manifest.json'];
    for (const url of candidates) {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) continue;
        const list = await res.json();
        if (Array.isArray(list) && list.length > 0) {
          for (const filename of list) {
            const match = String(filename).match(/^(\d{2})/);
            if (!match || match[1] === '01') continue;
            const encodedPath = `./trilha/${encodeURIComponent(filename)}`;
            this.trackMap.set(match[1], encodedPath);
          }
          break;
        }
      } catch (_) {
        // Ambiente sem servidor local (ex.: GitHub Pages)
      }
    }
  }

  loadLocalFolder(fileList) {
    const files = Array.from(fileList || []);
    let count = 0;
    for (const file of files) {
      const match = file.name.match(/^(\d{2})/);
      if (!match || match[1] === '01') continue;
      if (!/\.(mp3|ogg|wav|m4a)$/i.test(file.name)) continue;
      const blobUrl = URL.createObjectURL(file);
      this.trackMap.set(match[1], blobUrl);
      count++;
    }
    if (count > 0 && this.ctx) {
      this.setScene(this.currentScene, 1, true);
    }
    return count;
  }

  async unlock() {
    await this.initManifest();
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.filterNode = this.ctx.createBiquadFilter();
      this.filterNode.type = 'lowpass';
      this.filterNode.frequency.value = 18000;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.filterNode.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    if (!this.currentAudio) {
      await this.setScene(this.currentScene, 1, true);
    }
  }

  resolveTrackUrl(sceneKey, dayNumber = 1) {
    let key = sceneKey;
    if (sceneKey === 'night_peephole') {
      const idx = Math.min(4, Math.max(1, Math.ceil(dayNumber / 2)));
      key = `night_peephole_${idx}`;
    }
    const prefixes = SCENE_PREFIXES[key] || ['03'];
    for (const p of prefixes) {
      if (this.trackMap.has(p)) return this.trackMap.get(p);
    }
    // Fallback para primeira faixa disponível
    const first = this.trackMap.values().next();
    return first.done ? null : first.value;
  }

  async setScene(sceneKey, dayNumber = 1, forceRestart = false) {
    this.currentScene = sceneKey;
    if (!this.ctx) return;

    const url = this.resolveTrackUrl(sceneKey, dayNumber);
    if (!url) {
      this.startProceduralDrone();
      return;
    }

    this.stopProceduralDrone();
    if (!forceRestart && this.currentAudio && this.currentAudio.dataset.srcUrl === url) {
      if (this.currentAudio.paused) {
        await this.currentAudio.play().catch(() => {});
      }
      return;
    }

    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.src = '';
      this.currentAudio = null;
    }

    const audio = new Audio();
    audio.src = url;
    audio.dataset.srcUrl = url;
    audio.loop = !sceneKey.startsWith('ending_');
    audio.crossOrigin = 'anonymous';

    const source = this.ctx.createMediaElementSource(audio);
    source.connect(this.filterNode);
    this.currentAudio = audio;
    this.currentSourceNode = source;

    await audio.play().catch(() => {
      // Caso o navegador ainda exija interação, toca no próximo clique
    });
  }

  setDoorClosed(isClosed) {
    if (!this.filterNode || !this.ctx) return;
    const targetFreq = isClosed ? 680 : 18000;
    this.filterNode.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.25);
  }

  setParanoia(level) {
    if (!this.currentAudio) return;
    // Leve variação de velocidade/afinação conforme a tensão (0.0 a 1.0)
    const clamped = Math.max(0, Math.min(1, level));
    this.currentAudio.playbackRate = 1.0 - clamped * 0.045;
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.08);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    this.setVolume(this.volume);
    return this.muted;
  }

  startProceduralDrone() {
    if (this.droneOsc || !this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 54;
    gain.gain.value = 0.05;
    osc.connect(gain);
    gain.connect(this.filterNode);
    osc.start();
    this.droneOsc = osc;
  }

  stopProceduralDrone() {
    if (!this.droneOsc) return;
    try { this.droneOsc.stop(); } catch (_) {}
    this.droneOsc = null;
  }

  playSfx(type) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);

    if (type === 'knock') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
      gain.gain.setValueAtTime(0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (type === 'camera_flash') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1600, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.22);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (type === 'gunshot') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(24, now + 0.35);
      gain.gain.setValueAtTime(0.6, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.start(now);
      osc.stop(now + 0.4);
    } else {
      osc.type = 'square';
      osc.frequency.setValueAtTime(520, now);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      osc.start(now);
      osc.stop(now + 0.035);
    }
  }
}
