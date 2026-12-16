# MangaFlow

**一款放进文件夹就能用的 Windows 漫画翻译工具。** 拖入一张漫画或一整卷，用一句话告诉它你想怎么译。识别、擦字、修复和嵌字由程序完成，译文可以交给云端大模型，也可以在自己的电脑上生成。

[下载 Windows x64 便携版](https://github.com/banka2101/MangaFlow/releases/latest) · [使用说明](app/使用说明.md) · [反馈问题](https://github.com/banka2101/MangaFlow/issues)

![翻译前后对照，左侧是简体中文译图，右侧是日文原图](docs/images/comparison.png)

## 为什么做 MangaFlow

我想看懂一页漫画时，最希望做的事就是把图片拖进去。为了读几页漫画，先装一套 Python、配好显卡环境，再到处找模型和缓存，实在太费劲。于是我把翻译过程中需要的东西都收在同一个文件夹里。

另一个让我在意的细节是人名。模型猜错了一个角色的名字，我希望能像跟译者聊天一样，直接说「她叫昴，后面也请这样译」。MangaFlow 因此采用了对话式界面，把常用操作留在输入框旁边，把模型、提示词和排版选项收进设置。

![MangaFlow 主界面与目标语言菜单](docs/images/home.png)

## 第一次翻译

1. 从 [Releases](https://github.com/banka2101/MangaFlow/releases/latest) 下载 **MangaFlow-Windows-x64.zip**，完整解压到可写目录，双击 `MangaFlow.exe`。GitHub 自动生成的 Source code 压缩包只包含源码。
2. 打开 **设置 → 接口**。有 API Key 就选服务商并填入密钥。想离线使用，先到 **离线模型** 下载一个翻译模型，再选 **本地 GGUF**。便携包已配好本地文字检测、识别、蒙版和修复模型。
3. 拖入图片、粘贴截图或选择整个文件夹。选好目标语言，按 Enter 发送。批量任务会显示进度，完成后点击 **打开结果文件夹** 查看这一批译图。

### 像聊天一样交代翻译要求

> 把「すばる」统一译为「昴」，「すばるちゃん」叫「昴酱」。老师说话温和些，吐槽尽量短。卡牌游戏名保留 mod13 Speed。

发现译名或语气有误时，可以重新添加原图，写清楚要改的地方再发送。每次任务单独输出，方便比较两个版本。

![对话流中连续提交漫画并打开翻译结果](docs/images/chat.png)

| 想控制什么 | 在哪里写 | 适合放什么 |
| --- | --- | --- |
| 每页都要遵守的规则 | 设置 → 提示词 | 内置默认译者提示词可直接编辑，也可恢复默认。可以规定标点、口吻、术语和忠实度 |
| 某个模型的行为 | 接口 → System 模型专属指令 | 补充模型容易漏掉的细节，调整过度保守的措辞，按作品规范译名与表达尺度 |
| 只针对这批图片 | 主界面输入框 | 本话角色关系、纠错要求、要保留的原文 |

全局与模型专属指令各支持 30,000 字，实际可用长度受模型上下文限制。用户可以自行调整翻译约束，云端服务仍按各自的规则处理请求。

## 云端和本地，按需要搭配

<table>
<tr><td width="50%"><img src="docs/images/providers.png" alt="翻译服务与飞桨 OCR 设置"></td><td width="50%"><img src="docs/images/models.png" alt="本地模型下载、选择与删除"></td></tr>
<tr><td align="center">翻译与 OCR 分开选择</td><td align="center">按需下载，用完可删除</td></tr>
</table>

**云端翻译**支持四种接口协议，预设了 DeepSeek、Z.ai、Kimi、火山引擎方舟、阿里云百炼、MiniMax 和阶跃星辰。服务商更新模型后，可以自己修改模型名和完整请求地址。

| 协议 | 常见请求路径 |
| --- | --- |
| OpenAI 兼容 Chat Completions | `/v1/chat/completions` |
| OpenAI Responses | `/v1/responses` |
| Anthropic Messages | `/v1/messages` |
| Gemini 原生接口 | `/v1beta/models/{model}:generateContent` |

**本地翻译**使用 llama.cpp，支持 CPU、Vulkan 和 CUDA。CPU 和 Vulkan 随包提供，CUDA 组件可以在应用内选装。翻译模型可从魔搭社区下载，也可以把可信的 GGUF 对话模型放进 `models`，在「自定义 GGUF」里刷新列表。模型架构需受随包的 llama.cpp 支持。

**文字识别**默认使用飞桨 PP-OCRv6 Small，检测和识别模型可以分别更换。也可使用 [百度飞桨 AI Studio](https://aistudio.baidu.com/account/accessToken) 提供的云端 PaddleOCR 服务，选择 PP-OCRv6、PP-OCRv5 或填写平台支持的模型名。具体可用版本与额度以平台为准。

**修复和嵌字**由 Comic Text Detector 辅助生成文字蒙版，Manga-LaMa 修复背景，支持 DirectML 显卡加速。保留横竖排方向，竖排中的英文词组可以旋转排布。进入「设置 → 外观」即可搜索本机字体、预览嵌字效果、切换浅色或深色主题，或铺满整窗的自定义壁纸并从中提取主题色。

## 文件都放在哪里

| 目录 | 内容 |
| --- | --- |
| `models/` | 识别、修复、翻译模型及可选加速组件 |
| `data/` | 设置、壁纸、WebView2 用户数据、临时文件和密钥 |
| `output/` | 每次任务生成的译图及失败记录 |

解压即用，无需另外安装 Python、PyTorch、Ollama 或 CUDA Toolkit。需要 Windows x64 已有的 Edge WebView2 Runtime、.NET Framework 4.8、微软运行库与可用的中文字体。显卡加速需要兼容的硬件和驱动。

**删除目录即卸载。** 关闭程序，先把要留的译图另存，再删除整个 MangaFlow 文件夹。Windows 自身管理的最近访问记录与驱动缓存不由应用控制。

> [!IMPORTANT]
> API Key 和 Access Token 以明文保存在 `data/keys/`。分享软件请转发原始发行包，切勿打包自己用过的目录。云端翻译会发送识别出的文字和提示词，云端 OCR 会上传整页图片。希望图片和文字都留在本机时，请同时选择本地 OCR 和本地翻译。

## 开发与致谢

[构建说明](BUILD.md) · [第三方组件](app/licenses/NOTICE.md) · [模型来源与 SHA-256](app/catalog.json)

感谢 PaddleOCR、RapidOCR、Comic Text Detector、Manga-LaMa、llama.cpp 和 ONNX Runtime 等项目。示例漫画版权归原作者及相应权利人所有，截图用于展示翻译和排版效果。
