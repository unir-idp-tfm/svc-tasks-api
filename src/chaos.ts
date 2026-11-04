// Fault injection for demos and evaluation: lets us move the latency and error
// panels in Grafana on purpose. Disabled unless CHAOS_ENABLED=true.
//   ?delay=<ms>  adds latency (capped at 5 s)
//   ?fail=1      answers 500
import type { NextFunction, Request, Response } from 'express';

const MAX_DELAY_MS = 5000;

export function chaos(req: Request, res: Response, next: NextFunction) {
  const delay = Math.min(Number(req.query.delay) || 0, MAX_DELAY_MS);
  const fail = req.query.fail === '1' || req.query.fail === 'true';

  setTimeout(() => {
    if (fail) {
      res.status(500).json({ error: 'Injected failure' });
      return;
    }
    next();
  }, Math.max(delay, 0));
}
