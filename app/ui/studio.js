// Studio loads only when opened. Pixels, editable text and guides are separate.
window.studio=(()=>{
 const root=add(document.body,'div')
 root.id='studio';root.hidden=true
 const q=id=>root.querySelector('#s-'+id)
 const tr=(zh,en)=>$('lang').value==='en'?en:zh
 const paths={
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
  ['brush','画笔','Brush','涂出想消除的区域。','Paint an area to remove.'],
  ['rubber','橡皮','Eraser','从蒙版中擦去误选区域。','Subtract from the red mask.']
 ]
 let source,base,mask,layers,active,mode,view,zoom,drag,pending,dirty,undo,redo,folder,typing,hasMask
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
  button(top,'open',tr('打开','Open'),()=>load(''),'folder')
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
  const maskPanel=add(side,'div','st-card')
  add(maskPanel,'b','',tr('蒙版与修复','Mask & repair'))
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
  const target=add(trans,'select');target.id='s-target'
  for(const op of $('target').options)if(op.value!=='mask')target.add(new Option(op.textContent,op.value))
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
 function updateValues(){q('values').textContent=q('radius').value+' px   ·   '+q('tolerance').value+'%'}
 function open(path){
  makeUI();root.hidden=false;root.className='empty'
  for(const el of document.querySelectorAll('body>header,#main'))el.inert=true
  q('start').focus()
  source=null;dirty=false;pending=null;layers=[];active=-1;drag=null
  status(tr('本地工作台 · 仅点击翻译时调用翻译接口','Local editor · provider used only for Translate'))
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
 function request(cmd,data){
  if(pending)return
  if(JSON.stringify(data).length>37000000)return status(tr('数据过大，请分页处理或仅导出 PNG','Data too large. Split page or export PNG.'))
  pending=cmd
  for(const el of root.children)if(!el.classList.contains('st-bottom'))el.inert=true
  q('stop').hidden=!['repair','translate','ocr'].includes(cmd)
  status(tr('处理中…','Working…'));send('studio',{cmd,...data})
 }
 const image=async data=>{const img=new Image();img.src=data;await img.decode();return img}
 async function receiveResult(d){
  try{
   if(d.cancel||d.kind==='cancel'){status(tr('已取消','Cancelled'));return}
   if(d.error||d.message)throw Error(d.error||d.message)
   if(pending==='open'){
    const doc=d.doc,src=await image(doc.source),background=doc.base?await image(doc.base):src
    const overlay=canvas(src.width,src.height)
    if(doc.mask)context(overlay).drawImage(await image(doc.mask),0,0)
    for(const l of doc.layers)if(l.sprite)l.sprite=await image(l.sprite)
    source=src;base=background;mask=overlay;layers=doc.layers;active=layers.length?0:-1
    hasMask=!!doc.mask;dirty=false;undo=[];redo=[];view='edit'
    q('name').textContent=d.name;q('folder').hidden=true
    q('target').value=doc.target&&doc.target!=='mask'?doc.target:$('target').value==='mask'?'Simplified Chinese':$('target').value
    const page=q('page');page.width=width();page.height=height()
    root.className='';q('welcome').hidden=true
    scale();sync();setMode(layers.length?'move':'box')
    if(!d.name.toLowerCase().endsWith('.mflow'))status(tr('平面图 · 框选漏字，或用魔法棒擦去旧字再加文字框。','Flat image · use Wand to remove old letters and Text to add new ones.'))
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
   q('stop').hidden=true;pending=null
   ;(source?q('page'):q('start')).focus({preventScroll:true})
  }
 }
 function receive(d){
  if(!pending)return false
  if(['using','localRetry'].includes(d.kind))return true
  if(!['studio','error','cancel'].includes(d.kind))return false
  receiveResult(d);return true
 }
 function save(){
  request('save',{doc:{version:1,source:source.src,base:base===source?null:base.src,mask:hasMask?mask.toDataURL():null,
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
  request('translate',{...opts,note:'',target:q('target').value,text:selectedLayer().text})
 }
 function repair(){
  if(!q('fast').checked&&!installedModel('lama'))return status(tr('请安装修复模型，或勾选快速填补','Install LaMa or use Fast fill'))
  request('repair',{base:base.src,mask:mask.toDataURL(),fast:q('fast').checked})
 }
 // Copy on write for the mask. History entries share untouched artwork and sprites.
 function snapshot(){return {base,mask,hasMask,active,layers:layers.map(l=>({...l}))}}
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
  ;({base,mask,hasMask,active,layers}=from.pop())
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
  if(['wand','brush','rubber'].includes(id))root.querySelector('.st-side').scrollTop=0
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
  const font=$('fontPreview').style,vertical=l.vertical
  function layout(size){
   ctx.font=(font.fontWeight||400)+' '+size+'px '+(font.fontFamily||'"Microsoft YaHei", sans-serif')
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
  ctx.restore()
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
  if(mode==='move'){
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
  }else if(mode==='brush'||mode==='rubber')stroke(x,y)
  else drag.rect=[Math.min(x,drag.x),Math.min(y,drag.y),Math.max(x,drag.x),Math.max(y,drag.y)]
  paint()
 }
 function cancelDrag(){drag=null;paint()}
 function up(e){
  if(!drag||drag.id!==e.pointerId)return
  move(e)
  const box=drag.rect;drag=null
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
 function wand(box){
  const [x,y,r,s]=box,w=r-x,h=s-y
  const c=crop(base,box),ctx=context(c),bitmap=ctx.getImageData(0,0,w,h),data=bitmap.data
  const count=wandPixels(data,w,h,+q('tolerance').value)
  if(!count)return status(tr('没有选中笔画，请提高灵敏度或使用画笔。','Raise sensitivity or paint manually.'))
  ctx.putImageData(bitmap,0,0);record(true);context(mask).drawImage(c,x,y)
  hasMask=true;view='edit';paint()
  status(tr('已选中笔画，请用橡皮修边后消除。','Strokes selected. Refine with Eraser before repair.'))
 }
 function wandPixels(data,w,h,sensitivity){
  const gray=new Uint8Array(w*h),hist=new Uint32Array(256)
  for(let i=0;i<gray.length;i++){
   const k=i*4
   gray[i]=Math.round(.299*data[k]+.587*data[k+1]+.114*data[k+2]);hist[gray[i]]++
  }
  let paper=0,n=0
  while(paper<255&&(n+=hist[paper])<gray.length*.5)paper++
  const threshold=5+(100-sensitivity)*1.15
  data.fill(0)
  let count=0
  for(let i=0;i<gray.length;i++){
   if((paper>128?paper-gray[i]:gray[i]-paper)<threshold)continue
   count++
   for(const k of [i,i+w,i-w,i%w?i-1:i,i%w<w-1?i+1:i]){
    if(k<0||k>=gray.length)continue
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
  if(pending||drag)return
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
