# Vercel platform basics

A deliberately tiny Next.js 16 app for learning Vercel's release flow:
**deploy → preview → promote → roll back**.

- `/`: static header (prerendered) + live deployment info streamed in per request
- `/api/info`: the same info as JSON
- `lib/deployment.ts`: reads Vercel's system env vars; bump `RELEASE` between deploys

## Run locally

```bash
npm run dev
```

Open http://localhost:3000. Every field says `local` because the Vercel env vars are unset.

## Exercises

1. **First deploy.** Push this repo to GitHub, import it at vercel.com/new. Open
   the production URL and note `deploymentUrl`, `deploymentId`, `gitCommit`.
2. **Preview.** `git checkout -b change-release`, set `RELEASE = "v2"`, push.
   Open the preview URL from the Vercel dashboard (or the PR comment).
   Production still says `v1`. Note `environment: preview`.
3. **Promote.** Merge to `main`. Production now says `v2`, with a new `deploymentId`.
   The old deployment's own URL (`deploymentUrl` from exercise 1) still serves `v1`.
4. **Instant rollback.** In the dashboard, roll production back to the `v1` deployment.
   It is instant: no rebuild. Ask yourself why (hint: exercise 3's last sentence).
5. **Break it.** Ship a deploy that throws in `/api/info`, then roll back. Look at
   Runtime Logs for the failing requests.
6. **Instance reuse.** Refresh `/api/info` quickly a few times. Do
   `instanceId` and `requestsServed` stay the same? What makes them reset?

## Things to understand

- What makes a deployment immutable, and why that makes rollback instant
- Preview vs. production: what a domain alias is, and what "promote" actually moves
- Which part of `/` is built once vs. run per request, and why `connection()` is there

## Decisions & surprises log

_(Write down anything that surprised or annoyed you.)_
