import * as Tone from 'tone';
import type { ParcelAudioProfile } from '@core/audio/mapping.js';
import type { AnimationParameters } from '@core/onchain/terraformsClient.js';

export class ParcelAudioEngine {
  private synth: Tone.PolySynth | Tone.Noise | null = null;
  private sequence: Tone.Sequence | Tone.Part | null = null;
  private reverb: Tone.Reverb;
  private delay: Tone.FeedbackDelay;
  private isPlaying = false;
  private tokenId: bigint;
  private profile: ParcelAudioProfile;
  private animationParams: AnimationParameters | null;

  constructor(profile: ParcelAudioProfile, tokenId: bigint, animationParams?: AnimationParameters | null) {
    this.profile = profile;
    this.tokenId = tokenId;
    this.animationParams = animationParams ?? null;
    this.reverb = new Tone.Reverb(0.7);
    this.reverb.wet.value = 0.3;
    this.delay = new Tone.FeedbackDelay({ delayTime: '8n', feedback: 0.2, wet: 0.15 });
  }

  /**
   * Calculate BPM from animation duration.
   * Duration is in milliseconds. We convert to BPM by calculating how many cycles per minute.
   * A full animation cycle = duration + durationInc (for subsequent cycles)
   */
  private calculateBPMFromAnimation(): number {
    if (!this.animationParams) return this.profile.tempo.bpm;

    const { duration, durationInc } = this.animationParams;
    // Convert bigint to number (milliseconds)
    const durationMs = Number(duration);
    const durationIncMs = Number(durationInc);

    // Calculate average cycle time (base duration + increment)
    const cycleTimeMs = durationMs + durationIncMs;
    
    // Convert to BPM: 60 seconds = 60000ms, so cycles per minute = 60000 / cycleTimeMs
    const calculatedBPM = Math.round(60000 / cycleTimeMs);
    
    // Clamp to reasonable range (40-200 BPM)
    return Math.max(40, Math.min(200, calculatedBPM));
  }

  /**
   * Get animation delay in seconds
   */
  private getAnimationDelaySeconds(): number {
    if (!this.animationParams) return 0;
    // Convert bigint milliseconds to seconds
    return Number(this.animationParams.delay) / 1000;
  }

  async initialize(): Promise<void> {
    await Tone.start();
    this.createSynth();
    this.setupEffects();
  }

  private createSynth(): void {
    // Dispose existing synth if present to prevent memory leaks
    if (this.synth) {
      if (this.synth instanceof Tone.PolySynth) {
        this.synth.releaseAll();
      } else if (this.synth instanceof Tone.Noise) {
        this.synth.stop();
      }
      this.synth.dispose();
      this.synth = null;
    }

    const { voice } = this.profile;

    if (voice.oscillator === 'noise') {
      this.synth = new Tone.Noise({ type: 'pink' });
    } else {
      const oscillatorType = voice.oscillator === 'fm' ? 'sine' : voice.oscillator;
      this.synth = new Tone.PolySynth(Tone.Synth, {
        oscillator: {
          type: oscillatorType as 'sine' | 'triangle' | 'square' | 'sawtooth',
        },
        envelope: {
          attack: voice.envelope.attack,
          decay: voice.envelope.decay,
          sustain: voice.envelope.sustain,
          release: voice.envelope.release,
        },
      } as Tone.SynthOptions);
    }
  }

  private setupEffects(): void {
    if (!this.synth) return;

    this.synth.chain(this.delay, this.reverb, Tone.Destination);
  }

  private generateSequence(): string[] {
    const { key, voice, tempo } = this.profile;
    const { tokenId } = this;

    // Deterministic seed from tokenId
    const seed = Number(tokenId % BigInt(1000000));
    const notes: string[] = [];

    // Base frequency (C4)
    const baseFreq = 261.63;

    // Generate notes from the scale
    const scale = key.scale;
    const arp = voice.arpeggio;

    // Base sequence length from tempo density
    let baseLength =
      tempo.density === 'sparse'
        ? 8
        : tempo.density === 'medium'
          ? 12
          : tempo.density === 'dense'
            ? 16
            : tempo.density === 'hectic'
              ? 24
              : 32; // chaotic

    // Adjust sequence length based on animation intensity (classesAnimated)
    // More animated classes = more visual activity = more notes
    if (this.animationParams) {
      const classesAnimated = Number(this.animationParams.classesAnimated);
      // Scale: 0-10 classes = base length, 11-20 = +25%, 21+ = +50%
      if (classesAnimated > 20) {
        baseLength = Math.round(baseLength * 1.5);
      } else if (classesAnimated > 10) {
        baseLength = Math.round(baseLength * 1.25);
      }
    }

    const sequenceLength = baseLength;

    for (let i = 0; i < sequenceLength; i++) {
      if (tempo.density === 'chaotic') {
        // Chaotic: more entropic, disjointed note selection
        // Use multiple hash functions for more randomness
        const hash1 = (seed + i * 23) % (scale.length * 4);
        const hash2 = (seed + i * 37) % (scale.length * 4);
        const hash3 = (seed + i * 41) % 100;

        // Randomly skip some notes (30% chance) for disjointed feel
        if (hash3 < 30) {
          notes.push('REST'); // Rest marker
          continue;
        }

        // More extreme octave jumps and scale selection
        const scaleIndex = hash1 % scale.length;
        const octaveOffset = Math.floor(hash2 / scale.length) - 1; // Can go negative for lower octaves

        // More chaotic arpeggio - mix multiple arp patterns
        const arpIndex = (i + hash1) % arp.length;
        const arpOffset = arp[arpIndex] + (hash2 % 12) - 6; // Add random semitone offset

        const semitoneOffset = scale[scaleIndex] + arpOffset + octaveOffset * 12;
        const frequency = baseFreq * Math.pow(2, semitoneOffset / 12);
        const note = this.frequencyToNote(frequency);
        notes.push(note);
      } else {
        // Normal deterministic generation
        const hash = (seed + i * 17) % (scale.length * 2);
        const scaleIndex = hash % scale.length;
        const octaveOffset = Math.floor(hash / scale.length);

        // Apply arpeggio pattern
        const arpIndex = i % arp.length;
        const semitoneOffset = scale[scaleIndex] + arp[arpIndex] + octaveOffset * 12;

        const frequency = baseFreq * Math.pow(2, semitoneOffset / 12);
        const note = this.frequencyToNote(frequency);
        notes.push(note);
      }
    }

    return notes;
  }

