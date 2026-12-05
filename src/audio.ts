import { midiNotes, type Chord } from "./music";
let context: AudioContext | undefined;
let voices: { oscillator: OscillatorNode; gain: GainNode }[] = [];
export async function playChord(chord: Chord) {
  context ??= new AudioContext();
  await context.resume();
  const now = context.currentTime;
  for (const voice of voices) {
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setTargetAtTime(0, now, 0.025);
    voice.oscillator.stop(now + 0.15);
  }
  voices = [];
  for (const midi of midiNotes(chord)) {
    const fundamental = 440 * 2 ** ((midi - 69) / 12);
    for (const [harmonic, level] of [
      [1, 0.13],
      [2, 0.035],
      [3, 0.012],
    ]) {
      const oscillator = context.createOscillator(),
        gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = fundamental * harmonic;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(level, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(now);
      oscillator.stop(now + 2.3);
      voices.push({ oscillator, gain });
      oscillator.onended = () => {
        voices = voices.filter((v) => v.oscillator !== oscillator);
        gain.disconnect();
        oscillator.disconnect();
      };
    }
  }
}
export function closeAudio() {
  voices = [];
  void context?.close();
  context = undefined;
}
