import { Injectable, OnDestroy } from '@angular/core';

type TCalendarChime = 'invitation' | 'reminder';

interface IPendingChime {
  type: TCalendarChime;
  canPlaySound: () => boolean;
}

interface IChimeTone {
  frequency: number;
  offset: number;
  duration: number;
  peakGain: number;
}

const invitationChime: readonly IChimeTone[] = [
  { frequency: 659, offset: 0, duration: 0.27, peakGain: 0.055 },
  { frequency: 880, offset: 0.16, duration: 0.27, peakGain: 0.055 },
];

const reminderChime: readonly IChimeTone[] = [
  { frequency: 587.33, offset: 0, duration: 0.42, peakGain: 0.044 },
  { frequency: 739.99, offset: 0.24, duration: 0.48, peakGain: 0.04 },
  { frequency: 880, offset: 0.52, duration: 0.64, peakGain: 0.036 },
];

@Injectable()
export class CalendarAlertSoundService implements OnDestroy {
  private context?: AudioContext;
  private pendingChime?: IPendingChime;

  async enableSound(): Promise<boolean> {
    if (typeof AudioContext === 'undefined') return false;
    try {
      this.context ??= new AudioContext();
      if (this.context.state !== 'running') await this.context.resume();
      if (this.context.state !== 'running') return false;

      const pendingChime = this.pendingChime;
      this.pendingChime = undefined;
      if (pendingChime)
        this.playChime(pendingChime.type, pendingChime.canPlaySound);
      return true;
    } catch {
      return false;
    }
  }

  playChime(
    type: TCalendarChime = 'invitation',
    canPlaySound = (): boolean => true,
  ): void {
    if (!canPlaySound()) return;

    const context = this.context;
    if (context?.state !== 'running') {
      this.pendingChime = { type, canPlaySound };
      if (context) void this.enableSound();
      return;
    }

    const tones = type === 'reminder' ? reminderChime : invitationChime;
    const start = context.currentTime;
    for (const tone of tones) this.playTone(context, start, tone);
  }

  ngOnDestroy(): void {
    this.pendingChime = undefined;
    void this.context?.close().catch(() => undefined);
  }

  private playTone(
    context: AudioContext,
    start: number,
    { frequency, offset, duration, peakGain }: IChimeTone,
  ): void {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    const onset = start + offset;
    const end = onset + duration;
    oscillator.frequency.value = frequency;
    envelope.gain.setValueAtTime(0.001, onset);
    envelope.gain.exponentialRampToValueAtTime(peakGain, onset + 0.025);
    envelope.gain.exponentialRampToValueAtTime(0.001, end - 0.01);
    oscillator.connect(envelope).connect(context.destination);
    oscillator.onended = (): void => {
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(onset);
    oscillator.stop(end);
  }
}
