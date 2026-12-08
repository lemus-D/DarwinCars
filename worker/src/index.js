// GET /ice -> { iceServers: [...] }: short-lived Cloudflare TURN credentials for the game.
// The API token stays here as a Worker secret; browsers only ever see temporary credentials.
const TTL_SECONDS = 24 * 60 * 60;

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!allowed.includes(origin)) return new Response('Forbidden', { status: 403 });

    const cors = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      Vary: 'Origin',
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'GET' || new URL(request.url).pathname !== '/ice') {
      return new Response('Not found', { status: 404, headers: cors });
    }

    const res = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttl: TTL_SECONDS }),
      },
    );
    if (!res.ok) return new Response('TURN service error', { status: 502, headers: cors });

    const data = await res.json();
    const list = [].concat(data.iceServers || []); // accept an array or a single object
    // Browsers block port 53, so those URLs only slow down connecting.
    const iceServers = list
      .map((s) => ({ ...s, urls: [].concat(s.urls || []).filter((u) => !/:53(\?|$)/.test(u)) }))
      .filter((s) => s.urls.length);

    return Response.json({ iceServers, ttl: TTL_SECONDS }, { headers: { ...cors, 'Cache-Control': 'no-store' } });
  },
};
