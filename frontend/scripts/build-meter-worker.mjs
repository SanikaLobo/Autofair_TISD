// Bundles the meter reader's background worker into one plain JS file the app loads from /meter-worker.js
import { build } from 'esbuild';
await build({ entryPoints: ['lib/meterWorker.ts'], bundle: true, minify: true, format: 'iife', target: 'es2019', outfile: 'public/meter-worker.js' });
console.log('built public/meter-worker.js');
