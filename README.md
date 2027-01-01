# TAKEOFF · 视频、岗位与音乐

在线使用：https://tianyubabg.github.io/takeoff-player/

一个面向开发者的**多语言技术视频推荐与发现网站**，同时保存看过的岗位卡片，并附一个纯音乐库。视频均为外部链接（YouTube、IBM Think、Bilibili 等），本站不下载、不转存、不托管视频；音乐为个人收藏与 CC 授权曲目。

## 三个频道

- **发现**：`Today's Pick` 今日首推 + 视频片库。可按语言、主题、难度筛选，支持关键词搜索；每张卡片有语言、主题、难度、来源、建议时长、推荐理由和「去观看」外链。下方是「外语入门」免费学习资料，以及策展原则。
- **岗位**：把在 BOSS 直聘上看过的岗位摊成卡片档案，可按城市、方向（研发/数据/实施·支持）、完整度筛选和搜索；每张卡显示岗位、公司、城市、薪资、经验学历、**岗位要求**以及原岗位链接。当前为 681 个岗位、**143 份完整 JD**、22 个城市。其中 143 个岗位展示真正的任职要求原文或完整 JD 摘要（可展开全部）；另 538 个只保存了搜索卡片，展示已记录的经验、学历门槛，并明确标注「未读取完整 JD」，不编造职责或技能要求。列表每页 24 个岗位，带上一页/下一页和页码；筛选或搜索后自动回到第 1 页。这里只保存公开岗位信息，不含投递状态和私人评估。
- **音乐**：独立频道，只保留音乐。当前 85 首（通勤音乐 75 首 + 自由音乐 10 首）；播放后切到其他 App 可继续后台播放，有进度、上一首/下一首、倍速和锁屏/通知栏媒体控制。播放器以底部悬浮 dock 形式出现，选过音乐后才显示。
- **PWA**：可添加到手机桌面；安装入口在右上角（浏览器支持时出现），也可以用 Chrome 菜单「添加到主屏幕」。

## 页面与直达链接

- 默认：发现（视频 + 外语入门）
- `?view=jobs`：岗位卡片
- `?view=music` 或 `?album=music`：音乐库
- `?view=videos`：视频发现页

## 数据

- `albums.json`：
  - `videos`：外部技术视频；每个条目有 `title`、`artist`（频道）、`platform`、`externalUrl`、`language`、`date`、`topic`、`category`、`level`、`durationLabel`、`reason`，以及 `linkOnly: true`、`external: true`。点击卡片直接在新标签打开原站。
  - `music`、`free`：音乐音频（相对路径 `src`），保留原有歌单元数据与 Free Music Archive 许可信息。
- `jobs.json`：岗位卡片数据，含 `id/title/company/city/salary/salaryMinK/experience/education/track/hasFullJd/date/url/requirementsKind/requirements`。`requirements` 是从完整 JD 提取的任职要求（无单独要求段落时为完整 JD 摘要），`requirementsKind` 标明 `jd_requirements`、`jd_excerpt` 或 `card_only`。看岗存档更新后由发布脚本重建。
- `language-resources.json`：外语入门资料，含 `title/platform/url/language/level/type/fee/reason/verified`。
- 视频与外语资料由外部推荐流程发布，不会改动音乐、岗位或页面版式。

## 外语入门资料

当前推荐 3 个免费入口：BBC Learning English（英语，A1–C1）、VOA Learning English（英语，初级慢速新闻）和 NHK Easy Japanese（日语，零基础）。英语是当前主线，日语等只作语言接触，不同时开课。

## 音乐来源

- 很多收藏来自**歌谱网 [gequbao.com](https://www.gequbao.com/)**，页面音乐频道也保留了找歌入口；此外还有个人收藏和 Free Music Archive 的 CC BY / BY-SA 曲目。
- 找新歌时可以按歌名去歌谱网搜索；本站只收录已整理的个人音频，不自动批量抓取，不下载需要付费/登录才能听的曲目，也不绕过网站限制。
- 音乐版权归原作者与平台所有；`free` 专辑保留原始链接与许可信息。

## 内容清理（2027-01-01）

- 已移除：每日复习、技术与面试、技术快报、AI 前沿、Java 播客、读书充电、莎士比亚、小说、公开测试等旧专辑，以及它们未被保留专辑引用的 67 个旧音频文件。
- 已保留：**技术视频**（外部链接专辑 `videos`）和**音乐**（`music` 75 首 + `free` 10 首）。
- `tracks.json` 和 `albums.example.json` 旧文件已移除。公开站不再展示旧学习文档或技术音频。

## 后台播放

- 播放器使用 Media Session 上报播放状态，并支持媒体键；音频被浏览器/系统意外暂停时（比如切到导航）会在约 35 秒内自动重试，切回页面、重新联网时也会尝试恢复。
- 用户主动点暂停、用通知栏/耳机暂停键、换歌或播放结束，都保持暂停/切换，不会被自动抢回。
- 手机系统可能因省电、内存不足或音频焦点占用暂停/杀掉 Chrome；可在系统里允许 Chrome 后台运行/电池不限制，并把网站安装到桌面，减少被暂停的概率。
- iOS 对浏览器后台音频限制更严；需要锁屏常播时使用系统级播放器更稳。

## 边界

- 视频版权归原平台/作者所有，本站仅推荐并链接到原站；不下载、不托管视频。
- 本项目不包含私人简历、投递记录、私人评估或学习笔记。
