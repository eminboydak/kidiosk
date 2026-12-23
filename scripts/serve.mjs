#!/usr/bin/env node
// kidiosk LAN server — serve src/ to the iPad (or anything else on the network).
//
// Zero dependencies. Binds every interface, so it keeps working when the
// machine's IP changes; on start it prints the current URLs to type.
// The .local hostname is stable across DHCP changes; the IP list is the
// fallback for devices that cannot resolve Bonjour names.

import http from "node:http";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { readFile, readdir, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = path.resolve(fileURLToPath(new URL("../src", import.meta.url)));
const port = Number(process.env.PORT ?? 4174);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
};

async function resolveFile(urlPath) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(urlPath, "http://x").pathname);
  } catch {
    return null;
  }
  let file = path.normalize(path.join(root, pathname));
  if (file !== root && !file.startsWith(root + path.sep)) return null; // traversal
  try {
    const info = await stat(file);
    if (info.isDirectory()) file = path.join(file, "index.html");
    return { file, data: await readFile(file) };
  } catch {
    return null;
  }
}

// Latest mtime across src/ — the live-reload token. Cheap enough to poll.
async function srcVersion() {
  let latest = 0;
  async function walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const p = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(p);
      else latest = Math.max(latest, (await stat(p)).mtimeMs);
    }
  }
  await walk(root);
  return Math.round(latest);
}

const server = http.createServer(async (req, res) => {
  if ((req.url ?? "").split("?")[0] === "/__version") {
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify({ version: await srcVersion() }));
    return;
  }
  const hit = await resolveFile(req.url ?? "/");
  if (!hit) {
    res.writeHead(404, { "content-type": "text/plain" }).end("not found");
    return;
  }
  let body = hit.data;
  // Hand the page its boot version so it can notice when the files change.
  if (path.extname(hit.file) === ".html") {
    const tag = `<script>window.__kidioskVersion = ${await srcVersion()};</script></head>`;
    body = Buffer.from(hit.data.toString().replace("</head>", tag));
  }
  res.writeHead(200, {
    "content-type": MIME[path.extname(hit.file)] ?? "application/octet-stream",
    "cache-control": "no-store", // edits should show up on the next refresh
  });
  res.end(req.method === "HEAD" ? undefined : body);
});

// Stable Bonjour name: <LocalHostName>.local on macOS, <hostname>.local elsewhere.
function mdnsName() {
  if (process.platform === "darwin") {
    try {
      const name = execFileSync("scutil", ["--get", "LocalHostName"], {
        encoding: "utf8",
      }).trim();
      if (name) return `${name}.local`;
    } catch {}
  }
  const host = os.hostname().replace(/\.local$/, "").split(".")[0];
  return `${host}.local`;
}

function lanAddresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((i) => i && i.family === "IPv4" && !i.internal)
    .map((i) => i.address);
}

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`Port ${port} is busy. Try: PORT=4175 npm run serve`);
    process.exit(1);
  }
  throw err;
});

server.listen(port, "0.0.0.0", () => {
  const urls = (host) => `http://${host}:${port}`;
  console.log(`kidiosk serving ${root}\n`);
  console.log(`  iPad → ${urls(mdnsName())}   (stable, survives IP changes)`);
  const ips = lanAddresses();
  if (ips.length) {
    console.log(`\n  If the .local name does not resolve:`);
    for (const ip of ips) console.log(`  ${urls(ip)}`);
  }
  console.log(`\n  Safari → Share → Add to Home Screen for fullscreen mode.`);
});
