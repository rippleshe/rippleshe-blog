---
name: Rippleshe 桃花坪手账
description: 双色孔版印画（Risograph）专色撞色与实体明信片手账设计系统，服务佘硕个人站点。
colors:
  mars-teal-band: "#01847f"
  mars-teal-link: "#016b67"
  rose-canvas: "#f9d2e4"
  rose-paper: "#fcf4f8"
  deep-teal-ink: "#072220"
  deep-teal-muted: "#2d5f5b"
  pomegranate-seal: "#f34718"
  pomegranate-link: "#ff6c42"
  xuanqing-bg: "#1e1e1e"
  xuanqing-recessed: "#151515"
  warm-bone-ink: "#f6f3ec"
  obsidian-night-bg: "#0b0c10"
  obsidian-recessed: "#1b1728"
  taro-lilac-band: "#c98eff"
  taro-lilac-ink: "#f4effb"
  pure-white: "#ffffff"
  pure-ink: "#141414"
typography:
  display:
    fontFamily: "EB Garamond, LXGW NeoZhiSong, Songti SC, Georgia, serif"
    fontSize: "clamp(2.15rem, 4.1vw, 3.25rem)"
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "EB Garamond, LXGW NeoZhiSong, Songti SC, Georgia, serif"
    fontSize: "clamp(1.8rem, 3.1vw, 2.5rem)"
    fontWeight: 400
    lineHeight: 1.18
    letterSpacing: "-0.02em"
  lead-kai:
    fontFamily: "EB Garamond, LXGW WenKai, Kaiti SC, Georgia, serif"
    fontSize: "1.25rem"
    lineHeight: 1.7
  body:
    fontFamily: "EB Garamond, LXGW NeoZhiSong, Songti SC, Georgia, serif"
    fontSize: "1.0625rem"
    lineHeight: 1.8
  label:
    fontFamily: "Source Han Sans SC, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "0.78rem"
rounded:
  sm: "2px"
  pill: "999px"
spacing:
  space-1: "0.25rem"
  space-2: "0.5rem"
  space-3: "0.75rem"
  space-4: "1rem"
  space-5: "1.5rem"
  space-6: "2rem"
  space-8: "3rem"
  space-10: "4.25rem"
  space-12: "5.5rem"
components:
  button-primary:
    backgroundColor: "{colors.mars-teal-band}"
    textColor: "{colors.pure-white}"
    rounded: "{rounded.sm}"
    padding: "0.45rem 1.1rem"
  button-primary-hover:
    backgroundColor: "{colors.deep-teal-ink}"
    textColor: "{colors.rose-paper}"
  seal-stamp:
    backgroundColor: "{colors.pomegranate-seal}"
    textColor: "{colors.pure-white}"
    size: "2.1rem"
---

# Design System: Rippleshe 桃花坪手账

## Overview
**Creative North Star: "桃花坪双色印画手账"**

这套设计系统用实体印刷品与老明信片档案袋的语法重构个人博客：版面不再依赖千篇一律的奶油白加圆角细边框卡片，而是以满幅专色色带、大面纸色画布与水平刻线直接组织信息层次。

视觉上严格拒绝所有模板化的 AI 装饰噪音，包括标题上方的全大写小标眉、卡片左侧装饰竖条、无意义的编号角标以及浮在首页上的统计卡片墙。核心结构如下图所示：

```mermaid
flowchart LR
  Theme["三套天时纸墨色卡"] --> Token["语义设计变量层"]
  Token --> Surfaces["满幅色带与纸面画布"]
  Surfaces --> Home["首页开篇对开与照片叠牌"]
  Surfaces --> Archive["文章目录与页边悬浮预览"]
  Surfaces --> Timeline["16mm 时间轴与明信片翻面"]
  Surfaces --> Chat["无外框流水聊天频道"]
  Token --> Compass["全局斜杠漫游尺"]
```

**Key Characteristics:**
- 满幅色带承接节奏转折（页首合辑带、页尾书底、聊天室状态带）。
- 印刷字体栈全量自托管子集化，兼顾落墨质感与极快加载。
- 物理触感交互取代花哨动画：叠牌切牌、十六毫米卷尺、明信片正反翻面与实时联动仓库热力图。

## Colors
三套色卡对应日间默认、强烈海报与夜间长读三种使用情境，大面积色带仅用两枚专色直撞，细小正文则配足对比度。

