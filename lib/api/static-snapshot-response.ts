import { readFile, realpath } from "node:fs/promises";
import path from "node:path";

const snapshotRoots = {
  modding: path.join(process.cwd(), "public/static/modding/v3"),
  trader: path.join(process.cwd(), "public/static/trader/v3"),
};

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
  domain: keyof typeof snapshotRoots,
  allowedPath: RegExp,
  segments: string[],
) {
  const relativePath = segments.join("/");
  if (!allowedPath.test(relativePath)) return errorResponse(404);
  try {
    // Resolve links as well as path segments: only files inside this domain's
    // public directory may be served, even when public itself is a mounted link.
    const root = await realpath(snapshotRoots[domain]);
    const filename = await realpath(path.join(root, relativePath));
    if (!filename.startsWith(`${root}${path.sep}`)) return errorResponse(404);
    const json = await readFile(filename, "utf8");
    return new Response(json, {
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
    const code =
      error && typeof error === "object" && "code" in error
        ? error.code
        : undefined;
    return errorResponse(code === "ENOENT" || code === "ENOTDIR" ? 404 : 503);
  }
}
