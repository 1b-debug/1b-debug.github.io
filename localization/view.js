'use strict'
const $ = id => document.getElementById(id)
const params = ['model','hard','repeat','turn','noise']
const root = document.documentElement
root.dataset.mode = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
$('theme').onclick = () => {root.dataset.mode = root.dataset.mode === 'dark' ? 'light' : 'dark'}
const edge='var(--edge)', orange='var(--base)', teal='var(--accent)', ink='var(--ink)'
const line=(x,y,x2,y2,c=edge)=>'<line x1="'+x+'" y1="'+y+'" x2="'+x2+'" y2="'+y2+'" stroke="'+c+'"/>'
const text=(x,y,t,a='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+a+'">'+t+'</text>'
const path=(pts,c,dash='')=>'<polyline fill="none" points="'+pts.map(p=>p.join(',')).join(' ')+'" stroke="'+c+'" stroke-linejoin="round" stroke-width="2.3" stroke-dasharray="'+dash+'"/>'
const dot=(x,y,c)=>'<circle cx="'+x+'" cy="'+y+'" r="4" fill="'+c+'" stroke="var(--card)" stroke-width="1.5"/>'
let data, tracks, errors, rms, frame=49, raf=0, start=0, name
function pause(){
  cancelAnimationFrame(raf)
  raf=0
  $('cursor')?.removeAttribute('transform')
  $('play').textContent='播放'
}
function tick(now){
  const t=(now-start)*Number($('speed').value)/1000/data.dt
  const n=Math.min(49,Math.max(0,Math.floor(t)))
  if(n!==frame) draw(n)
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches && n<49){
    $('cursor').setAttribute('transform','translate('+((t-n)*($('chart').clientWidth-56)/49)+' 0)')
  }
  if(n===49) pause()
  else raf=requestAnimationFrame(tick)
}
function play(){
  if(raf) return pause()
  if(frame===49) draw(0)
  start=performance.now()-frame*data.dt*1000/Number($('speed').value)
  $('play').textContent='暂停'
  raf=requestAnimationFrame(tick)
}
function select(){
  pause()
  const key=params.map(k=>$(k).value).join('-')
  const c=data.cells[key]
  tracks=[c.truth,c.tracks.ekf,c.tracks[$('method').value]]
  errors=tracks.slice(1).map(arr=>arr.map(([x,y],i)=>Math.hypot(x-c.truth[i][0],y-c.truth[i][1])))
  rms=errors.map(a=>Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length))
  name=$('method').selectedOptions[0].textContent
  $('label').textContent=name
  draw(frame)
}
function geometry(row){
  const [,,a,b,c]=row
  const sep=Math.hypot(a-c,2*b)
  return [Math.sqrt(5.99146*(a+c+sep)/2),Math.sqrt(5.99146*Math.max(0,a+c-sep)/2),-Math.atan2(2*b,a-c)*90/Math.PI]
}
function mapPlot(n){
  const w=$('map').clientWidth,h=$('map').clientHeight
  const all=tracks.flat()
  const xs=all.map(p=>p[0]),ys=all.map(p=>p[1])
  for(const p of tracks[2]){
    const a=Math.sqrt(p[2]*5.99146),b=Math.sqrt(p[4]*5.99146)
    xs.push(p[0]-a,p[0]+a)
    ys.push(p[1]-b,p[1]+b)
  }
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
  const s=Math.min((w-68)/(x1-x0),(h-50)/(y1-y0))
  const X=x=>(w+28)/2+s*(x-(x1+x0)/2)
  const Y=y=>(h-14)/2-s*(y-(y1+y0)/2)
  const step=[.1,.2,.5,1,2,5,10,20,50,100].find(v=>v*s>=40)||200
  let g=''
  for(let i=Math.ceil(((x1+x0)/2-(w-44)/2/s)/step);X(i*step)<w-12;i++){
    const x=X(i*step)
    g+=line(x,12,x,h-21)+text(x,h-4,+((i*step).toFixed(1)))
  }
  for(let i=Math.ceil(((y1+y0)/2-(h-36)/2/s)/step);Y(i*step)>12;i++){
    const y=Y(i*step)
    g+=line(34,y,w-10,y)+text(29,y+4,+((i*step).toFixed(1)),'end')
  }
  const coords=tracks.map(list=>list.slice(0,n+1).map(([x,y])=>[X(x),Y(y)]))
  const [cx,cy]=coords[2][n]
  const [a,b,theta]=geometry(tracks[2][n])
  g+='<ellipse cx="'+cx+'" cy="'+cy+'" rx="'+a*s+'" ry="'+b*s+'" transform="rotate('+theta+' '+cx+' '+cy+')" fill="'+teal+'" fill-opacity=".16" stroke="'+teal+'"/>'
  for(const j of [1,2,0]) g+=path(coords[j],[ink,orange,teal][j],j===0?'5 4':'')+dot(...coords[j][n],[ink,orange,teal][j])
  $('map').innerHTML=g
}
function chart(n){
  const w=$('chart').clientWidth,h=$('chart').clientHeight
  const X=i=>42+i*(w-56)/49
  const top=Math.max(...errors.flat())*1.06||1
  const Y=v=>h-22-(h-34)*v/top
  let g='<rect x="'+X(30.5)+'" y="8" width="'+(X(36.5)-X(30.5))+'" height="'+(h-30)+'" fill="'+edge+'" opacity=".72"/>'
  for(const v of [0,top/2,top]) g+=line(42,Y(v),w-13,Y(v))+text(36,Y(v)+4,v.toFixed(2),'end')
  for(const i of [0,9,19,29,39,49])g+=text(X(i),h-4,i===0?'0.1s':(i+1)/10+'s')
  g+='<g id="cursor">'+line(X(n),6,X(n),h-22,ink)+'</g>'
  errors.forEach((arr,j)=>{
    const c=j?teal:orange
    g+=path(arr.map((e,i)=>[X(i),Y(e)]),c,j?'':'6 2')+dot(X(n),Y(arr[n]),c)
  })
  $('chart').innerHTML=g
}
function draw(n){
  frame=n
  $('frame').value=n
  $('frame').setAttribute('aria-valuetext','第 '+(n+1)+' 帧')
  const missing=data.missing.includes(n)
  $('clock').textContent=((n+1)*data.dt).toFixed(1)+' s　'+(missing?'缺测':'观测')+'　'+(n+1)+'/50'
  mapPlot(n)
  chart(n)
  $('numbers').innerHTML=['EKF',name].map((m,i)=>'<tr><td>'+m+'</td><td>'+errors[i][n].toFixed(3)+'</td><td>'+rms[i].toFixed(3)+'</td></tr>').join('')
  const delta=(rms[1]-rms[0])*1000
  $('explain').textContent='本组全段误差'+(Math.abs(delta)<.05?'与 EKF 相差不足 0.05 mm。':'比 EKF '+(delta>0?'高 ':'低 ')+Math.abs(delta).toFixed(1)+' mm。')+(missing?'当前仅靠运动模型预测。':'试着拖动到 3.2 秒，观察缺测影响。')
}
async function init(){
  const r=await fetch('./records.json')
  if(!r.ok)throw Error('records')
  data=await r.json()
  if(data.seed!==8201 || data.dt!==.1 || Object.keys(data.cells).length!==32) throw Error('schema')
  for(const c of Object.values(data.cells)){
    for(const key of ['truth','ekf',...Array.from($('method').options,o=>o.value)]){
      const rows=key==='truth'?c.truth:c.tracks[key]
      if(rows.length!==50 || rows.some(p=>p.length!==(key==='truth'?2:5)||!p.every(Number.isFinite)||p[2]<0||p[4]<0))throw Error('rows')
    }
  }
  $('status').hidden=true
  $('bench').hidden=false
  select()
  for(const id of [...params,'method']) $(id).onchange=select
  $('frame').oninput=e=>{pause();draw(Number(e.target.value))}
  $('reset').onclick=()=>{pause();draw(0)}
  $('play').onclick=play
  $('speed').onchange=()=>{if(raf){pause();play()}}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  new ResizeObserver(()=>draw(frame)).observe($('map'))
}
init().catch(()=>{
  $('bench').hidden=true
  $('status').hidden=false
  $('status').textContent='回放数据未能加载。请检查网络并刷新页面，或返回在线实验室使用本地算例。'
})
