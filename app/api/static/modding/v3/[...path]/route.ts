import { serveStaticSnapshot } from "@/lib/api/static-snapshot-response";

const allowedPath =
  /^(?:index\.json|snapshots\/[a-f0-9]{32}\/(?:weapons\.json|weapons\/[a-f0-9]{24}\.json))$/;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  return serveStaticSnapshot("modding", allowedPath, (await params).path);
}
