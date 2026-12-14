export type Fault = 'none' | 'dns' | 'api' | 'database';

export function requestOutcome(fault: Fault) {
  switch (fault) {
    case 'dns':
      return {
        status: 'DNS lookup failed',
        code: 'No connection',
        step: 0,
        explanation:
          'The browser cannot resolve the hostname. No TCP connection reaches Caddy. Check the name and DNS answer before inspecting application logs.',
      };
    case 'api':
      return {
        status: 'Bad gateway',
        code: 'HTTP 502',
        step: 2,
        explanation:
          'Caddy received the request, but the API upstream is unavailable. The proxy is running; inspect the API process and its listening port.',
      };
    case 'database':
      return {
        status: 'Not ready',
        code: 'HTTP 503',
        step: 3,
        explanation:
          'The API handles HTTP, but its readiness query cannot reach PostgreSQL. Liveness can still pass. Check the database and shared network.',
      };
    default:
      return {
        status: 'Ready to serve',
        code: 'HTTP 200',
        step: 4,
        explanation:
          'DNS resolves, Caddy reaches the API, and the readiness query reaches PostgreSQL. This proves readiness; an authenticated booking needs its own check.',
      };
  }
}

export function recoveryEstimate(
  backupHours: number,
  restoreMinutes: number,
  detectionMinutes: number,
) {
  return {
    worstCaseLostHours: backupHours,
    recoveryMinutes: restoreMinutes + detectionMinutes,
    meetsRpo: backupHours <= 24,
    meetsRto: restoreMinutes + detectionMinutes <= 30,
  };
}

export type ReleaseStep = 'tested' | 'published' | 'deployed' | 'rolled-back';

export function releaseMessage(step: ReleaseStep): string {
  switch (step) {
    case 'tested':
      return 'Release v2 passed its checks. Publish it before deployment.';
    case 'published':
      return 'The registry holds v2. Deploy its recorded digest so the tested content is the deployed content.';
    case 'deployed':
      return 'v2 is serving requests. Verify the user journey, then record the release.';
    case 'rolled-back':
      return 'v1 is serving again. This simulation assumes the database schema is compatible with v1.';
  }
}
