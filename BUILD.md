# 在 Windows 上构建 MangaFlow

桌面外壳使用 C#、WinForms 与 WebView2。界面位于 `app/ui`，Python 工作进程负责 OCR、翻译、修复与嵌字。源码仓库不跟踪模型、二进制运行库、私有配置和译图。

## 准备运行库

从 [Releases](https://github.com/banka2101/MangaFlow/releases) 获取与源码标签相同的便携包和 SHA256SUMS.txt，使用 `Get-FileHash .\MangaFlow-Windows-x64.zip -Algorithm SHA256` 核对摘要。以下步骤复用发行版中的运行库，不需要全局安装 Python。请在全新克隆的项目根目录运行，假设发行包已解压到项目旁的 MangaFlow-release 目录。

```powershell
$runtime = '..\MangaFlow-release\MangaFlow'
foreach ($item in 'runtime','llama','dml','models','lama.dml','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll','WebView2-LICENSE.txt','WebView2-NOTICE.txt') {
    Copy-Item -LiteralPath (Join-Path $runtime $item) -Destination .\app -Recurse
}
New-Item -ItemType Directory -Force build | Out-Null
Copy-Item assets\icon.ico build\icon.ico
.\build.ps1
.\app\MangaFlow.exe
```

构建外壳使用 .NET Framework 4.8 的 x64 csc。修改 UI 或 Python 后重启即可。需要重新生成 DirectML 图时，使用装有 onnx 的开发环境运行 `python make_lama.py`。首次运行程序后生成的 data 和 output 仅保留在本机。

## 测试和打包

```powershell
Push-Location app
foreach ($case in 'test_api','test_providers','test_repair','test_updates','test_custom','test_handwriting','test_studio') {
    .\runtime\python.exe -B -X utf8 "..\$case.py"
    if ($LASTEXITCODE -ne 0) { throw "$case failed" }
}
Pop-Location
.\app\runtime\python.exe -B -X utf8 package.py
```

`test_api.py` 使用模拟数据及回环 HTTP 服务验证接口，不调用远程模型。字体测试依赖本机安装的楷体、宋体、Arial 和微软雅黑。建议仅从干净的目录构建发行包，检查 ZIP 文件清单，确认不含用户数据。更新 `app/version.json` 后使用同版本号的正式标签（如 v0.7.0）。
