let audioCtx: AudioContext | null = null;
let primed = false;

export function primeAudioOnUserGesture(): void {
  if (primed) return;
  primed = true;
  try {
    audioCtx = new AudioContext();
    if (audioCtx.state === "suspended") {
      void audioCtx.resume();
    }
  } catch {
    audioCtx = null;
  }
}

export function playTimerEndBeep(): void {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "sine";
  osc.frequency.value = 880;
  gain.gain.value = 0.15;
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  const t = audioCtx.currentTime;
  osc.start(t);
  osc.stop(t + 0.35);
  setTimeout(() => {
    const osc2 = audioCtx!.createOscillator();
    const gain2 = audioCtx!.createGain();
    osc2.type = "sine";
    osc2.frequency.value = 880;
    gain2.gain.value = 0.15;
    osc2.connect(gain2);
    gain2.connect(audioCtx!.destination);
    const t2 = audioCtx!.currentTime;
    osc2.start(t2);
    osc2.stop(t2 + 0.35);
  }, 400);
}

let notifiedForEndsAt: number | null = null;

export async function requestNotificationPermission(): Promise<void> {
  if (!("Notification" in window)) return;
  if (Notification.permission === "default") {
    await Notification.requestPermission();
  }
}

export function notifyTimerEnd(problemTitle: string, endsAt: number): void {
  if (notifiedForEndsAt === endsAt) return;
  notifiedForEndsAt = endsAt;
  if (!("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  new Notification("Blind 75 timer ended", {
    body: `${problemTitle} — mark Success or Fail`,
  });
}

export function resetAlarmState(): void {
  notifiedForEndsAt = null;
}
