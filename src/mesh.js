import {ShapeUtils,Vector2,Vector3} from 'three'
import {basis,bendInfo,islands} from './model.js'

export function world(q,point,t){
  const [u,v,n]=basis[q.axis],out=q.pos.slice()
  let [x,y,z]=point
  if(q.bend){
    const {start,end,radius}=q.curve||bendInfo(q)
    const s=Math.min(end,Math.max(start,x)),a=(s-start)/radius
    const r=radius-z+t/2
    z=radius+t/2-Math.cos(a)*r+(x-s)*Math.sin(a)
    x=start+Math.sin(a)*r+(x-s)*Math.cos(a)
  }
  out[u]+=x;out[v]+=y;out[n]+=z
  return out
}

// Split both skins and all cut walls at identical stations along the bend.
function split(poly,x){
  const l=[],r=[]
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length]
    if(a[0]<=x)l.push(a)
    if(a[0]>=x)r.push(a)
    if((a[0]-x)*(b[0]-x)<0){
      const k=(x-a[0])/(b[0]-a[0])
      const c=[x,a[1]+k*(b[1]-a[1]),a[2]+k*(b[2]-a[2])]
      l.push(c);r.push(c)
    }
  }
  return [l,r]
}
export function mesh(q,t){
  const triangles=[],cuts=[]
  if(q.bend){
    q.curve=bendInfo(q)
    const n=Math.ceil(q.bend.angle/5)
    for(let i=0;i<=n;i++)cuts.push(q.curve.start+i*q.curve.length/n)
  }
  const fan=(poly,side)=>{
    for(let i=2;i<poly.length;i++){
      const local=[poly[0],poly[i-1],poly[i]]
      if(q.axis!==2)local.reverse()
      const vertices=local.map(p=>world(q,p,t))
      const [a,b,c]=vertices.map(p=>new Vector3(...p))
      const normal=b.sub(a).cross(c.sub(a))
      if(normal.lengthSq()>1e-16)triangles.push({vertices,normal:normal.normalize().toArray(),local,side})
    }
  }
  function emit(poly,side=false){
    for(const x of cuts){
      if(poly.every(p=>p[0]<=x))break
      if(poly.every(p=>p[0]>=x))continue
      const [left,right]=split(poly,x)
      fan(left,side);poly=right
    }
    fan(poly,side)
  }
  for(const [outer,...holes] of islands(q.paths)){
    const v=g=>g.map(p=>new Vector2(...p))
    const pts=[outer,...holes].flat()
    for(const f of ShapeUtils.triangulateShape(v(outer),holes.map(v))){
      emit(f.map(i=>[...pts[i],t]))
      emit(f.map(i=>[...pts[i],0]).reverse())
    }
    for(const ring of [outer,...holes])ring.forEach((a,i)=>{
      const b=ring[(i+1)%ring.length]
      emit([[...a,0],[...b,0],[...b,t],[...a,t]],true)
    })
  }
  return triangles
}
export function stl(parts,t){
  const tris=parts.flatMap(q=>mesh(q,t))
  const data=new DataView(new ArrayBuffer(84+50*tris.length))
  data.setUint32(80,tris.length,true)
  let at=84
  for(const tri of tris){
    for(const [x,y,z] of [tri.normal,...tri.vertices]){
      for(const value of [x,-z,y]){data.setFloat32(at,value,true);at+=4}
    }
    at+=2
  }
  return data.buffer
}
