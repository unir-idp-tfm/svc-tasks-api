// Runtime configuration. Everything comes from environment variables so the same
// image runs unchanged in every environment (12-factor).
export interface Config {
  port: number;
  serviceName: string;
  version: string;
  chaosEnabled: boolean;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    port: Number(env.PORT ?? 8080),
    serviceName: env.SERVICE_NAME ?? 'tasks-api',
    // APP_VERSION is baked into the image by CI (sha-<commit>).
    version: env.APP_VERSION ?? 'dev',
    chaosEnabled: env.CHAOS_ENABLED === 'true',
  };
}
