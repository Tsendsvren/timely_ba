// Лаб 5: backend-ийг restart хийсний дараа record хэвээр уншигдана
import { describe, it, expect, inject } from 'vitest';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const server = fileURLToPath(new URL('../src/server.js', import.meta.url));
const port = 4600 + Math.floor(Math.random() * 300);
const base = `http://127.0.0.1:${port}/api`;

async function start(uri) {
  const child = spawn(process.execPath, [server], { env: { ...process.env, PORT: String(port), MONGODB_URI: uri, SEED_DEMO: 'false' }, stdio: 'ignore' });
  for (let i = 0; i < 150; i++) {
    try { if ((await fetch(`${base}/health`)).ok) return child; } catch { /* асаж байна */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill();
  throw new Error('server асаагүй');
}
const stop = (child) => new Promise((r) => { child.once('exit', r); child.kill('SIGTERM'); });

describe('Лаб 5 — persistence', () => {
  it('task үүсгээд server restart хийхэд хэвээр', async () => {
    const url = new URL(inject('mongoUri'));
    url.pathname = `/${mongoose.connection.name}`;
    const post = (path, body, token) => fetch(base + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body),
    }).then((r) => r.json());

    let child = await start(url.toString());
    const { token } = await post('/auth/signup', { name: 'Тогтвор', email: 'persist@test.mn', password: 'Secret123' });
    const { task } = await post('/tasks', { title: 'Хадгалагдах', deadline: '2099-01-01', estimatedMinutes: 30 }, token);
    await stop(child);

    child = await start(url.toString());
    const res = await fetch(`${base}/tasks/${task.id}`, { headers: { Authorization: `Bearer ${token}` } });
    expect(res.status).toBe(200);
    expect((await res.json()).task.title).toBe('Хадгалагдах');
    await stop(child);
  });
});
