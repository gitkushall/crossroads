import * as T from 'three';
import { GB, UBOX, tex } from '../core/build.js';
import { MAT } from '../world/materials.js';

// The orange saloon on the title screen is the player's closed-course car.
// Reuse the same wing, splitter and diffuser in the garage and on the grid.
let trim, labels, plates;
function build() {
  const b=new GB(), black=0x15161e;
  b.put(UBOX,-2.05,1.034,0,0,.245,.043,1.77,black,0,-.07);
  b.box(-2.318,.41,0,.105,.156,1.355,black);
  b.box(-2.295,.22,0,.129,.099,1.375,black);
  b.box(2.21,.17,0,.412,.051,1.606,black);
  for(let j=-3;j<=3;j++) b.box(-2.323,.236,j*.098,.179,.169,.021,black);
  const pipe=new T.CylinderGeometry(1,1,1,14);
  for(const side of [-1,1]) {
    b.box(-2.02,.97,side*.566,.118,.12,.05,black);
    b.box(-2.072,1.027,side*.87,.267,.099,.024,black);
    b.box(0,.218,.891*side,2,.094,.075,black);
    b.box(2.02,.211,side*.62,.57,.166,.31,black);
    b.box(-2.338,.65,side*.59,.01,.246,.396,black);
    b.put(pipe,-2.302,.235,side*.47,0,.059,.185,.059,0x9a9ea2,0,Math.PI/2);
    b.put(pipe,-2.311,.235,side*.47,0,.046,.185,.046,black,0,Math.PI/2);
  }
  trim=b.build();
  const map=tex(256,64,g=>{
    g.fillStyle='white';g.fillRect(0,0,256,64);
    g.fillStyle='#10111b';g.textAlign='center';g.font='900 54px Arial';
    g.fillText('CR 01',128,52);
  });
  labels=new T.MeshBasicMaterial({map,vertexColors:true,toneMapped:false});
  const p=new GB();
  for(const [x,y,w,colour] of [[-2.36,.58,.245,0xffbb2a],[2.36,.44,-.245,0xfff9ee]]) {
    p.quad([x,y+.063,-w],[x,y-.063,-w],[x,y-.063,w],[x,y+.063,w],[[0,1],[0,0],[1,0],[1,1]],colour);
  }
  plates=p.build();
}

export function raceSaloon() {
  if(!trim) build();
  const group=new T.Group();
  group.name='CR 01';
  group.add(new T.Mesh(trim,MAT.car),new T.Mesh(plates,labels));
  return group;
}
