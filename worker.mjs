const sources = {
    photon: ['https://photon.komoot.io/api/', '', ['q', 'countrycode', 'limit', 'bbox', 'lat', 'lon', 'osm_tag', 'include']],
    amap: ['https://restapi.amap.com/v3/place/text', 'key', ['keywords', 'city', 'citylimit', 'offset', 'output']],
    baidu: ['https://api.map.baidu.com/place/v3/region', 'ak', ['query', 'region', 'region_limit', 'output', 'page_size']],
    tencent: ['https://apis.map.qq.com/ws/place/v1/search', 'key', ['keyword', 'boundary', 'page_size']],
    hereGeocode: ['https://geocode.search.hereapi.com/v1/geocode', 'apiKey', ['q', 'limit']],
    hereSearch: ['https://discover.search.hereapi.com/v1/discover', 'apiKey', ['q', 'at', 'limit']]
};

async function readInput(request) {
    if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json') || !request.body) return null;
    const reader = request.body.getReader();
    const decoder = new TextDecoder();
    let bytes = 0;
    let input = '';
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            bytes += value.byteLength;
            if (bytes > 4096) { await reader.cancel(); return null; }
            input += decoder.decode(value, { stream: true });
        }
        return JSON.parse(input + decoder.decode());
    } catch (_) { return null; }
}

export async function handleLocationRequest(request, env = {}, fetchUpstream = fetch) {
    const { pathname } = new URL(request.url);
    const origin = request.headers.get('Origin');
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean);
    const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin' };
    const json = (data, status = 200) => Response.json(data, { status, headers });
    if (origin && allowed.length && !allowed.includes(origin)) return json({ error: 'Origin not allowed' }, 403);
    headers['Access-Control-Allow-Origin'] = allowed.length && origin ? origin : '*';
    if (pathname === '/health' && request.method === 'GET') return json({ status: 'ok' });
    if (pathname !== '/v1/query') return json({ error: 'Not found' }, 404);
    if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: { ...headers, 'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '600' } });
    }
    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
    const input = await readInput(request);
    if (!input || !Object.hasOwn(sources, input.operation) || !input.params || typeof input.params !== 'object' || Array.isArray(input.params)) return json({ error: 'Invalid query' }, 400);
    const [address, keyField, fields] = sources[input.operation];
    const supplied = Object.entries(input.params);
    if (supplied.length === 0 || supplied.some(([field, value]) => !fields.includes(field)
        || !['string', 'number'].includes(typeof value) || String(value).length > 256 || /[\u0000-\u001f]/.test(String(value)))) {
        return json({ error: 'Invalid query parameters' }, 400);
    }
    const auth = request.headers.get('Authorization');
    const key = /^Bearer ([\x21-\x7e]{1,256})$/.exec(auth || '')?.[1];
    if (keyField ? !key : Boolean(auth)) return json({ error: keyField ? 'Provider key required' : 'Public queries use no key' }, 400);
    if (env.LOCATION_RATE_LIMIT) {
        const ip = request.headers.get('CF-Connecting-IP') || 'local';
        const { success } = await env.LOCATION_RATE_LIMIT.limit({ key: ip });
        if (!success) return json({ error: 'Too many queries' }, 429);
    }
    const url = new URL(address);
    url.search = new URLSearchParams(supplied);
    if (keyField) url.searchParams.set(keyField, key);
    try {
        const upstream = await fetchUpstream(url, { headers: { Accept: 'application/json' },
            redirect: 'error', signal: AbortSignal.timeout(4100) });
        if (!upstream.ok) return json({ error: 'Provider unavailable' }, upstream.status === 429 ? 429 : 502);
        return new Response(upstream.body, { headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } });
    } catch (_) { return json({ error: 'Provider unavailable' }, 502); }
}

export default { fetch: (request, env) => handleLocationRequest(request, env) };
