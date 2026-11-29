# IPA 市场 · iOS App 源码

把整个网页市场包成一个原生 iOS App。仓库推上去，GitHub Actions 自动编译出未签名 IPA。

## 目录

```
ios-app/
├── project.yml                     XcodeGen 项目配置
├── Sources/
│   ├── IPAMarketApp.swift          SwiftUI + WKWebView 入口
│   └── Info.plist                  bundle id / 显示名 / 横竖屏
├── Resources/
│   └── site/                       整站资源（首页、目录、应用详情、图标和截图）
└── .github/workflows/build.yml     云端编译 + 产出 IPA
```

## 怎么出 IPA

**① 建仓库**

```bash
cd E:\ipa-libs\ios-app
git init
git add .
git commit -m "ipa market app"
git branch -M main
git remote add origin https://github.com/<你的用户名>/ipa-market-app.git
git push -u origin main
```

仓库大小约 50 MB，GitHub 完全吃得下。

**② 等 Actions 编译**

push 之后打开仓库的 **Actions** 标签，会看到一个叫 `build-ipa` 的任务在跑：

```
Checkout              →  拉代码
Show Xcode version    →  macos-15 runner
Install XcodeGen      →  brew install xcodegen
Generate Xcode project→  xcodegen generate
Build (unsigned)      →  xcodebuild -sdk iphoneos
Package IPA           →  Payload/ 打成 zip 改名 .ipa
Upload artifact       →  产物挂到 Artifact
```

大约 5–8 分钟。跑完在页面底部 **Artifacts** 下载 `IPAMarket-unsigned-ipa.zip`，解压得到 `IPAMarket.ipa`。

**③ 签名安装**

IPA 是**未签名**的（`CODE_SIGNING_ALLOWED=NO`），所以必须自己签：

```
全能签 / eSign → 导入 IPAMarket.ipa → 选证书 → 签名 → 安装
```

或者用 Sideloadly 插电脑签。

## 装好之后是什么样

- 桌面图标由原生资源目录 `Resources/Assets.xcassets` 提供
- 打开直接进市场首页，全屏无地址栏
- 首页分为发现、浏览和我的，支持拼音、分类、系统版本、体积排序、收藏和最近浏览
- 可按来源查看目录和本次新增条目。新条目的下载地址指向 GitHub 的发布资产，详情页标明版本、来源和已核实的兼容信息
- 点 App → 详情页 → 点「镜像加速」→ **跳转系统 Safari 下载 IPA**
- 下载完回全能签导入

## 技术要点

| 点 | 说明 |
|---|---|
| 加载方式 | `loadFileURL(_:allowingReadAccessTo:)` 加载 bundle 内 `site/index.html` |
| 本地资源 | folder reference 整体拷贝，`site/app/` `site/icons/` `site/shots/` 相对路径全部可用 |
| 外链处理 | `WKNavigationDelegate` 拦截：`file://` 放行，其余 `UIApplication.shared.open` 交给 Safari |
| Service Worker | file:// 下不启用，不影响功能（离线本来就靠本地文件） |
| 最低系统 | iOS 15.0 |
| ATS | 已开 `NSAllowsArbitraryLoads`，避免镜像域名被拦 |

## 改内容要重新编译

`Resources/site/` 里的网页是编译时烤进 app 的。改了网页（比如新增 IPA 详情页），要重新 push 触发编译，装新版本才会生效。

如果只是想换市场内容而不重新编译，更省事的做法是直接用 PWA 版（`IPA市场-PWA版.zip`）—— 部署到 Netlify 后更新网页即可，手机端刷新就是新的。

## 已知限制

- **未签名 IPA 不能直接装**，必须自签。免费 Apple ID 签的 7 天过期。
- GitHub Actions 的 artifact 保留 30 天，过期要重新跑一次。
- 仓库若设为 private，Actions 仍可用，但 artifact 需要登录下载。
