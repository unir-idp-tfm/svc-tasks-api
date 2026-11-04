// Prometheus instrumentation following the four golden signals:
//   latency    -> http_request_duration_seconds (histogram)
//   traffic    -> http_requests_total (counter)
//   errors     -> http_requests_total{status_code=~"5.."} (same counter)
//   saturation -> http_requests_in_flight + default Node.js metrics
//                 (event loop lag, CPU, heap, open handles)
// Every series carries the `service` and `version` labels of the observability contract;
// `app` and `team` are added by Prometheus from the pod labels (see the ServiceMonitor).
import type { NextFunction, Request, Response } from 'express';
import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from 'prom-client';

export interface Metrics {
  registry: Registry;
  middleware: (req: Request, res: Response, next: NextFunction) => void;
}

export function createMetrics(service: string, version: string): Metrics {
  const registry = new Registry();
  registry.setDefaultLabels({ service, version });
  collectDefaultMetrics({ register: registry });

  new Gauge({
    name: 'app_info',
    help: 'Build information of the running service; always 1',
    registers: [registry],
  }).set(1);

  const requests = new Counter({
    name: 'http_requests_total',
    help: 'HTTP requests handled, by method, route and status code',
    labelNames: ['method', 'route', 'status_code'] as const,
    registers: [registry],
  });

  const duration = new Histogram({
    name: 'http_request_duration_seconds',
    help: 'HTTP request latency in seconds',
    labelNames: ['method', 'route', 'status_code'] as const,
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
    registers: [registry],
  });

  const inFlight = new Gauge({
    name: 'http_requests_in_flight',
    help: 'HTTP requests currently being handled',
    registers: [registry],
  });

  const middleware = (req: Request, res: Response, next: NextFunction) => {
    // Probes and scrapes would drown the real traffic signal.
    if (req.path === '/metrics' || req.path === '/api/health') return next();

    inFlight.inc();
    const end = duration.startTimer();
    res.on('finish', () => {
      // Use the route template (/api/tasks/:id), never the raw URL, to keep cardinality bounded.
      // Requests cut short by a router middleware (e.g. chaos) are attributed to the router.
      const template = req.route?.path ? `${req.baseUrl}${req.route.path}` : req.baseUrl;
      const route = template ? template.replace(/(.)\/$/, '$1') : 'unmatched';
      const labels = { method: req.method, route, status_code: String(res.statusCode) };
      requests.inc(labels);
      end(labels);
      inFlight.dec();
    });
    next();
  };

  return { registry, middleware };
}
