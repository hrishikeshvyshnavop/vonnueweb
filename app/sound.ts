/**
 * The forest's sound: a glowing night forest made in the browser with Web Audio, so there is no
 * audio file to load or license. Wind in the leaves, a low warm drone, crickets, a far-off owl and
 * peacock, and small glassy notes, as if the points of light rang. Walking brings more of them and
 * stirs the leaves, and the river is heard as it comes near; at the end, as the view lifts to the
 * crowns, everything brightens.
 *
 * On the preloader there are soft keys under the typing and a slow, quiet tune, with the forest far
 * behind them; as the hill comes in, a chord opens and the forest comes near.
 *
 * Most browsers only let sound start from a click or key press. So it starts by itself where that is
 * allowed, and otherwise with the first click or key on the preloader. The icon in the corner switches it.
 */

type Listener = (enabled: boolean) => void;

let enabled = false;
const listeners = new Set<Listener>();
let ambience: Ambience | undefined;
let opening: Opening | undefined;

/** The preloader's typing: when each letter comes, and how long the typing has run (undefined if it does not), both in milliseconds. */
type Opening = { letters: { letter: string; at: number }[]; elapsed: () => Promise<number | undefined> };

const choice = "vonnue-sound";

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
  try { localStorage.setItem(choice, next ? "on" : "off"); } catch {}
  ambience?.setOn(next);
  if (next && opening) ambience?.open(opening);
  listeners.forEach((listener) => listener(next));
}

/** The preloader is up: its sounds play as soon as sound may. Returns what to do when it is taken away. */
export function openSound(next: Opening) {
  opening = next;
  let over = false;
  const begin = () => { if (!over && !enabled) setSound(true); };
  const onGesture = (event: Event) => {
    // The icon does its own switching, and these keys are for moving about.
    if (event.target instanceof Element && event.target.closest(".sound-button")) return void stopWaiting();
    if (event instanceof KeyboardEvent && (event.repeat || event.ctrlKey || event.metaKey || event.altKey || ["Tab", "Escape", "Shift", "Control", "Alt", "Meta"].includes(event.key))) return;
    stopWaiting();
    begin();
  };
  const stopWaiting = () => {
    window.removeEventListener("click", onGesture);
    window.removeEventListener("keydown", onGesture);
  };
  window.addEventListener("click", onGesture);
  window.addEventListener("keydown", onGesture);

  // A context that runs without any click shows that sound is allowed here. Not for those who turned it off.
  let refused = false;
  try { refused = localStorage.getItem(choice) === "off"; } catch {}
  const probe = !refused && !enabled && window.AudioContext ? new AudioContext() : undefined;
  const heard = () => {
    if (probe?.state !== "running") return;
    void probe.close();
    begin();
  };
  probe?.addEventListener("statechange", heard);
  heard();

  return () => {
    over = true;
    opening = undefined;
    stopWaiting();
    if (probe && probe.state !== "closed") void probe.close();
  };
}

/** The preloader clears: its tune ends on an open chord, and the forest comes near. */
export function endOpening() {
  opening = undefined;
  ambience?.arrive();
}

/** How far the walk has come (0–1), how briskly it goes, how near the river is and how deep
 * underground the view is (all 0–1), so the sound can follow. */
export function setSoundStory(walk: number, pace: number, river: number, below: number) {
  ambience?.follow(walk, pace, river, below);
}

