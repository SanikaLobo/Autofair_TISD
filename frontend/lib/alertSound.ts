// Short audible alert for incoming SOS events (Web Audio API, no asset needed)
export const playAlertBeep = (urgent = false) => {
  try {
    const Ctx = (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext | undefined;
    if (!Ctx) return;
    const ctx = new Ctx();
    const beeps = urgent ? 3 : 1;
    for (let i = 0; i < beeps; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = urgent ? 880 : 660;
      gain.gain.value = 0.15;
      osc.connect(gain);
      gain.connect(ctx.destination);
      const start = ctx.currentTime + i * 0.35;
      osc.start(start);
      osc.stop(start + 0.2);
    }
    setTimeout(() => ctx.close().catch(() => {}), beeps * 400 + 300);
  } catch {
    // Autoplay may be blocked until the admin interacts with the page
  }
};
