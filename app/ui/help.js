// Local, bilingual walkthroughs. Each entry has a menu label, steps and a practical tip.
function guideTopics(mode,en){
 const groups=[]
 const section=(zh,english)=>groups.push({name:en?english:zh,items:[]})
 function topic(zh,english,example=false){
  const [title,...lines]=en?english:zh
  groups.at(-1).items.push({title,tip:lines.pop(),steps:lines,example})
 }
 if(mode==='home'){
  section('开始翻译','Get started')
  topic([
   '翻译第一张漫画',
   '打开右上角「设置 → 接口」。选择云端服务并填入密钥，或选用已下载的本地 GGUF 模型。',
   '把原图拖到主界面，或点「图片」选择文件。也可以用 Ctrl + V 粘贴截图。',
   '在发送按钮旁选择目标语言，按 Enter 发送。完成后点「打开结果文件夹」查看译图。',
   '想逐框改字？发送前在「设置 → 接口」打开「保留可编辑工程」，完成后点「编辑结果」。'
  ],[
   'Translate your first page',
   'Go to Settings → Providers. Choose a cloud provider and enter its key, or select an installed local GGUF model.',
   'Drag a page into the chat, select Images, or paste a screenshot with Ctrl + V.',
   'Choose a target language next to Send. Press Enter and open the results folder when the job finishes.',
   'To edit individual lines later, enable Keep editable projects in Providers before you send. Then choose Edit result.'
  ])
  topic([
   '批量翻译与队列',
   '拖入多张图片，或点「文件夹」选择整卷漫画。选择文件夹会一并读取子目录。',
   '点「查看队列」移除不需要的页面。继续拖入会追加文件，附件旁的 × 会清空整批。',
   '发送后查看已处理页数。点停止可中断任务，已经生成的译图仍在输出文件夹里。',
   '先试一页确认人名和排版，再发整卷。每批输出到独立文件夹，方便对照不同版本。'
  ],[
   'Batches and the queue',
   'Drop several images or choose Folder to include a whole volume and its subfolders.',
   'Open View queue to remove individual pages. Drop more files to append them. The × on the attachment clears the batch.',
   'Send and watch the page count. Stopping a job keeps the pages already written to disk.',
   'Check names and lettering on one page before processing a volume. Each job gets its own output folder.'
  ])
  topic([
   '指定人名与说话口吻',
   '在主界面输入本批要求，例如「把すばる统一译为昴，老师语气温和，吐槽尽量短」。用 Shift + Enter 换行。',
   '长期规则写在「设置 → 提示词」。只对某个模型生效的补充要求，写进「接口」里的 System 指令。',
   '要重译时，重新添加原图并写清想改的地方。只改一句可以在专业模式中点「翻译此框」。',
   '每次任务独立处理。需要保持一致的译名，请明确写进提示词。'
  ],[
   'Names, tone and prompts',
   'Type instructions for this job, such as “Use Subaru for すばる. Keep jokes short.” Press Shift + Enter for a new line.',
   'Put recurring rules in Settings → Prompt. For model-specific guidance, use the System field in Providers.',
   'To try again, add the original and describe the correction. To redo one line, select it in Studio and choose Translate.',
   'Jobs do not share conversation history. Include recurring character names in your prompt.'
  ])
  section('模型与识别','Models and OCR')
  topic([
   '连接云端与排查报错',
   '在「设置 → 接口」选择服务商。使用中转站时，先确认它支持的协议，再填写请求地址和对应的 API Key。',
   '点「获取模型」，或手填服务商提供的模型 ID。点「测试连接」会发送示例文字，可能计费。',
   '遇到 404，先核对地址预览、协议和模型名。遇到 401，核对密钥是否属于这个站点。',
   '云端翻译会收到识别文字和提示词。选用飞桨云端 OCR 时，整页图片也会发往识别服务。'
  ],[
   'Connect a cloud provider',
   'Choose a provider in Settings → Providers. For a gateway, confirm its protocol, endpoint and API key.',
   'Use List models or type the provider’s model ID. Test connection sends sample text and may incur a charge.',
   'For a 404, check the request preview, protocol and model ID. For a 401, verify the key belongs to that endpoint.',
   'Cloud translation receives recognized text and prompts. Cloud OCR also receives the full image.'
  ])
  topic([
   '离线模型与显卡加速',
   '在「设置 → 离线模型」检查文字检测、文字识别和画面修复是否各有一个可用模型。完整便携包已配好这三类。',
   '再下载一个本地翻译模型，或把可信的 GGUF 放入 models 文件夹，在「自定义 GGUF」中刷新。',
   '回到「接口」选择本地 GGUF 和本地 OCR。运行设备可以先用自动检测，显存不足时切换 CPU。',
   '翻译加速和画面修复是两项设置。只做蒙版预览时，无需下载翻译模型。'
  ],[
   'Offline models and GPU',
   'In Offline models, check that a detector, recognizer and restoration model are installed. The full portable package includes them.',
   'Download a translation model, or place a trusted GGUF in models and refresh Custom GGUF.',
   'Select local GGUF and local OCR in Providers. Start with automatic device selection. Try CPU if GPU memory is tight.',
   'Translation and repair use separate device settings. Mask preview does not need a translation model.'
  ])
  topic([
   '手写字、漏字与蒙版预览',
   '在「设置 → 接口」打开「手写漫画增强」，让程序放大小字、复读竖排文字。',
   '把目标语言切到「仅看蒙版」再发送。红色标出预计擦除的区域，此时不会翻译或修复。',
   '如果还有漏字，在专业模式打开原图，用「文字框」框住单行或单列，再点「局部识别」。',
   '有红色蒙版只说明选中了像素。人名、拟声词和手写小字仍需核对原文。'
  ],[
   'Handwriting and missed text',
   'Enable Handwriting enhancement in Providers to enlarge small lettering and recheck vertical lines.',
   'Choose Mask preview as the target and send. Red marks the pixels to erase. This skips translation and repair.',
   'For missed lines, open the original in Studio. Draw a Text box around one row or column and choose Read box.',
   'A red mask shows pixel coverage. Check the actual transcription for names, sound effects and handwriting.'
  ])
  section('个性化与文件','Appearance and files')
  topic([
   '字体、主题与壁纸',
   '进入「设置 → 外观」，搜索本机字体，核对预览中的字形，再用下一张漫画试排。',
   '选择浅色、深色或跟随系统。点「全窗背景」选择本地图片，打开取色让主题色跟随壁纸。',
   '要给某个角色单独换字体，在专业模式选中对应的文字框，点文字图层里的「字体」。',
   '新装的字体没出现时，重启 MangaFlow。若字体缺字，试试微软雅黑等支持目标语言的字体。'
  ],[
   'Fonts and wallpaper',
   'In Settings → Appearance, search installed fonts, inspect the sample and try the font on your next page.',
   'Choose light, dark or system theme. Select a wallpaper and enable color extraction to match the interface.',
   'To change one character’s dialogue, select its box in Studio and choose Font in the text layer panel.',
   'Restart MangaFlow after installing new fonts. For missing characters, choose a font that covers the target language.'
  ])
  topic([
   '找回译图、备份与分享',
   '点主界面底部的「输出文件夹」查看全部批次。任务下面的「打开结果文件夹」只打开本次结果。',
   '译图在 output，自动保留的工程在 data/projects。手动保存的工程在 output 下的 Studio 文件夹中。',
   '卸载前先备份要保留的图片和工程，关闭程序后再删除整个软件目录。',
   'data/keys 中保存明文密钥，工程也包含原图。分享译图只发导出的 PNG，分享软件请使用原始发行包。'
  ],[
   'Results, backups and sharing',
   'Use Output folder under the composer for all jobs. Open results folder under a message goes to that job only.',
   'Images live in output. Automatic projects are in data/projects. Manual saves are in Studio folders inside output.',
   'Back up your images and projects before closing the app and deleting its folder.',
   'Keys are stored in plain text in data/keys. Projects contain original images. Share exported PNGs or the untouched release archive.'
  ])
 }else if(mode==='studio'){
  section('制作初稿','Start a draft')
  topic([
   '一键预处理整页',
   '点「打开」，选择漫画原图。右上角选择目标语言和整页字体，展开「预处理选项」填写本页要求。',
   '点「一键预处理」。程序依次识别文字、翻译、生成蒙版、修复背景，并放入可编辑的译文图层。',
   '选「原图」对照内容，切回「编辑」点击对白修改，最后用「成图」检查不带辅助框的结果。',
   '重新预处理会从原图开始。完成后可用 Ctrl + Z 撤销整轮。云端 OCR 会收到原图，云端翻译会收到文字与提示词。'
  ],[
   'Auto-translate a page',
   'Open the original. Choose a target language and page font, then expand Page settings for instructions.',
   'Choose Auto-translate to read and translate text, mask the lettering, restore the background and add editable text layers.',
   'Compare Original with Edit. Select dialogue to correct it, then use Proof to inspect the page without guides.',
   'Reprocessing starts from the original. Ctrl + Z undoes the pass. Cloud OCR receives the original. Cloud translation receives text and prompts.'
  ])
  topic([
   '补上漏掉的手写字',
   '选左侧「文字框」，沿一行或一列漏字拖出紧凑的框。过大的框可能把插画也圈进去。',
   '点「局部识别」从原图复读。看清候选后再点「采用候选」，读错的地方可直接手填原文。',
   '点「选中笔画」，检查红色蒙版后「消除并修复」。再点「翻译此框」或手填译文。',
   '多列手写字可以逐列框选。局部识别在本机运行，点击翻译才调用当前翻译引擎。'
  ],[
   'Recover missed lettering',
   'Choose Text and draw a tight box around one missed row or column. Avoid including nearby artwork.',
   'Choose Read box to reread the original. Review the suggestion before selecting Apply, or type the source yourself.',
   'Select Mask strokes, check the red overlay and choose Repair. Then choose Translate or type the lettering.',
   'Handle difficult handwriting one column at a time. Reading a box is local. Translate calls the selected provider.'
  ])
  section('蒙版与修复','Mask and repair')
  topic([
   '魔法棒与自由套索',
   '背景简单时选「魔法棒」，贴着字拖一个矩形框。靠近人物或气泡边线时，改选「套索」。',
   '按住鼠标沿字的外缘自由勾边，松开自动闭合。默认只提取圈内笔画，想覆盖整块再勾选「填满套索内部」。',
   '检查红色选区。如果浅色笔画没被选中，先撤销，调高魔棒灵敏度后重新圈选。',
   '勾边途中按 Esc 可取消。复杂背景先圈小块，别让红色盖住想保留的轮廓。'
  ],[
   'Wand and freehand lasso',
   'Use Wand to drag a rectangle around simple lettering. Near artwork or speech bubble edges, choose Lasso.',
   'Hold and trace around the text, then release to close. By default only strokes are selected. Enable Fill lasso interior for a solid mask.',
   'Check the red selection. For faint ink, undo, raise sensitivity and draw the selection again.',
   'Press Esc while tracing to cancel. For complex backgrounds, work in small areas and keep outlines outside the mask.'
  ])
  topic([
   '画笔、橡皮与背景修复',
   '先放大页面，调节「笔刷直径」。用画笔补上漏选的笔画，用橡皮擦掉误选的线稿。',
   '纯色气泡可勾选「快速填补」。带纹理的背景可以取消勾选，使用本地 Manga-LaMa 修复。',
   '点「消除并修复」后查看成图。若还有残影，撤销后沿残影补一点蒙版，再修复一次。',
   '修复只改底图。要删除可编辑的译字，选中对应文字图层再点「删除」。'
  ],[
   'Brush, eraser and repair',
   'Zoom in and adjust Diameter. Paint over missed strokes with Brush and protect line art with Eraser.',
   'For plain bubbles try Fast fill. Leave it off to use Manga-LaMa on textured backgrounds.',
   'Choose Repair and inspect Proof. If ink remains, undo, extend the mask over the residue and try again.',
   'Repair changes the background. To remove an editable translation, select its text layer and choose Delete.'
  ])
  section('文字与排版','Text and layout')
  topic([
   '改错字与单框重译',
   '用「选择」点中对白，或在右侧文字图层列表里点选对应条目。',
   '直接修改「译文 / 嵌字」可立即查看效果。如果是识别错了，先改「原文」，再点「翻译此框」。',
   '拖动文字框调整位置，拖右下角改变大小。用「成图」查看是否压住气泡边缘。',
   '旧 JPG 或 PNG 的字已经和画面合并。先用套索消除旧字，再用「文字框」添加新译文。'
  ],[
   'Correct or retranslate a box',
   'Use Select to pick dialogue on the page, or choose an entry in Text layers.',
   'Edit Lettering for a live correction. If OCR was wrong, correct Original text first, then choose Translate.',
   'Drag a box to reposition it. Drag its bottom corner to resize. Check Proof for text touching the bubble edge.',
   'Old JPG or PNG lettering is part of the image. Remove it with Lasso and Repair, then add a new Text box.'
  ])
  topic([
   '换字体与横竖排',
   '右上角「字体」默认更换整页及新建文字。只改一个气泡时，选中它，点文字图层里的「字体」。',
   '按中英文名称搜索本机字体，悬停看预览。选择前确认顶部是「当前文字框」还是「整页与新文字」。',
   '窄长气泡可勾选「竖排」，英文对白通常取消竖排。字号填 0 自动适配，也能手动指定。',
   '文字太小时，先放大文字框或缩短译文。工程只保存字体选择，换电脑后需要相同的本机字体。'
  ],[
   'Font and writing direction',
   'The top Font button defaults to the page and new text. To change one bubble, select it and use Font in Text layers.',
   'Search installed fonts and hover to preview. Check whether Selection or Page & new text is active before choosing.',
   'Try Vertical for tall bubbles and horizontal for English. Use size 0 to fit automatically or enter a size.',
   'For tiny lettering, enlarge the box or shorten the line. Projects reference installed fonts without bundling the font files.'
  ])
  section('检查与交付','Review and save')
  topic([
   '画布操作与快捷键',
   '按住 Ctrl 滚动鼠标缩放，点画布上方的百分比重新适应窗口。',
   '在画布上用 Ctrl + Z 撤销，Ctrl + Y 重做。选中文字框后按 Delete 删除这一层。',
   '点「原图」对照，点「编辑」继续操作，点「成图」查看干净预览。按 Ctrl + S 保存工程。',
   '正在输入文字时，撤销键优先修改输入框里的内容。要撤销画布操作，可以直接点画布上方的撤销箭头。'
  ],[
   'Canvas shortcuts',
   'Hold Ctrl and scroll to zoom. Select the percentage above the canvas to fit the page.',
   'On the canvas use Ctrl + Z to undo and Ctrl + Y to redo. Delete removes the selected text layer.',
   'Use Original to compare, Edit to keep working and Proof to hide guides. Ctrl + S saves the project.',
   'When typing, undo acts on the input field. To undo a canvas operation, use the arrow above the canvas.'
  ])
  topic([
   '保存工程与导出 PNG',
   '想下次继续校对，点「保存工程」。在 output 下新建的 Studio 文件夹中找到 .mflow，下次用「打开」载入。',
   '要分享成品，先修复剩余的红色蒙版，再用「成图」检查，最后点「导出 PNG」。',
   '只想展示蒙版时，在修复之前点「另存红色蒙版预览」。普通成图不会导出红色标记和辅助框。',
   '导出 PNG 不会替你保存可编辑工程。工程包含原图和文字，分享前请确认文件类型。'
  ],[
   'Save projects and export PNG',
   'Choose Save project to continue later. Find the .mflow file in a new Studio folder under output, then use Open to resume.',
   'For a finished page, repair remaining red areas, inspect Proof and choose Export PNG.',
   'To show a mask, choose Export red overlay before repair. A normal export omits red marks and guides.',
   'Exporting PNG does not save an editable project. Projects include original pixels and text, so check what you share.'
  ])
 }else if(mode==='tech'){
  section('工作原理','How it works')
  topic([
   '一页漫画的处理流程',
   '主界面发送图片或专业模式点「一键预处理」，都会进入 worker.py 的 process_pages。程序先读取原图，记录文字坐标、内容和方向。',
   '相邻文字行按位置分组，每组分配编号。模型按编号返回译文，程序用编号将译文放回原来的位置。',
   '程序生成原字蒙版、修复背景，再按区域排版。主界面输出 PNG，专业模式把底图和可编辑文字图层送回画布。',
   '想判断问题出在哪一步？漏字先看原文和蒙版，错译核对原文与提示词，残影检查蒙版边缘。'
  ],[
   'From image to translation',
   'Both chat jobs and Studio Auto-translate use process_pages in worker.py. The app reads the original and records text, coordinates and direction.',
   'Nearby lines are grouped and numbered. Each translation comes back with an ID that matches it to a region on the page.',
   'The app masks the old lettering, restores the background and lays out new text. Chat writes a PNG. Studio returns a background and editable layers.',
   'Check OCR and masks for missed text, source text and prompts for mistranslations, and mask edges for leftover ink.'
  ])
  topic([
   '桌面应用的技术栈',
   'MangaFlow.exe 使用 C#、.NET Framework 4.8 和 WinForms 管理窗口、文件选择和子进程。WebView2 显示本地 HTML、CSS 和 JavaScript 界面。',
   '界面把任务交给桌面外壳。外壳启动随包的 Python 3.12，通过标准输入和输出交换 JSON 消息，逐步显示进度。',
   'NumPy 和 OpenCV 处理像素，ONNX Runtime 运行视觉模型，Pillow 负责自动嵌字。专业模式用 Canvas 绘制选区和手动编辑的文字。',
   '便携包自带 Python 和推理组件。Windows 仍需具备 WebView2、.NET Framework 和相应的微软运行库。'
  ],[
   'Desktop technology stack',
   'The C# host uses .NET Framework 4.8 and WinForms for windows, file selection and processes. WebView2 displays local HTML, CSS and JavaScript.',
   'The host launches the bundled Python 3.12 worker. JSON messages on standard input and output carry tasks, progress and results.',
   'NumPy and OpenCV process pixels. ONNX Runtime runs vision models. Pillow handles automatic lettering. Studio uses Canvas for selections and edited text.',
   'Python and inference components are bundled. Windows still needs WebView2, .NET Framework and the related Microsoft runtimes.'
  ])
  section('模型与算法','Models and algorithms')
  topic([
   '文字检测与识别',
   '本地默认使用飞桨 PP-OCRv6 Small。检测模型找出文字框，识别模型读取框内字符。两者可分别更换，推理由 vision.py 在 CPU 上执行。',
   '开启手写增强后，handwriting.py 会分块放大、复读部分竖排文字，把结果映射回原图，再合并重复候选。',
   '选用飞桨 AI Studio 时，paddle_cloud.py 提交整页图片并读取带坐标的结果。开启增强仍需要本地检测与识别模型。',
   '框的位置对、字读错了，优先尝试更换识别模型。连框都没有，先检查检测模型，或在专业模式手动补框。'
  ],[
   'Detection and OCR',
   'PP-OCRv6 Small is the local default. A detector locates text and a recognizer reads it. You can change them independently. vision.py runs both on CPU.',
   'Handwriting enhancement in handwriting.py enlarges tiles, rereads selected vertical lines, maps coordinates back to the page and merges duplicates.',
   'With AI Studio, paddle_cloud.py sends the full page and reads positioned results. Enhancement still requires local OCR models.',
   'Right box but wrong letters? Try a different recognizer. Missing box? Check the detector or draw the box in Studio.'
  ])
  topic([
   '翻译模型与云端协议',
   'providers.py 合并译者提示词、模型专属指令、目标语言和本次要求，附上编号原文。程序检查返回的编号和译文是否完整。',
   '云端支持 OpenAI 兼容 Chat Completions、Responses、Anthropic Messages 和 Gemini 原生协议。transport.py 发送请求，adapters.py 提取译文。',
   '本地由 offline.py 调用 llama.cpp 运行 GGUF，可选 CPU、Vulkan 或 CUDA。可下载 Qwen3.5、Gemma 4 等模型，也能导入兼容的 GGUF。',
   'catalog.json 列出可下载模型和校验值。翻译模型另行选装，当前是否已安装以「离线模型」为准。'
  ],[
   'Translation and protocols',
   'providers.py combines the translator prompt, model instructions, language and job preferences with numbered text. The app checks returned IDs and translations.',
   'Cloud options include Chat Completions, Responses, Anthropic Messages and native Gemini. transport.py sends requests and adapters.py extracts answers.',
   'offline.py calls llama.cpp to run GGUF models on CPU, Vulkan or CUDA. Download a model such as Qwen3.5 or Gemma 4, or import a compatible GGUF.',
   'catalog.json lists downloads and checksums. Translation models are optional. See Offline models for installation status.'
  ])
  topic([
   '蒙版、修复与排版',
   'masking.py 在识别区域内分析笔画。增强蒙版会结合 Comic Text Detector 的像素预测，尽量避开气泡边线。红色预览显示预计擦除的范围。',
   'Manga-LaMa 根据周围画面补全蒙版区域。自动修复可用 CPU 或 DirectML。专业模式手动修复还支持免模型的 OpenCV 快速填补。',
   'layout.py 根据框尺寸、文字方向和目标语言决定字号与换行，lettering.py 负责字体和缺字回退。专业模式可再改图层。',
   '如果红色蒙版压住线稿，先用橡皮减去多选区域再修复。修复模型很难还原已经被整块遮住的细节。'
  ],[
   'Masks, repair and lettering',
   'masking.py identifies strokes inside recognized regions. Enhanced masks use Comic Text Detector predictions to protect bubble outlines. Red shows the proposed mask.',
   'Manga-LaMa fills masked pixels from surrounding artwork. Automatic repair can run on CPU or DirectML. Manual Fast fill in Studio uses OpenCV without a model.',
   'layout.py fits text by region, direction and target language. lettering.py handles fonts and missing glyphs. You can adjust the result in Studio.',
   'If the mask covers line art, erase that part of the mask before repair. A model may not reconstruct hidden details accurately.'
  ])
  section('二次开发','Customization')
  topic([
   '明文源码与重新编译',
   '便携版以 MangaFlow.exe 所在目录为起点。ui/ 下的 HTML、CSS、JavaScript，根目录的 .py 脚本、prompt.txt 和 catalog.json 都是可编辑的明文文件。',
   '界面和脚本改好后，保存为 UTF-8 并重启。修改 prompt.txt 后，如果已有自定义提示词，请先备份，再到「设置 → 提示词」恢复默认。',
   'EXE 是编译好的桌面外壳。要改窗口、文件对话框或桌面通信，到源码仓库修改 Host.cs，再按 BUILD.md 运行 build.ps1。',
   '仓库中的 app/ 对应便携版根目录。源码地址为 github.com/banka2101/MangaFlow。模型权重和 DLL 属于二进制文件。'
  ],[
   'Editable source and builds',
   'Start beside MangaFlow.exe. Files in ui/ and the top-level Python scripts, prompt.txt and catalog.json ship as editable plain text.',
   'Save UI and script changes as UTF-8 and restart. A saved custom prompt overrides prompt.txt. Back it up before restoring the default in Settings → Prompt.',
   'The desktop EXE is compiled. To change windows, native dialogs or host messaging, edit Host.cs in the repository and follow BUILD.md to run build.ps1.',
   'The app/ folder at github.com/banka2101/MangaFlow maps to the portable folder. DLLs and model weights are binary files.'
  ])
  topic([
   '交给 Agent 自由修改',
   '你可以自己改，也可以授权编程 Agent 按你的需求自由增删功能、重写界面、调整算法或接入新模型。先给它一份干净的项目副本。',
   '明确要改的行为、希望保留的功能和验收方法。下面这段示例可以直接复制给 Agent。',
   '请修改 MangaFlow 的 ui/studio.js 和 ui/studio.css，在专业模式增加「重置缩放」按钮，复用现有适应窗口功能。保留中英文与深浅主题，测试小窗口布局，并列出改动文件。',
   'Agent 由你选择并授权。无需向它提供 data/keys、私人漫画、译图或真实工程。使用测试页即可验证大多数改动。'
  ],[
   'Customize with an Agent',
   'You can freely modify the app yourself or authorize a coding Agent to add or remove features, redesign the interface, change algorithms or integrate models. Start with a clean copy.',
   'Describe the behavior you want, what to preserve and how to test it. Copy the following example into your coding tool.',
   'Edit ui/studio.js and ui/studio.css to add a Reset zoom button in Studio. Reuse the existing fit action. Keep both languages and themes, test a small window and list the files changed.',
   'You choose and authorize the Agent. Use sample pages and keep data/keys, private images, output and personal projects out of the shared workspace.'
  ],true)
  topic([
   '测试、回退与分享',
   '修改前先备份文件或提交 Git。用同一张测试页对照修改前后，检查预览、翻译、嵌字、工程重开与 PNG 导出。',
   '在源码仓库按 BUILD.md 准备运行库。接口改动可运行 test_api.py，工作台可运行 test_studio.py。出错时还原改动文件并重启。',
   '分享前从干净副本打包，保留项目的 MIT 版权与许可声明。第三方组件和模型各有授权，详见 licenses/NOTICE.md。',
   '更多文件说明、Agent 示例和验收清单见程序目录里的《使用说明.md》。'
  ],[
   'Test, revert and share',
   'Back up files or commit in Git. Compare the same sample page before and after. Check preview, translation, lettering, reopening projects and PNG export.',
   'Prepare the runtime as described in BUILD.md. Try test_api.py for API changes and test_studio.py for Studio. Restore edited files and restart to revert.',
   'Build from a clean copy. Retain the MIT copyright and license notice for MangaFlow. Check licenses/NOTICE.md for third-party components and models.',
   'See 使用说明.md in the portable folder for the file map, Agent example and verification checklist.'
  ])
 }
 return groups
}

