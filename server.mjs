import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { pathToFileURL } from 'node:url';
import { handleLocationRequest } from './query.mjs';

export function createLocationServer({ allowedOrigins = [], fetchUpstream = fetch } = {}) {
    const counters = new Map();
    let currentMinute;
    function allowRequest(address) {
        const minute = Math.floor(Date.now() / 60000);
        if (currentMinute !== minute) {
            counters.clear();
            currentMinute = minute;
        }
        if (counters.size >= 10000 && !counters.has(address)) return false;
        const count = (counters.get(address) || 0) + 1;
        counters.set(address, count);
        return count <= 60;
    }

    const server = createServer(async (incoming, outgoing) => {
        const controller = new AbortController();
        outgoing.on('close', () => controller.abort());
        try {
            const hasBody = incoming.method !== 'GET' && incoming.method !== 'HEAD';
            const request = new Request(new URL(incoming.url, 'http://localhost'), {
                method: incoming.method, headers: incoming.headers, signal: controller.signal,
                ...(hasBody ? { body: Readable.toWeb(incoming), duplex: 'half' } : {})
            });
            const response = await handleLocationRequest(request, {
                allowedOrigins, allowRequest: () => allowRequest(incoming.socket.remoteAddress)
            }, fetchUpstream);
            if (outgoing.destroyed) return;
            outgoing.writeHead(response.status, Object.fromEntries(response.headers));
            if (response.body) await pipeline(Readable.fromWeb(response.body), outgoing);
            else outgoing.end();
        } catch (_) {
            if (outgoing.destroyed) return;
            if (outgoing.headersSent) outgoing.destroy();
            else {
                outgoing.writeHead(500, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
                outgoing.end('{"error":"Location service unavailable"}');
            }
        }
    });
    server.requestTimeout = 10000;
    server.headersTimeout = 5000;
    return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const host = process.env.OVO_LOCATION_HOST || '127.0.0.1';
    const port = Number(process.env.OVO_LOCATION_PORT || 8787);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('OVO_LOCATION_PORT must be a valid port');
    const allowedOrigins = (process.env.OVO_LOCATION_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean);
    createLocationServer({ allowedOrigins }).listen(port, host, () => console.log(`地点查询服务已启动（${host}:${port}）`));
}
