# 冬夜 · 给圣诞树送上自己的祝福

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/submitting151/-)

和朋友们一起点亮一棵圣诞树。写下祝福，选一张照片，看看它被星光小鸟送上树梢。直接点照片就能读到那封信。

## 部署自己的公开圣诞树

1. 点击上方按钮，登录 Cloudflare 并连接 GitHub。第一次使用时按页面提示授权，选择存放项目副本的账号。
2. 为新仓库和 Worker 起名，建议使用 `winter-wishes` 或其他未占用的英文名称。确认创建 D1 数据库，保留绑定名 `DB` 和默认构建、部署命令。
3. 点击部署。首次请求会自动建表，无需粘贴数据库密码或运行 SQL。部署成功后，打开 Cloudflare 返回的 `workers.dev` 网址，试发一条祝福，再用另一台设备访问同一网址查看。
4. **把部署成功后的网页地址分享给朋友**。每次单独部署都有独立的数据库。以后要更新这个站点，请修改 Cloudflare 连接的仓库副本。

[Cloudflare 一键部署说明](https://developers.cloudflare.com/workers/platform/deploy-buttons/)

## 一起玩

- 点「写公开祝福」，选填署名、添加照片，确认后点「公开发布」。也可以只写文字。点「读留言」可以翻看更早的祝福。每页最多展示 30 份，首页空闲时约每 20 秒更新。
- 选择「开启手势体验」，依次握拳张掌、双手配合画弧、双掌点星、单指画弧点灯、单掌散礼物、双手比心。也可以用自动演示和鼠标体验。
- 单手握紧拳头约半秒收树，五指分开约半秒散开礼物。要翻转 180°，把食指到小指并拢再轻转手腕。用食指对准礼物，轻弯一下拆信。
- 摄像头与手势识别在浏览器内运行。拍摄画面和手势调试记录不会随祝福上传。调试面板导出的 JSON 保存在本机。

## 发布与管理

这是公开留言墙，无需注册。署名、文字和照片对所有访客可见，内容发布后即可被复制。请只分享有权公开的内容。照片由浏览器压缩成 JPEG 后连同留言存入 D1。离线版中的私人留言不会自动同步。

发布者可在原设备的同一浏览器中删除自己的留言和照片。清除站点数据或关闭无痕窗口会丢失删除凭证。站点管理员可在 Cloudflare 的 D1 控制台中根据留言编号找到并删除 `wishes` 表中对应的记录。

目前按来源 IP 每分钟最多发布 8 条，未启用人工预审。公开推广前请安排内容管理，留意 D1 容量与访问用量。

## 本地运行

使用 Node.js 24 和 npm。在项目根目录运行以下命令，打开终端给出的本机地址。

```sh
npm ci
npm test
npm run dev
```

本地 D1 数据存放在 `.wrangler` 目录。运行 `npx wrangler deploy --dry-run` 可检查构建和绑定，无需实际上线。

场景用 Three.js 渲染，电脑端使用 MediaPipe Hands，手机端使用 [MediaPipe Hand Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker?tab=Web)。首次构建从 Google 下载指定版本的手部模型并核对 SHA-256，之后模型由本站提供。依赖许可信息随构建输出到 `/credits.txt`。

手机调试面板显示 `cpu-worker` 或 `cpu-main` 表示已使用新版逐帧识别。导出的 JSON 中，`engine` 记录识别方式，`rejected` 记录本帧丢弃的异常手部数据组数。
