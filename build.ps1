Set-Location $PSScriptRoot
$compiler="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
& $compiler /nologo /target:winexe /platform:x64 /optimize+ /out:app\MangaFlow.exe /win32icon:build\icon.ico /win32manifest:manifest.xml /r:System.Security.dll /r:System.Web.Extensions.dll /r:app\Microsoft.Web.WebView2.WinForms.dll /r:app\Microsoft.Web.WebView2.Core.dll Host.cs
if($LASTEXITCODE){throw "Compilation failed"}

