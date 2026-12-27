// Runs after `vite build`. Writes a real HTML page for every route, so search engines and link
// previews get the right title and content, unknown addresses return a proper 404, and only files
// the site needs are published. All figures come from src/data/drinks.js and the app's own model.
import fs from 'node:fs';
import path from 'node:path';
import { DRINKS, CATEGORIES } from '../src/data/drinks.js';
import { timeToClear } from '../src/lib/caffeine.js';
import { duration } from '../src/lib/format.js';

const SITE = 'https://cafify.app';
const out = 'dist';
const today = new Date().toISOString().slice(0, 10);

// public/ also holds marketing source files. None of them belong on the live site.
const KEEP = new Set(['assets', 'fonts', 'blog', 'index.html', 'favicon.svg', 'manifest.json', 'manifest.webmanifest', 'sw.js', 'blog.css', 'icon-192.png', 'icon-512.png', 'og-image.png', 'BingSiteAuth.xml', 'google4aba3c3cd566f343.html']);
for (const f of fs.readdirSync(out)) if (!KEEP.has(f)) fs.rmSync(path.join(out, f), { recursive: true });

const shell = fs.readFileSync(`${out}/index.html`, 'utf8');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function page(route, { title, desc, body, ld, noindex }) {
  const url = SITE + route;
  let h = shell;
  const swap = (re, to) => {
    if (!re.test(h)) throw new Error(`Missing ${re} in index.html`);
    h = h.replace(re, () => to);
  };
  swap(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  swap(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(desc)}" />`);
  swap(/<link rel="canonical"[^>]*>/, noindex ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${url}" />`);
  swap(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(title)}" />`);
  swap(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(desc)}" />`);
  swap(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}" />`);
  swap(/<!--ld-->/, ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : '');
  swap(/<!--page-->/, body ?? '');
  const file = route === '/404' ? `${out}/404.html` : path.join(out, route, 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, h);
}

page('/', {
  title: 'Cafify: when will your coffee let you sleep?',
  desc: "See how much caffeine is still in you and when it's low enough to sleep. Free caffeine tracker for coffee, tea and energy drinks. No sign-up.",
  body: '<section class="hero"><div class="hero-top"><div class="hero-copy"><h1>Will this coffee still be in you at bedtime?</h1><p>Cafify works out how much caffeine is left in you, and when it’s low enough to sleep. Free, with no sign-up.</p><a class="btn main" href="/app">Track today’s caffeine</a></div></div></section>',
  ld: { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Cafify', url: SITE, applicationCategory: 'HealthApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'GBP' } },
});
for (const [route, title, desc] of [
  ['/app', 'Today | Cafify', 'Your caffeine level now, and when it clears.'],
  ['/log', 'Log a drink | Cafify', 'Add a coffee, tea or energy drink.'],
  ['/scanner', 'Scan a barcode | Cafify', 'Scan a can or bottle to log its caffeine.'],
  ['/history', 'History | Cafify', 'Your caffeine, day by day.'],
  ['/settings', 'You | Cafify', 'Bedtime, reminders, account and data.'],
]) page(route, { title, desc, noindex: true });
page('/pro', { title: 'Cafify Pro, £9.99 once | Cafify', desc: 'Barcode scanning, full history, and backup between devices. One payment, no subscription.' });
page('/privacy', { title: 'Privacy | Cafify', desc: 'What Cafify stores, what stays on your device, and how to delete it.' });
page('/terms', { title: 'Terms | Cafify', desc: 'The terms for using Cafify and Cafify Pro.' });
page('/404', { title: 'Page not found | Cafify', desc: 'That page isn’t here.', noindex: true });

const row = (d) => `<li><a href="/caffeine/${d.id}"><span>${esc(d.name)}<small>${esc(d.size)}</small></span><b>${d.mg} mg</b></a></li>`;
page('/caffeine', {
  title: `Caffeine in ${DRINKS.length} drinks: coffee, tea and energy | Cafify`,
  desc: 'Caffeine content of coffee, tea, energy drinks, fizzy drinks and pre-workout, in milligrams per serving.',
  body: `<div class="page"><h1>Caffeine in drinks</h1>${CATEGORIES.map((c) => `<section><h2>${c.label}</h2><ul class="rows two links">${DRINKS.filter((d) => d.cat === c.id).map(row).join('')}</ul></section>`).join('')}</div>`,
});

for (const d of DRINKS) {
  const dupe = DRINKS.some((x) => x.id !== d.id && x.name === d.name);
  const label = dupe ? `${d.name} (${d.size})` : d.name;
  const t = timeToClear(d.mg);
  const clear = t ? `about ${duration(Math.round(t / 6e5) * 6e5)}` : null;
  const lasts = clear ? `At an average rate it takes ${clear} to fall below 50 mg.` : 'That is not enough to take an average adult above 50 mg.';
  page(`/caffeine/${d.id}`, {
    title: `How much caffeine is in ${label}? ${d.mg} mg | Cafify`,
    desc: `${label} has about ${d.mg} mg of caffeine. ${lasts}`,
    body: `<div class="page"><p class="crumb"><a href="/caffeine">All drinks</a></p><div class="now"><p class="figure"><span>${d.mg}</span> mg</p><div><h1>Caffeine in ${esc(d.name)}</h1><p class="soft">${esc(d.size)}, typical amount</p></div></div><p>${lasts}</p></div>`,
    ld: {
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: [
        [`How much caffeine is in ${label}?`, `${label} contains about ${d.mg} mg of caffeine per serving (${d.size}).`],
        [`How long does the caffeine in ${label} last?`, lasts],
      ].map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    },
  });
}

// Articles use the app's own stylesheet, so there is one look to maintain.
const css = fs.readdirSync(`${out}/assets`).find((f) => /^index-.*\.css$/.test(f));
const blog = fs.readdirSync(`${out}/blog`).filter((f) => f.endsWith('.html'));
for (const b of blog) {
  const f = `${out}/blog/${b}`;
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('<link rel="stylesheet" href="/blog.css">', `<link rel="stylesheet" href="/assets/${css}"><link rel="stylesheet" href="/blog.css">`));
}
const urls = ['/', '/caffeine', '/pro', '/privacy', '/terms', ...blog.map((b) => `/blog/${b}`), ...DRINKS.map((d) => `/caffeine/${d.id}`)];
fs.writeFileSync(`${out}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(`${out}/robots.txt`, `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`Wrote ${urls.length} public pages`);
