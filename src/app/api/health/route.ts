export const dynamic = "force-dynamic";

// Liveness only: this intentionally does not expose credentials or private data.
export function GET() {
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
