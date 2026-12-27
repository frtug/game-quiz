// The version that is live. Overlays compare it with their own, so an OBS source left open updates itself (lib/use-auto-update.ts).
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ version: process.env.APP_VERSION ?? "" }, { headers: { "cache-control": "no-store" } });
}
