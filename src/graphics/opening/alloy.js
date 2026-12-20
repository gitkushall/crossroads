import * as T from 'three';
import { GB, pillow } from '../core/build.js';

// Unit radius, outboard face along +Z. Share all three batches across axles.
let template;
export function alloy() {
  if(template) return template.clone();
  template=new T.Group();
  const rubber=new GB(), steel=new GB(), rim=new GB();
  const lathe=(b,points,color)=>b.add(new T.LatheGeometry(points.map(([r,z])=>new T.Vector2(r,z)),64)
    .rotateX(Math.PI/2),new T.Matrix4(),color);
  lathe(rubber,[[.73,-.31],[.89,-.32],[.972,-.276],[1,-.215],[1,-.135],[.978,-.125],
    [.978,-.104],[1,-.094],[1,-.018],[.98,-.01],[.98,.01],[1,.018],[1,.094],
    [.978,.104],[.978,.125],[1,.135],[1,.215],[.985,.253],[.945,.296],[.866,.329],
    [.81,.333],[.736,.31]],0x222329);
  lathe(rim,[[.724,.28],[.728,-.32],[.753,-.32],[.753,.309],[.739,.325],[.713,.313],[.708,.28]],0xd4dae0);
  const ring=(b,r,z,w,c)=>b.put(new T.TorusGeometry(r,w,6,64),0,0,z,0,1,1,1,c);
  ring(rubber,.89,.324,.008,0x15151a);
  ring(rubber,.81,.333,.008,0x343539);
  const disc=(b,r,z,w,c,n=48)=>b.put(new T.CylinderGeometry(r,r,w,n),0,0,z,0,1,1,1,c,Math.PI/2);
  disc(steel,.63,.085,.069,0x85868b);
  disc(steel,.314,.123,.077,0x35363b);
  disc(rim,.193,.224,.156,0xc3cad1);
  disc(rim,.112,.306,.021,0x20212a);
  ring(rim,.111,.316,.009,0xe5e7ef);
  steel.put(pillow(.18,.48,.145,.049),-.5,0,.143,0,1,1,1,0xe42d1c);
  const hole=new T.CircleGeometry(.018,7);
  for(let i=0;i<28;i++) for(const r of [.489,.561]) {
    const a=i*Math.PI/14+r;
    steel.put(hole,r*Math.sin(a),r*Math.cos(a),.121,0,1,1,1,0x16171a);
  }
  const spoke=pillow(.062,.574,.061,.014);
  for(let i=0;i<5;i++) {
    const a=i*Math.PI*.4;
    rim.put(new T.CylinderGeometry(.027,.027,.028,6),.151*Math.sin(a),.151*Math.cos(a),.309,0,1,1,1,0x393a40,Math.PI/2);
    for(const side of [-1,1]) {
      const t=a+side*.147;
      rim.put(spoke,.434*Math.sin(t),.434*Math.cos(t),.252,0,1,1,1,0xe7e9ef,.123,-a-side*.246);
    }
  }
  for(const [b,metalness,roughness] of [[rubber,0,.68],[steel,.5,.36],[rim,.81,.19]]) {
    template.add(new T.Mesh(b.build(),new T.MeshStandardMaterial({vertexColors:true,metalness,roughness,side:T.DoubleSide})));
  }
  return template.clone();
}
