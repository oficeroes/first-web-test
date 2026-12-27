# first-web-test · 访问记录实验站

一个**零依赖**的 Node.js 全栈网页测试项目（原生 HTTP 后端 + 静态 HTML 页面），用来验证本地开发 → GitHub 同步 → **Antigravity Remote Agents（Google Cloud Run）** 一键上线的完整链路。

## 功能

- 打开页面（`GET /`）时，后端自动记录访问时间、脱敏 IP、浏览器/系统、来源页面与匿名访客编号。
- 页面展示累计访问、独立访客估算、近 24 小时访问与留言数。
- 支持通过 `POST /api/visit` 模拟访问或提交访客留言。
- 存储层已抽离到 `store.js`，方便在云端一键切换到 **Cloud Firestore** 实现永久持久化。

## 本地运行

需要 Node.js 22+：

```bash
npm start
```

然后访问 <http://localhost:8080>。

## 在 Antigravity Remote（云端）部署

把本项目推到 GitHub 后，在 Antigravity App 切换到 **Remote** 会话并挂载此仓库，直接发送：

> 请检查当前仓库，帮我把 `store.js` 改成优先使用 Cloud Firestore 实现持久化存储（保留本地运行回退到 JSON 文件），然后部署到 Google Cloud Run 并建议一个可用的 `.cloud.run` 域名。

> 如果只是先快速测上线，也可以不改 `store.js` 直接部署；但要注意 Cloud Run Starter Tier 缩容到 0 后临时文件会清空，改成 Firestore 后才会永久保存访问记录。

## 接口说明

| 方法与路径 | 作用 |
| --- | --- |
| `GET /` | 返回前端页面，并在后端记录一次页面访问 |
| `GET /api/health` | 健康检查与当前存储模式 |
| `GET /api/visits` | 返回统计数据与最近 50 条记录 |
| `POST /api/visit` | 新增一条测试访问或访客留言 |
| `DELETE /api/visits` | 清空测试记录 |
