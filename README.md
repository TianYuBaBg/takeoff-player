# 通勤播放器

在线使用：https://tianyubabg.github.io/takeoff-player/

这是只用于公开播放器的仓库：页面 + 可公开的音频，不包含个人文档。每日复习音频会自动加入，按「每日复习」分类即可查看。

## 栏目（6 个）

| 栏目 | 内容 | 来源 |
|---|---|---|
| 每日复习 | 每天 21:00 自动更新的每日复习音频 | 本项目自制（Edge TTS） |
| 技术与面试 | 16 讲技术面试短音频 + 16 讲合集 | 本项目自制 |
| 热门试听 | Apple Music 中国榜前 25 首 · 每首 30 秒官方试听 | Apple 官方公开排行榜与 preview 链接，**不下载、不存音频文件** |
| 读书充电 | 《国富论》有声书 6 集 | 从本地 `music` 音频中整理 |
| Java 播客 | Oracle Inside Java 官方播客最新 5 期（英文） | 官方 RSS 的 enclosure 直链，在线播放、不转载 |
| 通勤音乐 | 本地收藏音乐 75 首 | 本机 H 盘导入（已去掉重复） |

> 版权说明：热门试听只嵌 Apple 官方 30 秒 preview 地址，完整歌曲请去 Apple Music 官方听；Java 播客直接播官方 RSS 的音频链接。没有从第三方聚合下载站抓取未授权音频。

## 安装到手机桌面（PWA）

- Android Chrome：打开页面 → 点页面里的「📲 安装到手机桌面」；没弹出就用 Chrome 菜单 ⋮ →「安装应用」或「添加到主屏幕」。
- 安装后桌面出现「通勤播放器」图标，独立全屏窗口打开，可锁屏继续播放。
- 支持 PWA 的浏览器会把它当应用安装；旧浏览器只会创建普通桌面快捷方式。

> 2026-12-21 兼容性修正：对比在小米 17 Pro Chrome 上能正常安装的 RoamDial 后，把 manifest 改成与它相同的**根路径绝对地址**（`start_url` / `scope` / icons 都是 `/takeoff-player/...`，不带 `?tab=` 查询），并去掉 `id`、`shortcuts` 和 Service Worker（RoamDial 也没有 SW）。页面仍保留分类与 `?tab=daily|tech|music|hot|book|javapod` 直达参数。

### 点安装后「正在安装」消失、桌面没图标怎么办

这通常是 Android Chrome 的 WebAPK 安装被系统拦了，不是音频页面坏了：

1. 先到手机「应用抽屉」或桌面最后一页找「通勤播放器」，有时它没放在当前页。
2. 在 Chrome 右上角菜单改用 **「添加到主屏幕」**（不要点页面按钮）。
3. 国产系统常见原因：Chrome 没有「创建桌面快捷方式」权限。去 **手机设置 → 应用管理 → Chrome → 权限 → 桌面快捷方式** 打开，再重试。
4. 还不行：关掉 VPN / 换网络后重试，或重启 Chrome；部分系统需要 Google Play 服务生成 WebAPK。
5. 保住可用性：把 https://tianyubabg.github.io/takeoff-player/ 加为浏览器书签，或在主屏放一个书签快捷方式，同样可以点开播放。
