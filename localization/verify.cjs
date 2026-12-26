const assert=require('node:assert/strict')
const fs=require('node:fs')
const crypto=require('node:crypto')
const raw=fs.readFileSync(require.resolve('./records.json'))
assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'a9bf9dbd99037feae648cbb38afe74af210790556e744da86a083256add204f1')
const data=JSON.parse(raw)
assert.equal(data.seed,8201)
assert.equal(data.dt,.1)
assert.deepEqual(data.missing,[31,32,33,34,35,36])
assert.equal(Object.keys(data.cells).length,32)
for(const [key,cell] of Object.entries(data.cells)){
  assert.match(key,/^(diff|car)-[01]-[01]-[01]-[12]$/)
  assert.match(cell.source,/^[a-f0-9]{64}$/)
  assert.deepEqual(Object.keys(cell.tracks).sort(),['ckf','ekf','fixed2','fixed4','pf','scaled','search','sqrt','ukf'])
  assert.equal(cell.truth.length,50)
  assert(cell.truth.every(p=>p.length===2&&p.every(Number.isFinite)))
  for(const track of Object.values(cell.tracks)){
    assert.equal(track.length,50)
    for(const p of track){
      assert.equal(p.length,5)
      assert(p.every(Number.isFinite))
      const [,,a,b,c]=p
      assert(a>=0&&c>=0&&a*c>=b*b-1e-12)
    }
  }
}
const html=fs.readFileSync(require.resolve('./index.html'),'utf8')
function example(model,method){
  const c=data.cells[model+'-0-1-1-1']
  const error=c.tracks[method].map(([x,y],i)=>1000*Math.hypot(x-c.truth[i][0],y-c.truth[i][1]))
  return {last:Math.round(error.at(-1)),rms:Math.sqrt(error.reduce((a,x)=>a+x*x,0)/error.length)}
}
const diff=Math.abs(example('diff','ekf').rms-example('diff','scaled').rms)
const a=example('car','scaled'), b=example('car','ekf')
assert(html.includes('归一化回溯与 EKF 的全段 RMSE 相差约 '+diff.toFixed(1)+' 毫米'))
assert(html.includes('归一化回溯的终点误差为 '+a.last+' 毫米，低于 EKF 的 '+b.last+' 毫米'))
assert(html.includes('全段 RMSE 为 '+a.rms.toFixed(1)+' 毫米，高于 EKF 的 '+b.rms.toFixed(1)+' 毫米'))
console.log('32 组、288 条轨迹、14400 个位置及二维协方差、影片配文通过')
