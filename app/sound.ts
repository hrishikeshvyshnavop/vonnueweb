/**
 * The forest's sound: a glowing night forest made in the browser with Web Audio, so there is no
 * audio file to load or license. Wind in the leaves, a low warm drone, crickets, a far-off owl and
 * peacock, and small glassy notes, as if the points of light rang. Walking brings more of them and
 * stirs the leaves; at the end, as the view lifts to the crowns, everything brightens.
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

/** How far the walk has come (0–1) and how briskly it goes (0–1), so the sound can follow it. */
export function setSoundStory(walk: number, pace: number) {
  ambience?.follow(walk, pace);
}

type Ambience = { setOn: (on: boolean) => void; follow: (walk: number, pace: number) => void };

function noiseBuffer(context: AudioContext, seconds: number, brown: boolean) {
  const buffer = context.createBuffer(2, context.sampleRate * seconds, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let last = 0;
    for (let index = 0; index < data.length; index++) {
      const white = Math.random() * 2 - 1;
      // Brown noise: each sample drifts from the last, which sounds soft and far away.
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
  const scene = context.createGain();
  scene.connect(master);
  let pace = 0;
  let walk = 0;

  // Night air: a very low, soft bed under everything.
  const air = context.createGain();
  air.gain.value = 0.1;
  const airBand = context.createBiquadFilter();
  airBand.type = "lowpass";
  airBand.frequency.value = 220;
  loop(context, noiseBuffer(context, 6, true)).connect(airBand).connect(air).connect(scene);

  // Wind in the leaves: two bands of noise, one to each side, swelling at their own slow rates.
  const leaves = context.createGain();
  leaves.gain.value = 0.6;
  leaves.connect(scene);
  const rustle = noiseBuffer(context, 7, false);
  [[-0.7, 1500, 0.071], [0.7, 2100, 0.053]].forEach(([pan, pitch, rate]) => {
    const band = context.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = pitch;
    band.Q.value = 0.5;
    const swell = context.createGain();
    swell.gain.value = 0.009;
    const panner = context.createStereoPanner();
    panner.pan.value = pan;
    const source = loop(context, rustle);
    source.playbackRate.value = 1 + pan * 0.06;
    source.connect(band).connect(swell).connect(panner).connect(leaves);
    lfo(context, rate, 0.007, swell.gain);
    lfo(context, rate * 0.7, 500, band.frequency);
  });

  // The glow: a low open chord, each voice drifting in and out, opening up toward the end.
  const glow = context.createBiquadFilter();
  glow.type = "lowpass";
  glow.frequency.value = 380;
  const glowLevel = context.createGain();
  glowLevel.gain.value = 0.8;
  glow.connect(glowLevel).connect(scene);
  [73.42, 110, 146.83, 220, 329.63].forEach((pitch, voice) => {
    const level = context.createGain();
    level.gain.value = 0.02 / (1 + voice * 0.35);
    for (const detune of [-5, 5]) {
      const tone = context.createOscillator();
      tone.type = "triangle";
      tone.frequency.value = pitch;
      tone.detune.value = detune;
      tone.connect(level);
      tone.start();
    }
    lfo(context, 0.031 + voice * 0.013, 0.012 / (1 + voice * 0.35), level.gain);
    level.connect(glow);
  });

  // Points of light: soft glassy notes that ring on among the trees, more of them while walking.
  const ring = context.createGain();
  ring.connect(scene);
  const echo = context.createDelay(2);
  echo.delayTime.value = 0.47;
  const again = context.createGain();
  again.gain.value = 0.42;
  const dull = context.createBiquadFilter();
  dull.type = "lowpass";
  dull.frequency.value = 2200;
  ring.connect(echo).connect(dull).connect(again).connect(echo);
  again.connect(scene);
  const scale = [587.33, 659.26, 880, 987.77, 1174.66, 1318.51, 1760];
  const note = () => {
    if (context.state === "running" && enabled) {
      const at = context.currentTime + 0.05;
      const pitch = scale[Math.min(scale.length - 1, Math.floor(Math.random() * 5 + walk * 2.5))];
      const panner = context.createStereoPanner();
      panner.pan.value = Math.random() * 1.6 - 0.8;
      panner.connect(ring);
      const loud = 0.008 + Math.random() * 0.009;
      // A bell's second, higher tone dies away sooner than its first.
      [[1, 1, 2.6], [2.76, 0.22, 0.7]].forEach(([ratio, share, long]) => {
        const tone = context.createOscillator();
        const level = context.createGain();
        tone.frequency.value = pitch * ratio;
        level.gain.setValueAtTime(0, at);
        level.gain.linearRampToValueAtTime(loud * share, at + 0.02);
        level.gain.exponentialRampToValueAtTime(0.00001, at + long);
        tone.connect(level).connect(panner);
        tone.start(at);
        tone.stop(at + long + 0.05);
      });
    }
    window.setTimeout(note, (2600 + Math.random() * 3400) * (1 - 0.82 * pace));
  };
  window.setTimeout(note, 1500);

  // Crickets: a high tone pulsed in quick bursts, panned a little to each side.
  [[-0.6, 4520, 0], [0.55, 4870, 0.37]].forEach(([pan, pitch, offset]) => {
    const tone = context.createOscillator();
    tone.frequency.value = pitch;
    const pulse = context.createGain();
    pulse.gain.value = 0;
    const panner = context.createStereoPanner();
    panner.pan.value = pan;
    const level = context.createGain();
    level.gain.value = 0.005;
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
    if (context.state !== "running") return void window.setTimeout(owl, 5000);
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
    if (context.state !== "running") return void window.setTimeout(peacock, 5000);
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
    follow(nextWalk, nextPace) {
      walk = nextWalk;
      pace = nextPace;
      const now = context.currentTime;
      // Passing by stirs the leaves a little; under the crowns the chord opens up.
      leaves.gain.setTargetAtTime(0.6 + 0.5 * pace + 0.35 * Math.max(0, (walk - 0.85) / 0.15), now, 0.8);
      glow.frequency.setTargetAtTime(380 + 260 * pace + 900 * Math.max(0, (walk - 0.8) / 0.2), now, 1.5);
    },
  };
}
