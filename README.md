# 通勤播放器

在线使用：https://tianyubabg.github.io/takeoff-player/

这是只用于公开播放器的仓库：页面 + 可公开的音频，不包含个人文档。每日复习音频曾自动加入「每日复习」专辑，2027-01-01 起停止新增；自 2027-01-02 起新增「技术视频」专辑，收录多语言技术视频外链，点击条目会在外部平台打开，本站不托管、不下载视频。

## 手机后台播放说明（2027-01-01 更新）

- 播放器使用 Media Session 上报正在播放的音频；后台切换、回到页面、重新联网时，若音频是被浏览器/系统意外暂停（不是用户主动暂停），会在短时间内自动尝试续播。
- 用户主动点暂停、用网页/通知栏/耳机暂停键、换歌或播放结束，都会保持暂停/切换，不会自动恢复。
- 手机系统仍可能因为省电策略、内存不足或导航语音占用音频焦点而暂停或杀掉 Chrome。想更稳定：用页面里的「安装到手机桌面」把播放器当 PWA 使用，不要在多任务里划掉它，并在系统设置中允许 Chrome 后台运行/电池不限制。
- 网页无法控制系统强杀后的后台续播，也不能在音频焦点被其他应用占用时一直抢播；这类属于手机系统限制。

## 通用专辑 JSON 结构（`albums.json`）

播放器改为**专辑（album）→ 剧集（episode）**两级结构；页面的列表、专辑目录、断点续播、倍速都是数据驱动的，不再写死栏目。

- 默认数据文件：`albums.json`；也可用 `?data=<URL>` 指定外部 JSON（该 JSON 需允许 CORS；episode 的 `src` 可为绝对 URL 或相对 JSON 文件的路径）。
- `?album=demo` 可直接打开某张专辑；旧 `?tab=tech` 形式也兼容。
- 示例模板：[albums.example.json](albums.example.json)：两张测试专辑 + 2 条公开测试音频（SoundHelix Song 1/2），专门验证目录切换、断点续播、倍速。
- 每张专辑：`id/title/description/icon/accent/episodes[]`。
- 每个剧集：`id`（全局唯一，用来保存断点）、`title`、`src`（MP3 URL）、`duration`（秒，可空）、`meta`、可选 `external`/`externalUrl`、`linkOnly`；带 `text`（英文原文全文）的剧集在播放后可以用底栏「📖 原文」按钮对照原文，`sourceUrl` 为原文出处。
- 本地存储键：`takeoff-player-state-v2`，保存每集播放位置、上次播放的专辑/剧集、倍速（0.75/1/1.25/1.5/1.75/2×）；下次打开会自动回到上次剧集并停在上次位置（浏览器禁止自动播放，要点播放继续）。
- 专辑目录切换：顶部栏目胶囊（`全部` + 所有专辑）与 `?album=` 链接；切歌自动跳过 `linkOnly` 的官方外链入口。

```json
{
  "schemaVersion": 1,
  "defaultAlbumId": "demo-a",
  "albums": [{
    "id": "demo-a", "title": "专辑标题", "description": "简介",
    "icon": "🎧", "accent": "#79bdff",
    "episodes": [{
      "id": "ep-001", "title": "第 1 集", "src": "https://example.com/ep1.mp3",
      "duration": 180, "meta": "来源 · 备注"
    }]
  }]
}
```

## 专辑（12 张）

| 栏目 | 内容 | 来源 |
|---|---|---|
| 每日复习 | 历史每日复习音频（2026-12-21 至 2027-01-02，已停止新增） | 本项目自制（Edge TTS） |
| 技术视频 | 多语言技术视频推荐（YouTube、IBM Think、Bilibili 等外部页面，点击打开；2027-01-02 起；本站不托管视频） | 来自每日视频推荐数据；只收录标题、链接、语言、主题和时长 |
| 技术与面试 | 16 讲技术面试短音频 + 16 讲合集 | 本项目自制 |
| 技术快报 | 6 条中文技术文章摘要 + 合集 | 美团技术团队 3 篇、InfoQ 中文站 3 篇（最新文章，原文链接附在节目里） |
| AI 前沿 | 6 条中文 AI 新闻摘要 + 合集 | OpenAI News / GitHub Blog 最新官方文章（2026-12-15 至 12-18，原文链接附在节目里） |
| 自由音乐 | 10 首完整曲目 | Free Music Archive，CC BY / CC BY-SA 公开授权，艺术家与许可证见条目 |
| Java 播客 | Oracle Inside Java 官方播客最新 5 期（英文） | 官方 RSS enclosure 直链 |
| 读书充电 | 《国富论》有声书 6 集 | 从本地 `music` 音频中整理 |
| 莎士比亚 | 英文原版：6 首十四行诗 + 10 段戏剧独白/台词（16 篇）+ 合集 | 公版原文来自 Open Source Shakespeare，Edge TTS 合成英文朗读 |
| 小说 | 《凡人修仙传》外部入口（1 条，不是站内音频） | 用户指定的悦听吧播放页；点击卡片打开外部页面，本站不托管该页音频 |
| 公开测试专辑（占位） | 2 条公开测试音频（SoundHelix Song 1 / 2） | SoundHelix 公开音频示例；专用于验证目录切换、断点续播、倍速 |
| 通勤音乐 | 本地收藏音乐 75 首 | 本机 H 盘导入（已去掉重复） |

### 莎士比亚专辑（`?album=shakespeare`）

