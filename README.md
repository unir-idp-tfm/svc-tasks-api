# svc-tasks-api

API REST de tareas (Node.js 22 + TypeScript + Express) del esqueleto andante de la IDP.
La documentación completa está en [docs/index.md](docs/index.md) y se publica en TechDocs.

```sh
npm ci
npm run dev        # http://localhost:8080/api/health
npm test
npm run lint && npm run typecheck && npm run build
```

Con Docker:

```sh
docker build --build-arg APP_VERSION=local -t svc-tasks-api .
docker run --rm -p 8080:8080 -e CHAOS_ENABLED=true svc-tasks-api
```

## Requisitos del repositorio en GitHub

- **GitHub App de la plataforma** instalada en la organización con `contents: write` **solo**
  sobre `unir-idp-tfm/idp-gitops`. El CI genera con ella un token que caduca en una hora; no hay
  claves de larga duración en el flujo. El `GITHUB_TOKEN` no basta porque actúa sobre otro
  repositorio.
  - Variable `GITOPS_APP_ID` (ID de la App).
  - Secreto `GITOPS_APP_PRIVATE_KEY` (clave privada de la App).
- El paquete de GHCR debe dar acceso de lectura al `imagePullSecret` del clúster (`ghcr-pull`).

## Marcas de tiempo de la evaluación

Cada ejecución deja en su resumen y en el artefacto `delivery-timestamps-<tag>` un JSON con la
parte del CI de la línea temporal de las métricas M2 y M4. Todas las horas están en UTC
(ISO 8601, con `Z`).

| Campo | Significado |
|---|---|
| `trigger` | `push` o `workflow_dispatch` (ejecución manual) |
| `commit_at` | Fecha del *commit* (*committer date*). Solo como referencia |
| `pushed_at` | Llegada del cambio a GitHub. **Inicio de M2.** Vacío en ejecuciones manuales |
| `ci_started_at` | El CI empieza a trabajar |
| `image_pushed_at` | Imagen publicada en GHCR |
| `gitops_pushed_at` | *Commit* de despliegue subido a `idp-gitops` (con `gitops_sha`) |

`result` indica qué pasó en GitOps: `deployed`, `unchanged`, `skipped` (aún no hay
`apps/tasks-api/`) o `skipped-no-credentials` (falta la GitHub App). La sincronización de Argo CD
y la primera respuesta correcta de `/api/health` se obtienen en el clúster.
