// Reads what Vercel tells a running function about the deployment it belongs to.
// These are system env vars Vercel injects at build and runtime; locally they are
// unset, so every field falls back to a "local" marker.
// Docs: https://vercel.com/docs/environment-variables/system-environment-variables

// Bump this between deploys so you can see, at a glance, which build answered.
// It is the quickest way to watch preview -> promote -> rollback happen.
export const RELEASE = "v1";

// One id per function instance, created the first time this module handles a
// request. If two requests report the same instanceId, they shared an instance.
// Useful for seeing Fluid Compute reuse one instance across requests.
let instanceId: string | undefined;
let requestsServed = 0;

export function deploymentInfo() {
  instanceId ??= crypto.randomUUID().slice(0, 8);
  requestsServed += 1;

  return {
    release: RELEASE,
    environment: process.env.VERCEL_ENV ?? "local", // production | preview | development
    deploymentUrl: process.env.VERCEL_URL ?? "localhost", // unique per deployment, never moves
    deploymentId: process.env.VERCEL_DEPLOYMENT_ID ?? "local",
    gitBranch: process.env.VERCEL_GIT_COMMIT_REF ?? "local",
    gitCommit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local",
    region: process.env.VERCEL_REGION ?? "local",
    instanceId,
    requestsServed,
    servedAt: new Date().toISOString(),
  };
}
