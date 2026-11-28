import { arsenicAlerts, provinceNames } from "@/lib/arsenic-alert-feed";
import {
  pushConfig,
  readSubscription,
  saveSubscription,
  sendTestAlert,
} from "@/lib/arsenic-push";

const headers = { "Cache-Control": "no-store" };

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const codes = new Set(params.get("provinces")?.split(",") ?? []);
  const id = params.get("alert");
  return Response.json(
    {
      alerts: arsenicAlerts.filter(
        (alert) => codes.has(alert.provinceCode) || alert.id === id,
      ),
      publicKey: pushConfig()?.publicKey ?? null,
    },
    { headers },
  );
}

export async function PUT(request: Request) {
  const config = pushConfig();
  if (!config) return new Response(null, { status: 503 });
  const body = await request.json().catch(() => null);
  const subscription = readSubscription(body?.subscription);
  const provinces: unknown = body?.provinces;
  if (
    !subscription ||
    !Array.isArray(provinces) ||
    provinces.length > provinceNames.size ||
    provinces.some(
      (code) => typeof code !== "string" || !provinceNames.has(code),
    )
  ) {
    return new Response(null, { status: 400 });
  }
  const saved = await saveSubscription(config.path, subscription, [
    ...new Set<string>(provinces),
  ]);
  return new Response(null, { status: saved ? 204 : 403 });
}

export async function POST(request: Request) {
  const config = pushConfig();
  if (!config) return new Response(null, { status: 503 });
  const body = await request.json().catch(() => null);
  const subscription = readSubscription(body?.subscription);
  if (!subscription) return new Response(null, { status: 400 });
  const status = await sendTestAlert(config, subscription);
  return new Response(null, {
    status,
    headers: status === 429 ? { "Retry-After": "30" } : undefined,
  });
}
