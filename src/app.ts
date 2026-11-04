import express, { type Request, type Response } from 'express';
import { chaos } from './chaos.js';
import type { Config } from './config.js';
import { createMetrics } from './metrics.js';
import { TaskStore } from './tasks.js';

export function createApp(config: Config, store = new TaskStore()) {
  const app = express();
  const metrics = createMetrics(config.serviceName, config.version);

  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));
  app.use(metrics.middleware);

  // Liveness and readiness probe, and the evaluation's measuring point: the first
  // 200 after a commit marks the service as available (metric M2).
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: config.serviceName,
      version: config.version,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/metrics', async (_req, res) => {
    res.set('Content-Type', metrics.registry.contentType);
    res.send(await metrics.registry.metrics());
  });

  const tasks = express.Router();
  if (config.chaosEnabled) tasks.use(chaos);

  tasks.get('/', (_req, res) => {
    res.json(store.list());
  });

  tasks.get('/:id', (req: Request<{ id: string }>, res: Response) => {
    const task = store.get(req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found' });
    res.json(task);
  });

  tasks.post('/', (req, res) => {
    const title = parseTitle(req.body?.title);
    if (!title) return res.status(400).json({ error: 'title is required (1-200 characters)' });
    res.status(201).json(store.create(title));
  });

  tasks.patch('/:id', (req: Request<{ id: string }>, res: Response) => {
    const changes: { title?: string; done?: boolean } = {};
    if (req.body?.title !== undefined) {
      const title = parseTitle(req.body.title);
      if (!title) return res.status(400).json({ error: 'title must be 1-200 characters' });
      changes.title = title;
    }
    if (req.body?.done !== undefined) {
      if (typeof req.body.done !== 'boolean') return res.status(400).json({ error: 'done must be a boolean' });
      changes.done = req.body.done;
    }
    const task = store.update(req.params.id, changes);
    if (!task) return res.status(404).json({ error: 'Task not found' });
    res.json(task);
  });

  tasks.delete('/:id', (req: Request<{ id: string }>, res: Response) => {
    if (!store.delete(req.params.id)) return res.status(404).json({ error: 'Task not found' });
    res.status(204).end();
  });

  app.use('/api/tasks', tasks);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  return app;
}

function parseTitle(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const title = value.trim();
  return title.length > 0 && title.length <= 200 ? title : undefined;
}
