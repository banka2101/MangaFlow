# MangaFlow

**开箱即用、免安装便携、卸载无残留的 Windows 漫画 AI 翻译工具。**

拖入单页漫画或整卷漫画文件夹，用自然语言向模型交代翻译要求。识别、擦字、背景修复与嵌字排版默认在本地完成，译文可接入云端大模型，也可完全在本地离线生成。

[下载 Windows x64 便携版](https://github.com/banka2101/MangaFlow/releases/latest) · [使用说明](app/使用说明.md) · [反馈问题](https://github.com/banka2101/MangaFlow/issues)

![翻译前后对照，左侧是简体中文译图，右侧是日文原图](docs/images/comparison.png)

## 核心特性

- **极简绿色便携，目录即全部**<br>
  单文件夹免安装设计，无需折腾 Python、PyTorch、Ollama 或独立 CUDA Toolkit。应用的模型、配置与输出都收在程序目录内，**删除整个文件夹即完成卸载**。

- **ChatBot 式自然语言交互**<br>
  采用对话流界面，像和译者聊天一样直接提出翻译要求。随时指定角色译名、调整人物口吻、纠正误译，重新提交即可对比不同版本，不必在复杂表单里反复调参。

- **双层提示词，兼顾主动规范与提示词破限**<br>
  提供可编辑的**全局默认译者提示词**与**模型专属 System 指令**（各支持最高 30,000 字），既能统一标点、口吻与术语规范，也为调整模型表达尺度、减少过度保守的措辞留出空间。实际输出仍受模型能力与服务商规则约束。

- **云端 / 本地双模式**
  - **云端翻译**原生支持 **OpenAI 兼容（Chat Completions）**、**OpenAI Responses**、**Anthropic Messages**、**Gemini** 四种主流接口协议，内置常用服务商预设并支持自定义端点。
  - **本地推理**基于 `llama.cpp`，支持 **CPU / Vulkan / CUDA** 多后端，支持直连魔搭社区（ModelScope）下载或导入本地 GGUF 模型。
  - **飞桨 OCR 双引擎**默认搭载本地飞桨 PP-OCRv6 Small，也可接入百度飞桨 AI Studio 提供的云端 PaddleOCR 服务。

- **精细化嵌字与全窗外观定制**<br>
  自动判断原文横竖排方向，支持竖排文本中的英文词组旋转排布。可搜索本机字体并预览嵌字效果，切换浅色 / 深色主题，或设置**铺满全窗的自定义背景壁纸**并从中提取主题色。

![MangaFlow 主界面与目标语言菜单](docs/images/home.png)

## 快速上手

1. 从 [Releases](https://github.com/banka2101/MangaFlow/releases/latest) 下载 **`MangaFlow-Windows-x64.zip`**（GitHub 自动生成的 `Source code` 压缩包仅包含源码），完整解压至可写目录后双击 `MangaFlow.exe`。
2. 打开 **设置 → 接口**，选择翻译方式。
   - **云端翻译**请选择服务商或对应协议，填入 API Key。
   - **本地离线**请先在 **离线模型** 下载翻译模型，再切换到 **本地 GGUF**。便携包已内置本地文字检测、识别、蒙版生成与背景修复模型。
3. 拖入图片、粘贴截图或选择整个文件夹，选好目标语言后按 `Enter` 发送。批量任务支持进度显示，完成后点击 **打开结果文件夹** 即可查看这一批译图。

### 像聊天一样交代翻译要求

> 把「すばる」统一译为「昴」，「すばるちゃん」叫「昴酱」。老师说话温和些，吐槽尽量短。卡牌游戏名保留 mod13 Speed。

发现译名或语气有误时，重新添加原图并写清修改要求再次发送即可。每次任务独立输出，方便多版本对照。

![对话流中连续提交漫画并打开翻译结果](docs/images/chat.png)

| 想控制什么 | 在哪里写 | 适合放什么 |
| --- | --- | --- |
| 每页都要遵守的规则 | 设置 → 提示词 | 内置默认译者提示词可直接编辑，也可恢复默认。可以规定标点、口吻、术语和忠实度 |
| 某个模型的行为 / 破限 | 设置 → 接口 → System 模型专属指令 | 补充模型容易漏掉的细节，调整过度保守的措辞，按作品规范译名与表达尺度 |
| 只针对这批图片 | 主界面输入框 | 本话角色关系、临时纠错要求、需原样保留的原文词汇 |

全局与模型专属指令各支持 30,000 字，实际生效长度受模型上下文窗口限制。

### 专业模式与手动校对

打开漫画原图，点「一键预处理」即可在当前画布生成可逐框校对的译稿。用「套索」沿不规则边缘自由勾选，既能提取圈内笔画，也能整块填充蒙版。字体菜单支持搜索本机字体，单独更换对白字体或一次应用到整页。整轮预处理可以撤销，改完记得保存工程。

从聊天模式翻译时，可先开启「保留可编辑工程」，完成后点「编辑结果」逐框改译文、调字号和方向。原图与文字图层保存在 `data/projects/`。工程包含漫画原图，分享时请只发送导出的 PNG。

漏识别时，用「文字框」框住一行或一列，点「局部识别」，核对候选后再采用。旧译图已经合成一层时，用「魔法棒」拖框选中旧字，画笔补选、橡皮减选，确认红色蒙版后再消除并重新嵌字。工作台复用本地 OCR 和 Manga-LaMa，也提供免模型的快速填补。详见[使用说明](app/使用说明.md#专业模式)。

## 云端和本地，按需要搭配

<table>
<tr><td width="50%"><img src="docs/images/providers.png" alt="翻译服务与飞桨 OCR 设置"></td><td width="50%"><img src="docs/images/models.png" alt="本地模型下载、选择与删除"></td></tr>
<tr><td align="center">翻译与 OCR 分开选择</td><td align="center">按需下载，用完可删除</td></tr>
</table>

**云端翻译**原生支持四种接口协议，预设了 DeepSeek、Z.ai、Kimi、火山引擎方舟、阿里云百炼、MiniMax 和阶跃星辰。服务商更新模型后，可以自己修改模型名和请求地址。

**v0.8.0 接口更新** 支持自动补齐基础地址、预览最终请求、获取模型、测试连接和 SSE 流式接收。Gemini 保留单一入口。非标准中转站可在「自定义接口」选择协议与鉴权方式。测试连接仅发送两句示例日文，可能计费。详见[接口配置](app/使用说明.md#接口配置)。

| 协议 | 常见请求路径 |
| --- | --- |
| OpenAI 兼容 Chat Completions | `/v1/chat/completions` |
| OpenAI Responses | `/v1/responses` |
| Anthropic Messages | `/v1/messages` |
| Gemini 原生接口 | `/v1beta/models/{model}:generateContent` |

**本地翻译**基于 `llama.cpp`，支持 **CPU、Vulkan 与 CUDA** 多模式推理。CPU 和 Vulkan 随包提供，CUDA 组件可以在应用内选装。翻译模型可从**魔搭社区**直接下载，也可以把可信的 GGUF 对话模型放入 `models/` 目录，在「自定义 GGUF」里刷新列表。模型架构需受随包的 llama.cpp 支持。

**文字识别**默认使用本地飞桨 **PP-OCRv6 Small**，支持分别更换检测与识别模型。也可接入 [百度飞桨 AI Studio](https://aistudio.baidu.com/account/accessToken) 提供的云端 PaddleOCR 通用文字识别服务，选择 PP-OCRv6、PP-OCRv5 或填写平台支持的其他模型名。具体可用版本与额度以平台为准。

**修复和嵌字**由 Comic Text Detector 辅助生成文字蒙版，Manga-LaMa 修复背景，支持 DirectML 显卡加速。自动判断横竖排方向，竖排中的英文词组可以旋转排布。进入 **设置 → 外观** 即可搜索本机字体、预览嵌字效果、切换浅色或深色主题，或设置铺满全窗的自定义壁纸并从中提取主题色。

## 文件都放在哪里

| 目录 | 内容 |
| --- | --- |
| `models/` | 识别、修复、翻译模型及可选加速组件 |
| `data/` | 设置、壁纸、WebView2 用户数据、临时文件和密钥 |
| `output/` | 每次任务生成的译图及失败记录 |

解压即用，无需另外安装 Python、PyTorch、Ollama 或 CUDA Toolkit。需要 Windows x64 已有的 Edge WebView2 Runtime、.NET Framework 4.8、微软运行库与可用的中文字体。显卡加速需要兼容的硬件和驱动。

**删除目录即卸载。** 关闭程序，先把要留的译图另存，再删除整个 `MangaFlow` 文件夹。Windows 自身管理的最近访问记录与驱动缓存不由应用控制。

> [!IMPORTANT]
> API Key 和 Access Token 以明文保存在 `data/keys/`。分享软件请转发原始发行包，切勿打包自己用过的目录。云端翻译会发送识别出的文字和提示词，云端 OCR 会上传整页图片。希望图片和文字都留在本机时，请同时选择本地 OCR 和本地翻译。

## 开源许可

MangaFlow 的原创代码采用 [MIT 许可证](LICENSE)。第三方组件与模型遵循各自的许可条款，示例漫画版权归原作者及相应权利人所有。

## 开发与致谢

[构建说明](BUILD.md) · [第三方组件](app/licenses/NOTICE.md) · [模型来源与 SHA-256](app/catalog.json)

感谢 PaddleOCR、RapidOCR、Comic Text Detector、Manga-LaMa、llama.cpp 和 ONNX Runtime 等开源项目。截图仅用于展示翻译和排版效果。
