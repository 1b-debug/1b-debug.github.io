const assert=require("node:assert/strict")
module.exports=async (browser,url)=>{
  for(const width of [1366,390,320]){
    const page=await browser.newPage({viewport:{width,height:850}, reducedMotion:"reduce"})
    page.setDefaultTimeout(8000)
    const errors=[]
    page.on("pageerror",e=>errors.push(e.message))
    if(width===320)await page.addInitScript(()=>HTMLCanvasElement.prototype.getContext=()=>null)
    await page.route("**/m01.json",async r=>{await new Promise(done=>setTimeout(done,400));await r.continue()})
    await page.goto(url+"?lang=en")
    assert.equal(await page.locator("html").getAttribute("lang"),"zh-CN")
    await page.waitForSelector("#run:enabled")
    const mode=await page.innerText("#mode3d")
    console.log(width,mode,await page.evaluate(()=>[document.body.scrollWidth,document.documentElement.clientWidth]))
    assert.equal(await page.innerText("#run"),"播放")
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
    await page.locator("#time3d").press("End")
    assert.equal(await page.innerText("#stamp"),"13.7 秒")
    for (const [index,end] of [[1,"11.7 秒"],[2,"55.7 秒"],[0,"13.7 秒"]]){
      await page.selectOption("#navRoute",{index})
      assert.equal(await page.innerText("#stamp"),"0.0 秒")
      await page.locator("#time3d").press("End")
      assert.equal(await page.innerText("#stamp"),end)
    }
    await page.click("#reset3d")
    if(width===320)assert(mode.includes("平面"))
    if(mode.includes("三维")){
      const c=page.locator("#viewport canvas")
      await c.press("ArrowLeft")
      await c.press("+")
      await c.press("Space")
      assert.equal(await page.innerText("#run"),"暂停")
      const fps=await c.evaluate(el=>new Promise(done=>{
        let start,n=0
        function rotate(t){
          start??=t
          el.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight"}))
          if(t-start<1600){n++;requestAnimationFrame(rotate)}
          else done((n*1000/(t-start)).toFixed(1))
        }
        requestAnimationFrame(rotate)
      }))
      console.log("旋转与播放帧率",fps)
    }else await page.click("#run")
    await page.waitForFunction(()=>+document.querySelector("#time3d").value>.05)
    for (const [index,end] of [[1,"11.7 秒"],[2,"55.7 秒"],[0,"13.7 秒"]]){
      await page.selectOption("#navRoute",{index})
      assert.equal(await page.innerText("#stamp"),"0.0 秒")
      await page.locator("#time3d").press("End")
      assert.equal(await page.innerText("#stamp"),end)
    }
    await page.click("#reset3d")
    await page.evaluate(()=>scrollTo(0,0))
    await page.screenshot({path:"output/site"+width+".png"})
    await page.click("#realNext")
    assert.equal(await page.inputValue("#realSeek"),"3")
    assert.equal(await page.locator("#stage svg").count(),8)
    const invalid=await page.evaluate(()=>Array.from(document.links).filter(a=>a.getAttribute("href")?.startsWith("#")&&!document.getElementById(a.hash.slice(1))).map(a=>a.hash))
    assert.deepEqual(invalid,[])
    for(const path of ["lab/","data/m01.json","replay.mp4","contact.png","data/paired.json","data/counts.json"])assert((await page.request.get(url+path)).ok())
    assert.deepEqual(errors,[])
    await page.close()
  }
}
