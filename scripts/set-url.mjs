// Runs on Netlify before each deploy. Link previews (WhatsApp, LinkedIn, X) need full addresses, so write the site's own address in.
import { readFile, writeFile } from 'node:fs/promises';
const url = (process.env.URL || '').replace(/\/$/, ''), f = new URL('../public/index.html', import.meta.url);
if (!url) { console.log('No URL set, leaving link previews relative.'); process.exit(0); }
let s = await readFile(f, 'utf8');
s = s.replace(/content="(?:https?:\/\/[^"]*\/)?assets\/cover\.jpg"/g, `content="${url}/assets/cover.jpg"`).replace(/<link rel="canonical"[^>]*>\n|<meta property="og:url"[^>]*>\n/g, '').replace('<meta property="og:title"', `<link rel="canonical" href="${url}/">\n<meta property="og:url" content="${url}/">\n<meta property="og:title"`);
await writeFile(f, s); console.log('Link previews point to', url);
