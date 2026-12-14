import type { CommandType } from './types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: Event & { error?: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const COMMAND_PATTERNS: Array<{ cmd: CommandType; words: string[] }> = [
  {
    cmd: 'drop',
    words: [
      'drop',
      'present',
      'presents',
      'gift',
      'gifts',
      'deliver',
      'chimney',
      'throw',
      'release',
      'ho ho',
      'hoho',
      'now',
    ],
  },
  {
    cmd: 'up',
    words: [
      'up',
      'climb',
      'higher',
      'high',
      'rise',
      'lift',
      'ascend',
      'above',
      'top',
    ],
  },
  {
    cmd: 'down',
    words: [
      'down',
      'dive',
      'lower',
      'low',
      'duck',
      'descend',
      'under',
      'bottom',
      'dip',
    ],
  },
  {
    cmd: 'faster',
    words: [
      'fast',
      'faster',
      'speed',
      'mush',
      'dash',
      'boost',
      'hurry',
      'quick',
      'go',
      'rush',
    ],
  },
  {
    cmd: 'slower',
    words: ['slow', 'slower', 'whoa', 'woah', 'brake', 'easy', 'wait', 'stop'],
  },
];

export interface VoiceCallbacks {
  onCommand: (cmd: CommandType, heardText: string) => void;
  onTranscript: (text: string) => void;
  onVolume: (level: number) => void;
  onStatusChange: (active: boolean, statusText: string) => void;
}

export class VoiceCommander {
  private recognition: SpeechRecognitionLike | null = null;
  private active = false;
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private rafId = 0;
  private lastResultToken = '';
  private lastCommandAt: Record<CommandType, number> = {
    up: 0,
    down: 0,
    faster: 0,
    slower: 0,
    drop: 0,
  };
  private callbacks: VoiceCallbacks;

  constructor(callbacks: VoiceCallbacks) {
    this.callbacks = callbacks;
  }

  public isSupported(): boolean {
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
  }

  public isActive(): boolean {
    return this.active;
  }

  public async toggle(): Promise<void> {
    if (this.active) {
      this.stop();
    } else {
      await this.start();
    }
  }

  public async start(): Promise<void> {
    if (this.active) return;

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!Ctor) {
      this.callbacks.onStatusChange(
        false,
        'Voice recognition unavailable in this browser — use buttons or keys!',
      );
      return;
    }

    try {
      // Request microphone first for both Shout-o-Meter and permission clarity.
      if (navigator.mediaDevices?.getUserMedia) {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        this.startVolumeMeter(this.stream);
      }

      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';

      rec.onresult = (event: SpeechRecognitionEventLike) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          if (!result || result.length === 0) continue;
          const alt = result[0];
          if (!alt) continue;
          const text = alt.transcript.trim().toLowerCase();
          if (!text) continue;

          this.callbacks.onTranscript(text);

          // Avoid firing the exact same interim chunk repeatedly
          const token = `${i}:${text}`;
          if (token === this.lastResultToken) continue;
          this.lastResultToken = token;

          // Match last few spoken words so continuous speech triggers cleanly
          const tail = text.split(/\s+/).slice(-3).join(' ');
          const matched = this.matchCommand(tail);
          if (matched) {
            const now = performance.now();
            const cooldown = matched === 'drop' ? 350 : 420;
            if (now - this.lastCommandAt[matched] > cooldown) {
              this.lastCommandAt[matched] = now;
              this.callbacks.onCommand(matched, tail);
            }
          }
        }
      };

      rec.onerror = (event) => {
        const err = event.error ?? 'error';
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          this.callbacks.onStatusChange(
            false,
            'Mic permission denied — shout with buttons or keyboard!',
          );
          this.stop();
        } else if (err !== 'no-speech' && err !== 'aborted') {
          this.callbacks.onStatusChange(this.active, `Mic listening (${err})`);
        }
      };

      rec.onend = () => {
        if (this.active) {
          // Keep continuous listening alive across browser auto-stops
          try {
            rec.start();
          } catch {
            this.stop();
          }
        }
      };

      this.recognition = rec;
      this.active = true;
      rec.start();
      this.callbacks.onStatusChange(
        true,
        'Mic live! Shout "UP", "DOWN", "FASTER", "SLOW", or "DROP"!',
      );
    } catch {
      this.stop();
      this.callbacks.onStatusChange(
        false,
        'Could not open microphone — use buttons or keys!',
      );
    }
  }

  public stop(): void {
    this.active = false;
    if (this.recognition) {
      this.recognition.onend = null;
      try {
        this.recognition.stop();
      } catch {
        // ignore
      }
      this.recognition = null;
    }
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) track.stop();
      this.stream = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
    this.analyser = null;
    this.callbacks.onVolume(0);
    this.callbacks.onStatusChange(false, 'Mic off (buttons & keyboard active)');
  }

  private startVolumeMeter(stream: MediaStream): void {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    this.audioCtx = new AudioCtx();
    const source = this.audioCtx.createMediaStreamSource(stream);
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 256;
    source.connect(this.analyser);

    const data = new Uint8Array(this.analyser.frequencyBinCount);
    const tick = () => {
      if (!this.active || !this.analyser) return;
      this.analyser.getByteFrequencyData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        sum += data[i] ?? 0;
      }
      const avg = sum / data.length;
      const normalized = Math.min(1, avg / 75);
      this.callbacks.onVolume(normalized);
      this.rafId = requestAnimationFrame(tick);
    };
    tick();
  }

  private matchCommand(text: string): CommandType | null {
    for (const entry of COMMAND_PATTERNS) {
      for (const word of entry.words) {
        const re = new RegExp(`\\b${word}\\b`, 'i');
        if (re.test(text)) {
          return entry.cmd;
        }
      }
    }
    return null;
  }
}
