// 正交投影。固定几何只上传一次，机器人位置由顶点着色器更新。
export function scene(canvas,geometry,points,goal){
  const gl=canvas.getContext("webgl",{alpha:true,antialias:true});
  if(!gl)throw Error("无法初始化三维视图");
  const program=gl.createProgram();
  function shader(type,source){
    const s=gl.createShader(type);
    gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);
  }
  shader(gl.VERTEX_SHADER,`
    attribute vec4 point;
    attribute vec3 color;
    uniform vec2 robot,scale,heading;
    uniform vec4 rotation;
    varying vec3 tint;
    void main(){
      vec2 body=mat2(heading.x,heading.y,-heading.y,heading.x)*point.xy;
      vec2 p=mix(point.xy,body+robot,point.w);
      float x=dot(p,rotation.xy);
      float y=dot(p,vec2(-rotation.y,rotation.x));
      float z=point.z-.32;
      gl_Position=vec4(vec2(x,y*rotation.z+z*rotation.w)*scale,(y*rotation.w-z*rotation.z)*.08,1.);
      tint=color;
    }`);
  shader(gl.FRAGMENT_SHADER,`precision mediump float; varying vec3 tint;
    void main(){gl_FragColor=vec4(tint,1.);}`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error("着色器连接失败");
  gl.useProgram(program);
  const vertices=[];
  let moving=0;
  function quad(a,b,c,d,rgb,light=1){
    const color=rgb.map(v=>v*light/255);
    for(const v of [a,b,c,a,c,d])vertices.push(...v,moving,...color);
  }
  function box(x,y,z,w,d,h,color){
    const a=[x-w/2,y-d/2,z],b=[x+w/2,y-d/2,z],c=[x+w/2,y+d/2,z],e=[x-w/2,y+d/2,z];
    const top=[a,b,c,e].map(([u,v])=>[u,v,z+h]);
    quad(...top,color);
    if(h) [a,b,c,e].forEach((p,i,base)=>{
      const j=(i+1)%4;
      quad(p,base[j],top[j],top[i],color,i%2?.55:.76);
    });
  }
  box(0,0,-.2,8.13,6.13,.2,[32,65,77]);
  for(let n=-7;n<=7;n++){
    box(n/2,0,.004,.012,6,0,[50,87,98]);
    if(Math.abs(n)<6)box(0,n/2,.004,8,.012,0,[50,87,98]);
  }
  for(const {name,x,y,z,w,d,h} of geometry){
    if(["window","lintel"].includes(name))continue;
    const wall=h>2;
    const height=wall?.23:h;
    box(x+.06,y-.08,.009,w+.08,d+.08,0,[23,48,60]);
    box(x,y,z,w,d,height,wall?[100,144,158]:[119,157,172]);
    box(x,y,z+height,w,d,.028,wall?[148,195,201]:[201,223,227]);
  }
  for(let i=1;i<points.length;i++){
    const [,x,y]=points[i-1],[,u,v]=points[i];
    const len=Math.hypot(u-x,v-y);
    if(!len)continue;
    const a=(v-y)*.035/len,b=(x-u)*.035/len;
    quad([x+a,y+b,.03],[x-a,y-b,.03],[u-a,v-b,.03],[u+a,v+b,.03],[86,255,204]);
  }
  const mint=[95,255,204],orange=[255,169,78];
  function ring(x,y,r,z,color){
    const at=(i,r)=>[x+r*Math.cos(i*Math.PI/24),y+r*Math.sin(i*Math.PI/24),z];
    for(let i=0;i<48;i++)quad(at(i,r),at(i+1,r),at(i+1,r-.034),at(i,r-.034),color);
  }
  ring(-2.5,0,.19,.04,mint);
  ring(...goal,.26,.04,orange);
  box(...goal,.05,.14,.14,.14,orange);
  moving=1;
  ring(0,0,.42,.055,mint);
  box(0,0,.06,.38,.34,.24,[235,248,255]);
  for(const y of [-.19,.19])box(0,y,.05,.28,.08,.19,[13,29,42]);
  box(0,0,.3,.19,.19,.12,mint);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  function bind(){
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    for(const [name,n,offset] of [["point",4,0],["color",3,16]]){
    const loc=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc,n,gl.FLOAT,false,28,offset);
  }
  }
  const [robot,rotation,scale,heading]=["robot","rotation","scale","heading"].map(k=>gl.getUniformLocation(program,k));
  gl.enable(gl.DEPTH_TEST);
  return (x,y,angle,elevation,zoom,yaw)=>{
    bind();
    gl.uniform2f(heading,Math.cos(yaw),Math.sin(yaw));
    const ratio=Math.min(devicePixelRatio,2);
    const w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio);
    if(!w||!h)return;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    gl.viewport(0,0,w,h);
    const k=Math.min(w/10.5,h/7.95)*2*zoom;
    gl.uniform2f(scale,k/w,k/h);
    gl.uniform2f(robot,x,y);
    gl.uniform4f(rotation,Math.cos(angle),Math.sin(angle),Math.sin(elevation),Math.cos(elevation));
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES,0,vertices.length/7);
  };
}
