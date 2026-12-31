// GET /api/weather?lat=13&lon=80  ->  { cover: 0..1, rain: mm in the next hour }
// Data: MET Norway, CC BY 4.0 (credited in the footer). Their terms ask for a named caller and for answers to be cached.
const say = (status, body, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

export default async req => {
  const q = new URL(req.url).searchParams, lat = +(q.get('lat') || NaN), lon = +(q.get('lon') || NaN);
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return say(400, { error: 'lat and lon please' });
  try {
    const r = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat.toFixed(1)}&lon=${lon.toFixed(1)}`, { headers: { 'User-Agent': 'muonium-office-website/1.0 senthil@muonium.ai' }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error('status ' + r.status);
    const now = Date.now(), all = (await r.json()).properties.timeseries, s = all.filter(x => Date.parse(x.time) <= now).pop() || all[0], d = s.data;
    return say(200, { cover: d.instant.details.cloud_area_fraction / 100, rain: d.next_1_hours?.details?.precipitation_amount ?? 0 }, { 'Cache-Control': 'public, max-age=900', 'Netlify-CDN-Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600', 'Netlify-Vary': 'query=lat|lon' });
  } catch (e) { console.error('weather:', e.message); return say(502, { error: 'no weather right now' }, { 'Cache-Control': 'no-store' }); }
};

export const config = { path: '/api/weather', rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