function openGuide(mode){
 if(document.querySelector('dialog[open]'))return
 // The close event can be queued until after the next keyboard shortcut.
 function dispose(node){
  if(!node)return
  const menu=node.querySelector('#context')
  if(menu)document.body.append(menu)
  node.remove()
 }
 dispose($('guide'))
 const en=$('lang').value==='en',tr=(zh,eng)=>en?eng:zh
 const dialog=add(document.body,'dialog','guide')
 dialog.id='guide'
 dialog.setAttribute('aria-labelledby','guideTitle')
 const head=add(dialog,'div','guide-head')
 const title=add(head,'h2','',t('help'));title.id='guideTitle'
 const modes=add(head,'div','guide-modes')
 const tabs={home:tr('主界面','Chat'),studio:t('studio'),tech:tr('技术与 Agent','Tech & Agent')}
 for(const [id,name] of Object.entries(tabs)){
  const tab=add(modes,'button','',name)
  tab.dataset.mode=id
  tab.autofocus=mode===id
  tab.onclick=()=>switchMode(id)
 }
 const close=add(head,'button','guide-close')
 label(close,'','x');close.title=tr('关闭','Close');close.setAttribute('aria-label',close.title)
 close.onclick=()=>dialog.close()
 const body=add(dialog,'div','guide-body')
 const sidebar=add(body,'div','guide-side')
 const search=add(sidebar,'input','guide-search')
 search.type='text';search.placeholder=tr('搜索本模式教程','Search this guide')
 search.autocomplete='off';search.setAttribute('aria-label',search.placeholder)
 const nav=add(sidebar,'nav','guide-list');nav.setAttribute('aria-label',tr('教程目录','Tutorials'))
 const pane=add(body,'article','guide-article')
 const content=add(pane,'div','guide-content');content.setAttribute('aria-live','polite')
 const foot=add(pane,'div','guide-foot')
 const prev=add(foot,'button','',tr('‹ 上一项','‹ Previous')),counter=add(foot,'span'),next=add(foot,'button','',tr('下一项 ›','Next ›'))
 let groups,results,index
 function select(i,scroll=true){
  index=i
  const item=results[i]
  content.replaceChildren()
  foot.hidden=!item
  if(!item){
   add(content,'h3','',tr('没有找到相关教程','No matching topics'))
   add(content,'p','',tr('换个关键词，或切换到另一种模式查找。','Try another term or switch modes.'))
   const reset=add(content,'button','',tr('显示全部','Show all'))
   reset.onclick=()=>{search.value='';filter();search.focus()}
   return
  }
  for(const [j,entry] of results.entries())entry.button.setAttribute('aria-current',String(j===i))
  if(scroll)item.button.scrollIntoView({block:'nearest'})
  add(content,'div','guide-category',item.category)
  add(content,'h3','',item.title)
  const ol=add(content,'ol')
  for(const step of item.steps)add(ol,'li','',step)
  if(item.example){
   const copy=add(content,'button','guide-copy',tr('复制给 Agent 的示例','Copy Agent example'))
   copy.onclick=()=>{
    send('copyText',{value:item.steps.at(-1)})
    copy.textContent=tr('已复制示例','Example copied')
   }
  }
  const tip=add(content,'aside')
  label(add(tip,'b'),tr('小提示','Tip'),'spark')
  add(tip,'p','',item.tip)
  prev.disabled=i===0;next.disabled=i===results.length-1
  counter.textContent=(i+1)+' / '+results.length
  content.scrollTop=0
 }
 function filter(){
  nav.replaceChildren();results=[]
  const query=search.value.toLowerCase().trim()
  for(const group of groups){
   const items=group.items.filter(item=>[group.name,item.title,...item.steps,item.tip].join(' ').toLowerCase().includes(query))
   if(!items.length)continue
   add(nav,'div','guide-category',group.name)
   for(const item of items){
    const button=add(nav,'button','',item.title),i=results.length
    button.onclick=()=>select(i,false)
    results.push({...item,category:group.name,button})
   }
  }
  nav.scrollTop=0;select(0,false)
 }
 function switchMode(to){
  for(const tab of modes.children)tab.setAttribute('aria-pressed',String(tab.dataset.mode===to))
  groups=guideTopics(to,en);search.value='';filter()
 }
 search.oninput=filter
 search.onkeydown=e=>{
  if(e.isComposing)return
  if(e.key==='Enter'||e.key==='ArrowDown'){e.preventDefault();results[0]?.button.focus()}
 }
 nav.onkeydown=e=>{
  if(!['ArrowDown','ArrowUp'].includes(e.key))return
  const i=results.findIndex(item=>item.button===e.target)+(e.key==='ArrowDown'?1:-1)
  if(results[i]){e.preventDefault();select(i);results[i].button.focus()}
 }
 prev.onclick=()=>select(index-1)
 next.onclick=()=>select(index+1)
 dialog.onclose=()=>dispose(dialog)
 dialog.addEventListener('cancel',e=>{
  if(search.value){e.preventDefault();search.value='';filter();search.focus()}
 })
 switchMode(mode)
 dialog.showModal()
}
$('help').onclick=()=>openGuide('home')
document.addEventListener('keydown',e=>{
 if(e.key!=='F1'||e.isComposing||e.repeat)return
 e.preventDefault()
 if($('guide')?.open){$('guide').close();return}
 const active=$('studio')&&!$('studio').hidden
 if(active&&$('s-help').closest('[inert]'))return
 openGuide(active?'studio':'home')
},true)
