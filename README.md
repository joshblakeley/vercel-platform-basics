# Vercel platform basics

A deliberately tiny Next.js 16 app for learning Vercel's release flow:
**deploy → preview → promote → roll back**, plus a first look at Fluid compute.

- `/`: static shell (prerendered) with live deployment info streamed in per request
- `/api/info`: the same info as JSON
- `lib/deployment.ts`: reads Vercel's system environment variables; bump `RELEASE` between deploys

Every claim below is labelled:

- **Docs**: stated in official documentation (linked)
- **Observed**: seen when running these exercises against this project (Hobby plan, December 2026)
- **Unverified**: an open question the docs don't answer

## Run locally

```bash
npm run dev
```

Open http://localhost:3000. Every field says `local` because Vercel's system environment variables are unset outside Vercel.

## How the app works

**Docs**
- Vercel injects [system environment variables](https://vercel.com/docs/environment-variables/system-environment-variables) into each deployment. `VERCEL_ENV` is `production`, `preview` or `development`. `VERCEL_URL` is the generated deployment URL. `VERCEL_DEPLOYMENT_ID`, `VERCEL_GIT_COMMIT_REF` and `VERCEL_GIT_COMMIT_SHA` identify the build. These five are available at build time and at runtime; `VERCEL_REGION` is runtime only.
- The same page notes that `VERCEL_URL` "cannot be used in conjunction with Standard Deployment Protection", meaning links built from it point at a protected URL. This app only displays it.
- `connection()` "allows you to indicate rendering should wait for an incoming user request before continuing" ([Next.js docs](https://nextjs.org/docs/app/api-reference/functions/connection); the same text ships in `node_modules/next/dist/docs/`). With Cache Components on, a `GET` route handler that reads no request data is prerendered at build time ([Route Handlers](https://nextjs.org/docs/app/getting-started/route-handlers)). Without `connection()`, `/api/info` would return frozen build-time JSON.
- A `<Suspense>` fallback is "included in the static shell", and the content inside it streams in at request time ([Caching](https://nextjs.org/docs/app/getting-started/caching)).

**Observed**
- `next build` labels `/` as Partial Prerender (◐) and `/api/info` as Dynamic (ƒ).

## Exercises

### 1. First deploy

Sources: [Environments](https://vercel.com/docs/deployments/environments), [Generated URLs](https://vercel.com/docs/deployments/generated-urls)

1. Push the repo to GitHub, import it at vercel.com/new (or `vercel link`, then connect Git).
2. Open the production URL and note `deploymentUrl`, `deploymentId` and `gitCommit`.

**Docs**
- "The first deployment of a new project is always a production deployment."
- After that, pushing or merging to the production branch (commonly `main`) creates a production deployment.
- A unique deployment URL "points to a specific deployment". The production URL "points to the project's production deployment".

**Observed**
- Pushing to `main` before Git was connected deployed nothing. It took a new push after connecting to trigger the first build.

### 2. Preview deployment

Sources: [Environments](https://vercel.com/docs/deployments/environments), [Generated URLs](https://vercel.com/docs/deployments/generated-urls), [Deployment Protection](https://vercel.com/docs/deployment-protection)

```bash
git checkout -b change-release
# set RELEASE = "v2" in lib/deployment.ts, commit
git push -u origin change-release
vercel curl /api/info --deployment <preview-url>
```

**Docs**
- Pushing to a branch that is not the production branch creates a preview deployment.
- Each preview gets a unique URL plus a Git branch URL (`<project>-git-<branch>-<scope>.vercel.app`) that "stays the same when you push new commits".
- "New projects start with Standard Protection and Vercel Authentication", which "protects all deployments except production domains". `vercel curl` "automatically handles deployment protection".

**Observed**
- The preview reported `release: v2`, `environment: preview` and `gitBranch: change-release`. Production stayed on `v1`.
- Without authentication, the preview URL and the production deployment's own unique URL both returned a 302 to Vercel's login. Only the production domain was public.

### 3. Promote via merge

Sources: [Environments](https://vercel.com/docs/deployments/environments), [Promote a preview](https://vercel.com/docs/deployments/promote-preview-to-production), [`vercel promote`](https://vercel.com/docs/cli/promote)

```bash
git checkout main && git merge --ff-only change-release && git push
```

**Docs**
- Merging into the production branch triggers a new production deployment. That is a build, not a reuse of the preview.
- Promoting a preview-built deployment "triggers a complete rebuild with production environment variables". The CLI asks you to confirm (`--yes` skips the prompt).
- Promoting a production-built deployment, or a staged production deployment, "assigns the production domains without rebuilding".

**Observed**
- The merge produced a third deployment: a new production build of the same commit as the preview.
- The old `v1` deployment's unique URL kept serving `v1`.

### 4. Instant rollback

Sources: [Instant Rollback](https://vercel.com/docs/instant-rollback), [Roll back production](https://vercel.com/docs/deployments/rollback-production-deployment), [`vercel rollback`](https://vercel.com/docs/cli/rollback)

```bash
vercel rollback            # Hobby: previous production deployment only
vercel rollback status
vercel promote <url>       # undo the rollback and restore auto-assignment
```

**Docs**
- Rollback "points production traffic to the deployment you specify without rebuilding. The rollback happens at the routing layer, so it takes effect within seconds."
- "After a rollback, Vercel turns off auto-assignment of production domains", so new pushes to the production branch won't replace it. `vercel promote` (or **Manage** in the dashboard) turns auto-assignment back on.
- Hobby can only roll back to the immediately previous production deployment. Pro and Enterprise can roll back to any eligible deployment, meaning one that has been aliased to production before. Preview-only deployments are never eligible.
- Changed environment variables are not applied: the rolled-back build keeps the values it was built with. Cron job definitions follow the target deployment. Custom aliases are not included. External APIs, databases and CMSes may have changed since that build.
- Only one rollback or promotion job runs per project at a time (the API returns 409 for a second one).

**Observed**
- The rollback took about 3 to 4 seconds and created no new deployment.
- The first request after the rollback was a CDN cache `HIT` with an `age` older than the rollback, and `/api/info` answered from a function instance that was already warm.
- DNS for the two deployment URLs resolved to identical IP addresses, so the switch is not a DNS change.
- `vercel rollback status` describes a later *promote* as "rolled back to", which is confusing wording.

**Unverified**
- How the routing table is distributed to edge locations is not documented.

### 5. Break it, find it, roll back, fix forward

Sources: [Roll back production](https://vercel.com/docs/deployments/rollback-production-deployment) (incident runbook), [`vercel logs`](https://vercel.com/docs/cli/logs)

1. Make `/api/info` throw, bump `RELEASE`, push to `main`.
2. Find the failures:
   ```bash
   vercel logs requests --environment production --query 'httpStatus >= 500 AND httpStatus < 600' --since 10m
   vercel logs --environment production --query 'level:error' --since 10m
   ```
3. Roll back. Revert in git and push. Test the fix deployment with `vercel curl`, then `vercel promote` it.

**Docs**
- `vercel logs` defaults to the last 30 minutes and 100 records. `--query` uses KQL. `requests` filters on `httpStatus`.
- The rollback page's runbook covers: confirm in logs → roll back → verify → inspect the bad deployment → fix on a preview → ship.

**Observed**
- Typecheck, lint and build all passed with the bug in place.
- `/api/info` returned 500 on every request while `/` stayed 200: a partial outage that a homepage health check would miss.
- Request logs and function error logs share a `requestId`, so you can join them.
- After the rollback, the reverted commit built a new production deployment, but the production domain stayed on the rolled-back one until it was promoted (auto-assignment was off).

**Unverified**
- The 5xx request query returned 3 of the roughly 7 failed requests. The logs docs say nothing about ingestion delay.
- Function error logs reported `region: lhr1` while the function itself reports `VERCEL_REGION=iad1`. The docs don't define that field.

### 6. Instance reuse and concurrency (Fluid compute)

Sources: [Fluid compute](https://vercel.com/docs/fluid-compute), [Functions usage and pricing](https://vercel.com/docs/functions/usage-and-pricing)

Refresh `/api/info` a few times, wait several minutes, and refresh again. Watch `instanceId` and `requestsServed`.

**Docs**
- Fluid compute is "enabled by default for new projects" (since April 23, 2025). "Multiple invocations can share the same physical instance (a global state/process) concurrently", and Vercel prioritises "existing idle resources before allocating new ones".
- Active CPU is billed only "during actual code execution and not during I/O operations". Provisioned memory bills for the whole instance lifetime, I/O waits included. Invocations bill per request.
- "Unhandled errors won't crash other concurrent requests running on the same instance."
- Bytecode caching (which reduces cold starts) applies to production only, not preview deployments.

**Observed**
- `requestsServed` is module-level state, so it counts across every request an instance handles. That shared global state is exactly what the docs describe.
- Back-to-back requests reused the same `instanceId`. After about 9 idle minutes, a new instance started at `requestsServed: 1`.

**Unverified**
- The docs give no per-instance concurrency limit and no idle timeout. Measure them rather than assume.

## Decisions & surprises log

_(Write down anything that surprised or annoyed you.)_
