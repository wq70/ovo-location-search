# OVO 地点查询

供 OVO 调用的独立 Cloudflare Worker。公共查询使用 Photon 的 OpenStreetMap 数据，其余地图使用访客自行配置的地点搜索密钥。数据随上游服务更新。

- `GET /health` 查看 Worker 是否可访问。
- `POST /v1/query` 接收 `operation` 和 `params`。Photon 使用 `photon`，个人地图使用 `amap`、`baidu`、`tencent`、`hereGeocode` 或 `hereSearch`。
- 个人地图请求把密钥放在 `Authorization: Bearer …`。Worker 只将它送给对应的地图接口，关闭了 Worker 请求日志，响应禁止缓存。

把这个仓库连接到 Cloudflare Workers，部署配置使用 `wrangler.toml`。Worker 对外地址为 Cloudflare 控制台分配的 HTTPS 地址。可选变量 `ALLOWED_ORIGINS` 是用逗号分隔的 OVO 网页来源。OVO 页面通过 `window.OVO_LOCATION_SEARCH_URL` 指定完整的 `/v1/query` 地址。

测试使用 `node --test worker.test.mjs`。

地图数据署名见 [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。[Photon 公共实例](https://github.com/komoot/photon#demo-server)适合适量使用。
