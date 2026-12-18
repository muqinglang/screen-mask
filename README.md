# Screen Mask

Windows 和 macOS 上的桌面遮挡条。把它拖到屏幕上的文字区域，先听一遍，再按快捷键看答案。它不读取屏幕、录音或连接浏览器，运行时无需联网。

![Windows 上的遮挡条与编辑工具栏](docs/mask.png)

## 开始使用

1. 打开 [GitHub Actions](https://github.com/muqinglang/screen-mask/actions/workflows/build.yml)，选择最近一次成功的构建，在 **Artifacts** 下载对应的压缩包。下载构建产物需要登录 GitHub。
2. Windows x64 解压 `Screen-Mask-win`，运行 EXE 安装程序。Mac 可下载 `Screen-Mask-mac-universal` 通用版，解压并打开 DMG 后将应用拖入「应用程序」。也可以下载 `Screen-Mask-mac`，Apple 芯片选 arm64，Intel 芯片选 x64。
3. 启动后，拖动黑条空白处调整位置，拖动边缘或四角改变大小。鼠标移入可改颜色、不透明度或添加另一条。很窄的遮挡条可右键打开菜单。
4. 按下锁定快捷键后，鼠标点击会穿过全部遮挡条。再次按下即可编辑。需要核对原文时使用「临时查看」，3 秒后自动恢复，再按一次可提前恢复。

当前为测试版。Windows 安装包没有发行者签名，Mac 使用临时签名，尚未经过 Apple 公证，系统可能拦截启动。全屏显示效果受系统和前台软件影响，独占全屏下可能无法置顶。

## 快捷键

| 操作 | Windows | macOS |
| --- | --- | --- |
| 新增一条并进入编辑 | Alt + M | ⌥ M |
| 隐藏或显示全部 | Alt + H | ⌥ H |
| 锁定或解锁全部 | Alt + L | ⌥ L |
| 临时查看 3 秒 | Alt + S | ⌥ S |
| 移除当前条，需先选中 | Delete | ⌫ |

前四个是全局快捷键。若遇到快捷键冲突，使用 Windows 托盘或 Mac 菜单栏中的 Screen Mask 图标。按 Esc 隐藏全部需要遮挡条有焦点。

应用会在本机记住位置、大小、颜色和不透明度。重新启动时直接进入编辑状态。找不到遮挡条时，可用托盘菜单里的「找回全部遮挡条到主屏」恢复位置和不透明度。删除最后一条会退出，下次打开时会创建一条新的黑色遮挡条。要保留布局，请从菜单退出。

## 开发与验证

使用 Node.js 22.12 或更新的兼容版本，在项目根目录执行以下命令。

```sh
npm ci
npm test
npm run smoke
npm start
```

单元测试覆盖缩放、屏幕坐标和布局恢复。`npm run smoke` 需要图形桌面，在独立的临时用户目录中创建真实窗口，检查工具栏、颜色、透明度、多窗口、锁定、显示与保存。测试会短暂显示遮挡条。

在 Windows 上用 `npm run dist:win` 构建 x64 安装包。在 macOS 上用 `npm run dist:mac` 分别构建两种架构的 DMG，或用 `npm run dist:mac-universal` 构建通用版。产物位于 `dist/`。推送应用代码到 main 后，GitHub Actions 会在 Windows、Apple 芯片 Mac 和 Intel Mac 分别运行测试和构建，不会自动发布 Release。

工具栏和应用图标基于 [Phosphor Icons](https://phosphoricons.com/)，其 MIT 许可随应用打包。
