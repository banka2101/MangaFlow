// Studio loads only when opened. Pixels, editable text and guides are separate.
window.studio=(()=>{
 const root=add(document.body,'div')
 root.id='studio';root.hidden=true
 const q=id=>root.querySelector('#s-'+id)
 const tr=(zh,en)=>$('lang').value==='en'?en:zh
 const paths={
  lasso:'M7 16C-1 12 3 4 13 4s12 12 0 13M8 18c0 4 8 5 10 2M11 16a2.6 2.6 0 1 0-5.2 0 2.6 2.6 0 1 0 5.2 0',
  move:'M5 3l14 10-7 1-3 7z',box:'M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4M9 9h6m-3 0v7',
  wand:'M3 18L15 6l3 3L6 21zM12 9l3 3M6 3v6M3 6h6m10 7v6m-3-3h6',
  brush:'M9 13L19 3q4-1 2 3L12 16M9 13q-5 0-5 5l-2 3q10 1 10-5z',
  rubber:'M4 17l-1-2L14 3l7 7-10 11H8zM7 11l7 7M11 21h10',
  undo:'M9 5l-6 6 6 6M3 11h11q7 0 7 8',redo:'M15 5l6 6-6 6m6-6H10q-7 0-7 8',
  back:'M10 5l-7 7 7 7M3 12h18',...icons
 }
 const tools=[
  ['move','选择','Select','拖动文字框，拖右下角缩放。','Move a text box or resize its bottom corner.'],
  ['box','文字框','Text','框选漏字，在右侧识别或直接输入译文。','Draw a box to read or add lettering.'],
  ['wand','魔法棒','Wand','沿字的外缘拖框选笔画，再点「消除并修复」。','Drag around the letters, then apply repair.'],
  ['lasso','套索','Lasso','按住沿边缘描一圈，松开闭合。可选只提取笔画或整块填充。','Trace the outline and release to close. Select strokes or fill the whole shape.'],
  ['brush','画笔','Brush','涂出想消除的区域。','Paint an area to remove.'],
  ['rubber','橡皮','Eraser','从蒙版中擦去误选区域。','Subtract from the red mask.']
 ]
 let source,base,mask,layers,active,mode,view,zoom,drag,pending,dirty,undo,redo,folder,typing,hasMask
 let pageFont,fontScope,warning
 const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
 const context=c=>c.getContext('2d')
 const width=()=>source.width,height=()=>source.height
 const selectedLayer=()=>layers[active]
 const bounded=(n,min,max)=>Math.min(max,Math.max(min,n))
 function status(s){q('status').textContent=s}
 function button(parent,id,caption,fn,icon){
  const b=add(parent,'button','',caption);b.id='s-'+id;b.onclick=fn
  if(icon)b.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[icon]+'"/></svg>')
  return b
 }
 function field(parent,id,title,type,min,max,value){
  const label=add(parent,'label','',title)
  const input=add(label,type==='textarea'?'textarea':'input')
  input.id='s-'+id
  if(type==='textarea'){input.rows=2;input.maxLength=4096}
  else{input.type=type;input.min=min;input.max=max;input.value=value}
  return input
 }
 function makeUI(){
  root.replaceChildren()
  const top=add(root,'div','st-top')
  button(top,'close',tr('返回','Back'),close,'back')
  add(top,'b','',tr('专业模式','Studio'))
  add(top,'span','grow').id='s-name'
  const help=button(top,'help',t('help'),()=>openGuide('studio'),'help')
  help.setAttribute('aria-haspopup','dialog');help.setAttribute('aria-keyshortcuts','F1')
  button(top,'open',tr('打开','Open'),()=>load(''),'folder')
  button(top,'prepare',tr('一键预处理','Auto-translate'),prepare,'spark').title=tr('从原图识别、翻译、生成蒙版、修复并嵌字','Read, translate, mask, repair and letter the original page')
  button(top,'save',tr('保存工程','Save project'),save)
  button(top,'export',tr('导出 PNG','Export PNG'),exportPage,'download').className='primary'
  const rail=add(root,'div','st-rail')
  for(const [id,zh,en] of tools)button(rail,id,tr(zh,en),()=>setMode(id),id)
  const center=add(root,'div','st-center'),bar=add(center,'div','st-bar')
  button(bar,'undo','',()=>history(-1),'undo').title=tr('撤销','Undo')+' · Ctrl+Z'
  button(bar,'redo','',()=>history(1),'redo').title=tr('重做','Redo')+' · Ctrl+Y'
  for(const [id,zh,en] of [['source','原图','Original'],['edit','编辑','Edit'],['preview','成图','Proof']])
   button(bar,id,tr(zh,en),()=>{view=id;paint()})
  button(bar,'minus','−',()=>scale(zoom/1.25))
  button(bar,'fit','100%',()=>scale()).title=tr('适应窗口','Fit')
  button(bar,'plus','+',()=>scale(zoom*1.25))
  const scroll=add(center,'div','st-scroll');scroll.id='s-scroll'
  const stage=add(scroll,'canvas');stage.id='s-page'
  stage.tabIndex=0
  stage.onpointerdown=down;stage.onpointermove=move;stage.onpointerup=up;stage.onpointercancel=cancelDrag
  scroll.onwheel=e=>{if(e.ctrlKey&&source){e.preventDefault();scale(zoom*(e.deltaY>0?.86:1.16))}}
  const side=add(root,'div','st-side')
  const setup=add(side,'div','st-card st-setup')
  const settings=add(setup,'div','st-line')
  const target=add(settings,'select');target.id='s-target';target.ariaLabel=tr('目标语言','Target language')
  for(const op of $('target').options)if(op.value!=='mask')target.add(new Option(op.textContent,op.value))
  button(settings,'font',tr('字体','Font'),chooseFace)
  const options=add(setup,'details')
  add(add(options,'summary'),'span','',tr('预处理选项','Page settings')+' · '+providerName())
  add(options,'small','',$('ocr').selectedOptions[0].textContent+'  /  '+providerName())
  field(options,'boost',t('handwriting'),'checkbox').checked=$('handwriting').checked
  field(options,'note',tr('本页翻译要求','Page instructions'),'textarea').maxLength=500
  makeFonts()
  const maskPanel=add(side,'div','st-card')
  add(maskPanel,'b','',tr('蒙版与修复','Mask & repair'))
  const shapes=add(maskPanel,'div','st-line st-switch');shapes.id='s-shapes'
  button(shapes,'rectangle',tr('矩形','Rectangle'),()=>setMode('wand'))
  button(shapes,'free',tr('自由勾边','Freehand'),()=>setMode('lasso'))
  field(maskPanel,'solid',tr('填满套索内部','Fill lasso interior'),'checkbox')
  field(maskPanel,'radius',tr('笔刷直径','Diameter'),'range',1,90,12).oninput=updateValues
  field(maskPanel,'tolerance',tr('魔棒灵敏度','Sensitivity'),'range',1,100,78).oninput=updateValues
  add(maskPanel,'small').id='s-values'
  const repairRow=add(maskPanel,'div','st-line')
  button(repairRow,'clear',tr('清空','Clear'),clearMask)
  button(repairRow,'repair',tr('消除并修复','Repair'),repair,'spark').className='primary'
  field(maskPanel,'fast',tr('快速填补 · 不用模型','Fast fill · no model'),'checkbox')
  button(maskPanel,'maskPNG',tr('另存红色蒙版预览','Export red overlay'),()=>{
   const out=canvas(width(),height()),ctx=context(out)
   ctx.drawImage(base,0,0);ctx.drawImage(mask,0,0)
   request('export',{png:out.toDataURL()})
  })
  const card=add(side,'div','st-card')
  const title=add(card,'div','st-line')
  add(title,'b','grow',tr('文字图层','Text layers'))
  button(title,'remove',tr('删除','Delete'),remove)
  add(card,'div','st-list').id='s-layers'
  add(card,'small').id='s-info'
  const row=add(card,'div','st-line')
  button(row,'ocr',tr('局部识别','Read box'),ocr)
  button(row,'mark',tr('选中笔画','Mask strokes'),()=>wand(selectedLayer().box))
  button(card,'candidate','',()=>{
   record();selectedLayer().text=q('candidate').dataset.value;sync()
   status(tr('已采用识别候选，可继续校对','Candidate applied. Check the source.'))
  }).hidden=true
  field(card,'text',tr('原文','Original text'),'textarea')
  const trans=add(card,'div','st-line')
  button(trans,'layerFont',tr('文字字体','Font'),chooseFace)
  button(trans,'translate',tr('翻译此框','Translate'),translate)
  add(card,'small','',tr('使用当前翻译接口，云端将收到此框原文和提示词。','Uses your provider. Cloud receives this text and prompts.'))
  field(card,'translation',tr('译文 / 嵌字','Lettering'),'textarea')
  field(card,'vertical',tr('竖排','Vertical'),'checkbox')
  field(card,'size',tr('字号 · 0 自动','Size · 0 auto'),'number',0,512,0)
  field(card,'white',tr('白字黑边','White on black'),'checkbox')
  for(const key of ['text','translation','vertical','white','size']){
   const el=q(key)
   el.oninput=()=>{
    if(!selectedLayer())return
    if(typing!==key)record()
    typing=key
    const l=selectedLayer()
    l[key]=el.type==='checkbox'?el.checked:key==='size'?bounded(Math.round(+el.value),0,512):el.value
    if(key!=='text')delete l.sprite
    view='edit';paint();list()
   }
   el.onblur=()=>{typing=null}
  }
  const bottom=add(root,'div','st-bottom')
  add(bottom,'progress').id='s-progress';q('progress').hidden=true
  add(bottom,'span','grow').id='s-status';q('status').role='status'
  button(bottom,'stop',t('stop'),()=>send('stop'),'stop').hidden=true
  button(bottom,'folder',tr('打开保存位置','Show folder'),()=>send('open',{path:folder}),'folder').hidden=true
  const welcome=add(root,'div','st-welcome');welcome.id='s-welcome'
  add(welcome,'h2','',tr('校对与嵌字','Proof & letter'))
  add(welcome,'p','',tr('打开原图、已翻译的图片或 .mflow 工程。','Open an original, translated image or .mflow project.'))
  button(welcome,'start',tr('打开图片或工程','Open page or project'),()=>load(''),'folder').className='primary'
  const retain=field(welcome,'retain',t('retain'),'checkbox')
  retain.checked=$('keepProject').checked
  retain.onchange=()=>{$('keepProject').checked=retain.checked;$('keepProject').onchange()}
  add(welcome,'small','',t('retainHint'))
  updateValues()
 }
 function providerName(){
  return $('provider').value==='local'?localName():$('provider').selectedOptions[0].textContent
 }
 const face=id=>deviceInfo.fonts?.find(f=>f.id===id)
 function makeFonts(){
  const menu=add(root,'div','st-card');menu.id='s-fonts';menu.popover='auto'
  const scope=add(menu,'div','st-line st-switch')
  button(scope,'one',tr('当前文字框','Selection'),()=>showFonts('one'))
  button(scope,'all',tr('整页与新文字','Page & new text'),()=>showFonts('all'))
  const search=add(menu,'input');search.type='search';search.placeholder=t('fontQuery');search.id='s-search'
  search.oninput=()=>showFonts(fontScope)
  search.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter')q('faces').querySelector('button')?.click()}
  add(menu,'div','st-list').id='s-faces'
  add(menu,'small').id='s-sample'
 }
 function chooseFace(e){
  const pop=q('fonts'),r=e.currentTarget.getBoundingClientRect()
  q('search').value='';q('one').disabled=!selectedLayer()
  showFonts(e.currentTarget===q('layerFont')&&selectedLayer()?'one':'all')
  pop.showPopover()
  pop.style.left=bounded(r.right-pop.offsetWidth,10,innerWidth-pop.offsetWidth-10)+'px'
  pop.style.top=bounded(r.bottom+6,10,innerHeight-pop.offsetHeight-10)+'px'
  q('search').focus()
  q('faces').querySelector('.on')?.scrollIntoView({block:'nearest'})
 }
 function showFonts(scope){
  fontScope=scope
  const list=q('faces'),sample=q('sample'),current=scope==='one'?selectedLayer()?.font??pageFont:pageFont
  for(const id of ['one','all'])q(id).classList.toggle('on',scope===id)
  list.replaceChildren()
  function preview(f){
   sample.textContent=(selectedLayer()?.translation||tr('今天也要加油！ Comic','Once upon a time… 漫画')).slice(0,42)
   Object.assign(sample.style,faceStyle(f))
  }
  preview(face(current))
  for(const f of matchingFonts(q('search').value)){
   const id=f?.id||''
   const b=button(list,'face-'+id,fontName(f),()=>{
    record()
    const change=l=>{if((l.font??pageFont)!==id)delete l.sprite}
    if(scope==='one'){
     const l=selectedLayer();change(l);l.font=id
    }else{
     for(const l of layers){change(l);delete l.font}
     pageFont=id
    }
    q('fonts').hidePopover();view='edit';sync();paint()
    status(fontName(f)+' · '+(f&&!f.cjk?t('latinHint'):q(scope).textContent))
   })
   b.classList.toggle('on',id===current)
   b.onmouseenter=b.onfocus=()=>preview(f)
  }
  if(!list.children.length)add(list,'small','',t('noFonts'))
  list.scrollTop=0
 }
 function refreshFaces(){
  const l=selectedLayer()
  q('layerFont').disabled=!l
  for(const [key,id] of [['font',pageFont],['layerFont',l?.font??pageFont]]){
   const f=face(id),b=q(key)
   b.title=id&&!f?t('fontMissing'):fontName(f)
   b.textContent=tr('字体','Font')+' · '+(f?fontName(f):tr('默认','Default'))
  }
 }
 function updateValues(){q('values').textContent=q('radius').value+' px   ·   '+q('tolerance').value+'%'}
 function open(path){
  makeUI();root.hidden=false;root.className='empty'
  for(const el of document.querySelectorAll('body>header,#main'))el.inert=true
  q('start').focus()
  source=null;dirty=false;pending=null;layers=[];active=-1;drag=null
  status(tr('打开原图后点「一键预处理」，或直接校对已有工程。','Open an original for Auto-translate or proofread an existing project.'))
  if(path)load(path)
 }
 function leave(){return !dirty||confirm(tr('尚未保存工程，放弃修改？','Discard unsaved project changes?'))}
 function close(){
  if(pending||!leave())return
  root.hidden=true;root.replaceChildren()
  for(const el of document.querySelectorAll('body>header,#main'))el.inert=false
  $('professional').focus()
  source=base=mask=layers=undo=redo=drag=null
 }
 function load(path){if(leave())request('open',{path})}
 function prepare(){
  const opts=pageOptions(q('target').value,q('note').value.trim(),q('boost').checked,pageFont)
  const missing=missingResource(false,opts.ocr,opts.handwriting,opts.engine)
  if(!deviceInfo.items)return status(tr('模型清单正在加载，请稍后再试。','Loading models, try again shortly.'))
  if(missing)return status(t('needs')+' · '+(resources.find(a=>a.id===missing)?.name||missing)+tr('，请在设置 → 离线模型中安装。',' · See Settings → Offline models.'))
  if(missingProvider(false,opts.ocr,opts.engine))return status(t('missing'))
  const reminders=[]
  if(layers.length||base!==source||hasMask)
   reminders.push(tr('从原图重新处理会替换当前底图、文字和蒙版。完成后可撤销。','Reprocessing the original replaces the current background, text and mask. You can undo it.'))
  if(opts.ocr==='paddle')reminders.push(tr('飞桨云端 OCR 将收到整页原图。','Paddle cloud OCR will receive this page.'))
  if(opts.engine!=='local')reminders.push(providerName()+tr(' 将收到原文和提示词，可能计费。',' will receive text and prompts. Charges may apply.'))
  if(reminders.length&&!confirm(reminders.join('\n')+'\n\n'+tr('开始整页预处理？','Process the page?')))return
  warning=''
  request('prepare',{...opts,source:source.src})
 }
 function request(cmd,data){
  if(pending)return
  if(JSON.stringify(data).length>37000000)return status(tr('数据过大，请分页处理或仅导出 PNG','Data too large. Split page or export PNG.'))
  pending=cmd
  for(const el of root.children)if(!el.classList.contains('st-bottom'))el.inert=true
  q('stop').hidden=!['repair','translate','ocr','prepare'].includes(cmd)
  q('progress').hidden=cmd!=='prepare';q('progress').value=.01
  status(tr('处理中…','Working…'));send('studio',{cmd,...data})
 }
 const image=async data=>{const img=new Image();img.src=data;await img.decode();return img}
 async function receiveResult(d){
  try{
   if(d.cancel||d.kind==='cancel'){status(tr('已取消','Cancelled'));return}
   if(d.error||d.message)throw Error(d.error||d.message)
   if(pending==='open'||pending==='prepare'){
    const auto=pending==='prepare'
    const doc=d.doc,src=auto?source:await image(doc.source),background=doc.base?await image(doc.base):src
    const overlay=canvas(src.width,src.height)
    if(doc.mask)context(overlay).drawImage(await image(doc.mask),0,0)
    await Promise.all(doc.layers.map(async l=>{if(l.sprite)l.sprite=await image(l.sprite)}))
    if(auto)record()
    else{
     dirty=false;undo=[];redo=[];q('name').textContent=d.name;q('folder').hidden=true
     q('note').value='';q('boost').checked=$('handwriting').checked
    }
    pageFont=doc.font??localStorage.letterFont??''
    source=src;base=background;mask=overlay;layers=doc.layers;active=layers.length?0:-1
    hasMask=!!doc.mask;view='edit'
    q('target').value=doc.target&&doc.target!=='mask'?doc.target:$('target').value==='mask'?'Simplified Chinese':$('target').value
    const page=q('page');page.width=width();page.height=height()
    root.className='';q('welcome').hidden=true
    scale();sync();setMode(layers.length?'move':'box')
    if(auto){
     root.querySelector('.st-side').scrollTop=0
     status(tr('预处理完成 · ','Page ready · ')+layers.length+tr(' 个文字框，点选改字，Ctrl + Z 撤销整轮。',' editable boxes. Select to correct or Ctrl + Z to undo.')+warning)
    }else if(!d.name.toLowerCase().endsWith('.mflow'))status(tr('原图可点「一键预处理」生成译稿。旧译图可用套索消除旧字后重新嵌字。','Auto-translate an original, or use Lasso to correct a flat image.'))
   }else if(pending==='repair'){
    const fixed=await image(d.base)
    record();base=fixed;resetMask();view='edit';paint()
    status(tr('已修复蒙版区域，可撤销。','Masked area repaired. Undo available.'))
   }else if(pending==='ocr'||pending==='translate'){
    if(pending==='ocr'){
     const candidate=q('candidate')
     candidate.dataset.value=d.text
     candidate.textContent=tr('采用候选','Apply')+' · '+d.confidence+'%   '+d.text
     candidate.hidden=false;candidate.scrollIntoView({block:'nearest'})
     status(tr('先核对候选，点击后才替换原文。','Review before applying to the source text.'))
     return
    }else{
     record()
     selectedLayer().translation=d.translation
     selectedLayer().vertical=q('target').value!=='English'&&selectedLayer().vertical
     delete selectedLayer().sprite
     status(tr('已更新文字图层','Text layer updated'))
    }
    view='edit';sync();paint()
   }else{
    if(pending==='save')dirty=false
    folder=d.folder;q('folder').hidden=false
    status((pending==='save'?tr('工程已保存 · 包含原图','Project saved · includes original'):tr('已导出 PNG','PNG exported'))+'   '+folder)
   }
  }catch(e){status(e.message)}
  finally{
   for(const el of root.children)el.inert=false
   q('stop').hidden=q('progress').hidden=true;pending=null
   ;(source?q('page'):q('start')).focus({preventScroll:true})
  }
 }
 function receive(d){
  if(!pending)return false
  if(pending==='prepare'){
   if(d.kind==='stage'){
    q('progress').value=d.progress
    status(t(d.step==='translate'?'trans':d.step)+' · '+Math.round(d.progress*100)+'%')
    return true
   }
   if(d.kind==='repairing'||d.kind==='using'){status(t(d.kind==='using'?'trans':'erase')+' · '+d.name);return true}
   if(d.kind==='maskFallback'||d.kind==='fontFallback'){warning+=' · '+t(d.kind==='maskFallback'?'maskFailed':'fontMissing');return true}
  }
  if(['using','localRetry'].includes(d.kind))return true
  if(!['studio','error','cancel'].includes(d.kind))return false
  receiveResult(d);return true
 }
 function save(){
  request('save',{doc:{version:1,font:pageFont,source:source.src,base:base===source?null:base.src,mask:hasMask?mask.toDataURL():null,
   layers:layers.map(l=>({...l,sprite:l.sprite?.src})),target:q('target').value}})
 }
 function exportPage(){
  if(hasMask&&!confirm(tr('还有未修复的蒙版，直接导出当前成图？红色标记不会导出。','Export before repairing? Red guides will be omitted.')))return
  const out=canvas(width(),height());compose(context(out));request('export',{png:out.toDataURL()})
 }
 function crop(img,[x,y,r,s]){
  const c=canvas(r-x,s-y)
  context(c).drawImage(img,x,y,r-x,s-y,0,0,r-x,s-y)
  return c
 }
 function ocr(){
  if(deviceInfo.items&&ocrIds().some(id=>!installedModel(id)))return status(tr('请先到「离线模型」安装所选本地检测与识别模型。','Install the selected local detector and reader in Offline models.'))
  q('candidate').hidden=true
  request('ocr',{crop:crop(source,selectedLayer().box).toDataURL(),det:$('det').value,rec:$('rec').value})
 }
 function translate(){
  if(!selectedLayer().text.trim())return status(tr('请识别或输入原文','Read or type original text first'))
  const opts=translationOptions()
  if(opts.engine!=='local'&&!hasKey&&!loopback())return status(t('missing'))
  request('translate',{...opts,note:q('note').value.trim(),target:q('target').value,text:selectedLayer().text})
 }
 function repair(){
  if(!q('fast').checked&&!installedModel('lama'))return status(tr('请安装修复模型，或勾选快速填补','Install LaMa or use Fast fill'))
  request('repair',{base:base.src,mask:mask.toDataURL(),fast:q('fast').checked})
 }
 // Copy on write for the mask. History entries share untouched artwork and sprites.
 function snapshot(){return {base,mask,hasMask,pageFont,active,layers:layers.map(l=>({...l}))}}
 function record(changeMask=false){
  undo.push(snapshot());redo=[];dirty=true;typing=null
  const limit=Math.max(2,Math.min(40,Math.floor(48000000/(width()*height()))))
  while(undo.length>limit)undo.shift()
  if(changeMask)mask=crop(mask,[0,0,width(),height()])
 }
 function history(direction){
  const [from,to]=direction<0?[undo,redo]:[redo,undo]
  if(!from.length||drag)return
  to.push(snapshot())
  ;({base,mask,hasMask,pageFont,active,layers}=from.pop())
  dirty=true;typing=null;view='edit';sync();paint()
 }
 function resetMask(){mask=canvas(width(),height());hasMask=false}
 function clearMask(){record();resetMask();paint()}
 function remove(){if(selectedLayer()){record();layers.splice(active,1);active=Math.min(active,layers.length-1);sync();paint()}}
 function list(){
  const parent=q('layers'),scroll=parent.scrollTop
  parent.replaceChildren()
  layers.forEach((l,i)=>{
   const b=button(parent,'layer-'+i,(i+1)+'   '+(l.translation||l.text||tr('空白文字框','Empty box')).slice(0,55),()=>{
    active=i;setMode('move');sync()
    const [x,y,r,s]=l.box,sc=q('scroll')
    sc.scrollTo((x+r)*zoom/2-sc.clientWidth/2,(y+s)*zoom/2-sc.clientHeight/2)
   })
   b.classList.toggle('on',i===active)
  })
  parent.scrollTop=scroll
 }
 function sync(){
  const l=selectedLayer()
  refreshFaces()
  q('candidate').hidden=true
  list()
  const row=q('layer-'+active)
  if(row)q('layers').scrollTop=row.offsetTop-34
  for(const id of ['remove','ocr','mark','translate','text','translation','size','vertical','white'])q(id).disabled=!l
  for(const id of ['text','translation','size'])q(id).value=l?.[id]||(id==='size'?0:'')
  for(const id of ['vertical','white'])q(id).checked=!!l?.[id]
  info()
 }
 function info(){
  const l=selectedLayer()
  q('info').textContent=l?'#'+(active+1)+' / '+layers.length+'    ·    '+l.box.join(', ')+' px':tr('用「文字框」框选漏字或新增译文。','Draw a text box to add lettering.')
 }
 function setMode(id){
  mode=id;view='edit'
  q('shapes').hidden=!['wand','lasso'].includes(id)
  q('rectangle').classList.toggle('on',id==='wand')
  q('free').classList.toggle('on',id==='lasso')
  q('solid').parentElement.hidden=id!=='lasso'
  if(['wand','lasso','brush','rubber'].includes(id))q('radius').scrollIntoView({block:'nearest'})
  for(const [key,,,zh,en] of tools){
   q(key).classList.toggle('on',key===mode)
   if(key===mode)status(tr(zh,en))
  }
  q('page').style.cursor=id==='move'?'move':'crosshair';paint()
 }
 function scale(z){
  if(!source)return
  const sc=q('scroll'),c=q('page')
  zoom=z?bounded(z,.02,10):Math.min((sc.clientWidth-32)/width(),(sc.clientHeight-32)/height(),3)
  c.style.width=width()*zoom+'px';c.style.height=height()*zoom+'px'
  q('fit').textContent=Math.round(zoom*100)+'%';paint()
 }
 function compose(ctx){
  ctx.drawImage(base,0,0)
  for(const l of layers){
   const [x,y,r,s]=l.box
   if(l.sprite)ctx.drawImage(l.sprite,x,y,r-x,s-y)
   else if(l.translation.trim())letter(ctx,l,x,y,r-x,s-y)
  }
 }
 function letter(ctx,l,x,y,w,h){
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip()
  const font=faceStyle(face(l.font??pageFont)),vertical=l.vertical
  function layout(size){
   ctx.font=font.fontStyle+' '+font.fontWeight+' '+size+'px '+font.fontFamily
   const lines=[]
   for(const line of l.translation.split('\n')){
    let buf=''
    const tokens=vertical?Array.from(line):line.match(/[a-zA-Z0-9'’]+|./gu)||[]
    for(const token of tokens){
     const next=buf+token
     if(buf&&(vertical?Array.from(next).length*size>h:ctx.measureText(next).width>w-2)){
      lines.push(buf);buf=token.trimStart()
     }else buf=next
    }
    lines.push(buf)
   }
   return lines
  }
  let size=l.size||Math.min(150,h,w),lines
  for(;;){
   lines=layout(size)
   if(l.size||size<=5||lines.length*size*1.14<=(vertical?w:h)&&
      (vertical||lines.every(line=>ctx.measureText(line).width<=w)))break
   size--
  }
  ctx.fillStyle=l.white?'white':'#17141b';ctx.strokeStyle=l.white?'#161419':'#fff'
  ctx.lineWidth=Math.max(1,size*.12);ctx.lineJoin='round';ctx.textAlign='center';ctx.textBaseline='middle'
  function put(text,a,b){ctx.strokeText(text,a,b,w);ctx.fillText(text,a,b,w)}
  lines.forEach((line,i)=>{
   const off=(i-(lines.length-1)/2)*size*1.14
   if(vertical){
    const chars=Array.from(line.replace(/[。，…]/g,ch=>({'。':'︒','，':'︐','…':'︙'}[ch])))
    chars.forEach((c,j)=>put(c,x+w/2-off,y+h/2+(j-(chars.length-1)/2)*size))
   }else put(line,x+w/2,y+h/2+off)
  })
  ctx.restore()
 }
 function paint(){
  const ctx=context(q('page')),z=1/zoom
  q('undo').disabled=!undo.length;q('redo').disabled=!redo.length
  q('maskPNG').disabled=q('repair').disabled=q('clear').disabled=!hasMask
  for(const key of ['source','edit','preview'])q(key).classList.toggle('on',view===key)
  if(view==='source'){ctx.drawImage(source,0,0);return}
  compose(ctx)
  if(view!=='edit')return
  ctx.save()
  ctx.globalAlpha=.68;ctx.drawImage(mask,0,0);ctx.globalAlpha=1
  function outline([x,y,r,s],on){
   ctx.strokeStyle=on?'#5e39fd':'#7182b8b8';ctx.lineWidth=(on?2:1)*z
   ctx.setLineDash(on?[]:[4*z,3*z]);ctx.strokeRect(x,y,r-x,s-y)
   if(on){ctx.fillStyle='#663eff';ctx.fillRect(r-4*z,s-4*z,8*z,8*z)}
  }
  if(mode==='box'||mode==='move')layers.forEach((l,i)=>outline(l.box,i===active))
  if(drag?.rect)outline(drag.rect,true)
  if(drag?.points){
   trace(ctx,drag.points)
   ctx.fillStyle='rgba(237,49,86,.14)';ctx.fill('evenodd')
   ctx.setLineDash([]);ctx.lineWidth=3*z;ctx.strokeStyle='white';ctx.stroke()
   ctx.setLineDash([5*z,3*z]);ctx.lineWidth=1.5*z;ctx.strokeStyle='#5128c7';ctx.stroke()
  }
  ctx.restore()
 }
 function trace(ctx,points){
  ctx.beginPath();ctx.moveTo(...points[0])
  for(let i=1;i<points.length;i++)ctx.lineTo(...points[i])
  ctx.closePath()
 }
 function point(e){
  const rect=q('page').getBoundingClientRect()
  return [bounded(Math.round((e.clientX-rect.left)*width()/rect.width),0,width()),
          bounded(Math.round((e.clientY-rect.top)*height()/rect.height),0,height())]
 }
 function down(e){
  if(drag||e.button!==0||view!=='edit')return
  const [x,y]=point(e)
  q('page').setPointerCapture(e.pointerId)
  drag={x,y,id:e.pointerId}
  if(mode==='lasso')drag.points=[[x,y]]
  else if(mode==='move'){
   const near=selectedLayer()?.box
   if(near&&Math.hypot(x-near[2],y-near[3])<11/zoom)drag.resize=true
   else active=layers.findLastIndex(({box:[a,b,c,d]})=>x>=a&&x<=c&&y>=b&&y<=d)
   sync();paint()
   if(active<0){drag=null;return}
   q('translation').scrollIntoView({block:'nearest'})
   drag.old=selectedLayer().box
  }else if(mode==='brush'||mode==='rubber'){
   record(true);stroke(x,y);paint()
  }
 }
 function stroke(x,y){
  const ctx=context(mask)
  ctx.save();ctx.strokeStyle='#ef3156';ctx.lineWidth=+q('radius').value;ctx.lineCap='round'
  if(mode==='rubber')ctx.globalCompositeOperation='destination-out'
  ctx.beginPath();ctx.moveTo(drag.x,drag.y);ctx.lineTo(x+.001,y);ctx.stroke();ctx.restore()
  drag.x=x;drag.y=y;hasMask=true
 }
 function move(e){
  if(!drag||e.pointerId!==drag.id)return
  const [x,y]=point(e),dx=x-drag.x,dy=y-drag.y
  if(mode==='move'){
   if(!dx&&!dy&&!drag.changed)return
   if(!drag.changed){record();drag.changed=true}
   const [a,b,c,d]=drag.old,l=selectedLayer()
   if(drag.resize){
    l.box=[a,b,bounded(c+dx,a+3,width()),bounded(d+dy,b+3,height())]
    delete l.sprite
   }else{
    const u=bounded(dx,-a,width()-c),v=bounded(dy,-b,height()-d)
    l.box=[a+u,b+v,c+u,d+v]
   }
   info()
  }else if(drag.points){
   const last=drag.points.at(-1)
   if(last[0]!==x||last[1]!==y)drag.points.push([x,y])
  }else if(mode==='brush'||mode==='rubber')stroke(x,y)
  else drag.rect=[Math.min(x,drag.x),Math.min(y,drag.y),Math.max(x,drag.x),Math.max(y,drag.y)]
  paint()
 }
 function cancelDrag(){drag=null;paint()}
 function up(e){
  if(!drag||drag.id!==e.pointerId)return
  move(e)
  const {rect:box,points}=drag;drag=null
  if(points){
   if(points.length>=3){
    const bounds=[width(),height(),0,0]
    for(const [x,y] of points){
     bounds[0]=Math.min(x,bounds[0]);bounds[1]=Math.min(y,bounds[1])
     bounds[2]=Math.max(x,bounds[2]);bounds[3]=Math.max(y,bounds[3])
    }
    if(bounds[2]>bounds[0]&&bounds[3]>bounds[1])wand(bounds,points)
   }
   paint();return
  }
  if(box&&box[2]-box[0]>=3&&box[3]-box[1]>=3){
   if(mode==='wand')wand(box)
   else{
    record();active=layers.length
    layers.push({box,text:'',translation:'',vertical:q('target').value!=='English'&&box[3]-box[1]>box[2]-box[0]})
    setMode('move');sync();q('translation').focus()
   }
  }
  paint()
 }
 // Use the dominant tone in the rectangle as paper, then expand just the
 // contrasting strokes by one pixel. Never select outside the user's bounds.
 function wand(box,points=null){
  const [x,y,r,s]=box,w=r-x,h=s-y
  const c=crop(base,box),ctx=context(c),bitmap=ctx.getImageData(0,0,w,h),data=bitmap.data
  let inside
  if(points){
   ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(-x,-y)
   trace(ctx,points);ctx.fill('evenodd');ctx.restore()
   const shape=ctx.getImageData(0,0,w,h).data
   inside=new Uint8Array(w*h)
   for(let i=0;i<inside.length;i++)inside[i]=shape[i*4+3]>=128?1:0
  }
  const solid=!!points&&q('solid').checked
  const count=wandPixels(data,w,h,+q('tolerance').value,inside,solid)
  if(!count)return status(tr('没有选中笔画，请提高灵敏度或使用画笔。','Raise sensitivity or paint manually.'))
  ctx.putImageData(bitmap,0,0);record(true);context(mask).drawImage(c,x,y)
  hasMask=true;view='edit';paint()
  status(solid?tr('已填充套索范围，可继续修边。','Lasso filled. Refine with Eraser.'):tr('已选中笔画，请用橡皮修边后消除。','Strokes selected. Refine with Eraser before repair.'))
 }
 function wandPixels(data,w,h,sensitivity,inside,solid=false){
  const gray=new Uint8Array(w*h),hist=new Uint32Array(256)
  let area=0
  for(let i=0;i<gray.length;i++){
   if(inside&&!inside[i])continue
   area++
   const k=i*4
   gray[i]=Math.round(.299*data[k]+.587*data[k+1]+.114*data[k+2]);hist[gray[i]]++
  }
  let paper=0,n=0
  while(paper<255&&(n+=hist[paper])<area*.5)paper++
  const threshold=5+(100-sensitivity)*1.15
  data.fill(0)
  let count=0
  for(let i=0;i<gray.length;i++){
   if(inside&&!inside[i])continue
   if(!solid&&(paper>128?paper-gray[i]:gray[i]-paper)<threshold)continue
   count++
   for(const k of solid?[i]:[i,i+w,i-w,i%w?i-1:i,i%w<w-1?i+1:i]){
    if(k<0||k>=gray.length||inside&&!inside[k])continue
    data[k*4]=239;data[k*4+1]=49;data[k*4+2]=86;data[k*4+3]=255
   }
  }
  return count
 }
 for(const event of ['paste','dragover','drop'])root.addEventListener(event,e=>{
  e.stopPropagation();if(event!=='paste')e.preventDefault()
 })
 root.addEventListener('keydown',e=>{
  e.stopPropagation()
  if(pending)return
  if(drag){if(e.key==='Escape'&&drag.points)cancelDrag();return}
  if(q('fonts').matches(':popover-open'))return
  if(e.key==='Escape')return close()
  if(!source)return
  const key=e.key.toLowerCase()
  if(e.ctrlKey&&key==='s'){e.preventDefault();save();return}
  if(e.target.matches('textarea,input'))return
  if(e.ctrlKey&&['z','y'].includes(key)){e.preventDefault();history(e.shiftKey||key==='y'?1:-1)}
  if(e.key==='Delete')remove()
 })
 return {open,receive}
})()