- 16 篇英文原文：Sonnet 18 / 29 / 65 / 73 / 116 / 130，以及《哈姆雷特》《罗密欧与朱丽叶》《皆大欢喜》《麦克白》《暴风雨》《尤利乌斯·凯撒》《威尼斯商人》《第十二夜》《亨利五世》的经典独白与台词（含《哈姆雷特》Act II, Scene 2 中 “There is nothing either good or bad...” 那段）；另附 1 条完整合集，共 17 条音频（单独听约 19.9 分钟，合集约 20.0 分钟）。
- 原文采用 [Open Source Shakespeare](https://www.opensourceshakespeare.org/) 的公版文本，保留原拼写与标点，仅统一了个别排版；每条的 `text` 是英文原文，`sourceUrl` 是对应出处。在播放器底栏点「📖 原文」可打开原文对照窗口。
- 朗读语音由 Edge TTS（`en-GB-OliverNeural` 英语男声，语速 `-8%`）合成，**不是真人或历史录音**；音频文件在 `audio/shakespeare/`。

> 版权说明：**没有从 gequbao.com 抓取或搬运未授权的热门流行歌曲。** 原「热门试听」30 秒 Apple 预览已移除，改成可合法公开播放的 Free Music Archive CC BY / BY-SA **完整曲目**（已保存到 `audio/free/`，每条保留作者、许可证和原始链接）；技术快报是原创中文摘要音频（附原文链接）；Java 播客直接播官方 RSS 的音频链接。音乐版权归各原作者所有。
>
> 小说栏目：仅为**用户指定的外部播放页链接**（悦听吧的《凡人修仙传》页面）。本仓库没有下载或托管该页面的音频；外链页面的版权/授权状态由用户自行确认。

### 技术快报本期来源（2026-12-21）

- 美团技术团队：[让 Agent “看懂”业务数据：本体（Ontology）在搜索运营中的探索与实践](https://tech.meituan.com/2026/12/10/Agent-Ontology-in-meituan.html)、[从代码生成到可信交付：美团 AIDE 数据研发 Agent 实践](https://tech.meituan.com/2026/12/03/Agent-AIDE-in-meituan.html)、[从模仿到自我纠错：Keeta 客服模型的 RSI 实践](https://tech.meituan.com/2026/11/26/Agent-RSI-practice-in-meituan.html)
- InfoQ 中文站：[AICon 2026 北京站落幕](https://www.infoq.cn/article/KXiE4f3RDyxdaekZcblZ)、[Uber 通过模块化架构和隔离式集群重构广告市场](https://www.infoq.cn/article/7QwoNFONhuBDGP4amrPW)、[e2e 代理式测试框架 0.23](https://www.infoq.cn/article/l3IWvhwXkPbu5GHya80r)

### AI 前沿本期来源（2026-12-21）

- OpenAI：[Staying in the loop: Measuring human oversight of agent-mediated AI research](https://openai.com/index/human-oversight-of-ai-research)、[Introducing GPT-Live-1.2 with full-duplex video](https://openai.com/index/introducing-gpt-live-1-2)、[Qodo reviews code 1.5x as fast with 50% fewer tokens](https://openai.com/business/customer-stories/qodo)
- GitHub Blog：[How GitHub Copilot Fusion picks a model](https://github.blog/ai-and-ml/how-github-copilot-fusion-picks-a-model-and-other-questions-from-github-copilot-day/)、[How to use evals to make GitHub Copilot more effective](https://github.blog/ai-and-ml/github-copilot/how-to-use-evals-to-make-github-copilot-more-effective/)、[How GitHub Copilot Fusion can save energy on coding agent tasks](https://github.blog/ai-and-ml/github-copilot/how-github-copilot-fusion-can-save-energy-on-coding-agent-tasks/)

## 安装到手机桌面（PWA）

- Android Chrome：打开页面 → 点页面里的「📲 安装到手机桌面」；没弹出就用 Chrome 菜单 ⋮ →「安装应用」或「添加到主屏幕」。
- 安装后桌面出现「通勤播放器」图标，独立全屏窗口打开，可锁屏继续播放。
- 支持 PWA 的浏览器会把它当应用安装；旧浏览器只会创建普通桌面快捷方式。

> 2026-12-21 兼容性修正：对比在小米 17 Pro Chrome 上能正常安装的 RoamDial 后，把 manifest 改成与它相同的**根路径绝对地址**（`start_url` / `scope` / icons 都是 `/takeoff-player/...`），并去掉 `id`、`shortcuts` 和 Service Worker。新版用 `?album=daily|tech|music|demo` 直达专辑；旧 `?tab=` 参数仍兼容。

### 点安装后「正在安装」消失、桌面没图标怎么办

这通常是 Android Chrome 的 WebAPK 安装被系统拦了，不是音频页面坏了：

1. 先到手机「应用抽屉」或桌面最后一页找「通勤播放器」，有时它没放在当前页。
2. 在 Chrome 右上角菜单改用 **「添加到主屏幕」**（不要点页面按钮）。
3. 国产系统常见原因：Chrome 没有「创建桌面快捷方式」权限。去 **手机设置 → 应用管理 → Chrome → 权限 → 桌面快捷方式** 打开，再重试。
4. 还不行：关掉 VPN / 换网络后重试，或重启 Chrome；部分系统需要 Google Play 服务生成 WebAPK。
5. 保住可用性：把 https://tianyubabg.github.io/takeoff-player/ 加为浏览器书签，或在主屏放一个书签快捷方式，同样可以点开播放。
