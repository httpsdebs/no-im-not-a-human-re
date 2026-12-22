export const SOUNDTRACK_TRACKS = {
  menu: "",
  night_vigil: "",
  inspection: "",
  radio_broadcast: "",
  ending: "",
};
const local = {},
  video = document.querySelector("#video");
let ctx,
  filter,
  bed,
  source,
  scene = "menu",
  enabled = false,
  player,
  version = 0,
  stress = 0;
function tone(freq, level, length, delay = 0) {
  const osc = ctx.createOscillator(),
    gain = ctx.createGain(),
    now = ctx.currentTime + delay;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(level, now);
  osc.connect(gain).connect(bed);
  osc.start(now);
  if (length) {
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    osc.stop(now + length);
  }
}
function init() {
  ctx = new AudioContext();
  filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.connect(ctx.destination);
  bed = ctx.createGain();
  bed.connect(filter);
  tone(48, 0.08);
  tone(49, 0.055);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  noise
    .getChannelData(0)
    .forEach((_, i, data) => (data[i] = (Math.random() - 0.5) * 0.035));
  const hiss = ctx.createBufferSource();
  hiss.buffer = noise;
  hiss.loop = true;
  hiss.connect(bed);
  hiss.start();
  setInterval(() => {
    if (ctx.state === "running") {
      tone(72, 0.12, 0.19);
      tone(64, 0.07, 0.16, 0.22);
    }
  }, 1250);
}
let api;
function youtube() {
  return (api ??= new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = resolve;
    const js = document.createElement("script");
    js.src = "https://www.youtube.com/iframe_api";
    js.onerror = reject;
    document.head.append(js);
  }));
}
function fade(p, up) {
  let i = 0;
  const timer = setInterval(() => {
    if (!p.setVolume) {
      clearInterval(timer);
      return;
    }
    p.setVolume(up ? ++i * 4 : 40 - ++i * 4);
    if (i === 10) {
      clearInterval(timer);
      if (!up) p.destroy();
    }
  }, 60);
}
async function play() {
  if (!ctx) return;
  const token = ++version,
    now = ctx.currentTime;
  if (player) {
    fade(player, false);
    player = null;
  }
  if (source) {
    source.volume.gain.setTargetAtTime(0, now, 0.1);
    source.stop(now + 0.6);
    source = null;
  }
  bed.gain.setTargetAtTime(1, now, 0.1);
  if (!enabled) return;
  if (local[scene]) {
    source = ctx.createBufferSource();
    source.buffer = local[scene];
    source.loop = true;
    source.volume = ctx.createGain();
    source.volume.gain.value = 0;
    source.volume.gain.linearRampToValueAtTime(0.45, now + 0.6);
    source.detune.value = -stress * 6;
    source.connect(source.volume).connect(filter);
    source.start();
    return;
  }
  const id = SOUNDTRACK_TRACKS[scene];
  if (!id || !navigator.onLine) return;
  try {
    await youtube();
    if (token !== version) return;
    const div = document.createElement("div");
    video.append(div);
    player = new YT.Player(div, {
      width: 320,
      height: 210,
      videoId: id,
      playerVars: { loop: 1, playlist: id },
      events: {
        onReady: ({ target }) => {
          if (token === version && !document.hidden) {
            target.setVolume(0);
            target.playVideo();
          }
        },
        onStateChange: ({ data, target }) => {
          if (token !== version) return;
          bed.gain.setTargetAtTime(
            data === 1 ? 0.02 : 1,
            ctx.currentTime,
            0.18,
          );
          if (data === 1) fade(target, true);
        },
        onError: () => {
          if (token === version) bed.gain.value = 1;
        },
      },
    });
  } catch {
    bed.gain.value = 1;
  }
}
export function update(next, pressure) {
  stress = pressure;
  const changed = scene !== next;
  scene = next;
  if (!ctx) return;
  filter.frequency.setTargetAtTime(
    next === "inspection" ? 6000 : 480,
    ctx.currentTime,
    0.1,
  );
  if (source) source.detune.value = -pressure * 6;
  if (changed) play();
  if (changed && scene === "night_vigil") {
    tone(120, 0.32, 0.14);
    tone(96, 0.3, 0.17, 0.3);
  }
}
export function toggle(force) {
  if (!ctx) init();
  enabled = force === true || !enabled;
  if (enabled) {
    ctx.resume();
    update(scene, stress);
    play();
  } else {
    ctx.suspend();
    player?.pauseVideo?.();
  }
}
export async function assign(key, value) {
  toggle(true);
  if (typeof value === "string") {
    const id = value
      .trim()
      .match(/(?:^|v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})(?:$|[?&#])/);
    if (!id && value.trim()) throw Error();
    SOUNDTRACK_TRACKS[key] = id?.[1] || "";
    delete local[key];
  } else local[key] = await ctx.decodeAudioData(await value.arrayBuffer());
  play();
}
document.addEventListener("visibilitychange", () => {
  if (!enabled) return;
  if (document.hidden) {
    ctx.suspend();
    player?.pauseVideo?.();
  } else {
    ctx.resume();
    player?.playVideo?.();
  }
});
