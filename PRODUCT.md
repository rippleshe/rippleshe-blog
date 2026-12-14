# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary creator**: 佘硕（Rippleshe），湖南师范大学桃花坪校区工科在读学生，同时撰写诗歌、词、随笔、书信并保存生活摄影与手绘明信片。
- **Primary visitors**: 熟人、同学、朋友以及顺路点进来看文字、翻看生活近况和开源小工具的人，而非依赖 SEO 或技术营销漏斗的陌生流量读者。

## Product Purpose

一个个人互联网长期居所与私人小收藏室：安放已校订成册的《美与浪漫集》及日常新写文章、按时间流动的生活影像、低调实时同步的 GitHub 小作品角落，以及像熟人聊天频道一样的公开留言区。

## Positioning

不模仿技术博客、Notion 模板、简历卡片或 SaaS 数据看板；而是将“工科少年的精准克制”与“桃花坪/岳麓山脚下写诗与画明信片的明亮少年气”收进同一处个人空间。

## Operating Context

- 访问终端覆盖桌面端宽屏与移动端手机阅读。
- 内容维护通过本地写作台 `pnpm studio`（端口 `4175`）完成：直接粘贴正文生成 Markdown 文章，或拖入照片自动压缩为 WebP 并清除 EXIF/GPS 隐私。
- 生产托管于 EdgeOne Makers（`https://rippleshe.cyou`），通过同源 Edge Functions 代理 GitHub 数据与 CloudBase Auth / PostgreSQL 聊天后端。

## Capabilities and Constraints

- 四大公开页面：首页 `/`（自述、书籍与近作入口、GitHub 角落）、文章 `/garden/`（筛选、全文搜索与 45 篇独立阅读页）、影像 `/collection/`（时间线与全屏灯箱）、聊聊 `/guestbook/`（邮箱验证码首次注册 + 密码登录发言）。
- 受控私密页：`/visitors/` 保持 `noindex,nofollow,noarchive`，仅限主人邮箱验证码查看名册与清理发言；公开接口永远不暴露邮箱。
- 所有本地图片需保持去 EXIF 的静态 WebP；禁止前端直连 CloudBase 或泄漏 `.env*`、`.data/` 与本地服务地址。

## Brand Commitments

- **Owner identity**: 佘硕 · 湖南师范大学（桃花坪），品牌名 `Rippleshe`，域名 `rippleshe.cyou`，印章名号 `佘`。
- **User-supplied color references**（经规划确认的三组高对比撞色参考）: 马尔斯绿 `#01847F` × 玫瑰粉 `#F9D2E4`、榴花红 `#F34718` × 玄青色 `#1E1E1E`、香芋紫 `#C98EFF` × 墨黑色 `#0B0C10`。
- **Anti-patterns explicitly rejected by user**: 浅米黄温和底色配 1px 细线套盒、四大数字 KPI 统计卡片、三排胶囊后台筛选条、失真的廉价装饰性 SVG。

## Evidence on Hand

- 45 篇真实文学作品 Markdown（`src/content/garden/美与浪漫/`）及整本排版电子书（`public/books/美与浪漫集.pdf`）。
- 12 帧已处理摄影与双面水彩明信片 WebP（`public/media/life/life-01..12*.webp`，含“青苔猪与旧日回声”“好朋友们的合页”“湖山一页”“纸上地图”“向晚风举手”等）。
- 真实 GitHub 仓库、提交热力日历与星标曲线数据源（`edge-functions-src/github.js`）。
- 本地自托管字体源（`D:/23661/桌面/涟漪集/fonts/`）。

## Product Principles

1. **真实内容优先于排版装饰**：让诗句、照片与手绘明信片直接成为视觉主体，不用空洞口号或占位文案充数。
2. **明确高反差而非灰扑扑的中庸**：以饱满色彩关系和字号层级建立秩序，不依赖堆叠圆角边框和细线盒子。
3. **实体感与克制巧思**：交互回应真实物理动作与时间感，隐藏惊喜留给愿意多点一下或细看的熟人，不打断主路径。
4. **安全边界不可妥协**：前端静态优先、客户端按需加载、CloudBase 与主人页隔离保持零退化。
