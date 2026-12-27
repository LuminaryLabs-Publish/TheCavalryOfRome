// The one-shot voices share decoded audio. Music and ambience change at
// independent rates, so weather never restarts for an order or its report.
export const musicScenes = [
  "title",
  "camp",
  "road",
  "tension",
  "battle",
  "defeat",
  "triumph",
  "credits",
];
const weatherBeds = {
  snow: "wind",
  rain: "rain",
  sun: "wind",
  coast: "sea",
  dust: "wind",
  mist: "sea",
};
const cues = {
  click: ["cloth", 0.04, 0.135, 0.45, 1.7],
  page: ["cloth", 1, 0.41, 0.75],
  card: ["cloth", 1.8, 0.29, 0.8, 1.4],
  standard: ["cloth", 0.1, 1.2, 0.8],
  coin: ["coin", 0.0, 0.48, 0.61],
  recruit: ["step", 0.01, 1.33, 0.81],
  horn: ["horn", 0.03, 2.55, 0.64],
  win: ["horn", 0, 2.8, 0.62, 1.12],
  rally: ["horn", 0.04, 1.25, 0.59, 1.26],
  defeat: ["horn", 0.08, 1.83, 0.44, 0.71],
  rest: ["fire", 0.24, 2.65, 0.64],
  march: ["hoof", 0.02, 2.1, 0.71],
  hoof: ["hoof", 0, 0.68, 0.81],
  step: ["step", 0, 0.66, 0.74],
  arrow: ["arrow", 0, 0.71, 0.8],
  charge: ["hoof", 1.12, 1.45, 0.96, 1.23],
  clash: ["clash", 0, 1.12, 0.96],
  impact: ["clash", 2, 0.98, 0.79, 0.77],
  rout: ["step", 1.45, 1.72, 0.73, 1.4],
  water: ["sea", 0.5, 1.14, 0.82],
};
export const files = [
  ...new Set([
    ...musicScenes,
    ...Object.values(cues).map((c) => c[0]),
    "wind",
    "rain",
    "campfire",
  ]),
];
export function createSound(settings) {
  let ctx,
    main,
    limiter,
    channel = {},
    scene = "title",
    weather = "sun",
    closed = false;
  const cache = new Map(),
    loops = {},
    last = {},
    voices = new Set();
  function clip(id) {
    if (!cache.has(id))
      cache.set(
        id,
        fetch(new URL("sound/" + id + ".mp3", import.meta.url))
          .then((r) => {
            if (!r.ok) throw Error(id);
            return r.arrayBuffer();
          })
          .then((bytes) => ctx.decodeAudioData(bytes))
          .catch(() => null),
      );
    return cache.get(id);
  }
  function bus(target) {
    const node = ctx.createGain();
    node.connect(target);
    return node;
  }
  function volume(node, val, ms = 0.06) {
    node.gain.cancelScheduledValues(ctx.currentTime);
    node.gain.setTargetAtTime(val, ctx.currentTime, ms);
  }
  function sync() {
    if (!ctx || closed) return;
    const scalar = (key, d) =>
      Math.max(0, Math.min(1, Number(settings[key] ?? d)));
    const night = !!settings.night;
    limiter.threshold.setTargetAtTime(night ? -32 : -9, ctx.currentTime, 0.1);
    limiter.ratio.setTargetAtTime(night ? 8 : 3, ctx.currentTime, 0.1);
    limiter.knee.setTargetAtTime(night ? 18 : 8, ctx.currentTime, 0.1);
    volume(main, document.hidden ? 0 : night ? 0.64 : 0.88);
    volume(
      channel.music,
      settings.music === false ? 0 : 0.43 * scalar("musicVolume", 0.71),
    );
    volume(
      channel.ambience,
      settings.ambience === false ? 0 : 0.46 * scalar("ambienceVolume", 0.58),
    );
    volume(
      channel.effects,
      settings.sound === false ? 0 : 0.76 * scalar("effectsVolume", 0.87),
    );
    setScene(scene, weather);
  }
  function unlock() {
    if (closed || !window.AudioContext) return;
    if (!ctx) {
      ctx = new AudioContext();
      limiter = ctx.createDynamicsCompressor();
      limiter.connect(ctx.destination);
      main = bus(limiter);
      for (const key of ["music", "effects", "ambience"])
        channel[key] = bus(main);
      sync();
      for (const id of [
        "click",
        "hoof",
        "clash",
        "arrow",
        "cloth",
        "horn",
        "step",
        "coin",
      ])
        if (id !== "click") clip(id);
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  }
  async function change(name, id) {
    if (!ctx || closed || loops[name]?.id === id) return;
    const old = loops[name],
      entry = { id };
    loops[name] = entry;
    if (old) {
      clearTimeout(old.timer);
      for (const v of old.active ?? []) {
        volume(v.g, 0, 0.22);
        v.src.stop(ctx.currentTime + 1.25);
      }
    }
    if (!id) return;
    const buffer = await clip(id);
    if (!buffer || closed || entry !== loops[name]) return;
    entry.active = new Set();
    const playNext = () => {
      if (closed || loops[name] !== entry) return;
      const src = ctx.createBufferSource(),
        g = bus(channel[name]),
        v = { src, g };
      entry.active.add(v);
      const time = ctx.currentTime,
        duration = buffer.duration,
        blend = Math.min(0.85, duration / 5);
      src.buffer = buffer;
      src.connect(g);
      g.gain
        .setValueAtTime(0, time)
        .linearRampToValueAtTime(1, time + blend)
        .setValueAtTime(1, time + duration - blend)
        .linearRampToValueAtTime(0, time + duration);
      src.onended = () => {
        src.disconnect();
        g.disconnect();
        entry.active.delete(v);
      };
      src.start(time);
      entry.timer = setTimeout(playNext, (duration - blend) * 1000);
    };
    playNext();
  }
  function setScene(name, climate = weather) {
    scene = name;
    weather = climate;
    const track =
      name === "march" ? "road" : musicScenes.includes(name) ? name : "title";
    change("music", settings.music === false ? null : track);
    change(
      "ambience",
      settings.ambience === false
        ? null
        : name === "camp"
          ? "campfire"
          : (weatherBeds[weather] ?? "wind"),
    );
  }
  async function play(id, pan = 0) {
    const sound = cues[id];
    if (!sound || !ctx || closed || settings.sound === false || document.hidden)
      return;
    if (ctx.currentTime - (last[id] ?? -1) < 0.068 || voices.size >= 18) return;
    last[id] = ctx.currentTime;
    let [sample, start, duration, gain, rate = 1] = sound;
    const buffer = await clip(sample);
    if (!buffer || closed || voices.size >= 18) return;
    const node = ctx.createBufferSource(),
      g = ctx.createGain(),
      pos = ctx.createStereoPanner();
    pos.pan.value = Math.min(0.88, Math.max(-0.88, Number(pan) || 0));
    node.buffer = buffer;
    node.playbackRate.value = rate * (0.96 + 0.08 * Math.random());
    if (id === "hoof" || id === "step")
      start += Math.floor(Math.random() * 4) * 0.5;
    const t = ctx.currentTime,
      len = duration / node.playbackRate.value;
    g.gain
      .setValueAtTime(0, t)
      .linearRampToValueAtTime(gain, t + 0.006)
      .setValueAtTime(gain, t + len * 0.68)
      .linearRampToValueAtTime(0, t + len);
    node.connect(g).connect(pos).connect(channel.effects);
    voices.add(node);
    node.onended = () => {
      node.disconnect();
      g.disconnect();
      pos.disconnect();
      voices.delete(node);
    };
    node.start(t, start, duration);
  }
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pointerdown", unlock, { once: true });
  window.addEventListener("keydown", unlock, { once: true });
  return {
    unlock,
    setScene,
    sync,
    play,
    destroy() {
      closed = true;
      document.removeEventListener("visibilitychange", sync);
      for (const v of Object.values(loops)) clearTimeout(v.timer);
      ctx?.close();
      cache.clear();
    },
  };
}
