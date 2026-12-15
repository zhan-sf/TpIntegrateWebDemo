# 企业身份集成

独立的 React、TypeScript 和 Vite 管理站点，用于配置第三方平台、预览通讯录同步范围和处理同步后的待移除事项。

## 本地开发

使用 Node.js 22.16 和 npm 11 验证过以下命令。

```sh
npm ci
npm test
npm run build
npm run dev
```

访问终端显示的开发地址，默认是 `http://localhost:5173/`。开发和预览服务将 `/api/identity/` 转发至 `http://127.0.0.1:8888`。如需切换后端，在项目根目录的 `.env.local` 中设置 `IDENTITY_API_TARGET` 并重启开发服务。

可在入口地址附加 `?projectId=组织ID`。在“连接组织”中输入管理员 PassId，刷新后需重新输入。请勿将 PassId 写入链接或环境文件。

## 部署

将 `dist/` 中的静态文件部署到 HTTPS 站点。若使用子目录，入口地址以 `/` 结尾。用网关转发同域的 `/api/identity/` 到集成服务，保留原路径和 `Authorization` 请求头。生产环境不使用 Vite 开发代理。
