const $=id=>document.getElementById(id), bridge=window.chrome.webview
const icons={plus:'M12 5v14M5 12h14',folder:'M3 6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z M3 10h18',image:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2 M3 17l6-6 4 4 3-3 5 5 M16 7a1 1 0 1 0 0 2 1 1 0 1 0 0-2',arrow:'M12 20V4m-7 7 7-7 7 7',x:'M6 6l12 12M18 6 6 18',stop:'M6 6h12v12H6Z',spark:'M11 3Q10 11 2 12q8 1 9 9 1-8 9-9-8-1-9-9M19 2v6m-3-3h6',settings:'M4 7h4m4 0h8M4 17h8m4 0h4M8 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0m4 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0',download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4'}
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>'
const words={
newChat:['新对话','New chat'],outputs:['输出文件夹','Output folder'],settings:['设置','Settings'],image:['图片','Images'],folder:['文件夹','Folder'],send:['开始翻译','Translate'],remove:['移除','Remove'],drop:['松开添加漫画','Drop to add manga'],close:['关闭','Close'],look:['外观','Appearance'],language:['界面语言','Interface'],theme:['主题','Theme'],auto:['跟随系统','System'],light:['浅色','Light'],dark:['暗色','Dark'],wall:['全窗背景','Choose wallpaper'],reset:['恢复默认','Reset'],monet:['从背景提取主题色','Use wallpaper colors'],translate:['翻译与文字识别','Translation and OCR'],engineName:['翻译引擎','Translator'],offline:['本地 Qwen3 8B','Local Qwen3 8B'],model:['模型名称','Model ID'],localOCR:['本地 · PP-OCRv5','Local · PP-OCRv5'],baiduOCR:['百度千帆 · 日语','Baidu Qianfan · Japanese'],models:['离线翻译模型','Offline model'],link:['魔搭 ↗','ModelScope ↗'],modelsDir:['模型目录','Models folder'],download:['下载','Download'],portable:['设置、模型和输出都在程序目录中。删除前请另存译图。','Settings, models and output stay inside the app folder. Save your images before deleting it.'],save:['完成','Done'],placeholder:['补充翻译偏好，例如「保留人名，语气自然」…','Optional instructions, e.g. “Keep names and use casual dialogue”…'],cloud:['仅文字和翻译偏好发送至 DeepSeek。','Text and instructions go to DeepSeek. '],upload:['百度 OCR 将上传整张图片。','Baidu OCR uploads the full page.'],private:['本地推理，无需联网。','Runs entirely offline.'],missing:['请先配置密钥或下载本地模型','Add your API key or download the local model first.'],noFile:['请选择图片或文件夹','Choose an image or folder first.'],empty:['没有找到受支持的图片','No supported images found.'],n:[' 张图片',' images'],ocr:['正在识别文字','Reading text'],erase:['正在修复画面','Restoring artwork'],layout:['正在嵌字','Lettering'],trans:['正在翻译对白','Translating dialogue'],ready:['已完成','Completed'],open:['打开结果文件夹','Open results folder'],cancel:['已取消','Cancelled'],stop:['停止','Stop'],fail:['失败','Failed'],installed:['已安装 · 本地 CPU 推理','Installed · CPU inference'],init:['正在准备','Preparing'],again:['重新添加','Add again']}
let selected=null,busy=false,job,downloading=false,wall='',timer
const t=k=>words[k][$('lang').value==='en'?1:0]
const send=(action,data={})=>bridge.postMessage({action,...data})
const label=(node,txt,ic)=>{node.innerHTML=ic?icon(ic):'';if(txt){let s=document.createElement('span');s.textContent=txt;node.append(s)}}
function toast(s){$('toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',4000)}
Object.assign(words,{
 hint:['拖入多张漫画，或一次翻译整个文件夹','Drop multiple pages or translate a folder.'],
 inspect:['查看队列','View queue'],more:['继续添加图片','Add images'],style:['提示词','Prompt'],engines:['接口','Providers'],recognition:['文字识别','Recognition'],endpoint:['完整请求地址','Request URL'],method:['OCR 请求名','OCR method'],methodHelp:['填写含位置接口名，例如 accurate、general。','Use a method with location data, e.g. accurate or general.'],forget:['清除','Forget'],system:['漫画翻译系统提示词','Manga translation instructions'],systemHelp:['每次翻译都会使用。目标语言、当前对话里的偏好和区域编号规则会自动追加。','Applied to every page. Target language, chat preferences and ID rules are appended.'],saved:['已加密保存','Stored securely'],enter:['输入密钥','Enter API key'],key:['密钥加密保存在应用目录，仅当前 Windows 用户可用。','Keys are encrypted in the app folder for this Windows account. '],cloud:['所选翻译服务会收到原文与提示词。','Text and prompts go to the selected service. '],invalid:['请填写模型名和完整 HTTPS 地址，不要在地址中填写密钥。','Enter a model ID and a full HTTPS URL without keys.'],gemTip:['地址中的 {model} 自动替换成模型名。','{model} is replaced with the model ID.'],moreHint:['可继续拖入或点选追加','Drop or pick more'],queue:['翻译队列','Translation queue'],noPreview:['处理中','Processing'],switch:['切换接口会分别保存模型、地址和密钥。','Each provider keeps its own settings.'],models:['离线模型','Offline'],newChat:['新对话','New chat']
})
Object.assign(words,{
 customAPI:['自定义接口','Custom provider'],wire:['接口协议','Protocol'],
 endpoint:['API 地址 · 根地址或完整路径','API base or full endpoint'],
 fetchModels:['获取模型','List models'],probe:['测试连接','Test connection'],
 apiWait:['正在请求服务商…','Waiting for provider…'],
 apiOK:['连接正常 · 两条中文译文与编号均通过检查','Connected · Both Chinese lines and IDs passed'],
 chooseModel:['选择模型','Select a model'],noMatch:['没有匹配的模型，试试其他关键词','No matching models. Try another search.'],
 partialModels:['仅显示部分结果，可手填模型 ID','Partial results · You can enter a model ID manually'],
 searchModel:['搜索模型 ID','Search model IDs'],
 probeHint:['测试会发送两句示例日文，可能计费。不会发送你的图片或自定义提示词。','Test sends two sample lines and may incur charges. No images or personal prompts are sent.'],
 apiStream:['流式接收 SSE','Stream via SSE'],advancedAPI:['高级设置','Advanced'],
 apiAuth:['鉴权方式','Authentication'],mergePrompt:['将指令并入用户消息','Include instructions in user message'],
 mergeHelp:['仅在网关忽略系统指令时启用。合并后指令与原文处于同一权限层级。','For gateways that drop system instructions. This places instructions and source text at the same priority.'],
 urlHelp:['地址末尾加 # 可固定完整路径。流式请求会等到全部译文校验完成后再嵌字。','Append # to pin an exact endpoint. Streaming still waits for all lines before rendering.'],
 routeError:['请检查模型、协议和地址是否匹配','Check model, protocol and address'],
 gemTip:['模型名决定最终请求路径。可使用 {model} 占位符。','The model ID determines the request path. You may use {model}.']
})
const profiles={
 custom:['',''],
 deep:['deepseek-flash','https://api.deepseek.com/chat/completions'],
 zai:['glm-5.4','https://api.z.ai/api/paas/v4/chat/completions'],
 kimi:['kimi-k3.1-pro','https://api.moonshot.cn/v1/chat/completions'],
 ark:['doubao-seed-2-0-lite-260215','https://ark.cn-beijing.volces.com/api/v3/chat/completions'],
 bailian:['qwen-plus','https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'],
 minimax:['MiniMax-M4','https://api.minimax.cn/v1/chat/completions'],
 step:['step-3.5-flash','https://api.stepfun.com/v1/chat/completions'],
 chat:['gpt-4.1-mini','https://api.openai.com/v1/chat/completions'],
 responses:['gpt-4.1-mini','https://api.openai.com/v1/responses'],
 anthropic:['claude-sonnet-5-5','https://api.anthropic.com/v1/messages'],
 gemini:['gemini-3.8-flash','https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent'],
 local:['Qwen3-8B','']
}
let current='deep',hasKey=false,hasB=false,defaultPrompt='',scans=0
const endpoint=()=>$('endpoint').value.trim()
const wireType=()=>current==='custom'?$('wire').value:['gemini','anthropic','responses'].includes(current)?current:'chat'
function loopback(){return /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?(\/|#|$)/i.test(endpoint())}
function validAddress(){
 try{
  const addr=endpoint().replace(/#$/,'')
  const u=new URL(addr)
  return /^https?:\/\/[^/]+/i.test(addr)&&!/[\\?#\s]/.test(addr)&&!/[{}@]/.test(addr.split('/')[2])&&(u.protocol==='https:'||loopback())&&!u.username&&!u.password
 }catch{return false}
}
function previewRoute(){
 if(!validAddress())return ''
 const kind=wireType(),fixed=endpoint().endsWith('#')
 const ops={chat:'chat/completions',responses:'responses',anthropic:'messages',gemini:'models/{model}:generateContent'}
 const model=$('model').value.trim()||'{model}'
 const raw=endpoint().replace(/#$/,'')
 let uri=raw.replace(/\/+$/,'')
 if(wireType()==='gemini'&&(!model.replace(/^models\//,'')||['.','..'].includes(model)))return ''
 const suffix=uri.match(/\/(chat\/completions|responses|messages|models\/[^/]+:(?:streamGenerateContent|generateContent))$/)
 if(suffix&&suffix[1]!==ops[kind]&&!(kind==='gemini'&&suffix[1].startsWith('models/')))return ''
 if(fixed)uri=raw
 else if(!suffix){
  if(!/\/v[0-9]+(?:beta[0-9]*|alpha[0-9]*)?$/.test(uri))uri+=kind==='gemini'?'/v1beta':'/v1'
  uri+='/'+ops[kind]
 }else if(kind==='gemini')uri=uri.slice(0,suffix.index)+'/'+ops.gemini
 if(kind==='gemini'&&!fixed&&$('apiStream').checked)uri=uri.replace(/:generateContent$/,':streamGenerateContent')
 if(kind==='gemini'&&uri.endsWith(':streamGenerateContent'))uri+='?alt=sse'
 const id=kind==='gemini'?model.replace(/^models\//,''):model
 return uri.replaceAll('{model}',model==='{model}'?model:encodeURIComponent(id).replace(/[!'()*]/g,c=>'%'+c.charCodeAt().toString(16).toUpperCase()))
}
let apiToken=0,probing=false,modelChoices=[]
function apiOptions(){
 return {protocol:wireType(),auth:$('apiAuth').value,inline:$('mergePrompt').checked,stream:$('apiStream').checked}
}
function apiView(){
 $('protocolRow').hidden=$('customAPI').hidden=current!=='custom'
 $('resolved').textContent=previewRoute()||t('routeError')
 $('modelSearch').placeholder=t('searchModel')
 $('fetchModels').disabled=$('probe').disabled=probing||busy
 $('stopProbe').hidden=!probing
}
function apiStatus(msg,state=''){
 $('apiResult').dataset.state=state
 $('apiResult').textContent=msg
}
function resetAPI(){
 if(probing)send('stopProbe')
 apiToken++;probing=false;apiStatus('')
 modelChoices=[];$('modelPicker').hidden=true;$('modelItems').replaceChildren()
 apiView()
}
function queryProvider(action){
 if(probing||busy)return
 if(!previewRoute()||action==='probe'&&!$('model').value.trim())return apiStatus(t('routeError'),'bad')
 if(!($('key').value.trim()||hasKey||loopback()))return apiStatus(t('missing'),'bad')
 storeProfile()
 resetAPI();probing=true;apiView();apiStatus(t('apiWait'))
 send(action,{...apiOptions(),token:apiToken,engine:current,endpoint:endpoint(),model:$('model').value.trim()})
}
function renderModels(){
 const list=$('modelItems'),query=$('modelSearch').value.trim().toLowerCase()
 list.replaceChildren()
 const matches=modelChoices.filter(name=>name.toLowerCase().includes(query))
 apiStatus(t('chooseModel')+' · '+(query?matches.length+' / ':'')+modelChoices.length+(list.dataset.partial==='1'?' · '+t('partialModels'):''),'ok')
 if(!matches.length)add(list,'p','',t('noMatch'))
 for(const name of matches){
  const active=name===$('model').value.trim()
  const b=add(list,'button',active?'chosen':'')
  b.type='button';b.title=name;b.setAttribute('aria-pressed',String(active))
  add(b,'span','',name)
  b.onclick=()=>{
   $('model').value=name;storeProfile();loadInstruction();resetAPI();refresh()
   $('model').focus()
  }
 }
 list.scrollTop=0
}
function handleDiagnostic(d){
 if(!probing||d.token!==apiToken)return
 probing=false;apiView()
 if(d.error)return apiStatus(d.error,'bad')
 if(d.models){
  $('modelItems').dataset.partial=d.partial?'1':'0'
  modelChoices=d.models;$('modelSearch').value='';$('modelPicker').hidden=false;renderModels()
 }else apiStatus(t('apiOK')+' · '+(d.ms/1000).toFixed(1)+' s','ok')
}
$('stopProbe').onclick=resetAPI
$('fetchModels').onclick=()=>queryProvider('listModels')
$('probe').onclick=()=>queryProvider('probe')
$('modelSearch').oninput=renderModels
for(const id of ['wire','apiStream','apiAuth','mergePrompt'])$(id).onchange=()=>{
 if(id==='wire'){importGeminiModel();loadInstruction()}
 storeProfile();resetAPI();menus.forEach(sync=>sync())
}
$('key').addEventListener('input',resetAPI)
function vault(b=false,action='check'){
 const input=$(b?'baidu':'key'),id=b?'paddle':current,addr=b?'paddle':endpoint()
 if(id==='local'||!b&&!validAddress())return
 const secret=input.value.trim()
 if(action==='remember'&&(!secret||!input.dataset.changed))return
 send(action,{id,endpoint:addr,secret:action==='remember'?secret:''})
 if(action!=='check')delete input.dataset.changed
 if(action==='forget')input.value=''
}
function importGeminiModel(){
 if(wireType()!=='gemini')return
 const m=endpoint().match(/\/models\/([^/]+):(?:streamGenerateContent|generateContent)\/?#?$/)
 if(!m||m[1]==='{model}')return
 try{$('model').value=decodeURIComponent(m[1]);loadInstruction()}catch{}
}
function loadProfile(){
 current=$('provider').value
 const [model,addr,opts={}]=JSON.parse(localStorage['preset-'+current]||'null')||profiles[current]
 $('wire').value=opts.protocol||'chat';$('apiAuth').value=opts.auth||'auto'
 $('mergePrompt').checked=!!opts.inline;$('apiStream').checked=!!opts.stream
 $('model').value=model;$('endpoint').value=addr;$('key').value='';hasKey=false;delete $('key').dataset.changed
 if(!opts.protocol)importGeminiModel()
 loadInstruction();resetAPI();vault()
}
function storeProfile(){
 if(!validAddress())return
 localStorage['preset-'+current]=JSON.stringify([$('model').value.trim(),endpoint(),apiOptions()])
 vault(false,'remember')
}
function showStored(){
 for(const [f,id,yes] of [['key','forget',hasKey],['baidu','forgetB',hasB]]){
  $(f).placeholder=t(yes?'saved':'enter');$(id).hidden=!yes
 }
}
function tab(id){
 for(let btn of $('tabs').children){let active=btn.dataset.tab===id;btn.classList.toggle('chosen',active);$(btn.dataset.tab).hidden=!active}
 document.querySelector('#settings .scroll').scrollTop=0
}
for(let btn of $('tabs').children)btn.onclick=()=>tab(btn.dataset.tab)
tab('api')
function options(page='api',warning=''){
 if(current!=='local')vault();vault(true)
 tab(page);$('warning').textContent=warning
 if(!$('settings').open)$('settings').showModal()
}
function saveSettings(){
 if(probing)resetAPI()
 if($('target').value!=='mask'&&current!=='local'&&(!previewRoute()||!$('model').value.trim())){options('api',t('routeError'));return}
 storeProfile();vault(true,'remember')
 localStorage.paddleMethod=$('method').value.trim()||'PP-OCRv6';$('method').value=localStorage.paddleMethod
 localStorage.customPrompt=$('system').value.trim();$('settings').close()
}
function showQueue(){
 if(!selected){$('queue').close();return}
 $('queueTitle').textContent=t('queue')+' · '+selected.count
 $('list').replaceChildren()
 selected.names.forEach((name,index)=>{
  const row=add($('list'),'div','row item')
  add(row,'small','',String(index+1).padStart(2,'0'));add(row,'strong','grow',name)
  const btn=add(row,'button','');label(btn,'','x');btn.title=t('remove')
  btn.onclick=()=>{btn.disabled=true;send('remove',{index})}
 })
 if(!$('queue').open)$('queue').showModal()
}
$('inspect').onclick=showQueue;$('closeQ').onclick=()=>$('queue').close()
$('addMore').onclick=()=>{$('queue').close();send('pick')}
$('method').value=localStorage.paddleMethod||'PP-OCRv6'
$('resetPrompt').onclick=()=>{$('system').value=defaultPrompt;localStorage.removeItem('customPrompt');updateCounters()}
$('forget').onclick=()=>{resetAPI();vault(false,'forget')}
$('forgetB').onclick=()=>vault(true,'forget')
$('endpoint').oninput=()=>{hasKey=false;$('key').value='';delete $('key').dataset.changed;showStored();resetAPI()}
$('endpoint').onchange=()=>{importGeminiModel();apiView();storeProfile();vault()}
$('model').onchange=storeProfile
$('key').onchange=()=>vault(false,'remember')
$('baidu').onchange=()=>vault(true,'remember')
$('system').onchange=()=>localStorage.customPrompt=$('system').value.trim()
$('method').onchange=()=>localStorage.paddleMethod=$('method').value.trim()||'PP-OCRv6'
$('settings').oncancel=e=>{e.preventDefault();saveSettings()}
const menus=[]
for(const field of document.querySelectorAll('select')){
 const trigger=document.createElement('button'),menu=document.createElement('div')
 trigger.className='choice';trigger.type='button'
 trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false')
 field.hidden=true;field.after(trigger)
 menu.className='popup';menu.popover='auto';menu.setAttribute('role','listbox')
 ;(field.closest('dialog')||document.body).append(menu)
 menus.push(()=>{label(trigger,field.selectedOptions[0]?.textContent||'');trigger.disabled=field.disabled;trigger.title=trigger.textContent})
 trigger.onclick=e=>{
  e.preventDefault()
  if(menu.matches(':popover-open'))return menu.hidePopover()
  menu.replaceChildren()
  for(const op of field.options){
   const item=add(menu,'button',op.selected?'chosen':'')
   label(item,op.text);item.setAttribute('role','option');item.setAttribute('aria-selected',op.selected)
   item.onclick=()=>{menu.hidePopover();field.value=op.value;field.dispatchEvent(new Event('change'));trigger.focus()}
  }
  const r=trigger.getBoundingClientRect(),down=innerHeight-r.bottom-18,up=r.top-18
  menu.style.minWidth=Math.max(168,r.width)+'px'
  menu.style.maxHeight=Math.min(358,Math.max(up,down))+'px'
  menu.showPopover()
  menu.style.left=Math.max(8,Math.min(r.right-menu.offsetWidth,innerWidth-menu.offsetWidth-8))+'px'
  menu.style.top=(down>=menu.offsetHeight||down>up?r.bottom+7:r.top-menu.offsetHeight-7)+'px'
  trigger.setAttribute('aria-expanded','true');menu.children[field.selectedIndex]?.focus({preventScroll:true})
 }
 menu.ontoggle=e=>{if(e.newState==='closed')trigger.setAttribute('aria-expanded','false')}
 menu.onkeydown=e=>{
  if(['ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault();menu.children[([...menu.children].indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1)+menu.children.length)%menu.children.length].focus()
  }
 }
 const hide=()=>{if(menu.matches(':popover-open'))menu.hidePopover()}
 window.addEventListener('resize',hide)
 ;(field.closest('.scroll')||window).addEventListener('scroll',hide)
}

let resources=[],deviceInfo={},activeItem=null,pasteTarget=null
Object.assign(words,{
 key:['密钥以明文保存在 data/keys，请勿分享此目录。','Keys are stored in plain text in data/keys. Keep this folder private. '],
 saved:['已保存','Saved'],hide:['隐藏密钥','Hide key'],show:['显示密钥','Show key'],getKey:['飞桨 AI Studio 获取 Token ↗','Get AI Studio token ↗'],
 instructions:['System · 模型专属指令','System · Per-model instructions'],instructionHelp:['追加到全局翻译提示词后，仅对当前模型生效。','Appended to the shared prompt for this model only.'],
 offline:['本地 GGUF','Local GGUF'],localOCR:['本地 · 飞桨 PaddleOCR','Local · PaddleOCR'],
 backend:['运行设备','Device'],autoGPU:['自动检测','Automatic'],accel:['本地翻译加速','Translation acceleration'],vision:['文字识别与修复','OCR & restoration'],llm:['翻译模型 · Q4_K_M','Translation models · Q4_K_M'],
 del:['删除','Delete'],eraseAsk:['删除以下组件及其未完成的下载？','Remove these files and partial downloads?'],needs:['需要先安装','Install first'],gpuTip:['自动模式优先使用已安装的 CUDA、Vulkan，最后使用 CPU。','Auto tries installed CUDA, Vulkan, then CPU.'],big:['大模型 · 3 个分片，建议 48 GB 以上可用内存','Large · 3 parts, 48 GB+ free memory recommended'],active:['使用中','Active'],use:['选用','Use'],resume:['续传','Resume'],dl:['确认下载至应用目录？','Download to the app folder?'],doneDelete:['已删除','Removed'],installed:['已安装','Installed'],cut:['剪切','Cut'],copy:['复制','Copy'],pasteText:['粘贴','Paste'],pasteFiles:['粘贴图片或文件','Paste images or files'],all:['全选','Select all'],undo:['撤销','Undo'],redo:['重做','Redo'],copied:['已复制','Copied'],pending:['正在检查本地组件…','Checking local files…'],cpuOnly:['当前使用 CPU','Using CPU'],backendHelp:['仅影响本地翻译，OCR 使用 CPU。','Only for local translation. OCR runs on CPU.'],engineSelect:['更换翻译模型','Change translator']
})
Object.assign(words,{
 baiduOCR:['云端 · 飞桨 AI Studio','Cloud · PaddleOCR AI Studio'],method:['云端模型名','Cloud model ID'],methodHelp:['使用飞桨 AI Studio 的 Access Token。将整页上传至飞桨云端。','Use an AI Studio access token. Sends the whole page to PaddleOCR.'],upload:['飞桨 AI Studio 会收到整张图片。','PaddleOCR AI Studio receives the full page.'],
 detector:['文字检测','Text detection'],reader:['文字识别','Recognition'],manage:['管理模型','Manage models'],ocrparts:['飞桨 PP-OCRv6 · 可混搭','PP-OCRv6 · Mix & match'],balanced:['默认组合','Recommended'],missingOCR:['尚未下载','Not installed']
})
function ocrIds(){return [...new Set(['det','rec'].map(k=>$(k).value==='v5'?'ocr':k+'-'+$(k).value))]}
function manageOCR(){
 options('offlinePanel')
 requestAnimationFrame(()=>document.getElementById('ocrPartsTitle')?.scrollIntoView({block:'start'}))
}
$('manageOCR').onclick=manageOCR
for(const v of [5,6])$('cloud'+v).onclick=()=>{$('method').value='PP-OCRv'+v;$('method').onchange();refresh()}
icons.clip='M9 5H6q-2 0-2 2v12q0 2 2 2h12q2 0 2-2V7q0-2-2-2h-3 M9 3h6v4H9z M8 12h8m-8 4h5'
icons.eye='M2 12Q12 -4 22 12 12 28 2 12Z M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0'
icons.closed='M3 3l18 18 M10 5Q17 3 22 12L19 16 M5 8L2 12Q9 22 16 18'
for(const id of ['key','baidu']){
 const toggle=$('eye'+id)
 toggle.onclick=e=>{
  e.preventDefault()
  const hidden=$(id).type==='text'
  $(id).type=hidden?'password':'text'
  toggle.dataset.icon=hidden?'closed':'eye';toggle.dataset.title=hidden?'show':'hide'
  label(toggle,'',toggle.dataset.icon);toggle.title=t(toggle.dataset.title);toggle.setAttribute('aria-label',toggle.title)
 }
 $(id).oninput=()=>{$(id).dataset.changed='1'}
}
$('getKey').onclick=()=>send('baiduLink')

const localId=()=>localStorage.localId==='custom'?($('ggufFile').value||'custom'):(localStorage.localId||'q35')
function syncTemplate(){
 $('ggufTemplate').value=localStorage['template-'+localId()]||'auto'
}
$('ggufTemplate').onchange=()=>localStorage['template-'+localId()]=$('ggufTemplate').value
$('ggufFile').onchange=()=>{localStorage.customFile=$('ggufFile').value;syncTemplate();loadInstruction();refresh()}
$('ggufFolder').onclick=()=>send('models')
$('scanModels').onclick=()=>send('inventory')
const localName=()=>resources.find(r=>r.id===localId())?.name||'GGUF'
const modelScope=()=>current==='local'?localId():current+':'+(current==='custom'?wireType()+':':'')+$('model').value.trim()
function loadInstruction(){
 $('instruction').value=localStorage['system-'+modelScope()]||'';updateCounters()
 $('scope').textContent=(current==='local'?localName():$('model').value)+' · '+t('instructionHelp')
}
$('instruction').oninput=()=>{localStorage['system-'+modelScope()]=$('instruction').value}
$('model').oninput=()=>{loadInstruction();resetAPI()}
function pickLocal(id){
 localStorage.localId=id;$('localModel').value=id;syncTemplate()
 $('provider').value='local';$('provider').dispatchEvent(new Event('change'));loadInstruction()
}
$('localModel').onchange=()=>pickLocal($('localModel').value)
$('backend').value=localStorage.backend||'auto'
$('backend').onchange=()=>{localStorage.backend=$('backend').value;refresh()}
function installedModel(id){return resources.some(a=>a.id===id&&a.installed)}
function size(bytes){return bytes>=1e9?(bytes/1e9).toFixed(2)+' GB':(bytes/1e6).toFixed(1)+' MB'}
function install(r,action){
 if(busy||!confirm(t(action==='delete'?'eraseAsk':'dl')+'\n\n'+r.name+' · '+size(r.size)+'\n'+r.source))return
 activeItem=r;$('settings').close();downloading=true
 start(t(action==='delete'?'del':'download')+' · '+r.name,'')
 send(action,{id:r.id})
}
Object.assign(words,{
 letterTitle:['漫画嵌字字体','Lettering font'],fontReset:['恢复默认','Reset font'],
 fontDefault:['默认 · 微软雅黑','Default · Microsoft YaHei'],
 fontQuery:['搜索字体名称','Search installed fonts'],noFonts:['没有匹配的字体','No matching fonts'],
 fontHint:['应用于新任务，缺字时自动使用备用字体。','Applies to new jobs. Missing glyphs use fallback fonts.'],
 latinHint:['该字体可能缺少中文，缺字时会使用微软雅黑等备用字体。','This font may lack Chinese glyphs. Missing characters use fallback fonts.'],
 fontMissing:['所选字体已不可用，已回退到微软雅黑。','Selected font unavailable. Using Microsoft YaHei.']
})
const fontName=f=>f?f[$('lang').value]:t('fontDefault')
function previewFont(){
 const f=deviceInfo.fonts?.find(item=>item.id===localStorage.letterFont)
 label($('fontButton'),fontName(f))
 $('fontButton').title=fontName(f)
 $('fontQuery').placeholder=t('fontQuery')
 $('fontQuery').setAttribute('aria-label',t('fontQuery'))
 $('fontReset').disabled=!localStorage.letterFont
 $('fontHint').textContent=t(!f&&deviceInfo.fonts&&localStorage.letterFont?'fontMissing':f&&!f.cjk?'latinHint':'fontHint')
 Object.assign($('fontPreview').style,faceStyle(f))
}
function faceStyle(f){
 return {
  fontFamily:(f?JSON.stringify(f.family)+', ':'')+'"Microsoft YaHei", sans-serif',
  fontWeight:/black|heavy/i.test(f?.style)?900:/bold/i.test(f?.style)?700:/light/i.test(f?.style)?300:400,
  fontStyle:/italic|oblique/i.test(f?.style)?'italic':'normal'
 }
}
function chooseFont(id){
 localStorage.letterFont=id
 if($('fontMenu').matches(':popover-open'))$('fontMenu').hidePopover()
 previewFont();$('fontButton').focus({preventScroll:true})
}
function matchingFonts(query){
 const q=query.trim().toLowerCase()
 const all=(deviceInfo.fonts||[]).filter(f=>(f.zh+' '+f.en+' '+f.family).toLowerCase().includes(q))
 all.sort((a,b)=>Number(b.cjk)-Number(a.cjk)||fontName(a).localeCompare(fontName(b),$('lang').value))
 if(!q)all.unshift(null)
 return all
}
function fontList(){
 const list=$('fontList'),all=matchingFonts($('fontQuery').value)
 list.replaceChildren()
 for(const f of all){
  const id=f?.id||'',active=id===(localStorage.letterFont||'')
  const b=add(list,'button',active?'chosen':'',fontName(f))
  b.setAttribute('role','option');b.setAttribute('aria-selected',active)
  b.onclick=()=>chooseFont(id)
 }
 if(!all.length)add(list,'p','',t('noFonts'))
 list.scrollTop=0
}
$('fontReset').onclick=()=>chooseFont('')
$('fontQuery').oninput=fontList
$('fontButton').onclick=()=>{
 const menu=$('fontMenu'),r=$('fontButton').getBoundingClientRect()
 $('fontQuery').value='';fontList()
 menu.style.width=r.width+'px'
 menu.showPopover()
 menu.style.left=r.left+'px'
 menu.style.top=Math.max(10,Math.min(innerHeight-menu.offsetHeight-10,r.top-menu.offsetHeight-5))+'px'
 $('fontQuery').focus({preventScroll:true})
 $('fontList').querySelector('.chosen')?.scrollIntoView({block:'nearest'})
}
$('fontMenu').onkeydown=e=>{
 if(e.isComposing)return
 const list=$('fontList')
 if(e.key==='Enter'&&e.target===$('fontQuery')){e.preventDefault();list.querySelector('button')?.click()}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  e.preventDefault()
  const next=e.key==='ArrowDown'?(e.target===$('fontQuery')?list.firstElementChild:e.target.nextElementSibling):e.target.previousElementSibling
  if(next)next.focus();else if(e.key==='ArrowUp')$('fontQuery').focus()
 }
}
function inventory(data){
 const repair=$('repairDevice')
 while(repair.options.length>2)repair.remove(2)
 for(const d of data.graphics||[])repair.add(new Option('GPU '+d.id+' · '+d.name,String(d.id)))
 repair.value=Array.from(repair.options).some(o=>o.value===localStorage.repairDevice)?localStorage.repairDevice:'auto'
 deviceInfo=data;resources=data.items
 const sel=$('localModel');sel.replaceChildren()
 for(const r of resources.filter(r=>r.kind==='llm'))sel.add(new Option(r.name,r.id))
 if(!localStorage.localId) localStorage.localId=resources.find(r=>r.kind==='llm'&&r.installed)?.id||'q35'
 const opt=new Option(t('customGGUF'),'custom');opt.dataset.t='customGGUF';sel.add(opt)
 const files=$('ggufFile');files.replaceChildren()
 for(const r of resources.filter(r=>r.kind==='custom'))files.add(new Option(r.name,r.id))
 if(localStorage.customFile){
  if(!resources.some(r=>r.id===localStorage.customFile))files.add(new Option(t('missingFile'),'')) 
  files.value=resources.some(r=>r.id===localStorage.customFile)?localStorage.customFile:''
 }else if(files.value)localStorage.customFile=files.value
 if(!files.options.length)files.add(new Option(t('missingFile'),''))
 sel.value=localStorage.localId;syncTemplate()
 loadInstruction();refresh()
}
Object.assign(words,{
 requiredTitle:['漫画处理必备模型','Required for manga processing'],
 requiredText:['本地 OCR 需要文字检测、文字识别、画面修复各一个。默认安装包已配齐。','For local OCR, install one detector, one recognizer and one restoration model. All three come with the app.'],
 requiredCloud:['已选飞桨云端 OCR，只需本地 Manga-LaMa 修复。切回本地 OCR 时，检测和识别也各需要一个。','Cloud OCR only needs LaMa locally. Local OCR also needs one detector and one recognizer.'],
 otherModels:['v5 Mobile 同时包含检测和识别。翻译模型、CUDA 和 Vulkan 均为选装。','v5 Mobile includes both OCR steps. Translation models, CUDA and Vulkan are optional.'],
 repair:['画面修复','Restoration'],skipLocal:['云端处理','In cloud'],readyPart:['已就绪','Ready'],findPart:['查看下载','Find download'],
 promptHint:['全局提示词和模型专属指令各限 30,000 字。实际可用长度还取决于模型上下文和译文长度。','Each prompt allows 30,000 characters. The model’s context window must also fit the source and translation.']
})
function updateCounters(){
 for(const id of ['system','instruction']){
  const field=$(id),out=$(id+'Count')
  out.textContent=field.value.length.toLocaleString('en-US')+' / 30,000'
  out.classList.toggle('full',field.value.length===field.maxLength)
 }
}
for(const id of ['system','instruction'])$(id).addEventListener('input',updateCounters)
function showRequired(){
 const card=$('required'),cloud=$('ocr').value==='paddle'
 card.replaceChildren()
 add(card,'h3','',t('requiredTitle'))
 add(card,'p','',t(cloud?'requiredCloud':'requiredText'))
 const grid=add(card,'div','parts')
 for(const [kind,title] of [['det','detector'],['rec','reader'],['lama','repair']]){
  const id=kind==='lama'?'lama':$(kind).value==='v5'?'ocr':kind+'-'+$(kind).value
  const skip=cloud&&kind!=='lama',ready=installedModel(id)
  const tile=add(grid,'div','part')
  add(tile,'strong','',t(title))
  add(tile,'small','',skip?'AI Studio':kind==='lama'?'Manga-LaMa':$(kind).selectedOptions[0].textContent)
  if(skip||ready||!resources.length)add(tile,'small','state',skip?t('skipLocal'):ready?'✓ '+t('readyPart'):'…')
  else{
   const b=add(tile,'button','locate')
   label(b,t('findPart')+' ↓')
   b.onclick=()=>{const row=$('asset-'+id);if(row){row.scrollIntoView({block:'center'});row.querySelector('button:not(.source)')?.focus({preventScroll:true})}}
  }
 }
 add(card,'p','',t('otherModels'))
}
function library(){
 showRequired()
 $('maskInfo').textContent=t($('maskMode').value==='basic'?'maskOff':installedModel('ctd')?'maskOn':'maskMissing')
 let box=$('library');box.replaceChildren()
 if(!resources.length){$('devices').textContent=t('pending');return}
 const found=deviceInfo.devices,mode=$('backend').value
 let actual=['cuda','vulkan'].find(k=>(mode==='auto'||mode===k)&&found[k]?.length)
 $('devices').textContent=(actual?actual.toUpperCase()+' · '+found[actual][0][1]:t('cpuOnly'))+' · '+t('gpuTip')+' '+t('backendHelp')
 for(let kind of ['backend','ocrparts','vision','llm']){
  if(kind!=='backend')add(box,'h3','',t(kind)).id=kind==='ocrparts'?'ocrPartsTitle':'title-'+kind
  for(let r of resources.filter(a=>a.kind===kind)){
   let row=add(box,'div','asset'),info=add(row,'div','grow')
   row.id='asset-'+r.id
   add(info,'strong','',(kind==='ocrparts'?t(r.id.startsWith('det')?'detector':'reader')+' · ':'')+r.name)
   let a=add(info,'button','source');label(a,size(r.size)+' · '+r.source+' ↗');a.onclick=()=>send('link',{url:r.link})
   if(r.id==='ctd')add(info,'p','',t('maskAsset'))
   if(r.id==='q4')add(info,'p','',t('big'))
   if(r.id==='cuda'&&deviceInfo.cuda.length)add(info,'p','',deviceInfo.cuda.join(' / '))
   if(r.id==='vulkan')add(info,'p','',(found.vulkan.length?found.vulkan.map(v=>v[1]):deviceInfo.vulkan||[]).join(' / '))
   if(r.installed&&kind==='llm'){
    const active=current==='local'&&r.id===localId()
    let b=add(row,'button','');label(b,t(active?'active':'use'));b.disabled=active||busy;b.onclick=()=>pickLocal(r.id)
   }else if(r.installed)add(row,'small','badge',t('installed'))
   if(!r.installed){
    let b=add(row,'button','');label(b,t(r.partial?'resume':'download'));b.disabled=busy;b.onclick=()=>install(r,'download')
   }
   if(r.installed||r.partial){
    let b=add(row,'button','del');label(b,t('del'));b.disabled=busy;b.onclick=()=>install(r,'delete')
   }
  }
 }
}
function editField(el){return el?.matches('textarea,input[type=text],input[type=password],input[type=url],input:not([type])')&&!el.disabled}
function canAddFiles(){return !busy&&!$('settings').open&&!$('guide')?.open&&!$('main').inert}
function pasteFiles(){if(canAddFiles())send('paste')}
document.addEventListener('paste',e=>{
 if(!editField(e.target)||e.target===$('note')&&(e.clipboardData.files.length||!e.clipboardData.getData('text/plain'))){e.preventDefault();pasteFiles()}
})
document.addEventListener('keydown',e=>{
 if(e.ctrlKey&&e.key.toLowerCase()==='v'&&!editField(e.target)){e.preventDefault();pasteFiles()}
})
document.addEventListener('contextmenu',e=>{
 e.preventDefault()
 const field=e.target,menu=$('context')
 if(menu.matches(':popover-open'))menu.hidePopover()
 ;(field.closest('dialog')||document.body).append(menu)
 menu.replaceChildren()
 const entry=(key,shortcut,fn)=>{
  let b=add(menu,'button','');label(b,t(key));add(b,'small','',shortcut)
  b.onmousedown=ev=>ev.preventDefault()
  b.onclick=()=>{menu.hidePopover();fn()}
 }
 if(editField(field)){
  field.focus()
  const run=op=>{field.focus();document.execCommand(op)}
  entry('undo','Ctrl+Z',()=>run('undo'));entry('redo','Ctrl+Y',()=>run('redo'))
  const selectedText=field.value.slice(field.selectionStart,field.selectionEnd)
  if(selectedText){
   entry('cut','Ctrl+X',()=>{send('copyText',{value:selectedText});run('delete')})
   entry('copy','Ctrl+C',()=>send('copyText',{value:selectedText}))
  }
  entry('pasteText','Ctrl+V',()=>{pasteTarget=field;send('pasteText')})
  entry('all','Ctrl+A',()=>field.select())
 }else if(window.getSelection().toString()){
  const value=window.getSelection().toString();entry('copy','Ctrl+C',()=>send('copyText',{value}))
 }
 if(canAddFiles()){
  entry('pasteFiles',field===$('note')?'':'Ctrl+V',pasteFiles)
  entry('image','',()=>send('pick'));entry('folder','',()=>send('folder'))
 }
 if(!menu.children.length)return
 menu.showPopover()
 menu.style.left=Math.max(8,Math.min(e.clientX,innerWidth-menu.offsetWidth-8))+'px'
 menu.style.top=Math.max(8,Math.min(e.clientY,innerHeight-menu.offsetHeight-8))+'px'
})

if(localStorage.ocr==='baidu')localStorage.ocr='local'
Object.assign(words,{
 help:['功能提示','Help'],studio:['专业模式','Studio'],editPage:['编辑结果','Edit result'],retain:['保留可编辑工程','Keep editable projects'],
 retainHint:['额外将原图、底图和文字存入 data/projects。可从结果进入专业模式改字，分享时只发 PNG。','Saves original, clean page and text in data/projects. Open results in Studio. Share only the PNG.'],
 projectFailed:['部分工程保存失败，仍可编辑平面图','Some projects could not be saved. PNG editing is available.'],
 handwriting:['手写漫画增强','Handwriting enhancement'],
 boost:['正在多尺度识别','Reading at multiple scales'],
 boostLocal:['放大小字并复读竖排，耗时更长。可在目标语言中选「仅看蒙版」检查红色区域。','Rechecks small and vertical text at extra cost in time. Choose Mask preview in the language menu to inspect coverage.'],
 boostCloud:['每页只请求一次云端 OCR，再用下方的本地模型复读。可能出现误识别，请先试「仅看蒙版」。','One cloud OCR call per page, plus local passes using the models below. Check Mask preview for false positives.'],
 maskPreview:['仅看蒙版','Mask preview'],
 maskNote:['红色标出预计擦除的笔画。跳过翻译和修复。','Red marks potential erasures. Translation and repair are skipped.']
})
const fields=['lang','theme','provider','ocr','target','det','rec','repairDevice','maskMode']
icons.help='M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12.4 12 14M12 17h.01'
icons.studio='M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1M15 3v18M15 10h6M6 15l5-6 1 1-5 6H6Z'
$('keepProject').checked=localStorage.keepProject==='true'
$('keepProject').onchange=()=>localStorage.keepProject=$('keepProject').checked
$('handwriting').checked=localStorage.handwriting==='true'
$('handwriting').onchange=()=>{localStorage.handwriting=$('handwriting').checked;refresh()}
$('monet').checked=localStorage.monet!=='false'
for(const id of fields)if(localStorage[id])$(id).value=localStorage[id]
loadProfile();vault(true)
const media=matchMedia('(prefers-color-scheme:dark)')
function style(){
 document.documentElement.classList.toggle('dark',$('theme').value==='dark'||($('theme').value==='auto'&&media.matches))
 document.documentElement.style.setProperty('--h',wall&&$('monet').checked?localStorage.hue||258:258)
 $('wallpaper').style.backgroundImage=wall?'url('+wall+')':'none'
}
media.onchange=style
Object.assign(words,{
 ark:['火山引擎 · 方舟','Volcengine Ark'],bailian:['阿里云百炼','Alibaba Cloud Model Studio'],step:['阶跃星辰','StepFun'],
 customGGUF:['自定义 GGUF','Custom GGUF'],ggufFile:['模型文件','Model file'],template:['对话模板','Chat template'],native:['模型内置','Embedded template'],
 rescan:['刷新列表','Refresh list'],missingFile:['请选择有效的 GGUF','Select a valid GGUF'],
 ggufHelp:['将可信的对话模型 .gguf 放进 models 文件夹，点「刷新列表」。分片需放齐。自动识别失败时可手动选择模板。','Place trusted chat GGUF files and all shards in models, then refresh. Choose a template manually if needed.'],
 arkTip:['填写已开通的模型 ID 或接入点 ID（ep-…），使用火山方舟 API Key。','Use an enabled model ID or endpoint ID (ep-…) and an Ark API key.'],
 aliTip:['默认使用北京地域。若控制台要求工作空间地址，请替换完整请求地址。','Defaults to Beijing. Replace the URL with your workspace endpoint if required.'],
 maskTitle:['文字蒙版','Text mask'],maskAuto:['自动 · 漫画分割 + 笔画细化','Auto · Comic segmentation + stroke refinement'],
 maskBasic:['轻量 · 仅分析笔画','Light · Stroke analysis only'],maskOn:['CTD 已启用。只清除待翻译区域的文字，保护气泡轮廓。','CTD enabled. Masks are confined to translated areas to preserve outlines.'],
 maskOff:['使用自适应笔画分析，无需分割模型。','Using adaptive strokes without a segmentation model.'],
 maskMissing:['可选装下方的 CTD 增强蒙版。当前使用轻量模式。','Install CTD below for enhanced masks. Using light mode.'],
 maskFailed:['CTD 不可用，本批已切换为轻量蒙版。','CTD unavailable. Using light masks for this batch.'],
 maskAsset:['可选 · 漫画文字分割','Optional · Comic text segmentation'],
 retryLocal:['正在分段重试','Retrying in smaller groups'],
 repairTitle:['Manga-LaMa · 画面修复','Manga-LaMa · Restoration'],
 repairAuto:['自动选择显卡 · DirectML','Automatic GPU · DirectML'],
 repairHint:['优先使用独立显存最大的显卡。显卡不可用时切回 CPU，无需另下模型。','Prefers the GPU with the most dedicated memory. Falls back to CPU. Uses the same model.'],
 repairCPU:['用 CPU 修复，给翻译模型留出显存。','Use CPU to leave GPU memory for translation.'],
 fallbackCPU:['显卡不可用，已切回 CPU','GPU unavailable, using CPU'],
 updates:['更新','Updates'],githubRepo:['GitHub 公开仓库','Public GitHub repository'],
 updateHelp:['可填写仓库地址或 owner/repo。仅检查正式版，更新包由你选择下载。','Enter a repository URL or owner/repo. Only stable releases are checked. Downloads are manual.'],
 onLaunch:['启动时检查更新','Check on startup'],checkNow:['检查更新','Check now'],releasePage:['查看发布页 ↗','View release ↗'],
 noRepo:['尚未配置仓库，不会联网检查。','No repository configured. No requests will be sent.'],
 invalidRepo:['请输入 owner/repo 或完整的 GitHub 仓库地址。','Enter owner/repo or a GitHub repository URL.'],
 checkBusy:['正在检查 GitHub…','Checking GitHub…'],noRelease:['仓库不可访问，或尚未发布正式版。','Repository unavailable or no stable release yet.'],
 limited:['GitHub 限制了请求，请稍后再试。','GitHub request limit reached. Try later.'],
 badVersion:['无法识别版本号，请使用 v1.2.3 格式的标签。','Expected a release tag like v1.2.3.'],
 newVersion:['发现新版本','Update available'],upToDate:['已是最新正式版','Up to date'],
 localAhead:['本机版本较新，无需更新','Local build is newer. No update needed.'],
 localVersion:['本机版本','Installed'],stableVersion:['GitHub 正式版','GitHub release'],
 netError:['无法检查更新，请检查网络后重试。','Update check failed. Check your connection and retry.']
})
let releaseResult={},checking=false
function updateView(){
 const blank=!$('repo').value.trim()
 $('checkUpdate').disabled=blank||checking
 $('autoCheck').disabled=blank||checking
 $('repo').disabled=checking
 $('showRelease').hidden=!releaseResult.link
 const status=checking?'checkBusy':blank?'noRepo':releaseResult.status
 const info=$('updateStatus')
 info.textContent=status?t(status):''
 if(releaseResult.latest){
  const format=value=>'v'+String(value).replace(/^v/i,'')
  const local=format(releaseResult.current||$('version').textContent)
  info.append(document.createElement('br'),t('localVersion')+' '+local+'  ·  '+t('stableVersion')+' '+format(releaseResult.latest))
 }
}
function checkRelease(){
 if(checking||!$('repo').value.trim())return
 checking=true;releaseResult={};updateView();send('update',{repo:$('repo').value.trim()})
}
$('repo').oninput=()=>{localStorage.repo=$('repo').value;releaseResult={};updateView()}
$('autoCheck').onchange=()=>localStorage.autoCheck=$('autoCheck').checked
$('checkUpdate').onclick=checkRelease
$('showRelease').onclick=()=>send('release',{url:releaseResult.link})
function refresh(){
 updateView()
 const gpu=(deviceInfo.graphics||[]).find(d=>$('repairDevice').value==='auto'||String(d.id)===$('repairDevice').value)
 $('repairHelp').textContent=$('repairDevice').value==='cpu'?t('repairCPU'):gpu?(($('repairDevice').value==='auto'?gpu.name+' · ':'DirectML · ')+t('repairHint')):deviceInfo.graphics?t('fallbackCPU'):t('pending')
 updateCounters();style()
 document.documentElement.lang=$('lang').value
 document.querySelectorAll('[data-t]').forEach(n=>{if(n.tagName==='BUTTON')label(n,t(n.dataset.t),n.dataset.icon);else n.textContent=t(n.dataset.t)})
 document.querySelectorAll('[data-title]').forEach(n=>{label(n,'',n.dataset.icon);n.title=t(n.dataset.title);n.setAttribute('aria-label',n.title)})
 $('note').placeholder=t('placeholder')
 let local=$('provider').value==='local',bd=$('ocr').value==='paddle'
 const preview=$('target').value==='mask'
 $('deep').hidden=local;$('bd').hidden=!bd;$('ocrParts').hidden=bd&&!$('handwriting').checked
 $('boostHelp').textContent=t(bd?'boostCloud':'boostLocal')
 $('note').readOnly=preview
 if(preview)$('note').placeholder=t('maskNote')
 for(const v of [5,6])$('cloud'+v).classList.toggle('chosen',$('method').value==='PP-OCRv'+v)
 const parts=ocrIds().map(id=>resources.find(a=>a.id===id)).filter(Boolean)
 $('ocrInfo').textContent=!parts.length?t('pending'):size(parts.reduce((a,b)=>a+b.size,0))+' · '+(parts.some(p=>!p.installed)?t('missingOCR'):parts.every(p=>p.id.endsWith('small'))?t('balanced'):t('installed'))
 $('privacy').textContent=t('key')+(preview?t('maskNote'):local?(bd?'':t('private')):t('cloud'))+(bd?t('upload'):'')
 $('localRow').hidden=!local;$('customBox').hidden=!local||localStorage.localId!=='custom';library()
 $('scope').textContent=(local?localName():$('model').value)+' · '+t('instructionHelp')
 label($('engine'),preview?$('ocr').selectedOptions[0].textContent:local?localName():$('provider').selectedOptions[0].textContent,'spark')
 apiView()
 $('tip').textContent=t(current==='gemini'?'gemTip':current==='ark'?'arkTip':current==='bailian'?'aliTip':'switch')
 $('inspect').hidden=!selected
 if(selected&&selected.count>1)$('filename').textContent=t('queue')+' · '+selected.names.slice(0,3).join(' / ')+(selected.count>3?' …':'')
 showStored()
 if(selected)$('filecount').textContent=(selected.count===1&&$('lang').value==='en'?'1 image':selected.count+t('n'))+' · '+t('moreHint')
 label($('go'),'',busy?'stop':'arrow');$('go').title=t(busy?'stop':'send')
 $('go').setAttribute('aria-label',$('go').title)
 for(let id of ['pick','folder','fresh','remove','target','note','professional'])$(id).disabled=busy
 $('go').disabled=scans>0&&!busy
 previewFont();menus.forEach(sync=>sync())
}
for(const id of [...fields,'monet'])$(id).onchange=()=>{if(id==='provider'){storeProfile();loadProfile()}
 if(['ocr','det','rec'].includes(id))requestAnimationFrame(()=>$($('ocr').value==='paddle'?'bd':'ocrParts').scrollIntoView({block:'nearest',behavior:'smooth'}))
 if(id!=='target'||$('target').value!=='mask')localStorage[id]=id==='monet'?$(id).checked:$(id).value;refresh()}
function background(src){
 wall=src
 try{localStorage.wall=src}catch{toast('Wallpaper exceeds local storage limit')}
 if(!src){style();return}
 let im=new Image()
 im.onload=()=>{
  let c=document.createElement('canvas');c.width=c.height=60;let a=c.getContext('2d');a.drawImage(im,0,0,60,60)
  let pixels=a.getImageData(0,0,60,60).data,scores=Array(36).fill(0)
  for(let i=0;i<pixels.length;i+=4){let [r,g,b]=pixels.slice(i,i+3),m=Math.max(r,g,b),d=m-Math.min(r,g,b);if(d<17||m<42)continue
   let h=m===r?(g-b)/d:m===g?(b-r)/d+2:(r-g)/d+4
   scores[Math.round((h+6)*6)%36]+=Math.sqrt(d)
  }
  localStorage.hue=Math.max(...scores)?scores.indexOf(Math.max(...scores))*10:258;style()
 }
 im.src=src
}
wall=localStorage.wall||''
$('reset').onclick=()=>background('')
$('options').onclick=$('engine').onclick=()=>options()
$('save').onclick=$('close').onclick=saveSettings
for(let id of ['pick','folder','models','wall'])$(id).onclick=()=>send(id)
$('outputs').onclick=()=>send('open',{path:'output'})
let studioLoading=false
function openStudio(path=''){
 if(busy||studioLoading)return
 if(window.studio)return window.studio.open(path)
 studioLoading=true
 const css=add(document.head,'link'),script=add(document.head,'script')
 css.rel='stylesheet';css.href='studio.css'
 script.onload=()=>{studioLoading=false;window.studio.open(path)}
 script.onerror=()=>{studioLoading=false;toast(t('fail'))}
 script.src='studio.js'
}
$('professional').onclick=()=>openStudio()
function translationOptions(){
 return {engine:$('provider').value,...apiOptions(),ggufTemplate:$('ggufTemplate').value,localId:localId(),backend:$('backend').value,instruction:$('instruction').value,endpoint:endpoint(),system:$('system').value,model:$('model').value}
}
function pageOptions(target,note,handwriting,letterFont){
 return {...translationOptions(),target,note,handwriting,letterFont,maskMode:$('maskMode').value,
  repairDevice:$('repairDevice').value,det:$('det').value,rec:$('rec').value,
  ocr:$('ocr').value,method:$('method').value.trim()||'PP-OCRv6'}
}
function missingResource(preview,ocr,handwriting,engine){
 return [...(preview?[]:['lama']),...(ocr==='local'||handwriting?ocrIds():[]),...(!preview&&engine==='local'?[localId()]:[])].find(id=>!installedModel(id))
}
function missingProvider(preview,ocr,engine){
 return !preview&&engine!=='local'&&(!hasKey&&!loopback()||!previewRoute()||!$('model').value.trim())||ocr==='paddle'&&!hasB
}
function clear(sync=true){if(sync)send('clear');selected=null;$('attachment').hidden=true;$('thumb').removeAttribute('src');refresh()}
$('remove').onclick=()=>clear()
$('fresh').onclick=()=>{clear();$('main').classList.remove('active');$('chat').replaceChildren();$('note').value='';$('chat').scrollTop=0}
function bottom(){requestAnimationFrame(()=>$('chat').scrollTo({top:$('chat').scrollHeight,behavior:'smooth'}))}
function add(parent,tag,cls,txt){let a=document.createElement(tag);a.className=cls;a.textContent=txt||'';parent.append(a);return a}
function start(request,src){
 busy=true;refresh();$('main').classList.add('active')
 add($('chat'),'div','request',request)
 const box=add($('chat'),'div','response'),state=add(box,'div','status')
 label(state,t('init'),'spark')
 let art=add(box,'div','art wait'),img=add(art,'img')
 img.onload=bottom;if(src)img.src=src;else art.hidden=true
 const veil=add(art,'div','veil')
 for(let i=0;i<20;i++){
  let star=add(veil,'i','');star.style.cssText='left:'+((i*37+5)%94)+'%;top:'+((i*53+14)%95)+'%;animation-delay:-'+(i*.43)+'s;--size:'+(i%4+2)+'px'
 }
 box.append(state)
 let bar=add(add(box,'div','progress'),'div');bar.style.width='2%'
 job={box,state,art,img,bar};bottom()
}
function finish(txt){
 busy=false;downloading=false
 if(job){label(job.state,txt,'spark');job.bar.parentNode.hidden=true;job.art.classList.remove('wait')}
 refresh();bottom()
}
$('go').onclick=()=>{
 if(busy){send('stop');return}
 if(!selected){toast(t('noFile'));return}
 let {src,name,count,folder}=selected,engine=$('provider').value,ocr=$('ocr').value
 const preview=$('target').value==='mask',handwriting=$('handwriting').checked
 if(!preview&&engine==='local'&&localId()==='custom'){options('api',t('missingFile'));return}
 const missing=missingResource(preview,ocr,handwriting,engine)
 if(missing){if(ocrIds().includes(missing)||missing==='lama')manageOCR();else options('offlinePanel');$('devices').textContent=t('needs')+' · '+(resources.find(a=>a.id===missing)?.name||missing);return}
 if(missingProvider(preview,ocr,engine)){options('api',t('missing'));return}
 if(preview){
  start(name+' · '+count+' · '+t('maskPreview'),src);clear(false)
  send('run',{keepProject:$('keepProject').checked,engine:'local',ocr,method:$('method').value.trim()||'PP-OCRv6',handwriting,det:$('det').value,rec:$('rec').value,maskMode:$('maskMode').value,target:'mask'})
  return
 }
 let note=$('note').value.trim(),target=$('target').value
 let request=name+' · '+(folder||count>1?count+t('n')+' · ':'')+$('target').selectedOptions[0].textContent+(note?' · '+note:'')
 start(request,src);clear(false);$('note').value=''
 send('run',{...pageOptions(target,note,handwriting,localStorage.letterFont||''),keepProject:$('keepProject').checked})
}
$('note').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('go').click()}}
window.ondragover=e=>{e.preventDefault();if(canAddFiles())document.body.classList.add('drag')}
window.ondragleave=e=>{if(!e.relatedTarget)document.body.classList.remove('drag')}
window.ondrop=e=>{e.preventDefault();document.body.classList.remove('drag');if(canAddFiles()&&e.dataTransfer.files.length){const files=Array.from(e.dataTransfer.files);for(let i=0;i<files.length;i+=30)bridge.postMessageWithAdditionalObjects({action:'drop'},files.slice(i,i+30))}}
bridge.addEventListener('message',({data:d})=>{
 if(window.studio?.receive(d))return
 switch(d.kind){
 case 'diagnostic':handleDiagnostic(d);break
 case 'update':
  checking=false;releaseResult=d;updateView()
  if(d.status==='newVersion'&&!$('settings').open)toast(t('newVersion')+' · '+d.latest)
  break
 case 'ready':
  $('version').textContent='v'+d.release.version
  $('repo').value=localStorage.repo??d.release.repository
  $('autoCheck').checked=localStorage.autoCheck==='true'
  if($('autoCheck').checked)checkRelease()
  defaultPrompt=d.prompt;$('system').value=localStorage.customPrompt||d.prompt;refresh();break
 case 'inventory':inventory(d);break
 case 'pasteText':
  if(pasteTarget&&d.value){pasteTarget.focus();document.execCommand('insertText',false,d.value)}
  else if(pasteTarget===$('note'))pasteFiles()
  pasteTarget=null;break
 case 'vault':{
  const b=d.id==='paddle'
  if(!b&&(d.id!==current||d.endpoint!==endpoint()))break
  if(b)hasB=d.exists;else hasKey=d.exists
  const field=$(b?'baidu':'key')
  if(!field.dataset.changed&&field.value!==(d.value||''))field.value=d.value||''
  showStored();break
 }
 case 'empty':toast(t('empty'));break
 case 'scan':scans=Math.max(0,scans+(d.pending?1:-1));$('go').disabled=scans>0&&!busy;break
 case 'wall':if(d.src)background(d.src);break
 case 'picked':
  if(!d.count){clear(false);$('queue').close();return}
  selected=d;$('attachment').hidden=false;$('thumb').hidden=!d.src;if(d.src)$('thumb').src=d.src
  $('filename').textContent=d.name;refresh();if($('queue').open)showQueue();else bottom();break
 case 'stage':job.page=(d.index+1)+'/'+d.total;label(job.state,(t(d.step==='translate'?'trans':d.step))+' · '+job.page+'   '+d.file,'spark');job.bar.style.width=d.progress*100+'%';break
 case 'count':job.bar.style.width=d.progress*100+'%';label(job.state,d.current+'/'+d.total,'spark');break
 case 'fontFallback':toast(t('fontMissing'));break
 case 'maskFallback':toast(t('maskFailed'));break
 case 'localRetry':label(job.state,t('retryLocal')+' · '+job.page,'spark');break
 case 'repairing':
  label(job.state,t('erase')+' · '+(d.fallback?t('fallbackCPU'):d.name)+' · '+d.current+'/'+d.total,'spark');break
 case 'using':label(job.state,t('trans')+' · '+d.name+' · '+job.page,'spark');break
 case 'download':job.bar.style.width=d.percent+'%';label(job.state,activeItem.name+' · '+d.percent+'%','download');break
 case 'installed':inventory(d);finish(t(installedModel(activeItem.id)?'installed':'doneDelete')+' · '+activeItem.name);break
 case 'done':
  finish(t('ready')+' · '+d.success+'/'+d.total+(d.error?' · '+t('fail')+' '+(d.total-d.success):''))
  if(d.src){job.img.src=d.src;job.art.hidden=false;job.img.decode().catch(()=>{}).then(((a)=>()=>a.classList.add('reveal'))(job.art));job.art.onclick=()=>send('open',{path:d.image})}else job.art.hidden=true
  if(d.error)add(job.box,'p','',d.error)
  if(d.projectErrors)add(job.box,'p','',t('projectFailed'))
  if(d.success){const edit=add(job.box,'button','');label(edit,t('editPage'),'studio');edit.onclick=()=>openStudio(d.image||d.folder)}
  let btn=add(job.box,'button','');label(btn,t('open'),'folder');btn.onclick=()=>send('open',{path:d.folder});add(job.box,'p','',d.folder);bottom();break
 case 'cancel':send('inventory');finish(t('cancel'));break
 case 'error':if(downloading)send('inventory');if(busy)finish(t('fail')+' · '+d.message);else toast(d.message)
 }
})
refresh();send('init')
