/**
 * Keeps a phone's screen on while playing: both hands are busy, so nothing
 * touches the screen for minutes. Returns a function that lets it sleep again.
 */
export function keepAwake(): () => void {
  let lock: WakeLockSentinel | null = null;
  let finished = false;
  const request = async () => {
    if (document.visibilityState !== 'visible') return;
    try {
      const next = await navigator.wakeLock?.request('screen');
      if (finished) void next?.release();
      else lock = next ?? null;
    } catch {
      // Refused, for instance on low battery: the screen may dim as usual.
    }
  };
  // The browser drops the lock whenever the page is hidden.
  document.addEventListener('visibilitychange', request);
  void request();
  return () => {
    finished = true;
    document.removeEventListener('visibilitychange', request);
    void lock?.release();
  };
}
