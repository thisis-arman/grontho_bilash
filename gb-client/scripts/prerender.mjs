// Pre-renders the home page into dist/index.html after `vite build`.
//
// Without this, the HTML is an empty <div id="root"> and nothing appears
// until the JavaScript bundle has downloaded and run (about 5 s on a mid-range
// phone). With it, the hero, navbar and footer paint straight from the HTML.
//
//   dist/index.html  home page, with the pre-rendered markup (served for "/")
//   dist/app.html    the empty shell, served for every other URL (vercel.json)
//
// Called by the prerender-home plugin in vite.config.ts once the SSR bundle
// of src/prerender/entry.tsx has been built into dist-ssr.
import { access, copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import Beasties from "beasties";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const ssrDir = path.join(root, "dist-ssr");

const SITE_URL = "https://www.gronthobilash.com";
const escapeAttr = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Puts one page's title, description and link preview into the shell. A
// missing tag fails the build: a silent miss would share the wrong page.
const withPageMeta = (html, route, page) => {
  const set = (attr, key, value) => {
    const tag = new RegExp(`<meta\\s+${attr}="${key}"[^>]*>`);
    if (!tag.test(html)) throw new Error(`prerender: <meta ${attr}="${key}"> not found in index.html`);
    html = html.replace(tag, () => `<meta ${attr}="${key}" content="${escapeAttr(value)}" />`);
  };
  const image = `${SITE_URL}/og/${page.image}.jpg`;
  const title = route === "/" ? page.title : `${page.title} | Grontho Bilash`;
  html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeAttr(title)}</title>`);
  set("name", "description", page.description);
  set("property", "og:url", SITE_URL + route);
  for (const [attr, prefix] of [["property", "og"], ["name", "twitter"]]) {
    set(attr, `${prefix}:title`, page.title);
    set(attr, `${prefix}:description`, page.description);
    set(attr, `${prefix}:image`, image);
    set(attr, `${prefix}:image:alt`, page.title);
  }
  return html;
};

export const prerender = async () => {
  const { render } = await import(pathToFileURL(path.join(ssrDir, "entry.js")).href);

  const pages = JSON.parse(await readFile(path.join(root, "src/seo/pages.json"), "utf8"));
  const shell = withPageMeta(await readFile(path.join(dist, "index.html"), "utf8"), "/", pages["/"]);
  const marker = '<div id="root"></div>';
  if (!shell.includes(marker)) {
    throw new Error(`prerender: ${marker} not found in dist/index.html`);
  }

  const html = render("/");
  if (!html.includes("<h1")) {
    throw new Error("prerender: the rendered home page has no <h1>; refusing to publish it");
  }

  // The app's entry script. On the pre-rendered page it is only requested
  // once the page has loaded and the browser is idle: the page is already
  // readable (and its links work) from the HTML, and on a slow phone
  // connection the bundle would otherwise compete with the first paint.
  const entry = shell.match(/<script type="module" crossorigin src="([^"]+)"><\/script>/);
  if (!entry) throw new Error("prerender: entry <script type=module> not found in dist/index.html");
  const [entryTag, entrySrc] = entry;
  const startAfterLoad = `<script>(function(){var started=false;function start(){if(started)return;started=true;var s=document.createElement("script");s.type="module";s.crossOrigin="";s.src=${JSON.stringify(entrySrc)};document.body.appendChild(s)}function later(){if(window.requestIdleCallback)requestIdleCallback(start,{timeout:1500});else setTimeout(start,200)}if(document.readyState==="complete")later();else addEventListener("load",later);setTimeout(start,8000)})()</script>`;

  // Preload the Bengali body font on the app pages, so their text is drawn
  // in its real font without a visible swap. The home page preloads no font:
  // a preloaded font held back the first paint on slow connections, and the
  // hero heading's font uses font-display: optional (src/fonts), so it never
  // paints the heading a second time either.
  const assets = await readdir(path.join(dist, "assets"));
  const preload = (prefix) => {
    const file = assets.find((f) => f.startsWith(prefix) && f.endsWith(".woff2"));
    if (!file) throw new Error(`prerender: no font file starting with ${prefix}`);
    return `<link rel="preload" href="/assets/${file}" as="font" type="font/woff2" crossorigin>`;
  };
  const bodyFont = preload("hind-siliguri-bengali-400-normal-");
  const withFonts = (html, links) => html.replace("</title>", `</title>\n  ${links.join("\n  ")}`);

  // main.tsx looks for [data-prerendered] and replaces it with the live app.
  // The preconnects are for the API and image requests the app makes later,
  // so on the home page they would only compete with the first paint.
  const page = shell
    .replace(/\s*<link rel="preconnect"[^>]*>/g, "")
    .replace(entryTag, "")
    .replace(marker, `<div id="root"><div data-prerendered>${html}</div></div>`)
    .replace("</body>", `${startAfterLoad}
</body>`);

  // Inline the CSS the first screen needs and load the full stylesheet
  // without blocking, so the HTML is the only thing the first paint waits for.
  const beasties = new Beasties({
    path: dist,
    publicPath: "/",
    preload: "media",
    pruneSource: false,
    inlineFonts: false,
    preloadFonts: false,
    logLevel: "warn",
  });
  const optimised = await beasties.process(page);

  const app = withFonts(shell, [bodyFont]);
  await writeFile(path.join(dist, "app.html"), app);

  // Every fixed page gets its own copy of the shell, at /books/index.html and
  // so on, which Vercel serves for /books before it looks at the rewrites.
  for (const [route, page] of Object.entries(pages)) {
    await access(path.join(dist, "og", `${page.image}.jpg`));
    if (route === "/") continue;
    await mkdir(path.join(dist, route), { recursive: true });
    await writeFile(path.join(dist, route, "index.html"), withPageMeta(app, route, page));
  }
  await writeFile(path.join(dist, "index.html"), optimised);

  // The shell the API uses for server-rendered pages (blog posts, see
  // gb-server blogs/blog.page.ts). The API caches it, and each deploy
  // renames the hashed files, so this copy points at fixed names that always
  // exist in the current deployment (served with no-cache, vercel.json).
  const cssHref = shell.match(/<link rel="stylesheet" crossorigin href="(\/assets\/[^"]+\.css)">/)?.[1];
  if (!cssHref) throw new Error("prerender: stylesheet <link> not found in dist/index.html");
  // A one-line module that imports the real entry, so the app code still
  // loads from its hashed URL and lazy pages share that one copy.
  await writeFile(path.join(dist, "assets/app-entry.js"), `import "./${path.basename(entrySrc)}";
`);
  await copyFile(path.join(dist, cssHref), path.join(dist, "assets/app-entry.css"));
  await writeFile(
    path.join(dist, "app-ssr.html"),
    shell.replace(entrySrc, "/assets/app-entry.js").replace(cssHref, "/assets/app-entry.css")
  );
  await rm(ssrDir, { recursive: true, force: true });

  console.log(`prerender: home page written (${(html.length / 1024).toFixed(1)} KB of markup)`);
};