type Ambience = {
  setOn: (on: boolean) => void;
  open: (opening: Opening) => void;
  arrive: () => void;
  follow: (walk: number, pace: number, river: number, below: number) => void;
};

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
  // Underground, the forest is heard only dully, through the soil; the glow and its notes stay clear.
  const soil = context.createBiquadFilter();
  soil.type = "lowpass";
  soil.frequency.value = 18000;
  const muffled = context.createGain();
  // While the preloader is up, the forest is only just heard.
  const distance = context.createGain();
  distance.gain.value = opening ? 0.3 : 1;
  scene.connect(soil).connect(muffled).connect(distance).connect(master);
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

  // The river, heard only near it: a soft low flow, and a lighter ripple that comes and goes over it.
  const water = context.createGain();
  water.gain.value = 0;
  water.connect(scene);
  const flow = context.createBiquadFilter();
  flow.type = "lowpass";
  flow.frequency.value = 750;
  loop(context, noiseBuffer(context, 6, true)).connect(flow).connect(water);
  const ripple = context.createBiquadFilter();
  ripple.type = "bandpass";
  ripple.frequency.value = 1150;
  ripple.Q.value = 2.2;
  const rippleLevel = context.createGain();
  rippleLevel.gain.value = 0.045;
  loop(context, rustle).connect(ripple).connect(rippleLevel).connect(water);
  lfo(context, 0.37, 260, ripple.frequency);
  lfo(context, 0.23, 0.025, rippleLevel.gain);

  // The glow: a low open chord, each voice drifting in and out, opening up toward the end.
  const glow = context.createBiquadFilter();
  glow.type = "lowpass";
  glow.frequency.value = 380;
  const glowLevel = context.createGain();
  glowLevel.gain.value = 0.8;
  glow.connect(glowLevel).connect(master);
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
  ring.connect(master);
  const echo = context.createDelay(2);
  echo.delayTime.value = 0.47;
  const again = context.createGain();
  again.gain.value = 0.42;
  const dull = context.createBiquadFilter();
  dull.type = "lowpass";
  dull.frequency.value = 2200;
  ring.connect(echo).connect(dull).connect(again).connect(echo);
  again.connect(master);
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

  // The preloader's keys. They have their own way out, as the rest fades in too slowly for them.
  const keys = context.createGain();
  keys.gain.value = 0;
  keys.connect(context.destination);
  const tap = noiseBuffer(context, 0.5, false);
  const key = (at: number, letter: string) => {
    const stop = letter === ".";
    const loud = (stop ? 0.075 : 0.04) * (0.7 + Math.random() * 0.6);
    const panner = context.createStereoPanner();
    panner.pan.value = Math.random() * 0.3 - 0.15;
    panner.connect(keys);
    // The tap itself, then the small wooden body under it.
    const click = context.createBufferSource();
    click.buffer = tap;
    const band = context.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = (stop ? 1300 : 2100) + Math.random() * 900;
    band.Q.value = 1.1;
    const clickLevel = context.createGain();
    clickLevel.gain.setValueAtTime(loud * 2.6, at);
    clickLevel.gain.exponentialRampToValueAtTime(0.0001, at + 0.028);
    click.connect(band).connect(clickLevel).connect(panner);
    click.start(at, Math.random() * 0.4, 0.04);
    const body = context.createOscillator();
    const bodyLevel = context.createGain();
    body.frequency.setValueAtTime((stop ? 150 : 210) + Math.random() * 40, at);
    body.frequency.exponentialRampToValueAtTime(95, at + 0.06);
    bodyLevel.gain.setValueAtTime(loud, at);
    bodyLevel.gain.exponentialRampToValueAtTime(0.0001, at + 0.075);
    body.connect(bodyLevel).connect(panner);
    body.start(at);
    body.stop(at + 0.08);
  };

  // The preloader's tune: single soft notes over slow chords, ringing on among the trees.
  const music = context.createGain();
  music.gain.value = 1;
  music.connect(ring);
  const pluck = (at: number, pitch: number, loud: number) => {
    [[1, 1, 3.4], [2, 0.28, 1.5], [3, 0.08, 0.6]].forEach(([ratio, share, long]) => {
      const tone = context.createOscillator();
      const level = context.createGain();
      tone.frequency.value = pitch * ratio;
      level.gain.setValueAtTime(0, at);
      level.gain.linearRampToValueAtTime(loud * share, at + 0.012);
      level.gain.exponentialRampToValueAtTime(0.00001, at + long);
      tone.connect(level).connect(music);
      tone.start(at);
      tone.stop(at + long + 0.05);
    });
  };
  const chord = (at: number, pitches: number[], long: number, loud: number, out: AudioNode) => {
    const warm = context.createBiquadFilter();
    warm.type = "lowpass";
    warm.frequency.setValueAtTime(420, at);
    warm.frequency.linearRampToValueAtTime(1100, at + long * 0.45);
    warm.frequency.linearRampToValueAtTime(420, at + long);
    const level = context.createGain();
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(loud, at + long * 0.4);
    level.gain.linearRampToValueAtTime(0, at + long);
    warm.connect(level).connect(out);
    pitches.forEach((pitch, voice) => {
      const tone = context.createOscillator();
      tone.type = "triangle";
      tone.frequency.value = pitch;
      tone.detune.value = voice % 2 ? 4 : -4;
      tone.connect(warm);
      tone.start(at);
      tone.stop(at + long + 0.05);
    });
  };
  // D, then B minor, then G, then A, two seconds each; the notes climb and settle over them.
  const chords = [[146.83, 220, 369.99], [123.47, 185, 293.66], [98, 146.83, 246.94], [110, 164.81, 277.18]];
  const tune: [number, number][] = [
    [0, 293.66], [0.75, 440], [1.5, 369.99], [2.25, 587.33], [3.25, 493.88],
    [4, 293.66], [4.75, 493.88], [5.5, 587.33], [6.25, 440], [7.25, 659.26],
  ];
  const tuneLong = 8;
  let opened = false;
  let playing = false;
  const play = (at: number) => {
    if (!playing) return;
    chords.forEach((pitches, index) => chord(at + index * 2, pitches, 3.2, 0.02, master));
    tune.forEach(([beat, pitch]) => pluck(at + beat, pitch, 0.035 + Math.random() * 0.012));
    // Written well ahead, as building the forest holds the page up.
    const again = () => {
      if (!playing) return;
      if (context.currentTime < at + tuneLong - 2.5) return void window.setTimeout(again, 250);
      play(Math.max(at + tuneLong, context.currentTime + 0.05));
    };
    window.setTimeout(again, 1000);
  };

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
    if (document.hidden) {
      void context.suspend();
      // The typing goes on unseen, so its keys would come late.
      if (opened) keys.disconnect();
    }
    else if (enabled) void context.resume();
  });

  return {
    setOn(on) {
      if (on) void context.resume();
      master.gain.cancelScheduledValues(context.currentTime);
      master.gain.setTargetAtTime(on ? 0.9 : 0, context.currentTime, on ? 0.8 : 0.25);
      keys.gain.cancelScheduledValues(context.currentTime);
      keys.gain.setTargetAtTime(on ? 1 : 0, context.currentTime, 0.03);
    },
    open({ letters, elapsed }) {
      if (opened) return;
      opened = true;
      // The clock only stands still until the context runs.
      void context.resume().then(elapsed).then((gone) => {
        const now = context.currentTime;
        // All at once: from here the sound keeps time by itself, whatever holds the page up.
        if (gone !== undefined) letters.forEach(({ letter, at }) => { if (at > gone + 15) key(now + (at - gone) / 1000, letter); });
        if (!opening) return;
        playing = true;
        play(now + 0.15);
      });
    },
    arrive() {
      const now = context.currentTime;
      distance.gain.setTargetAtTime(1, now, 1.6);
      if (!playing) return;
      playing = false;
      music.gain.setTargetAtTime(0, now, 0.5);
      chord(now, [73.42, 146.83, 220, 293.66, 369.99, 440], 6, 0.03, master);
    },
    follow(nextWalk, nextPace, river, below) {
      walk = nextWalk;
      pace = nextPace;
      const now = context.currentTime;
      soil.frequency.setTargetAtTime(18000 * (1 - below) ** 2 + 260, now, 0.35);
      muffled.gain.setTargetAtTime(1 - 0.45 * below, now, 0.5);
      glowLevel.gain.setTargetAtTime(0.8 + 0.7 * below, now, 1);
      water.gain.setTargetAtTime(0.3 * Math.max(river, below * 0.5), now, 1.2);
      // Passing by stirs the leaves a little; under the crowns the chord opens up.
      leaves.gain.setTargetAtTime(0.6 + 0.5 * pace + 0.35 * Math.max(0, (walk - 0.85) / 0.15), now, 0.8);
      glow.frequency.setTargetAtTime(380 + 260 * pace + 900 * Math.max(0, (walk - 0.8) / 0.2), now, 1.5);
    },
  };
}
