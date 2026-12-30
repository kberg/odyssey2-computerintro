const VOLUME = 0.12;
const PITCH_HZ = 220;

/** Makes the buzz. Browsers keep it silent until the player clicks or types. */
export class Buzzer {
  private audio: AudioContext | undefined;
  private volume: GainNode | undefined;

  /** Call this when the player clicks or types. */
  unlock(): void {
    if (this.audio !== undefined) {
      return;
    }
    this.audio = new AudioContext();
    this.volume = this.audio.createGain();
    this.volume.gain.value = 0;
    this.volume.connect(this.audio.destination);
    const tone = this.audio.createOscillator();
    tone.type = 'square';
    tone.frequency.value = PITCH_HZ;
    tone.connect(this.volume);
    tone.start();
  }

  set on(on: boolean) {
    if (this.audio !== undefined && this.volume !== undefined) {
      this.volume.gain.setTargetAtTime(on ? VOLUME : 0, this.audio.currentTime, 0.005);
    }
  }
}
