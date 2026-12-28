import { readdirSync, writeFileSync } from "node:fs";
const files = [
  "/",
  "/devices.html",
  "/icon192.png",
  "/icon512.png",
  "/yarn.svg",
  "/manifest.webmanifest",
  ...readdirSync("dist/assets").map((s) => "/assets/" + s),
];
writeFileSync(
  "dist/sw.js",
  `
const name='studio-${Date.now()}'
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(async c=>{
const urls=${JSON.stringify(files)}
while(urls.length)await c.addAll(urls.splice(0,12))
await self.skipWaiting()
})))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('studio-')&&k!==name).map(k=>caches.delete(k)))).then(()=>clients.claim())))
self.addEventListener('fetch',e=>{if(e.request.method==='GET')e.respondWith(caches.match(e.request.mode==='navigate'&& !e.request.url.includes('devices.html')?'/':e.request,{ignoreVary:true}).then(r=>r||fetch(e.request)))})
`,
);
