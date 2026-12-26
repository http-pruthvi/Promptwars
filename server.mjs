// Serves the built app and proxies Gemini, so the API key stays on the server.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';

const PORT = process.env.PORT || 8080;
const API_KEY = process.env.GEMINI_API_KEY;
const DIST = join(import.meta.dirname, 'dist');
const URL_ = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };

// Small global limit so a public URL cannot drain the quota
let windowStart = 0;
let count = 0;
const limited = () => {
  if (Date.now() - windowStart > 60_000) [windowStart, count] = [Date.now(), 0];
  return ++count > 30;
};

const send = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};

async function generate(req, res) {
  if (!API_KEY) return send(res, 500, { error: 'GEMINI_API_KEY is not set on the server' });
  if (limited()) return send(res, 429, { error: 'Too many requests, try again in a minute' });
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 20_000) return send(res, 413, { error: 'Request too large' });
  }
  let prompt;
  try {
    ({ prompt } = JSON.parse(raw));
  } catch {
    return send(res, 400, { error: 'Invalid JSON' });
  }
  if (typeof prompt !== 'string' || !prompt) return send(res, 400, { error: 'prompt is required' });
  const upstream = await fetch(URL_, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': API_KEY },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
  });
  if (!upstream.ok) return send(res, 502, { error: `Gemini returned ${upstream.status}` });
  const data = await upstream.json();
  send(res, 200, { text: data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') ?? '' });
}

createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (pathname === '/api/generate' && req.method === 'POST') return await generate(req, res);
    let file = normalize(join(DIST, pathname));
    if (!file.startsWith(DIST + sep) || !extname(file)) file = join(DIST, 'index.html');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    send(res, 404, { error: 'Not found' });
  }
}).listen(PORT, () => console.log(`Listening on ${PORT}`));
