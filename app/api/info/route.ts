import { connection } from "next/server";
import { deploymentInfo } from "@/lib/deployment";

// Cache Components is on (next.config.ts), so a GET handler that touches no
// request data would be prerendered at build time and every call would return
// the same frozen JSON. connection() marks this as request-time work, which is
// what we want: each call should show which live deployment and instance answered.
export async function GET() {
  await connection();
  // Deliberately broken for the rollback exercise: simulates a dependency
  // failing at request time. The build still passes, so only traffic finds it.
  throw new Error("Simulated failure: upstream dependency unavailable");
  return Response.json(deploymentInfo(), {
    headers: { "Cache-Control": "no-store" },
  });
}
