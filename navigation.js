"use strict";
(() => {
  const el=id=>document.getElementById(id), panel=el("navigation");
  const canvas=panel.querySelector("canvas"), plan=el("plan"), time=el("time3d");
  const run=el("run"), reset=el("reset3d"), motion=matchMedia("(prefers-reduced-motion: reduce)");
  let requested=false, ready=false;
  el("watch").onclick=()=>ready ? (run.textContent==="播放" && run.click()) : requested=true;
  const observer=new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting){
      observer.disconnect();
      fetch("data/m01.json").then(r=>r.json()).then(init).catch(()=>{
        el("mode3d").textContent="记录不可用 · 示意图";
      });
    }
  },{rootMargin:"150px"});
  observer.observe(panel);

  async function init({geometry,runs,goal}){
    const chooser=el("navRoute");
    let points=runs[0].points;
    let duration=points.at(-1)[0];
    time.max=duration;
    const route=points.map(([,x,y])=>x+","+(-y)).join(" ");
    plan.innerHTML=geometry.map(({x,y,w,d})=>
      `<rect x="${x-w/2}" y="${-y-d/2}" width="${w}" height="${d}" fill="#7896a5"/>`).join("")+
      `<polyline points="${route}" stroke="#65efc5" stroke-width=".06" fill="none"/>
       <circle cx="${goal[0]}" cy="${-goal[1]}" r=".14" fill="#ffad61"/>
       <circle id="rover" r=".18" fill="white"/>`;
    let render,angle=-.39,elevation=.97,zoom=1,playing=false,previous=0,frame,elapsed=0;
    function fallback(){
      render=null;
      canvas.hidden=true;
      plan.removeAttribute("hidden");
      el("gesture").textContent="俯视图";
      el("mode3d").textContent="仿真 · 平面回放";
      draw();
    }
    function draw(){
      const t=+time.value;
      let i=1;
      while(i<points.length-1 && points[i][0]<t)i++;
      const [a,x,y,h]=points[i-1],[b,u,v,j]=points[i], f=(t-a)/(b-a);
      const px=x+f*(u-x),py=y+f*(v-y);
      el("stamp").value=t.toFixed(1)+" 秒";
      if(render)render(px,py,angle,elevation,zoom,h+f*Math.atan2(Math.sin(j-h),Math.cos(j-h)));
      else el("rover").setAttribute("transform","translate("+px+" "+(-py)+")");
    }
    function tick(now){
      if(previous)elapsed+=(now-previous)/1000;
      time.value=Math.min(duration,elapsed);
      previous=now;
      draw();
      if(elapsed>=duration)pause();
      else frame=requestAnimationFrame(tick);
    }
    function pause(){
      playing=false;
      cancelAnimationFrame(frame);
      run.textContent="播放";
    }
    run.onclick=()=>{
      if(playing)return pause();
      if(+time.value>=duration-.005)time.value=0;
      previous=0;
      elapsed=+time.value;
      playing=true;
      run.textContent="暂停";
      frame=requestAnimationFrame(tick);
    };
    time.oninput=()=>{pause();draw()};
    reset.onclick=()=>{angle=-.39;elevation=.97;zoom=1;time.value=0;time.oninput()};
    function adjust(dx,dy,scale){
      angle+=dx;
      elevation=Math.max(.45,Math.min(1.52,elevation+dy));
      zoom=Math.max(.7,Math.min(2.4,zoom*scale));
      draw();
    }
    let drag;
    canvas.onpointerdown=e=>{
      drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove=e=>{
      if(!drag)return;
      adjust((e.clientX-drag[0])*.01,(e.clientY-drag[1])*.01,1);
      drag=[e.clientX,e.clientY];
    };
    canvas.onlostpointercapture=()=>drag=null;
    canvas.onwheel=e=>{e.preventDefault();adjust(0,0,Math.exp(-e.deltaY*.001))};
    canvas.onkeydown=e=>{
      const action={ArrowLeft:[-.12,0,1],ArrowRight:[.12,0,1],ArrowUp:[0,.1,1],ArrowDown:[0,-.1,1],"+":[0,0,1.1],"-":[0,0,.9]}[e.key];
      if(action)adjust(...action);
      else if(e.key===" ")run.click();
      else return;
      e.preventDefault();
    };
    canvas.addEventListener("webglcontextlost",fallback);
    motion.onchange=pause;
    document.addEventListener("visibilitychange",()=>{if(document.hidden)pause()});
    new IntersectionObserver(([e])=>{if(!e.isIntersecting)pause()}).observe(panel);
    new ResizeObserver(draw).observe(el("viewport"));
    fallback();
    try{
      const {scene}=await import("./scene.js");
      const views=runs.map(r=>scene(canvas,geometry,r.points,goal));
      render=(...args)=>views[chooser.selectedIndex](...args);
      canvas.hidden=false;
      plan.setAttribute("hidden","");
      el("gesture").innerHTML='拖动旋转 <button data-zoom="1.15" aria-label="放大">＋</button> <button data-zoom=".87" aria-label="缩小">−</button>';
      el("gesture").onclick=e=>{if(e.target.dataset.zoom)adjust(0,0,+e.target.dataset.zoom)};
      el("mode3d").textContent="仿真 · 三维回放";
      draw();
    }catch{fallback()}
    chooser.onchange=()=>{
      pause();
      points=runs[chooser.selectedIndex].points;
      duration=points.at(-1)[0];
      time.max=duration;
      time.value=0;
      plan.querySelector("polyline").setAttribute("points",points.map(([,x,y])=>x+","+(-y)).join(" "));
      draw();
    };
    chooser.disabled=false;
    ready=true;
    run.disabled=time.disabled=reset.disabled=false;
    if(requested || (!motion.matches && !location.hash && !document.hidden))run.click();
  }
})();
