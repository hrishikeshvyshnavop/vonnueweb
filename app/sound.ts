/**
 * The forest's sound: a night forest made in the browser with Web Audio, so there is no audio
 * file to load or license. A river hum, wind in the canopy, crickets and now and then an owl.
 * The river swells while the camera flies over the water, and everything falls away in space.
 *
 * The visitor chooses sound at the gate ("Enter with audio") and can switch it with the
 * header toggle. Browsers only allow audio to start from a click or key press, so the audio
 * context is created inside those handlers.
 */

type Listener = (enabled: boolean) => void;

let enabled = false;
const listeners = new Set<Listener>();
let ambience: Ambience | undefined;

export function soundEnabled() {
  return enabled;
}

export function onSoundChange(listener: Listener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Turns the sound on or off. Call it from a click or key handler. */
export function setSound(next: boolean) {
  if (next && !ambience) {
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) return;
    ambience = createAmbience(new Context());
  }
  enabled = next;
  ambience?.setOn(next);
  listeners.forEach((listener) => listener(next));
}

/** Story position from the scene, so the sound can follow it. */
export function setSoundStory(river: number, outro: number, lake = 1) {
  ambience?.follow(river, outro, lake);
}

type Ambience = { setOn: (on: boolean) => void; follow: (river: number, outro: number, lake: number) => void };

function noiseBuffer(context: AudioContext, seconds: number, brown: boolean) {
  const buffer = context.createBuffer(2, context.sampleRate * seconds, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let last = 0;
    for (let index = 0; index < data.length; index++) {
      const white = Math.random() * 2 - 1;
      // Brown noise: each sample drifts from the last, which sounds like distant water.
      last = brown ? (last + 0.02 * white) / 1.02 : white;
      data[index] = brown ? last * 3.5 : white;
    }
  }
  return buffer;
}

function loop(context: AudioContext, buffer: AudioBuffer) {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.start();
  return source;
}

function lfo(context: AudioContext, rate: number, depth: number, target: AudioParam) {
  const oscillator = context.createOscillator();
  const amount = context.createGain();
  oscillator.frequency.value = rate;
  amount.gain.value = depth;
  oscillator.connect(amount).connect(target);
  oscillator.start();
}

