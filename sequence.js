"use strict";
(async () => {
  const mode = $("realMode"), slider = $("realSeek"), status = $("realStatus");
  try {
    const res = await fetch("data/sequence.json");
    if (!res.ok) throw Error("missing");
    const bytes = await res.arrayBuffer();
    const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))]
      .map(b => b.toString(16).padStart(2,"0")).join("");
    if (hash !== "25e8b38e6da23fb1f768697e4dffbd981b13b54965f5b0f008052add5f0841a2") throw Error("digest");
    const data = JSON.parse(new TextDecoder().decode(bytes));
    const X = x => 155 + x*7, Y = z => 298 - z*5;
    const plot = (method,index) => {
      const rows = data[mode.value + "-" + method].frames;
      const ink = method === "F" ? "#ffbe75" : "#60e2d1";
      const focus = mode.value==="joint" ? 1 : index>=40 && method==="F" ? 12 : 2;
      let svg = '<svg role="img" aria-label="0010 '+method+'" viewBox="0 0 300 335" font-size="16" fill="#d9e7e9">';
      svg += '<text x="14" y="26" font-weight="bold" fill="'+ink+'">'+method+'</text><text x="285" y="26" text-anchor="end">z ↑ · x → (m)</text>';
      for (let z=0; z<=50; z+=10) svg += '<path stroke="#38505b" d="M42 '+Y(z)+'h226"/><text x="10" y="'+(Y(z)+5)+'">'+z+'</text>';
      for (const x of [-15,0,15]) svg += '<path stroke="#38505b" d="M'+X(x)+' 48v250"/><text x="'+X(x)+'" y="323" text-anchor="middle">'+x+'</text>';
      let label = t("无目标轨迹","No focus track");
      for (const [id,x,z,miss] of rows[index]) {
        const color = id === focus ? ink : "#a2b3c3";
        const points = [];
        for (let i=index; i>=Math.max(0,index-9); i--) {
          const r=rows[i].find(v=>v[0]===id);
          if (!r) break;
          points.push(X(r[1])+","+Y(r[2]));
        }
        svg += '<polyline points="'+points.join(" ")+'" stroke="'+color+'" stroke-width="2" fill="none"/>';
        svg += '<circle cx="'+X(x)+'" cy="'+Y(z)+'" r="'+(id===focus?6:3)+'" stroke="'+color+'" stroke-width="2" fill="'+(miss?"#10232d":color)+'"/>';
        if(id===focus) {
          svg += '<text x="'+Math.min(X(x)+10,240)+'" y="'+(Y(z)-8)+'" fill="'+ink+'">#'+id+'</text>';
          label = '#'+id+' · x '+x.toFixed(2)+' m · z '+z.toFixed(2)+' m';
        }
      }
      return "<div>"+svg+"</svg>"+label+"</div>";
    };
    mode.value = p.get("road")==="both20" ? "both20" : "joint";
    slider.value = /^([0-9]|[1-4][0-9]|50)$/.test(p.get("scan")) ? p.get("scan") : mode.value==="joint" ? 2 : 40;
    function draw() {
      const i=Number(slider.value), gap=mode.value==="both20";
      $("realTime").textContent="#"+i+" · "+(i/10).toFixed(1)+" s";
      $("realPlots").innerHTML=plot("F",i)+plot(gap?"F24":"QI",i);
      $("realPrev").disabled=i===0;
      $("realNext").disabled=i===50;
      status.textContent=gap ? t("第 20–39 帧断流。第 40 帧 F24 找回 ID 2，F 在第 40 帧已创建 ID 12，第 42 帧才首次与真值匹配（IoU ≥ 0.25）。","No input on frames 20–39. F24 recovers ID 2 on frame 40. F creates ID 12 on frame 40. Its first ground-truth match (IoU ≥ 0.25) comes on frame 42.") : t("第 2 帧两组都更新了 ID 1。只有 F 达到 0.25 的诊断阈值。","Both update ID 1 on frame 2. Only F clears the 0.25 diagnostic threshold.");
      p.set("road",mode.value); p.set("scan",String(i)); sync();
    }
    mode.onchange=()=>{slider.value=mode.value==="joint"?2:40;draw();};
    slider.oninput=draw;
    $("realNext").onclick=()=>{slider.stepUp();draw();};
    $("realPrev").onclick=()=>{slider.stepDown();draw();};
    draw();
    $("realControls").hidden=false;
  } catch {
    status.textContent=t("无法核实序列数据。请查看下方案例。","Could not verify the sequence. See the case notes below.");
  }
})();
