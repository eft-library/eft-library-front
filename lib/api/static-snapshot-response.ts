import { open, realpath, type FileHandle } from "node:fs/promises";
import path from "node:path";

function errorResponse(status: number) {
  return Response.json(
    { status, msg: status === 404 ? "NOT_FOUND" : "UNAVAILABLE", data: null },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

export async function serveStaticSnapshot(
  domain: "modding" | "trader",
  allowedPath: RegExp,
  segments: string[],
) {
  const relativePath = segments.join("/");
  if (!allowedPath.test(relativePath)) return errorResponse(404);
  let file: FileHandle | undefined;
  try {
    // Resolve links as well as path segments: only files inside this domain's
    // public directory may be served, even when public itself is a mounted link.
    const root = domain === "modding"
      ? await realpath(path.join(process.cwd(), "public/static/modding/v3"))
      : await realpath(path.join(process.cwd(), "public/static/trader/v3"));
    const filename = await realpath(path.join(root, relativePath));
    if (!filename.startsWith(`${root}${path.sep}`)) return errorResponse(404);
    file = await open(filename, "r");
    const body = file.readableWebStream({ autoClose: true });
    return new Response(body as BodyInit, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control":
          relativePath === "index.json"
            ? "no-store"
            : "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    await file?.close().catch(() => {});
    const code =
      error && typeof error === "object" && "code" in error
        ? error.code
        : undefined;
    return errorResponse(code === "ENOENT" || code === "ENOTDIR" ? 404 : 503);
  }
}
