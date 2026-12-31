# Muonium: an office to walk through

The Muonium website: a 3D walk through the office on Arcot Road, an AI host, the touring-talkies lorry and the film tank.
Plain HTML and JavaScript. There is nothing to compile and nothing to install.

## Put it online

**1. GitHub.** Create an empty **private** repository, then run this inside this folder:

```bash
git init -b main
git add .
git commit -m "Muonium website"
git remote add origin https://github.com/YOUR-NAME/muonium-office.git
git push -u origin main
```

**2. Netlify.** Add new project > Import an existing project > GitHub > choose the repository > Deploy.
Leave the build settings alone: `netlify.toml` has them. Every later `git push` updates the site.

**3. Your domain.** Netlify > Domain management > Add a domain. Then trigger one new deploy, so WhatsApp and LinkedIn previews use the new address.

Dragging the folder onto Netlify is not enough: it skips the functions, so the host would only have his built-in answers and the sky would follow the clock alone.

## The host's live answers

They come from `netlify/functions/ask`, through Netlify's AI Gateway. No key is needed on credit-based plans (Free, Personal, Pro); usage is taken from your Netlify credits. It starts working after the first production deploy.

| Setting (Netlify > Environment variables) | What it does |
|---|---|
| `ANTHROPIC_API_KEY` | Optional. Use your own Anthropic account instead of the gateway. If you set it, also set `ANTHROPIC_BASE_URL` to `https://api.anthropic.com`. |
| `ASK_MODEL` | Optional. Default `claude-haiku-5-5`. |

Each visitor can ask 20 questions a minute. If the AI is off, busy or out of credit, he answers from about 20 built-in replies instead.

## Change things

| What | Where |
|---|---|
| What the host knows | `netlify/functions/ask/notes.mjs` |
| His built-in replies | `KB` in `public/js/ask.js` |
| Page text, address, form, FAQ | `public/office.html` |
| Film titles in the tank | `FILM` in `public/js/page.js` |
| Films in the tank | `public/assets/clip-0.mp4` to `clip-11.mp4`, stills in `well.jpg` and `well-s.jpg` (4 x 4 grid) |
| Reel | `public/assets/reel.mp4`, and `reel-s.mp4` for phones |
| Screens around the office | `public/assets/wall.mp4` and `wall-s.mp4` (4 x 3 grid) |
| The lorry | `public/assets/truck.json` and `truck-s.json` (84 drawn frames) |
| Streets, day and night | `public/assets/street-*.webp`, `side-*.webp` |

Browsers keep files in `assets` for up to a day. To show a replacement at once, give it a new name.

## Run it on your computer

`npx netlify-cli dev`, then open http://localhost:8888. Opening the HTML file directly will not work.
For the page without the functions: `npx serve public`.

Test addresses: `/office.html?lite` (still pictures only), `/office.html?tier=0` (phone quality), `?tier=2` (full quality).

## Credits

three.js r170 (MIT, licence in `public/js/vendor`). Headings are set in TeX Gyre Pagella (GUST Font License). Weather: MET Norway (CC BY 4.0).
Street, vehicle and host images were made with ChatGPT.
