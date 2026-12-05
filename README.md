# OVO 地点查询自部署包

OVO 里的「公共服务」已经可以由网页直接查地图。这个包给想用自己查询网址的人下载。

## 在自己的电脑上试用

1. 下载并解压 [最新版](https://github.com/wq70/ovo-location-search/releases/latest) 的压缩包。
2. 安装 [Node.js 22 或更新版本](https://nodejs.org/)。Node.js 是让这个包里的程序能运行的软件。
3. 在解压后的文件夹打开终端，输入 `node server.mjs`。看到「地点查询服务已启动」就可以接着操作。
4. 打开 OVO，进入「地图查询来源」，选「用自己部署的查询服务」，填 `http://127.0.0.1:8787`。这个地址指运行程序的同一台电脑。
5. 打开「允许分享真实地点」，在聊天里试着发定位。想用自己的百度或腾讯密钥，可以在这个模式里填写允许服务端查询的密钥。

## 想用自己的网址

在你选的机器上运行同一条启动命令，再用自己的安全网页地址（以 `https://` 开头）转发到该程序。在另一台手机或电脑上使用 OVO 时，在「自己的查询网址」里填这个安全地址。

- `OVO_LOCATION_HOST` 是监听地址，默认只允许本机连接。`OVO_LOCATION_PORT` 是端口，默认 `8787`。
- `OVO_LOCATION_ORIGINS` 可填写允许来查询的 OVO 网页来源，多个来源用逗号隔开。本机打开网页文件时，浏览器可能把来源报作 `null`。
- 打开查询网址后加上 `/health`，看到 `{"status":"ok"}` 就表示这个地址可访问。

个人密钥随请求临时发给对应的地图服务。程序没有地图数据库，使用地图服务当时返回的数据。

开发者可以运行 `node --test query.test.mjs` 来检查程序是否正常。

[地图数据来自 OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)。[Photon 公共服务](https://github.com/komoot/photon#demo-server)适合适量使用。
