// Shared scenery for the three 60 x 36 arenas. Coordinates are in pitch units.
// The ground is one continuous 8 px/unit map. Origin (640,256) is kick-off.
(function(global){
'use strict';
const art='./assets/arena/';
const themes={
 city:{
  sprites:[[3,2,61,64],[70,4,64,62],[138,27,64,39],[221,2,33,64]],
  stone:[0x372d49,0x725263,0xa67569,0xe1a875,0xffdc90],
  motes:[0xff81ac,0xffc6ca,0xffedab],shadow:0x123542,
  debris:[[.18,.5,.2],[.36,.24,.14]],scuff:['70,48,30','38,96,44','56,40,26']
 },
 volcano:{
  sprites:[[2,73,64,61],[71,70,62,64],[138,95,64,39],[217,70,42,64]],
  stone:[0x221831,0x413053,0x694871,0xa56a79,0xffb537],
  motes:[0xff671d,0xffab28,0xffef8a],shadow:0x1a092b,
  debris:[[.9,.32,.09],[.27,.17,.28]],scuff:['42,22,44','255,118,62','53,30,50']
 },
 glacier:{
  sprites:[[5,138,58,64],[74,138,55,64],[138,163,64,39],[219,138,38,64]],
  stone:[0x1d2b60,0x375089,0x5683bc,0x85c8e8,0xe6fcff],
  motes:[0x7eefff,0xcdffff,0xffffff],shadow:0x1e4e91,
  debris:[[.75,.96,1],[.3,.71,.92]],scuff:['48,103,160','220,252,255','108,207,247']
 }
};
function cards(){
 for(const button of document.querySelectorAll('#stadiumPick [data-stadium]')){
  const id=button.dataset.stadium;
  if(themes[id])button.style.setProperty('--md-thumb','url("'+art+id+'-gate.webp")');
 }
}

// Buffer the visible faces of the masonry and the frame in a single mesh.
// Pixel clusters remain unlit, like the adjacent sprites. +Z faces the audience.
function batch(T,root,name,params={}){
 const xyz=[],uv=[],rgb=[],index=[];
 const color=new T.Color();
 function quad(a,b,c,d,tint,rect=[0,0,1,1]){
  const j=xyz.length/3;
  xyz.push(...a,...b,...c,...d);
  color.setHex(tint).convertSRGBToLinear();
  for(let i=0;i<4;i++)rgb.push(color.r,color.g,color.b);
  const [l,t,r,h]=rect;
  uv.push(l,1-t,r,1-t,r,1-h,l,1-h);
  index.push(j,j+1,j+2,j+2,j+3,j);
 }
 function block(x,y,z,w,h,d,front,top=front){
  const l=x-w/2,r=x+w/2,b=y-h/2,u=y+h/2,n=z+d/2,f=z-d/2;
  if(h>0)quad([l,u,n],[r,u,n],[r,b,n],[l,b,n],front);
  if(d>0)quad([l,u,f],[r,u,f],[r,u,n],[l,u,n],top);
 }
 function finish(){
  const geom=new T.BufferGeometry();
  for(const [key,arr,n] of [['position',xyz,3],['uv',uv,2],['color',rgb,3]])
   geom.setAttribute(key,new T.Float32BufferAttribute(arr,n));
  geom.setIndex(index);
  const material=new T.MeshBasicMaterial({vertexColors:true,fog:false,toneMapped:false,side:T.DoubleSide,...params});
  const mesh=new T.Mesh(geom,material);
  mesh.name=name;root.add(mesh);return mesh;
 }
 return {quad,block,finish};
}

function build({THREE:T,cityG,mode,pitchMat,HX,HZ,GW,DUGX,SCENIC_TEXTURES}){
 const root=new T.Group();cityG.add(root);
 root.name='Arena · '+mode;
 const theme=themes[mode],s=theme.stone,hot=mode==='volcano',ice=mode==='glacier';
 const loader=new T.TextureLoader();
 let seed=2049;
 const random=()=>((seed=seed*16807%2147483647)-1)/2147483646;
 function texture(file){
  const tex=loader.load(art+file,undefined,undefined,()=>console.warn('Arena: '+file));
  tex.encoding=T.sRGBEncoding;tex.magFilter=tex.minFilter=T.NearestFilter;
  tex.generateMipmaps=false;SCENIC_TEXTURES.push(tex);
  return tex;
 }
 pitchMat.map=texture(mode+'-ground.png');
 pitchMat.needsUpdate=true;

 // The entrance stays at x=0 behind the last player's starting position.
 // Mirror only the outer landscape for wide screens, never the gate.
 const skyline=batch(T,root,'Portón',{map:texture(mode+'-gate.webp')});
 function panorama(x,end,u,v){
  const z=-28.15;
  skyline.quad([x,24.5,z],[end,24.5,z],[end,-.05,z],[x,-.05,z],0xffffff,[u,0,v,1]);
 }
 panorama(-38,38,0,1);
 for(const sign of [-1,1]){
  panorama(sign*38,sign*57,sign>0?1:0,sign>0?.75:.25);
  panorama(sign*57,sign*76,sign>0?.75:.25,sign>0?1:0);
 }
 const gate=skyline.finish();

 const stone=batch(T,root,'Gradas y porterías');
 const block=stone.block;
 const shade=batch(T,root,'Sombras de contacto',{transparent:true,opacity:.38,depthWrite:false});
 const grove=batch(T,root,'Vegetación y rocas',{map:texture('grove.png'),alphaTest:.53});
 const leaves=[];
 function prop(id,x,z,h,flip=false){
  const [a,b,w,d]=theme.sprites[id],half=h*w/d*.5;
  const uv=[a/272,b/204,(a+w)/272,(b+d)/204];
  if(flip)[uv[0],uv[2]]=[uv[2],uv[0]];
  const l=x-half,r=x+half;
  // Mesh vertices are pivoted from the foot of each drawing as the view tilts.
  grove.quad([l,h,z],[r,h,z],[r,0,z],[l,0,z],0xffffff,uv);
  leaves.push({h,z});
  for(let i=0;i<3;i++)
   shade.block(x+.12,.024,z+(i-1)*h*.075,half*(i===1?1.76:1.23),0,h*.075,theme.shadow);
 }
 // The two terraces have the same seating plan for all themes.
 for(const sign of [-1,1]){
  const cx=sign*DUGX,team=sign<0?0xe64846:0x368ce8;
  const trim=sign<0?0xff9670:0x7ce8ff;
  for(const [center,width,z,height] of [[cx,16.8,-24.1,1.3],[sign*35.25,15.6,-24.6,.48],[sign*35.25,15.6,-26.1,1.83]]){
   block(center,height*.5,z,width,height,2.7,s[0],s[2]);
   block(center,height-.07,z+.25,width+.18,.14,2.36,s[2],s[3]);
   for(let i=-4;i<=4;i++){
    block(center+i*width/9,height*.46,z+1.39,width/9-.075,height*.72,.09,s[1],s[2]);
    block(center+i*width/9,height+.02,z+.88,width/9-.06,.04,.82,s[2],s[4]);
   }
   block(center,height+.35,z-1.06,width,.73,.35,s[1],s[4]);
   block(center,height+.37,z-.86,width-.18,.28,.08,team,trim);
   shade.block(center,.022,z+1.55,width+.45,0,.85,theme.shadow);
  }
  // Short pennants, piers and planters leave the walk-in corridor open.
  for(const x of [5.3,21.6,27.9,42.6]){
   const z=x>22?-22.3:-21.7;
   block(sign*x,.96,z,.92,1.92,.94,s[1],s[3]);
   block(sign*x,1.93,z,1.08,.25,1.08,s[3],s[4]);
   block(sign*x,.99,z+.49,.50,1.1,.06,team,trim);
  }
  for(const x of [6.6,10.1,13.65,17.2,20.25,30.5,34,37.7,41])
   prop(2,sign*x,-20.2,1.85+random()*.42,sign>0);
  prop(3,sign*4.64,-22.1,4.1,sign>0);
  prop(0,sign*24.7,-23.2,6.4);
  prop(1,sign*24,-20.9,3.8,true);
  prop(3,sign*26.35,-20.9,3.6,sign<0);
  // Both touchlines are planted outside the playable rectangle, including
  // when the camera follows the ball to a corner.
  for(const dir of [-1,1]){
   for(let i=0;i<4;i++){
    const kind=i===2&&mode!=='city'?1:2;
    prop(kind,sign*(HX+1.64),dir*(8.2+2.72*i),1.65+.31*random()+(kind===1?.54:0),i%2===1);
   }
   prop(3,sign*(HX+2.36),dir*17.85,3.28,sign<0);
   prop(3,sign*(HX+4.26),dir*6.95,3.31,sign<0);
   prop(0,sign*36.7,dir*13.25,6.2+.85*random(),sign<0);
   prop(1,sign*35.75,dir*9.35,3.85,sign<0);
   prop(2,sign*35.66,dir*3.2,2.67);
   prop(1,sign*35.8,dir*17.65,4.6,true);
   // Low side stones directly beside the net.
   block(sign*32.98,.23,dir*3,1,.46,5.9,s[0],s[2]);
   block(sign*32.98,.49,dir*3,1.05,.13,5.7,s[3],s[4]);
  }
  for(let i=0;i<10;i++){
   prop(random()>.68?1:0,sign*(47+random()*3),-21+i*5.4,5+random()*4,sign>0);
   prop(i%3===0?1:0,sign*(54+random()*3),-21+i*5.7,7+random()*4,sign<0);
  }
  for(let i=0;i<13;i++){
   prop(2,sign*(1.4+2.86*i),HZ+5.1,1.52+random()*.41,i%2===0);
  }
  for(let i=0;i<11;i++){
   const x=sign*(2.7+5.45*i),z=38+random()*4;
   prop(random()>.64?1:0,x,z,5.5+random()*3,sign<0);
   prop(random()>.48?1:0,x+2.7,z+6,6.6+random()*3,sign>0);
   prop(2,x-1.2,z+9,3.5+random()*2);
   prop(random()>.5?1:0,x+random()*2,z+17,7.2+random()*4,sign>0);
  }
  // Foreground stone parapet and hanging team colours.
  for(let i=0;i<24;i++){
   const x=sign*(1.35+2.7*i);
   block(x,.68,25,2.7,1.36,1.6,s[0],s[1]);
   block(x,.81,25.82,2.59,.88,.08,s[2],s[3]);
   block(x,1.5,25,2.61,.3,1.74,s[3],s[4]);
   if(i%4===1){
    prop(3,x,26,3.2,sign>0);
    block(x,.29,26.14,1.65,.56,.17,s[0],s[3]);
   }else{
    block(x,.91,25.92,1.9,1.03,.08,team,trim);
    block(x,.46,25.99,1.94,.15,.08,s[4]);
    block(x,.93,25.99,.32,.37,.08,trim);
   }
  }
 }
 const plantMesh=grove.finish();
 const dark=0x332a4d,pearl=0xfff4da;
 const nets=batch(T,root,'Red trenzada',{transparent:true,opacity:.58,depthWrite:false});
 for(const sign of [-1,1]){
  const line=sign*HX,back=sign*(HX+2.5),mid=(line+back)/2;
  const band=sign<0?0xe54349:0x3885e4;
  // From above the leading crossbar sits precisely over the goal line.
  shade.block(mid,.031,0,2.62,0,2*GW+.35,0x161432);
  for(const end of [-GW,GW]){
   block(line,1.8,end,.44,3.6,.44,dark);
   block(line,1.8,end+.04,.27,3.60,.44,pearl);
   block(back,1.74,end,.22,3.48,.22,dark,s[3]);
   block(mid,.11,end,2.56,.22,.24,dark,pearl);
   block(mid,3.53,end,2.62,.21,.29,dark,pearl);
   for(let j=1;j<5;j++)nets.block(line+sign*j*.5,1.74,end,.052,3.48,0,pearl);
   for(let j=1;j<7;j++)nets.block(mid,j*.5,end,2.5,.05,0,pearl);
  }
  block(back,3.48,0,.27,.32,GW*2+.32,dark,band);
  block(line,3.60,0,.44,.39,GW*2+.36,dark,dark);
  block(line,3.80,0,.25,.05,GW*2+.21,pearl,pearl);
  for(const dir of [-1,1])for(let k=0;k<2;k++)
   block(line,3.84,dir*(GW-.24-.68*k),.37,.05,.35,band);
  for(let j=1;j<5;j++)nets.block(line+sign*j*.5,3.48,0,.06,0,GW*2,pearl);
  for(let j=-10;j<=10;j++)nets.block(mid,3.48,j*.5,2.50,0,.064,pearl);
 }
 const walls=stone.finish();shade.finish().renderOrder=-2;nets.finish().renderOrder=1;

 // Reduce to a single draw call for the drifting petals, sparks or ice dust.
 const count=82,positions=new Float32Array(count*3),colors=new Float32Array(count*3);
 const seeds=[];
 for(let i=0;i<count;i++){
  new T.Color(theme.motes[i%3]).convertSRGBToLinear().toArray(colors,i*3);
  const side=i%2?1:-1;
  seeds.push({x:i<52?side*(31+random()*9):random()*82-41,z:i<52?random()*36-18:side*(20+random()*4),phase:random(),speed:.11+random()*.14});
 }
 const geom=new T.BufferGeometry(),attr=new T.BufferAttribute(positions,3);
 geom.setAttribute('position',attr);geom.setAttribute('color',new T.BufferAttribute(colors,3));
 const dust=new T.Points(geom,new T.PointsMaterial({size:2,vertexColors:true,sizeAttenuation:false,depthWrite:false,transparent:true,opacity:.9,toneMapped:false,fog:false}));
 dust.frustumCulled=false;dust.name='Aire';root.add(dust);
 const lava=hot ? global.PMD_VOLCANO_FX?.build({THREE:T,scene:root,HX,HZ,SCENIC_TEXTURES}) : null;
 let tilt=-1;
 function orient(mix){
  if(mix===tilt)return;
  tilt=mix;
  const pos=plantMesh.geometry.attributes.position;
  // Tip the cutouts up towards the camera, with a small footprint at full tilt.
  const a=mix*1.39,dy=Math.cos(a),dz=Math.sin(a);
  for(let i=0;i<leaves.length;i++){
   const {h,z}=leaves[i];
   for(let j=i*4;j<i*4+2;j++){
    pos.setY(j,h*dy);pos.setZ(j,z-h*dz);
   }
  }
  pos.needsUpdate=true;
 }
 function tick(dt,t,weather){
  // Match the field when a storm passes, without tinting the players.
  const light=weather ? 1-.32*weather.cloud-.24*weather.dark : 1;
  gate.material.color.setScalar(light);
  walls.material.color.setScalar(light);
  plantMesh.material.color.setScalar(light);
  lava?.tick(dt,t);
  const time=t*.001;
  for(let i=0;i<count;i++){
   const e=seeds[i],f=(e.phase+time*e.speed)%1;
   const wave=Math.sin(time*1.6+i*3);
   attr.setXYZ(i,e.x+wave*.8,(hot?f:1-f)*6+.14,e.z+(hot?-1:1)*(f-.5)*4+wave*.3);
  }
  attr.needsUpdate=true;
 }
 return {orient,tick};
}
global.PixelArena={build,cards,themes};
})(window);
