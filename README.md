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

Cada despliegue deja en el resumen de la ejecución y en el artefacto
`delivery-timestamps-<tag>` un JSON con `commit_at`, `ci_started_at`, `image_pushed_at` y
`gitops_pushed_at`, más el SHA del *commit* de código y el del *commit* en `idp-gitops`. Es la
parte del CI de la línea temporal de las métricas M2 y M4; la sincronización de Argo CD y la
primera respuesta correcta se obtienen en el clúster.
