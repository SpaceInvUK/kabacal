// Servidor de desenvolvimento: site + jogo em um processo, com salas só na memória.
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { createGameServer } from "./lib/http.mjs";
import { Rooms } from "./lib/rooms.mjs";
import { memoryStore } from "./lib/stores.mjs";

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2" };
const root = join(import.meta.dirname, "public");

const server = createGameServer(new Rooms(memoryStore()), async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname));
  try {
    const file = join(root, path === "/" ? "index.html" : path);
    const body = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404).end("404");
  }
});
const port = Number(process.env.PORT) || 3000;
server.listen(port, () => console.log(`Gelecos em http://localhost:${port}`));
