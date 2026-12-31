# Index

## 安装依赖

`npm install` 会从 GitHub Packages 下载私有依赖 `@jx3box/jx3box-exterior`。首次安装前，在个人 `~/.npmrc` 中配置 `//npm.pkg.github.com/:_authToken`，使用具备 `read:packages` 权限且有权访问此包的 GitHub 令牌。同一作用域下的公开依赖仍使用默认 npm 源。

## 外观大全本地联调

详情预览和试衣间在创建查看器时启用网格布料。功能需要支持 `meshCloth` 的 SDK 和由 service-build 导出的配套模型。默认使用锁文件中的 npm 包。

详情页内置预览切回图集后暂停绘制，同一外观和体型可在 15 秒内切回原画布。超时、变更条目或体型、卸载详情时释放查看器。自定义预览插槽仍由调用方管理。已创建的查看器使用 `load` 串行替换模型，查询被替换时会取消尚未开始的加载。

装配完成后，等 `onRenderProgress` 报告实际提交的画面，再撤去首帧提示。可操作的预览上方只显示尚未完成的高清贴图计数。新版 SDK 可用同一查看器的 `sequence` 对齐装配与画面。旧包 0.5.1 缺少装配序号时，首次预览仍使用出画通知。支持 `fitToViewport` 的 SDK 直接在绘制前取景，只有旧包需要 `scripts/exterior-camera-loader.js` 的首帧适配。

详情和试衣间共用构建时读取的 SDK 画质清单。0.4.4 发布包保留自动、高清、均衡、省流四项。支持 `ultra` 的构建另有手动超高选项，自动档最高到高清。切回旧包后，不支持的已存画质按自动处理。更换 SDK 后需重新构建或重启开发服务器。

商城光照和画质分开选择。详情与试衣间默认标准，从当前查看器的 `getMallOptions()` 读取可用模式和发饰开关。最简保留相机补光和材质反射，关闭皮肤扩散、补光投影和泛光。使用完整新版资源时，高清及以上仍会用主光深度图抑制被遮挡的衣料高光。增强仅在高清及以上、场景支持投影或泛光时显示。切换光照或发饰无需重建模型。旧 SDK 缺少这些接口时，页面隐藏对应控件。

联调新版材质时请同步更新查看器、Worker 和 service-build 导出的底模、衣装和发型。模型中的 `extras.jx3Renderer.materials` 为 22 或 23 时需要新版 SDK，已发布的 0.4.4 不能直接使用这些新模型。

联调尚未发布的 SDK 时，在相邻的 `jx3box-exterior` 仓库运行 `npm run build`，然后在 PVX 根目录使用与 service-build 相同的变量。

```powershell
$env:JX3BOX_EXTERIOR_SDK = (Resolve-Path ../jx3box-exterior).Path
npm run serve
```

切换 SDK 后重启开发服务。用浏览器网络面板确认加载了 `mesh-cloth-worker.*.js` 和对应的布料二进制对象。查看器的 `getPerfStats()` 提供布料部件数、求解线程数和模拟子步数。模型未导出网格布料时保留原有骨链。

## 业务

#### 综合

-   index 休闲栏目
-   qq 机器人

#### 图鉴大全

-   adventure 奇遇大全
-   pet 宠物大全
-   horse 坐骑大全
-   furniture 家具大全
-   reputation 声望大全
-   book 书籍大全

#### 数据分享

-   face 捏脸数据
-   body 体型数据
-   homeland 家园蓝图

#### 信息查询

-   exam 剑三考试
-   pvg 商贾奇才

## 说明

#### 奇遇大全

1. 在 ipad-y 开始就不再显示返回列表（无界&游戏内会直接访问 pc 站）
2. 会根据 ua 判断，若环境较低，自动切换至 game 业务自动转化成就 ID

http://localhost:12028/qqbot/pvx?type=adventure&id=1
http://localhost:12028/qqbot/pvx?type=pet&id=1
http://localhost:12028/qqbot/pvx?type=horse&id=8_28793
http://localhost:12028/qqbot/pvx?type=reputation&id=264
http://localhost:12028/qqbot/pvx?type=book&id=48_3
http://localhost:12028/qqbot/pvx?type=furniture&id=100005608
http://localhost:12028/qqbot/pvx?type=treasure&mode=portrait
http://localhost:12028/qqbot/pvx?type=treasure&mode=landscape
