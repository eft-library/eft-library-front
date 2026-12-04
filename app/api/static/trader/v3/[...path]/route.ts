import { serveStaticSnapshot } from "@/lib/api/static-snapshot-response";

const allowedPath =
  /^(?:index\.json|snapshots\/[a-f0-9]{32}\/(?:pvp|pve|pvp-season)\/(?:list\.json|offers\/[a-f0-9]{24}\.json))$/;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  return serveStaticSnapshot("trader", allowedPath, (await params).path);
}