| 主题模式 | 触发条件 | 纸面底色 | 大色块底色 | 满幅色带 | 主字与小链接策略 |
|---|---|---|---|---|---|
| 桃坪绿粉 | 日间默认或手动切换 | 浅绯纸面 | 玫瑰粉画布 | 马尔斯绿 | 墨绿主字配深青绿细字链接 |
| 榴花玄青 | 手动切换或漫游尺切换 | 玄青底色 | 深墨底色 | 榴花红 | 暖骨白字配高对比亮橙红链接 |
| 夜澜紫黑 | 夜间自动切换或手动开启 | 墨黑夜底 | 紫烟衬底 | 香芋紫 | 淡紫白字配亮香芋紫链接 |

## Typography
字体系统绑定书籍排印习惯：正题与文章正文采用新致宋与衬线混排，导语与手札摘录采用文楷，控制台、导航、标签与数据栏统一使用轻盈的思源黑体，所有辅助小字严格维持十二点五像素底线。

| 排印角色 | 字体族归属 | 尺度设定 | 行高与字距 | 使用场景 |
|---|---|---|---|---|
| 展示主标题 | 衬线宋体混排 | 自适应二点一五至三点二五倍根字号 | 行高一点零八，轻微收紧字距 | 各页主开篇标题与页首宣言 |
| 二级栏目标题 | 衬线宋体混排 | 自适应一点八至二点五倍根字号 | 行高一点一八，轻微收紧字距 | 首页合辑带与分节题名 |
| 导语与引文 | 文楷宋体混排 | 一点二五倍根字号 | 行高一点七 | 页面引语、诗行轮换与明信片背面短注 |
| 正文与对白 | 衬线宋体混排 | 一点零六二五倍根字号 | 行高一点八 | 文章长文阅读与聊天室发言正文 |
| 控件与元信息 | 思源黑体轻字重 | 零点七八至零点八七五倍根字号 | 标准行高，数字等宽对齐 | 导航、标签、时间刻度与状态提示 |

## Layout
全站版心宽度设为七十二倍根字号并保留两侧安全边距，文章正文栏宽限制在四十二倍根字号内以保障长文视野，诗行居左偏窄版心设定在三十二倍根字号内。各功能板块按页面主模式切换布局密度，浏览页保持宽松留白，文章阅读页屏蔽冗余导航干扰。

## Elevation & Depth
以平面色彩与细线划界为主、阴影为辅。常规内容区块完全扁平化，依靠纸面底色、画布衬底与满幅色带的明暗及色相反差区分前后层级；仅照片叠牌悬停与模态弹窗启用大扩散柔和投影，绝不使用硬切块偏移阴影。

## Shapes
容器倒角统一收束为两像素的硬朗裁切边与胶囊形切换徽章。页首朱印、目录表格线、按钮外框及明信片边框均体现纸张刀切感，避免柔和圆角卡片在深色或浓彩背景下发糊。

## Components
所有交互组件严格收拢同一套语义令牌，不单独硬编码色值：

- **朱印与题头栏**：包含动态换色按钮、全文漫游触发器与导航下划朱印指示线，移动端换行自适应且不产生横向溢出裁切。
- **首页照片叠牌**：非居中对称排列，点击或键盘切换顶层相片并同步联动外框投影位移。
- **漫游尺对话框**：由斜杠键或顶栏按钮唤起，支持本地全文索引瞬间过滤、键盘上下选择、整本直达与随机抽诗抽片。
- **时间轴卷尺与明信片翻面**：底部水平刻度拖动联动顶部相片居中定位，点击翻面按钮执行三维空间翻转查看拍摄日期、地点与背面短注。
- **聊天室流水对话墙**：去掉旧版双层嵌套框与虚线空框，改用满幅频道统计带、五色轮换方章头像与水平细线分隔发言回合。

## Do's and Don'ts
- **务必**：让色块对比建立在语义背景令牌和双色专色撞色上；保持所有辅文本高于十二点五像素；把全站图标外链与图像保持清爽，避免冗余纯装饰内联矢量图形。
- **禁止**：在圆角卡片左侧添加粗竖条边框；在标题上方强加英文全大写标眉；使用零一零二零三等假编号角标；用浅灰色字直接印在彩色色带上。