  private frequencyToNote(freq: number): string {
    const A4 = 440;
    const semitones = Math.round(12 * Math.log2(freq / A4));
    const octave = 4 + Math.floor(semitones / 12);
    const noteIndex = (semitones % 12 + 12) % 12;
    const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    return `${noteNames[noteIndex]}${octave}`;
  }

  async play(): Promise<void> {
    if (this.isPlaying) return;

    await this.initialize();

    if (!this.synth) return;

    const notes = this.generateSequence();
    const { tempo } = this.profile;

    // Use animation BPM if available, otherwise use chroma-based tempo
    const bpm = this.calculateBPMFromAnimation();
    const animationDelay = this.getAnimationDelaySeconds();

    // Set transport BPM
    Tone.Transport.bpm.value = bpm;

    // Create sequence
    const stepDuration =
      tempo.density === 'sparse'
        ? '2n'
        : tempo.density === 'medium'
          ? '4n'
          : tempo.density === 'dense'
            ? '8n'
            : tempo.density === 'hectic'
              ? '16n'
              : '16n'; // chaotic - will use irregular timing

    if (tempo.density === 'chaotic') {
      // Chaotic: irregular timing, variable durations, rests
      const seed = Number(this.tokenId % BigInt(1000000));
      const sequenceIndices: number[] = [];
      const timings: string[] = [];

      for (let i = 0; i < notes.length; i++) {
        if (notes[i] === 'REST') {
          // Rests get variable durations
          const restHash = (seed + i * 19) % 3;
          timings.push(restHash === 0 ? '8n' : restHash === 1 ? '4n' : '2n');
          sequenceIndices.push(i);
        } else {
          // Notes get irregular durations and timing
          const noteHash = (seed + i * 31) % 4;
          const duration = noteHash === 0 ? '16n' : noteHash === 1 ? '8n' : noteHash === 2 ? '4n' : '8t'; // 8t = triplet
          timings.push(duration);
          sequenceIndices.push(i);
        }
      }

      // Use Part for irregular timing
      const part = new Tone.Part((time, index) => {
        if (index === null || index === undefined) return;
        const idx = sequenceIndices[index];
        if (idx === undefined) return;
        const note = notes[idx];
        if (note === 'REST') return; // Skip rests

        if (this.synth instanceof Tone.PolySynth) {
          const duration = timings[index];
          if (duration) {
            this.synth.triggerAttackRelease(note, duration, time);
          }
        } else if (this.synth instanceof Tone.Noise) {
          this.synth.start(time).stop(time + 0.05);
        }
      }, sequenceIndices.map((_, i) => {
        // Calculate irregular time positions
        let time = 0;
        for (let j = 0; j < i; j++) {
          const timing = timings[j];
          const beats = timing === '2n' ? 2 : timing === '4n' ? 1 : timing === '8n' ? 0.5 : timing === '8t' ? 0.333 : 0.25;
          time += beats;
        }
        return time;
      }));

      this.sequence = part;
      // Start sequence with animation delay to sync with visual
      part.start(animationDelay);
    } else {
      // Normal regular sequence
      this.sequence = new Tone.Sequence(
        (time, index) => {
          const note = notes[index % notes.length];
          if (this.synth instanceof Tone.PolySynth) {
            this.synth.triggerAttackRelease(note, '8n', time);
          } else if (this.synth instanceof Tone.Noise) {
            this.synth.start(time).stop(time + 0.1);
          }
        },
        Array.from({ length: notes.length }, (_, i) => i),
        stepDuration,
      );
      // Start sequence with animation delay to sync with visual
      this.sequence.start(animationDelay);
    }

    // Start transport immediately, but sequence will start after delay
    Tone.Transport.start();
    this.isPlaying = true;
  }

  stop(): void {
    if (this.sequence) {
      this.sequence.stop();
      this.sequence.dispose();
      this.sequence = null;
    }

    Tone.Transport.stop();
    Tone.Transport.cancel();

    if (this.synth instanceof Tone.PolySynth) {
      this.synth.releaseAll();
    } else if (this.synth instanceof Tone.Noise) {
      this.synth.stop();
    }

    this.isPlaying = false;
  }

  dispose(): void {
    this.stop();
    if (this.synth) {
      this.synth.dispose();
      this.synth = null;
    }
    this.reverb.dispose();
    this.delay.dispose();
  }
}

