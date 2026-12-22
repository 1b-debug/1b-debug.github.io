// 使用本地 Edge，服务仅监听回环地址。
const {chromium}=require('playwright-core')
const {spawn}=require('node:child_process')
const fs=require('node:fs')
const url='http://127.0.0.1:18427/'
async function run(){
 const server=spawn('python',['-m','http.server','18427','--bind','127.0.0.1'],{stdio:'ignore',windowsHide:true})
 let browser
 try {
  browser=await chromium.launch({channel:'msedge'})
  console.log(browser.version())
  const page=await browser.newPage()
  page.setDefaultTimeout(7500)
  page.on('pageerror',e=>{console.error(e);process.exitCode=1})
  await page.goto(url)
  const task=process.argv[2]
  if(task==='materials')return await require('./materials.test.cjs')(browser,url)
  if(task==='navigation')return await require('./navigation.test.cjs')(browser,url)
  if(!['capture','browser-check'].includes(task))throw Error('未知任务')
  console.log(await eval('('+fs.readFileSync(__dirname+'/'+task+'.js','utf8')+')')(page))
 } finally {server.kill();await browser?.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
