# tasks-api

API REST de tareas en Node.js y TypeScript. Es el *backend* del esqueleto andante de la IDP:
sirve para demostrar el recorrido completo *commit* → imagen → `idp-gitops` → Argo CD → métricas.

## Endpoints

| Método y ruta | Descripción |
|---|---|
| `GET /api/health` | Sonda de vida y preparación. Devuelve servicio y versión desplegada |
| `GET /metrics` | Métricas Prometheus (señales doradas) |
| `GET /api/tasks` | Lista las tareas |
| `POST /api/tasks` | Crea una tarea: `{ "title": "..." }` |
| `GET /api/tasks/:id` | Obtiene una tarea |
| `PATCH /api/tasks/:id` | Modifica `title` o `done` |
| `DELETE /api/tasks/:id` | Elimina una tarea |

Las tareas se guardan en memoria: se pierden al reiniciar y el servicio debe ejecutarse con
una sola réplica. La persistencia queda fuera del alcance del prototipo.

## Métricas

| Señal | Métrica |
|---|---|
| Latencia | `http_request_duration_seconds` (histograma) |
| Tráfico | `http_requests_total` |
| Errores | `http_requests_total{status_code=~"5.."}` |
| Saturación | `http_requests_in_flight`, `nodejs_eventloop_lag_seconds`, CPU y memoria del proceso |

Todas las series llevan las etiquetas `service` y `version`; Prometheus añade `app` y `team`
desde las etiquetas del pod.

## Inyección de fallos

Con `CHAOS_ENABLED=true`, las rutas de `/api/tasks` aceptan `?delay=<ms>` (máximo 5000) y
`?fail=1` (responde 500). Sirve para mover los paneles de Grafana en demostraciones y en la
evaluación.

## Despliegue

Cada *push* a `main` ejecuta el CI: pruebas, imagen `ghcr.io/unir-idp-tfm/svc-tasks-api:sha-<commit>`
y *commit* `chore(tasks-api): deploy sha-<commit>` en `idp-gitops/apps/tasks-api/`. Argo CD
sincroniza el cambio. El CI nunca accede al clúster.
