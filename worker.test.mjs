import assert from 'node:assert/strict';
import test from 'node:test';
import { handleLocationRequest } from './worker.mjs';

const endpoint = 'https://ovo-location.example/v1/query';
const origin = 'https://ovo.example';
const params = { countrycode: 'CN', q: '上海博物馆', limit: 12 };
const request = (operation, fields = params, key, site = origin) => new Request(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: site, ...(key ? { Authorization: 'Bearer ' + key } : {}) },
    body: JSON.stringify({ operation, params: fields })
});

test('public Photon query forwards only the validated query', async () => {
    let destination;
    const reply = await handleLocationRequest(request('photon'), { ALLOWED_ORIGINS: origin }, async url => {
        destination = url;
        return Response.json({ features: [] });
    });
    assert.equal(reply.status, 200);
    assert.equal(reply.headers.get('Access-Control-Allow-Origin'), origin);
    assert.equal(reply.headers.get('Cache-Control'), 'no-store');
    assert.equal(destination.hostname, 'photon.komoot.io');
    assert.equal(destination.searchParams.get('q'), params.q);
    assert.deepEqual(await reply.json(), { features: [] });
});

test('credentials only go to the selected fixed provider', async () => {
    let destination;
    const fetcher = async url => { destination = url; return Response.json({ results: [] }); };
    assert.equal((await handleLocationRequest(request('baidu', { query: 'test' }, 'fixture'), {}, fetcher)).status, 200);
    assert.equal(destination.hostname, 'api.map.baidu.com');
    assert.equal(destination.searchParams.get('ak'), 'fixture');
    assert.equal((await handleLocationRequest(request('photon', params, 'fixture'), {}, fetcher)).status, 400);
    assert.equal((await handleLocationRequest(request('tencent', { keyword: 'test' }), {}, fetcher)).status, 400);
});

test('requests outside the interface never reach a provider', async () => {
    const fetcher = () => assert.fail('Unexpected upstream request');
    assert.equal((await handleLocationRequest(request('photon', { ...params, callback: 'unexpected' }), {}, fetcher)).status, 400);
    assert.equal((await handleLocationRequest(request('https://example.com'), {}, fetcher)).status, 400);
    assert.equal((await handleLocationRequest(request('photon', params, null, 'https://other.example'), { ALLOWED_ORIGINS: origin }, fetcher)).status, 403);
    assert.equal((await handleLocationRequest(request('photon'), { LOCATION_RATE_LIMIT: { limit: async () => ({ success: false }) } }, fetcher)).status, 429);
});
