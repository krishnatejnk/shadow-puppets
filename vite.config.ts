import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { POSE_LABELS } from './src/debug/poses.ts';

// Dev and preview send the same security headers as production (vercel.json),
// so a blocked request shows up locally instead of after deploying.
const vercel = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')) as {
  headers: { headers: { key: string; value: string }[] }[];
};
const headers = Object.fromEntries(vercel.headers[0].headers.map((h) => [h.key, h.value]));

const MAX_FIXTURE_BYTES = 4 * 1024 * 1024;

/** Dev server only: saves recorded poses straight into tests/fixtures. */
function saveFixtures(): Plugin {
  const dir = new URL('./tests/fixtures/', import.meta.url);

  function handle(req: IncomingMessage, res: ServerResponse) {
    const reply = (status: number, body: object) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(body));
    };
    // Only our own page may write files.
    const sameOrigin = req.headers.origin === `http://${req.headers.host}`;
    const isJson = req.headers['content-type'] === 'application/json';
    if (req.method !== 'POST' || !sameOrigin || !isJson) return reply(403, { error: 'refused' });

    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size <= MAX_FIXTURE_BYTES) chunks.push(chunk);
    });
    req.on('end', () => {
      if (size > MAX_FIXTURE_BYTES) return reply(413, { error: 'too large' });
      try {
        const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!POSE_LABELS.includes(data.label) || !Array.isArray(data.frames)) {
          return reply(400, { error: 'not a pose recording' });
        }
        const file = `${data.label}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
        mkdirSync(dir, { recursive: true });
        writeFileSync(fileURLToPath(new URL(file, dir)), JSON.stringify(data));
        reply(200, { file: `tests/fixtures/${file}` });
      } catch {
        reply(400, { error: 'bad data' });
      }
    });
  }

  return {
    name: 'save-fixtures',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__fixtures', handle);
    },
  };
}

export default defineConfig({
  plugins: [saveFixtures()],
  server: { headers },
  preview: { headers },
});