function createAmbience(context: AudioContext): Ambience {
  const master = context.createGain();
  master.gain.value = 0;
  master.connect(context.destination);
  // The story's own level: full in the forest, faint out in space.
  const scene = context.createGain();
  scene.connect(master);

  // River: brown noise through a soft band, breathing slowly.
  const river = context.createGain();
  river.gain.value = 0.22;
  const riverBand = context.createBiquadFilter();
  riverBand.type = "lowpass";
  riverBand.frequency.value = 900;
  loop(context, noiseBuffer(context, 6, true)).connect(riverBand).connect(river).connect(scene);
  lfo(context, 0.11, 0.05, river.gain);

  // Wind: white noise through a low band whose cut-off drifts, so gusts rise and fall.
  const wind = context.createGain();
  wind.gain.value = 0.011;
  const windBand = context.createBiquadFilter();
  windBand.type = "bandpass";
  windBand.frequency.value = 300;
  windBand.Q.value = 0.6;
  loop(context, noiseBuffer(context, 5, false)).connect(windBand).connect(wind).connect(scene);
  lfo(context, 0.06, 140, windBand.frequency);
  lfo(context, 0.045, 0.006, wind.gain);

  // Crickets: a high tone pulsed in quick bursts, panned a little to each side.
  [[-0.6, 4520, 0], [0.55, 4870, 0.37]].forEach(([pan, pitch, offset]) => {
    const tone = context.createOscillator();
    tone.frequency.value = pitch;
    const pulse = context.createGain();
    pulse.gain.value = 0;
    const panner = context.createStereoPanner();
    panner.pan.value = pan;
    const level = context.createGain();
    level.gain.value = 0.012;
    tone.connect(pulse).connect(panner).connect(level).connect(scene);
    tone.start();
    // Each chirp is three quick pulses; chirps repeat about once a second.
    const chirp = (at: number) => {
      for (let pip = 0; pip < 3; pip++) {
        const start = at + pip * 0.045;
        pulse.gain.setValueAtTime(0, start);
        pulse.gain.linearRampToValueAtTime(1, start + 0.008);
        pulse.gain.linearRampToValueAtTime(0, start + 0.03);
      }
    };
    let next = context.currentTime + offset;
    window.setInterval(() => {
      while (next < context.currentTime + 2) {
        chirp(next);
        next += 0.9 + Math.random() * 0.5;
      }
    }, 500);
  });

  // An owl, far off, every half a minute or so.
  const owl = () => {
    const at = context.currentTime + 0.1;
    const panner = context.createStereoPanner();
    panner.pan.value = Math.random() * 1.6 - 0.8;
    panner.connect(scene);
    [0, 0.55].forEach((delay, call) => {
      const tone = context.createOscillator();
      const level = context.createGain();
      tone.type = "sine";
      tone.frequency.setValueAtTime(call ? 370 : 395, at + delay);
      tone.frequency.linearRampToValueAtTime(call ? 330 : 360, at + delay + 0.4);
      level.gain.setValueAtTime(0, at + delay);
      level.gain.linearRampToValueAtTime(0.05, at + delay + 0.08);
      level.gain.exponentialRampToValueAtTime(0.0001, at + delay + 0.5);
      tone.connect(level).connect(panner);
      tone.start(at + delay);
      tone.stop(at + delay + 0.55);
    });
    window.setTimeout(owl, 22000 + Math.random() * 20000);
  };
  window.setTimeout(owl, 9000);

  // A peacock, far off across the forest: the rising, nasal "may-awe" cry, two or three
  // times in a row, softened by distance (a low-pass and a faint repeat off the trees).
  const peacock = () => {
    const at = context.currentTime + 0.1;
    const panner = context.createStereoPanner();
    panner.pan.value = Math.random() * 1.4 - 0.7;
    const distance = context.createBiquadFilter();
    distance.type = "lowpass";
    distance.frequency.value = 2400;
    const echo = context.createDelay(1);
    echo.delayTime.value = 0.32;
    const echoLevel = context.createGain();
    echoLevel.gain.value = 0.22;
    distance.connect(panner);
    distance.connect(echo).connect(echoLevel).connect(panner);
    panner.connect(scene);
    const calls = 2 + Math.floor(Math.random() * 2);
    for (let call = 0; call < calls; call++) {
      const start = at + call * 0.95;
      const tone = context.createOscillator();
      const voice = context.createBiquadFilter();
      const level = context.createGain();
      tone.type = "sawtooth";
      // "may": a short low note, then "awe": a sharp rise and a falling tail.
      tone.frequency.setValueAtTime(520, start);
      tone.frequency.linearRampToValueAtTime(560, start + 0.12);
      tone.frequency.setValueAtTime(640, start + 0.16);
      tone.frequency.linearRampToValueAtTime(980, start + 0.3);
      tone.frequency.exponentialRampToValueAtTime(760, start + 0.62);
      voice.type = "bandpass";
      voice.frequency.value = 1300;
      voice.Q.value = 3;
      level.gain.setValueAtTime(0, start);
      level.gain.linearRampToValueAtTime(0.018, start + 0.04);
      level.gain.linearRampToValueAtTime(0.008, start + 0.14);
      level.gain.linearRampToValueAtTime(0.03, start + 0.24);
      level.gain.exponentialRampToValueAtTime(0.0001, start + 0.7);
      tone.connect(voice).connect(level).connect(distance);
      tone.start(start);
      tone.stop(start + 0.75);
    }
    window.setTimeout(peacock, 35000 + Math.random() * 30000);
  };
  window.setTimeout(peacock, 16000);

  // Pause the whole thing while the tab is hidden.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void context.suspend();
    else if (enabled) void context.resume();
  });

  return {
    setOn(on) {
      if (on) void context.resume();
      master.gain.cancelScheduledValues(context.currentTime);
      master.gain.setTargetAtTime(on ? 0.9 : 0, context.currentTime, on ? 0.8 : 0.25);
    },
    follow(riverProgress, outro, lake) {
      // Water is loudest over the opening lake and during the river flight.
      const overWater = lake < 1 || (riverProgress > 0 && riverProgress < 1);
      river.gain.setTargetAtTime(overWater ? 0.5 : 0.22, context.currentTime, 0.6);
      scene.gain.setTargetAtTime(Math.max(0.12, 1 - outro * 2.2), context.currentTime, 0.6);
    },
  };
}
