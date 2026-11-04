import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';

const config = loadConfig({ SERVICE_NAME: 'tasks-api', APP_VERSION: 'sha-test123' });

describe('health', () => {
  it('reports status, service and version', async () => {
    const res = await request(createApp(config)).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', service: 'tasks-api', version: 'sha-test123' });
  });
});

describe('tasks', () => {
  it('creates, lists, updates and deletes a task', async () => {
    const app = createApp(config);

    const created = await request(app).post('/api/tasks').send({ title: '  Write ADR  ' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ title: 'Write ADR', done: false });
    const id = created.body.id;

    const list = await request(app).get('/api/tasks');
    expect(list.body).toHaveLength(1);

    const updated = await request(app).patch(`/api/tasks/${id}`).send({ done: true });
    expect(updated.status).toBe(200);
    expect(updated.body.done).toBe(true);

    expect((await request(app).delete(`/api/tasks/${id}`)).status).toBe(204);
    expect((await request(app).get(`/api/tasks/${id}`)).status).toBe(404);
  });

  it('rejects invalid input', async () => {
    const app = createApp(config);
    expect((await request(app).post('/api/tasks').send({})).status).toBe(400);
    expect((await request(app).post('/api/tasks').send({ title: 'x'.repeat(201) })).status).toBe(400);

    const { body } = await request(app).post('/api/tasks').send({ title: 'ok' });
    expect((await request(app).patch(`/api/tasks/${body.id}`).send({ done: 'yes' })).status).toBe(400);
  });

  it('returns 404 for unknown tasks and routes', async () => {
    const app = createApp(config);
    expect((await request(app).patch('/api/tasks/nope').send({ done: true })).status).toBe(404);
    expect((await request(app).get('/nope')).status).toBe(404);
  });
});

describe('metrics', () => {
  it('exposes the golden signals with the contract labels', async () => {
    const app = createApp(config);
    await request(app).get('/api/tasks');
    await request(app).get('/api/tasks/missing');

    const res = await request(app).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.text).toMatch(
      /http_requests_total\{method="GET",route="\/api\/tasks",status_code="200",service="tasks-api",version="sha-test123"\} 1/,
    );
    // Route templates, not raw URLs, keep cardinality bounded.
    expect(res.text).toContain('route="/api/tasks/:id",status_code="404"');
    expect(res.text).toContain('http_request_duration_seconds_bucket');
    expect(res.text).toContain('http_requests_in_flight');
    expect(res.text).toContain('nodejs_eventloop_lag_seconds');
    // Probes and scrapes are not counted as traffic.
    expect(res.text).not.toContain('route="/api/health"');
  });
});

describe('chaos', () => {
  it('is disabled by default', async () => {
    const res = await request(createApp(config)).get('/api/tasks?fail=1');
    expect(res.status).toBe(200);
  });

  it('injects failures and latency when enabled', async () => {
    const app = createApp({ ...config, chaosEnabled: true });
    expect((await request(app).get('/api/tasks?fail=1')).status).toBe(500);
    const metrics = await request(app).get('/metrics');
    expect(metrics.text).toContain('route="/api/tasks",status_code="500"');

    const start = Date.now();
    await request(app).get('/api/tasks?delay=100');
    expect(Date.now() - start).toBeGreaterThanOrEqual(90);
  });
});
