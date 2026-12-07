// Runs the meter reader off the main thread so the camera and buttons stay smooth.
import { readMeterPixels, voteReadings } from './meterReader';

self.onmessage = (e: MessageEvent<{ id: number; jobs: Array<{ px: Uint8ClampedArray; w: number; h: number }> }>) => {
  const { id, jobs } = e.data;
  let result = null;
  try { result = voteReadings(jobs.map((j) => readMeterPixels(j.px, j.w, j.h, 4))); } catch { /* unreadable */ }
  (self as unknown as Worker).postMessage({ id, result });
};
