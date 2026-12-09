import { Suspense } from "react";
import { connection } from "next/server";
import { deploymentInfo, RELEASE } from "@/lib/deployment";
import styles from "./page.module.css";

// The page is split on purpose: the header is static (prerendered at build,
// served from the CDN), while <LiveInfo> runs per request and streams in.
// That is the "static shell + streamed dynamic part" model, kept minimal.
export default function Home() {
  return (
    <main className={styles.main}>
      <h1>Platform basics</h1>
      <p className={styles.release}>
        Release <strong>{RELEASE}</strong> (baked in at build time)
      </p>

      <Suspense fallback={<p>Loading live deployment info…</p>}>
        <LiveInfo />
      </Suspense>

      <p className={styles.hint}>
        Raw JSON: <a href="/api/info">/api/info</a>
      </p>
    </main>
  );
}

async function LiveInfo() {
  await connection(); // request-time: read the live deployment's env, not the build's
  const info = deploymentInfo();

  return (
    <dl className={styles.grid}>
      {Object.entries(info).map(([key, value]) => (
        <div key={key} className={styles.row}>
          <dt>{key}</dt>
          <dd>{String(value)}</dd>
        </div>
      ))}
    </dl>
  );
}
