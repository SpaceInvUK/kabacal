// Desenvolvimento: gera public/img/geleco0..4.webp. Precisa do Playwright.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
const { chromium } = createRequire(process.env.PLAYWRIGHT_DIR ?? import.meta.url)("playwright");
const root = join(import.meta.dirname, "..");
const server = createServer(async (req, res) => {
  const file = req.url === "/" ? join(root, "tools/gerar-imagens.html") : join(root, "public", req.url);
  try { const body = await readFile(file); res.setHeader("content-type", file.endsWith(".js") ? "text/javascript" : "text/html"); res.end(body); } catch { res.writeHead(404).end(); }
}).listen(0);
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1000, height: 860 }, deviceScaleFactor: 1.5 });
page.on("console", (m) => console.log(m.text())); page.on("pageerror", (e) => console.log(e.message));
await page.goto(`http://localhost:${server.address().port}/`);
await page.waitForFunction(() => window.ready);
const sprites = await page.evaluate(() => window.sprites);
for (const [c, url] of sprites.entries()) await writeFile(join(root, `public/img/geleco${c}.webp`), Buffer.from(url.split(",")[1], "base64"));
console.log("triângulos:", await page.evaluate(() => window.tris));
if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
await browser.close();
server.close();
