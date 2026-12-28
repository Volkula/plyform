import test from 'node:test'
import assert from 'node:assert/strict'
import {compute,preset,layout,area,rect,snap,bounds} from '../src/model.js'
import {mesh,stl} from '../src/mesh.js'
import {dxf,svg,readVector} from '../src/io.js'
for(const t of [3,4]) for(const type of ['tray','shelf','box','bend','blank']) test(type+' '+t+'mm',()=>{
  const p={...preset(type),t}
  const parts=compute(p)
  for(const q of parts){
    assert.deepEqual(q.warnings,[])
    assert.ok(q.paths.reduce((s,g)=>s+area(g),0)>0)
    assert.ok(mesh(q,t).length>=12)
  }
  const sheets=layout(parts,p.sheetW,p.sheetH)
  assert.equal(sheets.flat().length,parts.length)
  const data=new DataView(stl(parts,t))
  assert.equal(data.byteLength,84+data.getUint32(80,true)*50)
})
test('adjacent panels have complementary cuts and no double volume',()=>{
  const p={...preset('blank'),fit:0}
  p.extra.push(snap(compute(p)[0],2,p.t,'other'))
  const [a,b]=compute(p)
  assert.ok(a.notches.length&&b.notches.length)
  const lost=[a,b].reduce((s,q)=>s+q.w*q.h-q.paths.reduce((v,g)=>v+area(g),0),0)
  assert.ok(Math.abs(lost-p.t*a.h)<1e-6)
})
test('kerf on perimeter and hole, thin web location',()=>{
  const p=preset('blank')
  p.extra[0].cuts=[{kind:'rect',x:11,y:20,w:20,h:10}]
  const [q]=compute(p)
  assert.equal(bounds(q.tool).w,200.15)
  assert.equal(bounds(q.tool.filter(g=>area(g)<0)).w,19.85)
  assert.ok(q.risks.length)
  assert.ok(bounds(q.risks).w<=1.1)
})
test('DXF round trip, SVG in millimetres',async()=>{
  const sheet=layout(compute(preset('tray')),600,400)[0]
  const groups=await readVector(dxf(sheet,600,400),'dxf')
  assert.deepEqual(groups.map(g=>bounds(g).w).sort(),sheet.map(({q})=>bounds(q.tool).w).sort())
  assert.match(svg(sheet,600,400),/width="600mm"/)
})
test('reject oversize, do not silently crop',()=>{
  assert.throws(()=>layout(compute(preset('blank')),100,100))
})

