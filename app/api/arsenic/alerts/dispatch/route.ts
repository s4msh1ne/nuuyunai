import { createHash, timingSafeEqual } from "node:crypto";
import { dispatchAlerts, pushConfig } from "@/lib/arsenic-push";

export async function POST(request: Request) {
  const config = pushConfig();
  if (!config) return new Response(null, { status: 503 });
  const actual = createHash("sha256")
    .update(request.headers.get("authorization") ?? "")
    .digest();
  const expected = createHash("sha256")
    .update(`Bearer ${config.secret}`)
    .digest();
  if (!timingSafeEqual(actual, expected))
    return new Response(null, { status: 401 });
  return Response.json(await dispatchAlerts(config));
}
