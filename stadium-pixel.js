// Shared scenery for the three 60 x 36 arenas. Coordinates are in pitch units.
// Terrain covers 160 × 96 world units, with the pitch centred at (0,0).
(function(global){
'use strict';
const art='./assets/arena/';
const plates={volcano:'basalto',city:'puentes',glacier:'fiordo'};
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
// A low broadcast angle keeps both goals the same size. The taller desktop
// frame can reveal more of the terraces. Wide phones retain a closer crop.
function matchView(aspect,halfHeight,touch){
  // The two arches are 70 units apart. Leave a margin at either end
  // while preserving the closer crop on short touch screens.
  const span=Math.min(67,Math.max(26,84.8/aspect),Math.max(touch?32.3:35.5,(touch?74.2:80.4)/aspect));
  const halfWidth=.5*span*aspect;
  const depth=Math.min(.63,(touch ? .463 : viewSin)+Math.max(0,span-46)*.007);
  const offset=Math.min(4.05,span*.5-depth*18-3.04);
  const introSpan=Math.max(span+1.2,Math.min(54,Math.max(42,88/aspect)));
  return {
   zoom:2*halfHeight/span,intro:Math.max(2*halfHeight/introSpan,2*halfHeight/Math.max(26,85.8/aspect)),
   y:145*depth,z:145*Math.sqrt(1-depth*depth),lookZ:-offset/depth,
   tilt:Math.asin(depth)/1.39,touch,
   pan:halfWidth<33?33-halfWidth:Math.max(0,Math.min(2.55,42.96-halfWidth)),
   tracking:Math.max(.09,(33-halfWidth)/30)
  };
 }
function cards(){
 for(const button of document.querySelectorAll('#stadiumPick [data-stadium]')){
  const id=button.dataset.stadium;
  if(themes[id])button.style.setProperty('--md-thumb','url("'+art+plates[id]+'.webp'+'")');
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

// The banks, water, bridge openings and bleachers share a single
// atlas. Both halves use the same vertices at the foot of the steps.
// (u,v) are atlas pixels. The two touchlines remain at z = ±18.
const atlasWidth=1672,atlasHeight=941,pxPerUnit=1160/60;
const viewSin=.449,viewCos=Math.sqrt(1-viewSin*viewSin),seamRow=390;
const shelves=[
 // v, depth of shelf, depth of walk-in lane
 [0,33,33],[179,30.5,30.5],[210,27.77,29.43],
 [262,27.54,28.45],[285,25,27.8],[327,24.75,23.85],
 [340,23.14,22.78],[377,19.67,19.54],[390,18.49,18.49]
];
function shelfAt(v,i){
 const [v0,a,p]=shelves[i-1],[v1,b,q]=shelves[i],f=(v-v0)/(v1-v0);
 return [a+(b-a)*f,p+(q-p)*f];
}
function entranceLift(z,mode){
 const i=shelves.findIndex((r,j)=>j>0&&r[2]<=-z);
 if(i<1)return 0;
 const [a,,p]=shelves[i-1],[b,,q]=shelves[i];
 return Math.max(0,terrainPoint(836,a+(b-a)*(-z-p)/(q-p),mode)[1]);
}
function ramp(a,b,x){
 const v=Math.max(0,Math.min(1,(x-a)/(b-a)));
 return v*v*(3-2*v);
}
// Survey of the two irregular stone edges. The grass is level right out
// to the goal posts. The canal sits lower, outside the playing rectangle.
const quay=[
 [300,146,1526],[352,181,1554],[389,181,1504],
 [439,122,1574],[507,143,1603],[572,95,1552],[614,51,1559],
 [684,73,1596],[729,100,1575],[764,139,1515],[821,199,1466]
];
function terrainPoint(u,v,mode){
 const {edge,front:lip}=profiles[mode];
 const x=(u-836)/pxPerUnit;
 // The orthographic projection is calibrated at the normal viewing angle.
 // Each change in height is paired with depth so stone never slides off grass.
 const viewY=(550.5-v)/pxPerUnit;
 if(v<seamRow){
  const j=shelves.findIndex((r,k)=>k>0&&r[0]>=v);
  const [shelf,stairs]=shelfAt(v,j);
  const drive=1-ramp(90,140,Math.abs(u-836));
  const depth=shelf+(stairs-shelf)*drive;
  const level=(viewY-depth*viewSin)/viewCos;
  if(v<298)return [x,level,-depth];
  if(Math.abs(x)<30.4){
   const y=level*(1-ramp(383,390,v));
   return [x,y,(viewCos*y-viewY)/viewSin];
  }
 }
 let j=1;
 while(j<edge.length-1&&edge[j][0]<v)j++;
 const [a,l,r]=edge[j-1],[b,L,R]=edge[j];
 const f=Math.max(0,Math.min(1,(v-a)/(b-a)));
 const side=Math.min(u-(l+(L-l)*f),r+(R-r)*f-u);
 const rim=1-ramp(-12,26,side);
 const front=ramp(lip[0],lip[1],v);
 const water=-1.95*Math.max(front,rim*ramp(307,371,v));
 let y=water;
 if(v<seamRow){
  const j=shelves.findIndex((r,k)=>k>0&&r[0]>=v);
  const rise=(viewY-shelfAt(v,j)[0]*viewSin)/viewCos;
  y+=rise*(1-ramp(302,372,v)*rim)*(1-ramp(383,390,v));
 }
 return [x,y,(viewCos*y-viewY)/viewSin];
}
// The grid is sparse on the playable grass, denser near the banks.
// A single strip at the waterline and one above it, independent of zoom.
function terrainGrid(T,lower,mode){
 const xs=[-726,-395,-138,0];
 for(let j=8;j<=264;j+=8)xs.push(j);
 for(let j=292;j<=1380;j+=32)xs.push(j);
 xs.push(690,732,746,836,926,940,982,1416);
 for(let j=1424;j<1672;j+=8)xs.push(j);
 xs.push(1672,1810,2067,2398);
 xs.sort((a,b)=>a-b);
 const cols=[...new Set(xs)];
 const rows=lower?[390,394,404,419,432,443,475,496,507,520,544,565,581,600,620,656,683,707,721,730,741,749,760,772,784,798,812,821,830,869,909,941,1011,1081,1151,1221]:
  [-400,-200,-80,0,97,179,210,262,285,298,308,318,327,340,349,355,361,370,377,383,390];
 const xyz=[],uv=[],rgb=[],tri=[],normals=[];
 const nx=cols.length;
 for(let j=0;j<rows.length;j++){
  const v=rows[j];
  for(let i=0;i<nx;i++){
   const u=cols[i],n=j*nx+i;
   const [x,y,z]=terrainPoint(u,v,mode);
   // The pitch is rotated -90 degrees about X and translated to z=16.
   if(lower)xyz.push(x,16-z,y);
   else xyz.push(x,y,z);
   normals.push(0,0,1);
   // Beyond the visible banks, extend just the outer foliage and water.
   // Never mirror the bridge, gate or its reflection.
   const ux=u<0?(i%2?0:86):u>1672?1672-((nx-i)%2===1?86:0):u;
   const vy=v<=941?v:941-(Math.round((v-941)/70)%2)*64;
   uv.push(ux/atlasWidth,1-vy/atlasHeight);
   const dim=1-.47*ramp(836,1330,Math.abs(u-836))-.28*ramp(941,1221,v);
   rgb.push(dim,dim,dim);
   if(j&&i)tri.push(n-nx-1,n-1,n,n-nx-1,n,n-nx);
  }
 }
 const mesh=new T.BufferGeometry();
 mesh.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 mesh.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 mesh.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 mesh.setIndex(tri);
 return mesh;
}
function makeTerraces(T,root,map,shade,mode){
 const mat=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,fog:false,toneMapped:false});
 const gate=new T.Mesh(terrainGrid(T,false,mode),mat);
 gate.name=mode==='volcano'?'Caldera':'Terrazas';root.add(gate);
 for(const {x,y,z,scale} of calderaSeats(mode)){
  shade.block(x,y+.008,z,scale*1.31,0,.38,0x152a23);
  shade.block(x,y+.006,z+.25,scale*.86,0,.13,0x152a23);
 }
 return gate;
}

// Samples taken along the inside edges of the two streams. All coordinates
// are in a common 1672 x 941 frame. A little clearance remains beyond each net.
const profiles={
 city:{edge:quay,front:[749,817]},
 volcano:{
  edge:[[300,254,1416],[345,195,1478],[381,162,1504],[435,112,1552],
   [467,83,1578],[522,143,1600],[587,54,1548],[654,41,1529],
   [709,48,1575],[768,118,1588],[855,241,1428]],
  front:[764,862]
 },
 glacier:{
  edge:[[300,197,1464],[375,198,1467],[413,183,1501],[456,118,1542],
   [507,177,1590],[561,126,1531],[607,96,1505],[681,109,1588],
   [723,179,1542],[812,224,1470]],
  front:[741,835]
 }
};
// Each spectator group has a ledge. Leave gaps around doors and lamp posts.
const terraceLayout={
 city:{
  seats:[
   [[389,202,3],[428,205,0],[485,200,4],[524,203,6]],
   [[1167,201,8],[1214,205,7],[1264,201,0],[1305,203,5]],
   [[365,278,1],[404,272,13],[450,279,10]],
   [[527,274,12],[570,278,8],[636,273,2],[679,276,7]],
   [[990,271,14],[1036,276,4],[1114,275,3],[1156,278,9]],
   [[1205,276,11],[1251,272,1],[1292,278,13]]
  ],
  bench:[[[399,336],[480,333],[563,337],[649,335]],[[1047,333],[1134,336],[1210,334],[1286,337]]],
  lights:[[778,219,0xffac48,2.6],[695,111,0xffcf74,1.79]]
 },
 volcano:{
  seats:[
   [[366,209,9],[410,204,8],[480,211,3],[525,208,2],[572,203,15]],
   [[1091,205,4],[1136,210,14],[1210,208,0],[1250,204,10],[1299,207,3]],
   [[335,278,2],[380,273,5],[429,278,0]],
   [[515,272,10],[566,277,1],[646,275,7]],
   [[1031,273,8],[1114,271,12],[1159,277,13]],
   [[1253,274,6],[1301,279,14]]
  ],
  bench:[[[376,338],[456,335],[541,340],[630,336]],[[1037,339],[1123,334],[1209,339],[1295,336]]],
  lights:[[783,230,0xff9b24,3.6],[214,206,0xff5a09,3.1]]
 },
 glacier:{
  seats:[
   [[271,211,6],[319,207,11],[397,210,7],[445,207,5],[544,209,15]],
   [[1129,208,1],[1227,211,10],[1274,207,2],[1350,211,3],[1395,206,12]],
   [[286,265,15],[334,261,0],[380,265,2]],
   [[471,260,3],[520,266,4],[568,264,14],[642,261,9]],
   [[1024,261,7],[1073,265,13],[1155,264,12],[1206,261,8]],
   [[1279,264,6],[1330,261,14],[1382,266,0]]
  ],
  bench:[[[327,319],[422,315],[519,321],[613,316]],[[1061,318],[1154,316],[1250,320],[1347,316]]],
  lights:[[774,228,0xffa734,3.94],[638,109,0xffb660,3],[139,184,0x40f9ff,4.3]]
 }
};

function calderaAnchor(u,v,mode){
 const [x,y,z]=terrainPoint(u,v,mode);
 return {x,y:y+.039,z:z+.14};
}
function calderaSeats(mode){
 return terraceLayout[mode].seats.flatMap((group,g)=>group.map(([u,v,slot],i)=>({
  ...calderaAnchor(u,v,mode),slot,row:v<245?1:0,
  scale:[.94,.81,.95,.84,.97,.88,1][(3*g+i)%7]*(v<245? .9:1),
  phase:g*3.11+i*2.47
 })));
}
// Index -1 denotes the HTML trainer. All others stand on the front ledge.
function calderaBench(team,index,mode){
 return calderaAnchor(...terraceLayout[mode].bench[team][index+1],mode);
}

function terraces(T,root,stone,shade,theme,random){
 const flags=batch(T,root,'Banderas');
 const cloth=[],s=theme.stone;
 let flagQuads=0;
 for(const sign of [-1,1]){
  const red=sign<0,team=red?0xed3544:0x298df7,rim=red?0x9f2144:0x1e4299;
  // Narrow fabric strips with pinned hoists and free tips. The gold fleck
  // and the white chevron are woven into the moving cloth.
  for(const [px,z,top,w,h,dir] of [[4.54,-26.8,9.95,2.42,1.69,1],[22.35,-24.06,7.8,2.35,1.55,1],[27.9,-23.58,6.48,2.13,1.52,-1],[31.14,-16.9,3.75,2,1.34,1],[31.14,16.88,3.96,2,1.34,1]]){
   if(z<-19)continue;
   const pole=px*sign;
   stone.block(pole,top*.5,z,.18,top,.20,0x382340,s[4]);
   stone.block(pole-.028,top*.5,z+.108,.07,top,.02,0xffd476);
   stone.block(pole,top+.12,z,.32,.29,.25,0xe78633,0xffdf74);
   stone.block(pole,top+.18,z+.15,.16,.12,0,0xffef9e);
   shade.block(pole,.029,z,.57,0,.42,theme.shadow);
   const cuts=12,start=flagQuads;
   for(let i=0;i<cuts;i++){
    const l=pole+dir*sign*i*w/cuts,r=pole+dir*sign*(i+1)*w/cuts;
    function strip(a,b,c){
     flags.quad([l,top-h*a,z],[r,top-h*a,z],[r,top-h*b,z],[l,top-h*b,z],c);
     flagQuads++;
    }
    const center=.50+.05*Math.min(4,i%6);
    strip(0,.12,0xffcf55);
    strip(.12,center-.22,team);
    strip(center-.22,center-.05,0xfff4d4);
    strip(center-.05,.85,team);
    strip(.85,1,rim);
   }
   cloth.push({start,cuts,phase:random()*6.28});
  }
 }
 const banner=flags.finish();
 banner.frustumCulled=false;
 const p=banner.geometry.attributes.position;
 p.setUsage(T.DynamicDrawUsage);
 const clothPos={p,base:p.array.slice()};
 let last=-1;
 return function(t,cheer,luma,wind){
  const step=Math.floor(t*18);
  if(step===last)return;
  last=step;
  const sec=step/18;
  banner.material.color.setScalar(luma);
  for(const f of cloth)for(let i=0;i<=f.cuts;i++){
   const u=i/f.cuts;
   const gust=.5+.5*Math.sin(sec*.83-clothPos.base[f.start*12]*.19);
   const phase=sec*5.6+Math.sin(sec*1.97)*.88-u*(4.8+gust)+f.phase;
   const pull=Math.sin(phase)*u;
   const flutter=(pull*.17+u*.074*Math.sin(phase*2.1))*(.86+.52*gust+wind*.38+(cheer>0? .36:0));
   for(let j=0;j<5;j++)for(let end=0;end<2;end++){
    const strip=i-end;
    if(strip<0||strip===f.cuts)continue;
    const start=(f.start+strip*5+j)*4;
    for(let side=0;side<2;side++){
     const k=(start+(side?3-end:end))*3;
     clothPos.p.array[k+1]=clothPos.base[k+1]+flutter-u*u*.15;
     clothPos.p.array[k+2]=clothPos.base[k+2]+.38*pull;
    }
   }
  }
  p.needsUpdate=true;
 };
}

// Animated pixel accents. Six frame sets are stored in one small RGBA texture.
// A single dynamic vertex buffer is used for all the moving cutouts.
function weatherAtlas(T,textures){
 const size=16,width=size*8,height=size*6,buf=new Uint8Array(width*height*4);
 for(let f=0;f<8;f++){
  const p=f*Math.PI/4;
  function ink(row,x,y,c,opacity=255){
   x=Math.round(x);y=Math.round(y);
   if(x<0||x>=size||y<0||y>=size)return;
   const k=((height-1-(row*size+y))*width+f*size+x)*4;
   buf[k]=c>>16;buf[k+1]=c>>8;buf[k+2]=c;buf[k+3]=opacity;
  }
  // Petal tumbling in the wind.
  const span=2+Math.round(3*Math.abs(Math.cos(p)));
  for(let x=-span;x<=span;x++){
   const y=8+Math.round(Math.sin(p+x*.4)*1.8+x*.35);
   const thick=Math.abs(x)<span?2:0;
   for(let v=-thick;v<=thick;v++)ink(0,x+8,y+v,v===thick?0xf56796:v<0?0xffe6cc:0xffb3c5);
  }
  // Birds with two articulated wings. Draw a darker underside for contrast.
  for(let i=-7;i<=7;i++){
   const d=Math.abs(i);
   const y=8-d*.42+(1-Math.cos(d*.43))*(Math.sin(p)*2.08+.38);
   ink(1,8+i,y+1,0x303653);ink(1,8+i,y,0xfffad8);
   if(d<=1)ink(1,8+i,y+2,0x303653);
  }
  // Fire tongues and smaller sparks, with short staggered tails.
  for(let y=0;y<=14;y++){
   const s=y/14,dx=(1-s)*2.4*Math.sin(p+y*.35),w=.28+s*5.4;
   for(let x=1;x<15;x++){
    const u=Math.abs(x-8-dx)/w;
    const v=u+.16*Math.sin(x*3.4+p*2+y*.6);
    if(v<1&&y>1+Math.sin(p))ink(2,x,y,v>.75?0xf74219:v>.45||y<6?0xff9221:y<11?0xffef49:0xfff9c4);
   }
  }
  for(let i=0;i<7;i++){
   const x=8+Math.sin(p+i*.73)*1.5;
   ink(3,x,i+4,i<=2?0xfffad1:0xff9029,255-i*29);
   if(i<4)ink(3,x+1,i+4,i<2?0xffdf47:0xfa4b12);
  }
  // Two kinds of reflected light on the ice.
  const extent=[1,3,5,7,6,4,3,1][f];
  for(let i=-extent;i<=extent;i++){
   ink(4,8,8+i,0xffffff);ink(4,8+i*.74,8,0xf3ffff);
   if(Math.abs(i)<extent*.45){
    ink(4,8+i,8+i,0x9affff);ink(4,8+i,8-i,0x9affff);
   }
  }
  for(let k=0;k<6;k++)for(let j=0;j<6;j++){
   const a=k*Math.PI/3+p,y=8+j*Math.cos(a),x=8+j*Math.sin(a);
   ink(5,x,y,0xf0ffff,230);
  }
 }
 const tex=new T.DataTexture(buf,width,height,T.RGBAFormat);
 tex.magFilter=tex.minFilter=T.NearestFilter;tex.encoding=T.sRGBEncoding;tex.generateMipmaps=false;
 tex.needsUpdate=true;textures.push(tex);return tex;
}

function atmosphere(T,root,mode,props,textures,random){
 const hot=mode==='volcano',frozen=mode==='glacier';
 const sprites=batch(T,root,'Aire y luces',{map:weatherAtlas(T,textures),transparent:true,
  alphaTest:.04,opacity:.94,depthWrite:false});
 const items=[];
 function emit(row,x,z,y,w,h=w,kind='air'){
  sprites.quad([x,y+h,z],[x+w,y+h,z],[x+w,y,z],[x,y,z],0xffffff);
  items.push({row,x,y,z,w,h,kind,phase:random(),rate:.68+random()*.73});
 }
 // Distinct sources above the upper ledges. Release blossoms at the
 // cherry branches and let snow sweep across the palace before it settles.
 if(!hot){
  for(let i=0;i<(frozen?74:43);i++){
   const side=i%2?1:-1;
   const x=frozen?(random()-.5)*82:side*(29.1+random()*12.1);
   emit(frozen?5:0,x,-22.5+random()*4,8.9+random()*6.2,(frozen? .41:.62)*(.7+.75*random()),undefined,'fall');
  }
 }
 // Most of the movement is along the sidelines. Only a few very small
 // particles cross the grass, so the ball and both goal areas stay readable.
 for(let i=0;i<88;i++){
  const side=i%2?1:-1,outer=i<40;
  const x=outer?side*(30.6+random()*5.4):random()*61-30.5;
  const z=outer?random()*36-18:side*(17.1+random()*5);
  const w=(hot ? .62 : frozen ? .54 : .68)*(.58+.65*random());
  emit(hot?3:frozen?5:0,x,z,.1,w);
 }
 for(const p of props){
  if(p.id===3&&(hot||frozen)){
   const fire=hot?2:4;
   emit(fire,p.x,p.z,p.h*(hot ? .76 : .70),p.h*(hot ? .39 : .28),p.h*(hot ? .54 : .28),'light');
  }
  if(frozen&&p.id===1)emit(4,p.x-.12*p.h,p.z,p.h*.67,p.h*.41,p.h*.41,'light');
 }
 if(frozen){
  for(let i=0;i<22;i++)emit(4,random()*49-24.5,(i%2?1:-1)*(11+random()*6),.11,.79,.79,'glint');
 }else if(hot){
  for(let i=0;i<26;i++){
   const side=i%2?1:-1;
   emit(3,side*(34.5+random()*1.46),-21.4+random()*2.58,-1.39,.28+random()*.18,.58,"spray");
  }
  // Sparks rise from the peripheral falls, well clear of the HUD.
  for(let i=0;i<34;i++){
   const side=i%2?1:-1;
   const [x,y,z]=terrainPoint(836+side*(654+random()*56),337+random()*29,mode);
   emit(3,x,z+.5,y,.23+random()*.19,.47,'eject');
  }
 }else{
  for(let i=0;i<7;i++)emit(1,0,-23.4,i%2,1.34,.9,'bird');
 }
 const mesh=sprites.finish();
 mesh.frustumCulled=false;mesh.renderOrder=1;
 const {position,uv}=mesh.geometry.attributes;
 position.setUsage(T.DynamicDrawUsage);uv.setUsage(T.DynamicDrawUsage);
 let last=-1;
 return function(t,wind,cheer,desktop){
  const step=Math.floor(t*(desktop?30:22));
  if(last===step)return;
  last=step;
  const tilt=root.userData.tilt||0;
  const angle=.44+tilt*1.07,co=Math.cos(angle),si=Math.sin(angle);
  const up=Math.cos(tilt*1.39),back=Math.sin(tilt*1.39);
  for(let i=0;i<items.length;i++){
   const a=items[i],n=i*4,ph=a.phase*6.2832;
   let {x,y,z,w,h}=a,f=Math.floor(t*8*a.rate+ph)%8;
   const age=(t*a.rate*(hot ? .32 : .177)+a.phase)%1;
   const envelope=Math.min(1,age*7,(1-age)*6);
   if(a.kind==='fall'){
    const fage=(t*a.rate*(frozen? .122:.17)+a.phase)%1;
    const fade=Math.min(1,fage*7,(1-fage)*6);
    const drift=Math.cos(t*.92+ph)+.49*Math.sin(2*t+ph);
    x+=fage*((frozen?9:-Math.sign(x)*6.2)+wind*7)+drift*1.55;
    y-=fage*(a.y-.42)+.34*Math.cos(t*2.2+ph);
    z+=fage*6.9; w*=fade;h*=fade;
   }else if(a.kind==='bird'){
    const path=(t*.062+.64)%1;
    x=path*107-55-(i%7)*1.93;y=11.02+Math.sin(path*10)*1.16+(i%3)*.67;
    f=(Math.floor(t*7.8)+i*3)%8;
   }else if(a.kind==='spray'){
    x+=(a.phase-.5)*age*2.8;z+=age*1.37;
    y+=age*(1.-age)*4.6*a.rate;w*=envelope;h*=envelope;
   }else if(a.kind==='eject'){
    y+=age*3.8-1.5*age*age;
    x+=age*(a.phase-.5)*12;
    w*=envelope;h*=envelope;
   }else if(a.kind==='light'){
    // Keep the flame or glint attached to its own lantern as the camera tilts.
    z-=a.y*back; y*=up;z+=co*.13;y+=si*.13;
    if(!hot){
     const flash=(t*.55*a.rate+a.phase)%1;
     const v=Math.max(0,1-Math.abs(flash-.5)*5);
     w*=v;h*=v;f=Math.floor(flash*8);
    }else{
     h*=1+Math.sin(t*9+ph)*.18;f=Math.floor(t*12+ph)%8;
    }
   }else if(a.kind==='glint'){
    const k=(t*.28+a.phase)%1;
    const v=Math.max(0,1-Math.abs(k-.5)*8);
    w*=v;h*=v;f=Math.floor(k*8);
   }else if(a.kind==='air'){
    const reach=1.17+wind*.56;
    const wave=Math.sin(t*2.3+ph);
    x+=(hot?wave*.46:((age-.5)*6.8+wave*.94)*reach);
    z+=(hot?-.56:1)*((age-.5)*3.5+Math.sin(ph+t*1.9)*.86);
    y+=hot?age*4.6:(1-age)*4.1;
    const size=envelope*(cheer>0?1.36:1);
    w*=size;h*=size;
   }
   const base=a.kind==='light'||a.kind==='wall'?0:.5;
   const y1=y+co*h*(1-base),y0=y-co*h*base,z1=z-si*h*(1-base),z0=z+si*h*base;
   // On-ice glints and the lowest particles should not sink into the ground.
   const rise=Math.max(0,.07-y0);
   position.setXYZ(n,x-w*.5,y1+rise,z1);position.setXYZ(n+1,x+w*.5,y1+rise,z1);
   position.setXYZ(n+2,x+w*.5,y0+rise,z0);position.setXYZ(n+3,x-w*.5,y0+rise,z0);
   const l=f/8,r=(f+1)/8,v=1-a.row/6;
   uv.setXY(n,l,v);uv.setXY(n+1,r,v);uv.setXY(n+2,r,v-1/6);uv.setXY(n+3,l,v-1/6);
  }
  position.needsUpdate=uv.needsUpdate=true;
 };
}

function lightSet(mesh,part,uniforms){
 const mat=mesh.material;
 mat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,uniforms,{uPart:{value:part}});
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vArenaPos;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvArenaPos=position;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',
   '#include <common>\nvarying vec3 vArenaPos;uniform float uClock,uStage,uSun,uPart,uShow,uBeat,uElapsed;float skyHash(vec2 p){\n vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));\n h+=dot(h,h.yzx+33.33);\n return fract((h.x+h.y)*h.z);\n}\nfloat skyNoise(vec2 p){\n vec2 i=floor(p),f=fract(p);\n f=f*f*(3.-2.*f);\n return mix(mix(skyHash(i),skyHash(i+vec2(1,0)),f.x),\n   mix(skyHash(i+vec2(0,1)),skyHash(i+vec2(1,1)),f.x),f.y);\n}\n')
   .replace('#include <color_fragment>',`#include <color_fragment>
// The low sun catches the upper-left faces. Cool fill keeps the dark outlines.
vec3 point=vArenaPos;
float sunAmount=uSun;
float warm=step(.5,uStage)*(1.-step(1.5,uStage));
float frost=step(1.5,uStage);
vec3 sunlight=mix(vec3(1.,.77,.38),vec3(.95,.33,.08),warm);
sunlight=mix(sunlight,vec3(.76,.94,1.),frost);
vec3 shadeTint=mix(vec3(.62,.74,.98),vec3(.72,.55,.78),warm);
float litFace=clamp(.64-point.x*.011+point.y*.035,0.,1.);
float pool=sin(point.x*.29+point.z*.132+sin(uClock*.45)*.34)*.5+.5;
float albedo=max(diffuseColor.g,diffuseColor.r);
if(uPart>3.5){
#ifdef USE_MAP
 if(warm<.5){
  vec2 at=vec2(vUv.x,1.-vUv.y);
  vec2 p=floor(point.xy*7.)/7.;
  float breeze=uClock*.44;
  float high=1.-smoothstep(.0,.23,at.y);
  float sunbeam=.5+.5*sin(p.x*.32+p.y*.21-breeze+sin(p.y*.69));
  float lamp=smoothstep(.26,.75,diffuseColor.r-diffuseColor.b)*smoothstep(.0,.065,at.y);
  float twinkle=.65+.23*sin(uClock*2.8+p.x*.76)+.12*cos(p.x+uClock*4.);
  if(frost>.5){
   // A curtain of light travels past the stars, masked by the mountain
   // skyline and the palace so it never sweeps across the seats.
   float edge=abs(at.x-.5);
   float sky=1.-smoothstep(.038,.102,at.y);
   sky*=smoothstep(.108,.161,edge)*(1.-smoothstep(.394,.465,edge));
   if(at.y<0.){
    vec3 night=mix(vec3(.002,.011,.081),vec3(.001,.002,.028),smoothstep(.0,.32,-at.y));
    float star=step(.996,skyHash(floor(p*6.)));
    night+=star*twinkle*vec3(.58,.78,1.);
    diffuseColor.rgb=mix(diffuseColor.rgb,night,smoothstep(0.,.026,-at.y));
    sky=max(sky,smoothstep(.0,.068,-at.y));
   }
   if(sky>.01){
    float ridge=.025+.027*sin(p.x*.29+breeze)+.024*cos(.38*p.x-breeze*1.93);
    float arc=(at.y-ridge)*30.;
    float fold=skyNoise(vec2(p.x*.68-breeze*1.7,p.y*.044));
    float silk=.64+.12*sin(p.x*6.9-breeze*2.)+.55*fold;
    float glow=exp(-arc*arc)*silk;
    sky*=1.-smoothstep(.09,.42,diffuseColor.r);
    vec3 aurora=mix(vec3(.035,.21,.64),vec3(.008,.67,.43),.5+.5*sin(p.x*.21+uClock*.85));
    diffuseColor.rgb+=aurora*glow*sky*(.86+uShow);
   }
   float icicle=smoothstep(.13,.53,diffuseColor.b-diffuseColor.r);
   float glint=sin(.59*p.x+.8*p.y-uClock*2.5+sin(p.y*.71));
   diffuseColor.rgb*=mix(vec3(.91,.96,1.),vec3(1.),sunbeam);
   diffuseColor.rgb+=vec3(.039,.23,.31)*icicle*smoothstep(.89,1.,glint)*smoothstep(.11,.38,diffuseColor.g);
   // Warm reflections come and go under the two arches.
   if(at.y>.316&&edge>.36){
    float wake=skyNoise(p*vec2(.61,3.6)-vec2(0.,-uClock*2.82));
    float aqua=smoothstep(.02,.17,diffuseColor.b-diffuseColor.r);
    diffuseColor.rgb+=vec3(.045,.24,.34)*aqua*smoothstep(.57,.77,wake);
   }
  }else{
   if(at.y<.033){
    vec2 uv=p*vec2(.125,.32)-vec2(breeze*.33,0.);
    float cover=.58*skyNoise(uv)+.27*skyNoise(uv*2.36)+.15*skyNoise(uv*5.14);
    vec3 clouds=mix(vec3(.55,.82,1.),vec3(1.,.985,.94),smoothstep(.52,.66,cover));
    // Continue the painted sky above the skyline. Near the trees,
    // sample the petals along a curved outline rather than a flat cut.
    float h=max(0.,-at.y);
    float rim=abs(at.x-.5);
    vec2 sampleUV=vec2(at.x,1.-h);
    float tree=smoothstep(.409,.456,rim);
    sampleUV.x+=sign(.5-at.x)*h*(1.18+tree*.5);
    vec3 crown=texture2D(map,sampleUV).rgb;
    float edge=rim-.44-h*1.53+.032*(skyNoise(p*.88)-.5);
    float petals=step(0.,edge)*step(h,.05)*step(at.y,0.);
    vec3 horizon=mix(vec3(.012,.25,.93),vec3(.009,.12,.63),smoothstep(.0,.31,h));
    vec3 openSky=mix(horizon,clouds,smoothstep(.54,.59,cover));
    float blue=smoothstep(.44,.68,diffuseColor.b)*smoothstep(.12,.19,diffuseColor.g);
    float skyMask=at.y<0.?1.:blue*(1.-smoothstep(.0,.033,at.y))*(1.-smoothstep(.394,.458,rim));
    vec3 paint=mix(diffuseColor.rgb,openSky,skyMask);
    diffuseColor.rgb=mix(paint,crown,petals);
   }
   float flower=step(diffuseColor.g*1.28,diffuseColor.r)*step(.15,diffuseColor.b);
   float leaf=smoothstep(.034,.22,diffuseColor.g-diffuseColor.r);
   // Pin the trunks and archways. Move clumps of blossom together, with
   // delayed tips and one stronger gust every few seconds.
   if(at.y>.003&&at.y<.385&&(leaf+flower)>.12){
    float gust=.5+.5*sin(.83*uClock-.19*p.x);
    float branch=sin(1.83*uClock-.38*p.x+.56*sin(.6*p.y));
    float tip=sin(3.6*uClock+.87*p.y-.54*p.x);
    float weight=1.+smoothstep(23.,34.,abs(p.x))*(1.-smoothstep(.12,.31,at.y))*1.37;
    vec2 drift=vec2(branch*(.6+gust)+.45*tip,branch*.52+.44*tip)*weight;
    vec3 breezeTex=texture2D(map,vUv+floor(drift+.5)/vec2(1672.,941.)).rgb;
    float matchFlower=step(breezeTex.g*1.11,breezeTex.r)*step(.07,breezeTex.b);
    float matchLeaf=smoothstep(.014,.095,breezeTex.g-breezeTex.r);
    float motion=max(flower*matchFlower,leaf*matchLeaf);
    diffuseColor.rgb=mix(diffuseColor.rgb,breezeTex,motion);
    diffuseColor.rgb+=vec3(.069,.043,.022)*motion*gust*max(0.,branch);
   }
   if(at.y>.296&&abs(at.x-.5)>.365){
    float water=smoothstep(.026,.116,diffuseColor.b-diffuseColor.r);
    float glint=skyNoise(p*vec2(.86,3.66)+vec2(.19,2.54)*uClock);
    diffuseColor.rgb+=vec3(.076,.37,.43)*water*smoothstep(.60,.80,glint);
   }
   diffuseColor.rgb*=mix(vec3(1.05,.97,.97)*(.79+.21*sunbeam),vec3(.94,.94,.97),smoothstep(.37,.414,at.y));
   diffuseColor.rgb+=vec3(.085,.052,.019)*sunbeam*(flower+leaf)*(.72+uShow);
  }
  diffuseColor.rgb*=.73+.27*uSun;
  diffuseColor.rgb+=lamp*twinkle*vec3(.28,.083,.006);
 }else{
 // The volcano, vents and lava streams pulse at different periods. Only
 // displaced texels from the same material may flow into a channel.
 vec2 at=vec2(vUv.x,1.-vUv.y);
 vec2 p=floor(point.xy*9.)/9.;
 float rim=abs(at.x-.5);
 float heat=.5+.28*sin(uClock*3.31+p.x*.46)+.22*sin(uClock*2.3-p.y);
 if(at.y<.017){
  float h=max(0.,-at.y);
  vec2 above=vec2(at.x+sign(.5-at.x)*h*.32,1.-h*.71);
  vec3 tree=texture2D(map,above).rgb;
  vec2 uv=p*vec2(.126,.41)-vec2(uClock*.078,.0);
  float air=.58*skyNoise(uv)+.29*skyNoise(uv*2.13)+.13*skyNoise(uv*4.7);
  vec3 blue=mix(vec3(.008,.241,.87),vec3(.004,.083,.53),smoothstep(.0,.36,h));
  vec3 cloud=mix(vec3(.35,.62,.96),vec3(.90,.94,1.),smoothstep(.46,.69,air));
  vec3 sky=mix(blue,cloud,smoothstep(.524,.562,air));
  float crowns=smoothstep(.245,.27,rim-h*.66+.084*(air-.5));
  float center=(at.x-.556)*13.+h*3.5+.33*(air-.5);
  float width=.54+5.2*h;
  float smoke=1.-smoothstep(.38,1.06,abs(center)/width+.30*(.48-air));
  vec2 smokeUV=p*vec2(.32,.5)-vec2(.27,.62)*uClock;
  float plume=.66*skyNoise(smokeUV)+.34*skyNoise(smokeUV*2.63);
  vec3 soot=mix(vec3(.052,.034,.065),vec3(.36,.286,.33),plume);
  float density=smoke*(1.-smoothstep(.013,.21,h))*(.75+.25*plume);
  vec3 paint=mix(mix(sky,soot,density),tree,crowns);
  float fade=1.-smoothstep(-.007,.017,at.y);
  if(at.y>=0.)fade*=1.-smoothstep(.22,.256,rim);
  else fade=mix(fade,1.,smoothstep(0.,.006,h));
  diffuseColor.rgb=mix(diffuseColor.rgb,paint,fade);
 }
 if(at.y>0.&&at.y<.34){
  float leaf=smoothstep(.032,.12,diffuseColor.g-max(diffuseColor.b,.77*diffuseColor.r));
  float sway=sin(1.75*uClock-p.x*.49+sin(p.y*.67))+.58*sin(2.9*uClock+p.y*.93);
  vec2 drift=floor(vec2(sway*1.77,sway*.96)+.5);
  vec3 branch=texture2D(map,vUv+drift/vec2(1672.,941.)).rgb;
  diffuseColor.rgb=mix(diffuseColor.rgb,branch,leaf*smoothstep(.01,.09,branch.g-branch.b));
 }
 float ember=smoothstep(.21,.56,diffuseColor.r-diffuseColor.b);
 float brine=step(.327,rim)*step(.18,at.y)*ember;
 if(brine>.01){
  float rush=skyNoise(vec2(floor(p.x*9.)*.36,p.y*1.74+uClock*6.1));
  float pool=skyNoise(vec2(p.x*2.3,p.y*3.6+uClock*2.9));
  float falling=1.-smoothstep(.302,.36,at.y);
  float trail=mix(pool,rush,falling);
  vec3 current=texture2D(map,vUv+vec2(0.,floor((trail-.5)*11.)/941.)).rgb;
  diffuseColor.rgb=mix(diffuseColor.rgb,current,.67*brine*smoothstep(.19,.62,current.r-current.b));
  diffuseColor.rgb+=vec3(.07,.54,.12)*brine*smoothstep(.35,.79,trail);
 }
 // Thin billows lift out of the fumaroles and drift with the same wind.
 vec2 vent=vec2((rim-.377)*19.,(.198-at.y)*7.);
 float plume=1.-smoothstep(.23,.93,length(vent+vec2(.13*sin(p.y*.89-uClock),0.)));
 float ash=skyNoise(vec2(p.x*.68-uClock*.24,p.y*.47-uClock*.99));
 float detail=skyNoise(p*1.29-vec2(.4,1.53)*uClock);
 float cloud=plume*smoothstep(.26,.69,.64*ash+.36*detail);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.61,.50,.49),.39*cloud);
 vec2 crater=vec2((at.x-.555)*13.,(at.y-.035)*14.);
 float blast=exp(-dot(crater,crater)*1.4);
 float smoke=smoothstep(.36,.71,ash+.18*detail)*blast*step(at.y,.03);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.12,.074,.084),.51*smoke);
 diffuseColor.rgb*=.84+.16*uSun;
 diffuseColor.rgb+=vec3(1.,.34,.019)*(.052+.097*heat+.24*uShow)*ember;
 diffuseColor.rgb+=vec3(.81,.19,.018)*blast*(.18+.43*heat+.55*uShow);
 }
 // Los detalles de la fachada usan coordenadas de su propia ilustración.
 vec2 tile=floor(vec2(vUv.x,1.-vUv.y)*vec2(1672.,941.))+.5;
 if(uStage<.5){
  vec2 hand=tile-vec2(tile.x<836.?697.:975.,112.);
  if(dot(hand,hand)<148.){
   float second=floor(uElapsed*2.)*.05235988;
   vec2 dir=vec2(sin(second),-cos(second));
   vec2 hour=vec2(sin(second/12.+1.04),-cos(second/12.+1.04));
   float h=length(hand-hour*clamp(dot(hour,hand),-.8,7.7));
   float m=length(hand-dir*clamp(dot(dir,hand),-1.8,11.5));
   float ink=1.-smoothstep(.65,1.67,min(h-.43,m));
   vec3 disc=vec3(1.,.923,.768)*(.93+.07*uSun);
   disc=mix(disc,vec3(.095,.036,.042),ink);
   diffuseColor.rgb=mix(disc,vec3(.87,.37,.02),1.-step(1.7,length(hand)));
  }
  // Reflejo en los remates dorados y las ventanas al pasar el sol.
  if(tile.y<185.){
   float run=abs(mod(tile.x-.56*tile.y-uClock*155.,1470.)-720.);
   float glass=smoothstep(.12,.42,diffuseColor.b-diffuseColor.r);
   float brass=smoothstep(.19,.59,diffuseColor.g-diffuseColor.b)*step(.52,diffuseColor.r);
   float glint=(1.-smoothstep(2.,22.,run))*(glass*.34+brass);
   diffuseColor.rgb+=vec3(.34,.26,.12)*glint*uSun*(1.-smoothstep(210.,442.,abs(tile.x-836.)));
  }
 }else if(uStage>1.5){
  vec2 crest=abs(tile-vec2(836.,81.));
  float glow=1.-smoothstep(1.,46.,length(crest));
  float beat=.52+.48*sin(2.7*uClock);
  vec3 tint=mix(vec3(.09,.17,.22),vec3(.17,.62,.59),uShow);
  diffuseColor.rgb+=glow*glow*tint*(.62+beat);
  if(tile.y<235.){
   float frostLamp=smoothstep(.21,.75,diffuseColor.r-diffuseColor.b)*smoothstep(.14,.56,diffuseColor.g);
   float flick=.51+.33*cos(uClock*2.2+floor(tile.x*.045))+.16*sin(uClock*.87);
   diffuseColor.rgb+=vec3(.35,.135,.015)*frostLamp*flick;
   float shine=(1.-smoothstep(1.,3.,min(crest.x,crest.y)))*(1.-smoothstep(2.,32.,max(crest.x,crest.y)));
   diffuseColor.rgb+=vec3(.73,1.,.95)*shine*smoothstep(.79,.98,beat);
  }
 }else if(tile.y>29.&&tile.y<115.&&abs(tile.x-921.)<193.){
  // Las vetas del cono se encienden desde el cráter hasta la falda.
  vec2 slope=tile-vec2(921.,32.);
  float flow=length(slope*vec2(.62,1.))-.69*sin(slope.x*.26);
  float crest=.5+.5*cos(flow*.34-uClock*(4.7+2.3*uShow));
  float molten=smoothstep(.21,.63,diffuseColor.r-diffuseColor.g*.55-diffuseColor.b);
  diffuseColor.rgb+=vec3(.36,.46,.09)*molten*(.78+.8*uShow)*crest*crest;
 }
#endif
}else{
 float crown=smoothstep(.1,4.6,point.y);
 float falloff=clamp(.23+.57*litFace+.22*crown+.22*(pool-.5),0.,1.);
 diffuseColor.rgb*=mix(shadeTint,vec3(1.16,1.08,.99),falloff);
 diffuseColor.rgb*=.75+.25*smoothstep(-.12,1.68,point.y);
 diffuseColor.rgb+=sunlight*sunAmount*(.12*albedo+.012)*(.4+.6*pool)*falloff;
 if(uPart>2.5){
  // Crystal, flower and leaf tips. Subtle warm or blue reflection near the foot.
  float fleck=smoothstep(.23,.68,albedo);
  diffuseColor.rgb+=sunlight*fleck*(crown*.15+.05)*sunAmount;
  if(warm>.5){
   float shrub=step(diffuseColor.r*.85,diffuseColor.g);
   diffuseColor.rgb*=mix(vec3(.49,.57,.47),vec3(.105,.207,.28),shrub);
   vec2 pixel=floor(point.xy*5.);
   float flake=fract(sin(dot(pixel,vec2(31.6,57.8)))*32851.);
   float glint=smoothstep(.53,.95,.39*flake+.31*pool+.28*sin(point.y*2.8+point.x*1.4)+.19);
   diffuseColor.rgb+=vec3(.104,.124,.003)*shrub*glint*fleck;
   diffuseColor.rgb*=.52+.46*pool+.24*flake;
   diffuseColor.rgb+=vec3(.045,.012,.003)*(1.-shrub)*fleck;
  }else{
   diffuseColor.rgb*=mix(vec3(.47,.56,.65),vec3(.38,.53,.76),frost)*(.64+.36*pool);
  }
 }
}
`);
 };
 mat.customProgramCacheKey=()=>'living-terraces-6';
}

// The viewer is on +Z. The morning sun comes from over the left shoulder.
// Use one light vector for the sky, models and projected pixel silhouettes.
const solar=Object.freeze({x:-15,y:28,z:33});
const dx=-solar.x/solar.y,dz=-solar.z/solar.y;
function sunshine(wx){
 return Math.max(.08,1-.65*(wx?.cloud||0)-.46*(wx?.dark||0)-.15*(wx?.fog||0));
}
function shadowInk(T,map){
 const m=new T.MeshBasicMaterial({map,side:T.DoubleSide,fog:false,transparent:true,
  depthWrite:false,opacity:.44,toneMapped:false});
 m.color.setHex(0x1d2150).convertSRGBToLinear();
 // Only coverage is shared with the drawing. Never tint the shade with the
 // character's palette or draw a dark box around a transparent animation.
 m.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    float coverage=texture2D(map,vUv).a;
    if(coverage<.06)discard;
    diffuseColor.a*=coverage*(.98-.22*vUv.y);
  `);
 };
 m.customProgramCacheKey=()=>'arena-silhouette-v1';
 return m;
}
function projectedGarden(T,root,plants,leaves){
 // Keep the shadows fixed to the actual plant heights and roots, independent
 // of the tilt used to display flat artwork to the viewer.
 const geom=plants.geometry.clone();
 const shade=new T.Mesh(geom,shadowInk(T,plants.material.map));
 shade.name='Sombras de la arboleda';shade.renderOrder=-5;
 shade.frustumCulled=false;root.add(shade);
 const p=geom.attributes.position;
 p.setUsage(T.DynamicDrawUsage);
 for(let i=0;i<leaves.length;i++){
  const {l,r,h,z}=leaves[i],a=i*4;
  p.setXYZ(a,l+dx*h,.019,z+dz*h);p.setXYZ(a+1,r+dx*h,.019,z+dz*h);
  p.setXYZ(a+2,r,.019,z);p.setXYZ(a+3,l,.019,z);
 }
 return {shade,breeze(i,offset){
  const a=4*i,{l,r,h}=leaves[i];
  p.setX(a,l+dx*h+offset);p.setX(a+1,r+dx*h+offset);
 },update(light,changed){
  shade.material.opacity=.13+.38*light;
  if(changed)p.needsUpdate=true;
 }};
}
function stadiumShadows(T,root,HX,GW){
 const pen=batch(T,root,'Sombras de la arquitectura',{transparent:true,depthWrite:false});
 const tint=0x23204a;
 // Project the uprights, rails and crossbars onto the lawn from the same sun.
 function beam(x0,y0,z0,x1,y1,z1,w){
  const x=x0+dx*y0,z=z0+dz*y0,u=x1+dx*y1,v=z1+dz*y1;
  const scale=w*.5/(Math.hypot(u-x,v-z)||1);
  const a=(v-z)*scale,b=(x-u)*scale;
  pen.quad([x-a,.021,z-b],[x+a,.021,z+b],[u+a,.021,v+b],[u-a,.021,v-b],tint);
 }
 for(const side of [-1,1]){
  const x=HX*side,back=(HX+2.5)*side;
  for(const end of [-GW,GW]){
   beam(x,0,end,x,3.8,end,.38);beam(back,0,end,back,3.48,end,.19);
   beam(x,3.8,end,back,3.48,end,.24);
  }
  beam(x,3.8,-GW,x,3.8,GW,.39);
  beam(back,3.48,-GW,back,3.48,GW,.21);
  for(let i=1;i<5;i++)beam(x+side*i*.5,3.5,-GW,x+side*i*.5,3.5,GW,.046);
  for(const e of [-1,1]){
   const m=31.14*side,n=e*16.9;
   beam(m,0,n,m,3.86,n,.15);
   beam(m,3.3,n,m+2*side,3.15,n,1.22);
  }
 }
 const mesh=pen.finish();mesh.renderOrder=-4;
 return mesh;
}

// Local light around torch heads and crystals. One radial falloff shared by all
// lamps. The quads face the lens and remain anchored to the moving cutouts.
function lanterns(T,root,mode,props,textures){
 const hot=mode==='volcano',ice=mode==='glacier';
 const size=64,rgba=new Uint8Array(size*size*4);
 for(let i=0;i<size*size;i++){
  const radius=Math.hypot((i%size)-31.5,(i>>6)-31.5)/32;
  const fall=Math.max(0,1-radius);
  rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=255;
  rgba[i*4+3]=Math.round(255*(.62*fall**2.8+.38*fall**10));
 }
 const aura=new T.DataTexture(rgba,size,size,T.RGBAFormat);
 aura.magFilter=aura.minFilter=T.LinearFilter;aura.needsUpdate=true;textures.push(aura);
 const batchLights=batch(T,root,'Resplandor',{map:aura,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
 const entries=[];
 function lantern(x,y,z,r,color,wall=false){
  const q=[x,y,z];batchLights.quad(q,q,q,q,color);
  entries.push({x,y,z,r,wall,phase:x*.73+z});
 }
 for(const p of props){
  if(p.id===3)lantern(p.x,p.h*.82,p.z,p.h*(hot?1.3:.93),hot?0xff7027:ice?0x70e8ff:0xffca50);
  if(ice&&p.id===1)lantern(p.x,p.h*.68,p.z,p.h*.85,0x5edfff);
 }
 for(const side of [-1,1]){
  for(const [u,v,color,size] of terraceLayout[mode].lights){
   const [x,y,z]=terrainPoint(side<0?u:1672-u,v,mode);
   lantern(x,y,z+.4,size,color,true);
  }
 }
 const glow=batchLights.finish();
 glow.frustumCulled=false;glow.renderOrder=2;
 const p=glow.geometry.attributes.position;
 p.setUsage(T.DynamicDrawUsage);
 let last=-1;
 return function(time,level){
  const step=Math.floor(time*18);
  if(last===step)return;last=step;
  const tilt=(root.userData.tilt||0)*1.39,up=Math.cos(tilt),back=Math.sin(tilt);
  const angle=.445+tilt*.29,co=Math.cos(angle),si=Math.sin(angle);
  glow.material.opacity=hot ? .88 : ice ? .57 : .44+.30*(1-level);
  for(let i=0;i<entries.length;i++){
   const {x,y,z,r,wall,phase}=entries[i];
   const w=r*(1+Math.sin(time*(hot?8.4:2.2)+phase)*(hot ? .108 : .057));
   const Y=(wall?y:y*up)+si*.37,Z=(wall?z:z-y*back)+co*.37;
   const a=4*i;
   p.setXYZ(a,x-w,Y+w*co,Z-w*si);p.setXYZ(a+1,x+w,Y+w*co,Z-w*si);
   p.setXYZ(a+2,x+w,Y-w*co,Z+w*si);p.setXYZ(a+3,x-w,Y-w*co,Z+w*si);
  }
  p.needsUpdate=true;
 };
}

// Stadium events follow the match clock.
function matchEvent(ticks){
 if(ticks==null||ticks<=0)return null;
 const elapsed=(5400-ticks)/60-8;
 if(elapsed<0||elapsed%23>=7)return null;
 const sec=elapsed%23,cycle=Math.floor(elapsed/23);
 return {sec,cycle,strength:Math.max(0,Math.min(1,sec*1.4,(7-sec)*1.25))};
}
// Samples in the middle of each lava arm, from its arch to the foreground.
// Physics, steam, bubbles and the event jets all land on the same surface.
const vents=[
 [139,408],[103,425],[71,447],[64,472],[80,494],[96,522],
 [78,551],[31,598],[33,666],[36,735],[58,784],
 [1552,406],[1570,433],[1590,460],[1626,486],[1642,510],
 [1638,548],[1575,586],[1567,617],[1602,652],[1621,675],[1643,734],
 [282,888],[418,898],[668,887],[853,895],[1008,891],[1234,900],[1436,877]
].map(([u,v])=>terrainPoint(u,v,'volcano'));

const crystals=[
 [195,714],[272,742],[407,744],[558,749],[706,755],[836,751],
 [915,749],[1045,751],[1236,749],[1382,746],[1498,698],
 [238,369],[337,371],[561,368],[623,373],
 [1049,373],[1117,370],[1335,372],[1442,368]
].map(([u,v])=>terrainPoint(u,v,'glacier'));
function festival(T,root,mode,random){
 const hot=mode==='volcano',ice=mode==='glacier';
 const pen=batch(T,root,'Fiesta del estadio',{depthWrite:false,transparent:true});
 const colors=hot?[0xff4415,0xff9925,0xffe176]:ice?[0x80edff,0xc8faff,0x5eaccf]:
  [0xff93b0,0xffc8e6,0xfff4c7,0xff7982];
 const samples=[],n=hot?128:ice?129:168;
 for(let i=0;i<n;i++){
  const x=random(),h=random(),p=random(),s=random();
  samples.push({x,h,p,s});
  for(const color of [colors[i%colors.length],hot?0xffed85:ice?0xf7ffff:0xfff0ed]){
   const o=[0,0,0];pen.quad(o,o,o,o,color);
  }
 }
 const mesh=pen.finish(),attr=mesh.geometry.attributes.position;
 mesh.frustumCulled=false;mesh.renderOrder=2;
 attr.setUsage(T.DynamicDrawUsage);
 // All event sprites share a single vertex upload, only during an event.
 function quad(k,x,y,z,w,h,skew){
  attr.setXYZ(k,x-w+skew,y+h,z);attr.setXYZ(k+1,x+w+skew,y+h,z);
  attr.setXYZ(k+2,x+w-skew,y-h,z);attr.setXYZ(k+3,x-w-skew,y-h,z);
 }
 let prev=-1;
 return function(show){
  mesh.visible=!!show;
  if(!show){prev=-1;return;}
  const {sec,cycle,strength}=show;
  mesh.material.opacity=strength;
  const step=Math.floor(sec*30);
  if(prev===step)return;
  prev=step;
  const dir=cycle%2?-1:1;
  for(let i=0;i<n;i++){
   const a=samples[i],k=8*i,side=i%2?1:-1;
   const age=(a.p+sec*(hot ? .76 : .26)*(1+.29*a.s))%1;
   const scale=Math.min(1,age*8,(1-age)*6);
   if(hot){
    // Successive fountains start below the bank, in the curved channels.
    const origin=vents[(i*7+cycle*5)%22];
    const wave=.72+.28*Math.sin(sec*4+dir*origin[0]*.071+origin[2]*.47);
    const x=origin[0]+(a.x-.5)*1.2+age*(a.x-.57)*2.35;
    const z=origin[2]+(a.p-.5)*1.52+age*1.31;
    const y=origin[1]+.12+4*age*(1-age)*(3.4+7.2*a.h)*wave;
    const w=(.062+.143*a.s)*scale;
    quad(k,x,y,z,w,w*(1.28+2.2*Math.abs(1-2*age)),age*.084);
    quad(k+4,x,y+.04,z+.06,w*.54,w*1.08,0);
   }else if(ice&&i<57){
    // Three tapering facets per cluster. The feet stay planted in snow.
    const j=Math.floor(i/3),q=i%3-1;
    const ridge=crystals[j];
    const x=ridge[0]+q*.55,y=ridge[1],z=ridge[2]+Math.abs(q)*.26+.08;
    const rise=Math.max(0,Math.sin(sec*2.16-dir*ridge[0]*.205+j*.736))**2;
    const h=strength*rise*(1.87+a.h*1.51)*(q===0?1:.56);
    const w=h*(.145+.035*a.x),tip=x+(q*.32+.068)*h;
    // Two faces share a ridge from the base to the glint on the tip.
    attr.setXYZ(k,tip,y+h,z);attr.setXYZ(k+1,x+.06*h,y+.71*h,z);
    attr.setXYZ(k+2,x+.08*w,y,z);attr.setXYZ(k+3,x-w,y,z);
    attr.setXYZ(k+4,tip,y+h,z);attr.setXYZ(k+5,x+w+.16*q*h,y+.68*h,z);
    attr.setXYZ(k+6,x+w,y,z);attr.setXYZ(k+7,x+.08*w,y,z);
   }else{
    // A petal gust or a snow squall curls in from the touchlines.
    const x=dir*(age*78-39);
    const z=side*(a.x<.86?13.2+7.8*a.h:4+11*a.h);
    const phase=a.s*25+sec*3;
    const y=.6+(1-age)*4.3+Math.sin(phase+x*.64)*.74;
    const w=(.066+.135*a.s)*scale*(a.x<.86?1:.63);
    const tilt=Math.sin(phase)*w;
    quad(k,x,y,z,w,ice?w*.33:w*.64,tilt*.61);
    quad(k+4,x,y+w*.37,z+.04,ice?w*.29:w*.54,ice?w:w*.49,tilt*.42);
   }
  }
  attr.needsUpdate=true;
 };
}

// Wildlife is visual only. Paths use the same atlas coordinates as the
// banks and terraces, never the match's player array, timers or random stream.
function wildlife(T,root,mode){
 const origin=[0,0,0],tau=2*Math.PI;
 const cast=batch(T,root,'Visitantes PMD',{alphaTest:.42});
 const accent=batch(T,root,'Huellas y estelas',{depthWrite:false,transparent:true,opacity:.87});
 for(let i=0;i<3;i++)cast.quad(origin,origin,origin,origin,0xffffff);
 for(let i=0;i<56;i++)accent.quad(origin,origin,origin,origin,0xffffff);
 const body=cast.finish(),marks=accent.finish();
 body.visible=marks.visible=false;body.frustumCulled=marks.frustumCulled=false;
 body.renderOrder=1;marks.renderOrder=2;
 const attr=body.geometry.attributes,ink=marks.geometry.attributes;
 for(const a of [attr.position,attr.uv,ink.position,ink.color])a.setUsage(T.DynamicDrawUsage);
 const color=new T.Color();
 let seq=-1,seed=1,t=0,step=-1,people=0,pen=0,co=1,si=0,rig,presence=1;
 const visits=Array.from({length:3},()=>({until:0,start:0}));
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 function reset(token,ms){
  seq=token;t=0;step=-1;
  seed=1+Math.abs(Math.floor(ms*937+token*4711))%2147483646;
  for(const v of visits)v.until=-1;
 }
 // Independent episodes and pauses keep movement from looping in unison.
 function episode(i,duration,wait,first){
  const v=visits[i];
  if(t>=v.until){
   const initial=v.until<0;
   v.start=t+(initial?first:wait*(.6+rand()*.91));
   v.duration=duration*(.9+rand()*.22);
   v.until=v.start+v.duration;v.dir=rand()<.5?-1:1;v.phase=rand()*tau;
  }
  v.u=(t-v.start)/v.duration;
  presence=ramp(0,.05,v.u)*(1-ramp(.94,1,v.u));
  return v;
 }
 function base(u,v,lift=0){
  const [x,y,z]=terrainPoint(u,v,mode);
  // Bias towards the lens along its normal, not up the picture.
  const bias=(v>350&&Math.abs(x)>32)?2.6:.64;
  return [x,y+bias*si+co*lift/pxPerUnit,z+bias*co-si*lift/pxPerUnit];
 }
 function vertex(buf,k,o,x,y,d=0){
  buf.setXYZ(k,o[0]+x/pxPerUnit,o[1]+co*y/pxPerUnit+si*d,o[2]-si*y/pxPerUnit+co*d);
 }
 function dash(o,x,y,X,Y,w,c,depth=.025){
  if(pen>=56||w<=0)return;
  const k=4*pen++,m=.5*w/Math.max(.001,Math.hypot(X-x,Y-y)),a=m*(Y-y),b=m*(x-X);
  vertex(ink.position,k,o,x+a,y+b,depth);
  vertex(ink.position,k+1,o,X+a,Y+b,depth);
  vertex(ink.position,k+2,o,X-a,Y-b,depth);
  vertex(ink.position,k+3,o,x-a,y-b,depth);
  color.setHex(c).convertSRGBToLinear();
  for(let i=0;i<4;i++)ink.color.setXYZ(k+i,color.r,color.g,color.b);
 }
 function ring(o,r,fade){
  for(let j=0;j<10;j++){
   const a=tau*j/10,b=a+tau*.079;
   dash(o,r*Math.cos(a),r*.24*Math.sin(a),r*Math.cos(b),r*.24*Math.sin(b),
    fade*2.3,j%3===2?0x43bbdc:0xcdffff);
  }
 }
 function spray(o,u,n,c){
  if(u<=0||u>=1)return;
  for(let j=0;j<n;j++){
   const x=(j%2===0?-1:1)*(11+u*(15+j*2));
   const y=4*u*(1-u)*(8+(j*7)%16);
   dash(o,x,y,x+2,y+(1-2*u)*3,3.6*(1-u),c);
  }
 }
 // Nominal size is the longest dimension of opaque sprite pixels, so a
 // large transparent frame never changes the apparent scale. Clip at water.
 function actor(id,o,size,rate,roll=0,dir=0,cut=0){
  cut=1-(1-cut)*presence;
  const src=rig.byId.get(id);
  if(!src||size<=.1||cut>=1)return false;
  const s=dir&&src.side||src;
  const frame=Math.floor(t*rate+id*.31)%src.a.frames.length;
  let l=(rig.cell*frame+2)/rig.sheet.width,r=l+s.W/rig.sheet.width;
  if(dir<0)[l,r]=[r,l];
  const unit=size/Math.max(s.W,s.H),w=unit*s.W*.5,h=unit*s.H*(1-cut);
  const b=s.b+(s.t-s.b)*cut,k=4*people++,a=Math.cos(roll),q=Math.sin(roll);
  for(let i=0;i<4;i++){
   const X=i===0||i===3?-w:w,Y=i<2?h*.5:-h*.5;
   vertex(attr.position,k+i,o,X*a-Y*q,h*.5+X*q+Y*a);
   attr.uv.setXY(k+i,i===0||i===3?l:r,i<2?s.t:b);
  }
  return true;
 }
 function shadow(o,w){w*=presence;dash(o,-w,0,w,0,4.7,mode==='glacier'?0x4e72aa:0x293334,-.08)}
 function city(){
  // Psyduck waits for the float to dip, then gives the line a little tug.
  const duck=episode(0,12,3.2,-1);
  if(duck.u>=0){
   const u=duck.u,enter=ramp(0,.11,u)*(1-ramp(.88,1,u));
   const tug=Math.max(0,Math.sin(t*2.1+duck.phase))**12;
   const o=base(237+41*(1-enter),334);
   if(actor(54,o,39,enter<1?7:2.25,-.085*tug,enter<1?(u<.5?-1:1):0)){
    shadow(o,13);
    if(enter>.998){
     const tip=31+11*tug,level=-48+Math.sin(t*3)*2-3*tug;
     dash(o,-10,13,-57,tip,3.6,0x673b29);dash(o,-10,14,-57,tip+1,1.7,0xffd883);
     dash(o,-57,tip,-87,level,1.35,0xf9f3ce);
     dash(o,-92,level-2,-82,level-2,2,0xb7ffff);
     dash(o,-87,level,-87,level+6,4.8,0xfe5034);
    }
   }
  }
  // A crest breaks under the eastern arch, followed by two fading ripples.
  const jump=episode(1,3.5,7.5,5.25);
  if(jump.u>=0&&rig.byId.has(130)){
   const u=jump.u,k=ramp(.1,.74,u),x=1513+18*k,v=378+28*k;
   const o=base(x,v);
   ring(o,11+19*u,1-u);
   if(u>.53)ring(o,13+(u-.53)*55,2*(1-u));
   const show=ramp(.12,.27,u)*(1-ramp(.54,.73,u));
   actor(130,base(x,v,Math.max(0,1-((u-.427)/.186)**2)*20),61,6,.45-u*1.19,0,1-.82*show);
   spray(o,(u-.12)*4,9,0xdbffff);spray(o,(u-.59)*3,10,0x83eeff);
  }
  const mouse=episode(2,7,5,1.3);
  if(mouse.u>=0){
   const u=mouse.u,x=1336+60*Math.sin(Math.PI*u),v=275;
   const hop=Math.max(0,Math.sin(u*6.2*Math.PI))**2;
   if(actor(25,base(x,v,hop*13),32,7,.12*(hop-.5),u<.46?1:u>.72?-1:0))shadow(base(x,v),9-3*hop);
  }
 }
 function volcano(){
  const warm=episode(0,14,2.5,-.8);
  if(warm.u>=0){
   const u=warm.u,k=ramp(0,.16,u)*(1-ramp(.84,1,u)),x=1348+k*58,v=275;
   const idle=k>.994;
   if(actor(4,base(x,v,idle?1.5*Math.abs(Math.sin(t*2)):0),40,idle?3:8,.055*Math.sin(t*3.4),u>.84?-1:1)){
    shadow(base(x,v),13);
    if(idle)for(let j=0;j<4;j++){
     const h=(t*.7+j*.28)%1,dx=17+3*Math.sin(t*2+j);
     dash(base(x,v),dx,9+h*32,dx+.6,11+h*32,2.7*(1-h),0xffcb46);
    }
   }
  }
  // Geodude floats along the cliff then drops back out of sight.
  const rock=episode(1,8.3,6.2,3.8);
  if(rock.u>=0){
   const u=rock.u,k=ramp(0,.15,u)*(1-ramp(.8,1,u));
   const x=255+59*Math.sin(u*Math.PI);
   const h=15+13*Math.sin(t*2.2+rock.phase)+k*26;
   if(actor(74,base(x,210,h),41,5,Math.sin(t*2)*.15,0,1-k))shadow(base(x,210),10*k);
  }
  const fox=episode(2,6.6,5.7,1.05);
  if(fox.u>=0){
   const u=fox.u,k=ramp(0,.43,u)*(1-ramp(.59,1,u)),x=329-87*k;
   const sniff=Math.sin(t*7)*.101*k;
   if(actor(133,base(x,336,Math.max(0,Math.cos(t*8))*2),36,7,sniff,u<.55?-1:1))shadow(base(x,336),10);
  }
 }
 function glacier(){
  const bird=episode(0,6.2,4.6,-.3);
  if(bird.u>=0){
   const u=bird.u,k=ramp(.04,.61,u),dir=bird.dir;
   const x=492+dir*(k-.5)*338,v=374;
   const speed=Math.sin(Math.PI*k),jump=Math.max(0,Math.sin((u-.59)*Math.PI*7))*9*(u>.59&&u<.74?1:0);
   if(actor(393,base(x,v,jump),33,6,-dir*(speed*.45-jump*.02),u<.72?dir:0)){
    shadow(base(x,v),10);
    if(speed>.12)for(let j=0;j<7;j++){
     const f=(t*2.13+j*.13)%1,dx=-dir*(12+36*f*speed);
     dash(base(x,v),dx,1,dx-3*dir,2+f*(j%4),3*speed*(1-f),0xc2ffff);
    }
   }
  }
  // Lapras follows the channel out from the bridge, then dives at the bend.
  const swim=episode(1,8.1,5,1.4);
  if(swim.u>=0&&rig.byId.has(131)){
   const u=swim.u,k=ramp(0,1,u),x=138-34*k+8*Math.sin(u*4.2),v=353+100*k;
   const visible=ramp(.04,.24,u)*(1-ramp(.73,.94,u));
   const o=base(x,v);
   ring(o,13+14*visible+2*Math.sin(t*4),presence*Math.min(1,(1-u)*8));
   actor(131,o,57,4,.06*Math.sin(t*2.2),0,1-(.74+.037*Math.sin(t*3))*visible);
   spray(o,(u-.79)*5,7,0xe3fdff);
  }
  const puff=episode(2,6.7,6.5,4.5);
  if(puff.u>=0){
   const u=puff.u,k=ramp(.04,.68,u),x=1196+puff.dir*(k-.5)*305;
   const hop=Math.max(0,Math.sin((u-.61)*15))*9*(u>.61?1:0);
   if(actor(39,base(x,374,hop),32,4,-puff.dir*tau*3*k)){
    shadow(base(x,374),10);
    spray(base(x,374),(u-.62)*4,6,0xc5f6ff);
   }
  }
 }
 return function(dt,ms,token,active,source,level){
  if(!active||!source){step=-1;body.visible=marks.visible=false;return}
  if(token!==seq)reset(token,ms);
  t+=Math.min(.1,Math.max(0,dt));
  const frame=Math.floor(t*30);if(frame===step)return;
  step=frame;rig=source;pen=people=0;
  const angle=(root.userData.tilt||0)*1.39;
  co=Math.cos(angle);si=Math.sin(angle);
  if(body.material.map!==rig.tex){body.material.map=rig.tex;body.material.needsUpdate=true}
  if(mode==='city')city();else if(mode==='glacier')glacier();else volcano();
  body.geometry.setDrawRange(0,people*6);marks.geometry.setDrawRange(0,pen*6);
  body.visible=people>0;marks.visible=pen>0;
  body.material.color.setScalar(level);
  attr.position.needsUpdate=attr.uv.needsUpdate=ink.position.needsUpdate=ink.color.needsUpdate=true;
 };
}

// Partículas de la cancha. Un solo lote reutilizable, sin números aleatorios
// compartidos con la simulación. Cada efecto se reconstruye a partir de su edad.
function fieldEffects(T,root,mode){
 const ice=mode==='glacier',hot=mode==='volcano',tau=Math.PI*2;
 const fx=batch(T,root,'Estelas del terreno',{transparent:true,depthWrite:false,opacity:.93});
 const O=[0,0,0],max=248;
 for(let i=0;i<max;i++)fx.quad(O,O,O,O,0xffffff);
 const mesh=fx.finish(),geom=mesh.geometry,pos=geom.attributes.position,rgb=geom.attributes.color;
 mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=2;
 pos.setUsage(T.DynamicDrawUsage);rgb.setUsage(T.DynamicDrawUsage);
 const colors=(hot?[0xff5f17,0xffc033,0xfff6a5,0x422936,0x824852,0xf8ac70]:
  ice?[0x6de8ef,0x94faff,0xffffff,0x5588db,0xace6ff,0xe7ffff]:
  [0xff719f,0xffb8d9,0xfff2c2,0xf37295,0xffdeef,0xfffaf4]).map(k=>new T.Color(k).convertSRGBToLinear());
 let k=0,last='';
 function streak(x,y,z,X,Y,Z,r,id){
  if(r<.005||k>=max*4)return;
  const dx=X-x,dy=Y-y-(Z-z)*.51,d=r/(Math.hypot(dx,dy)||1),a=-dy*d,b=dx*d;
  pos.setXYZ(k,x+a,y+b,z);pos.setXYZ(k+1,X+a*.48,Y+b*.48,Z);
  pos.setXYZ(k+2,X-a*.48,Y-b*.48,Z);pos.setXYZ(k+3,x-a,y-b,z);
  const c=colors[id];
  for(let j=0;j<4;j++)rgb.setXYZ(k++,c.r,c.g,c.b);
 }
 function sparkle(x,y,z,w){
  streak(x,y-w,z,x,y+w,z,w*.24,2);
  streak(x-w*.78,y,z,x+w*.78,y,z,w*.20,1);
 }
 const fract=x=>x-Math.floor(x);
 function impact(site){
  if(site.w<=0)return;
  const t=site.z,x=site.x,z=site.y;
  if(t<0){
   // Aro que se cierra hasta el radio exacto de impacto.
   const f=Math.min(1,-t/2.17),r=(hot?3.18:5.03)+1.7*f;
   for(let j=0;j<8;j++){
    const a=j*tau/8+t*1.44,b=a+.19;
    streak(x+r*Math.cos(a),.129,z+r*Math.sin(a),x+r*Math.cos(b),.129,z+r*Math.sin(b),.099,2);
   }
   if(!hot||t<-.70)return;
   for(let i=0;i<20;i++){
    const q=fract(i*.618+t*1.47),u=Math.max(0,1+(t-q*.21)/.71),h=15*(1-u*u);
    const X=x+Math.sign(x)*h*.26+Math.sin(i*3.93)*(1+q);
    const y=h+1.4+q*3.4,Z=z+Math.cos(i*4.21)*1.28;
    streak(X,y,Z,X+.04,y+.15+.61*q,Z,.135*(1-q),i%3);
   }
   return;
  }
  const ending=site.w<.98;
  const elapsed=ending?(1.-site.w)*1.3:t;
  if(elapsed<1.26){
   for(let j=0;j<36;j++){
    const seed=fract(j*.75488),a=j*2.4+x*.17;
    const u=(elapsed-seed*.135)/(.54+.55*fract(j*.3819));
    if(u<0||u>1)continue;
    const v=1.-u,rad=ending?.6+u*2.77:(hot?1.14:3.22)+(1-v*v)*(1.28+3.05*seed);
    const rise=(ending?.92:hot?3.15:2.02)*(.28+.8*fract(j*.479));
    const X=x+Math.cos(a)*rad,Z=z+Math.sin(a)*rad,Y=.13+4*u*v*rise;
    const size=(.092+seed*.135)*Math.min(1,3*v);
    const r=hot?size:1.55*size;
    streak(X,Y,Z,X+Math.cos(a+u*4)*r,Y+r,Z+.02,size,j%4===0?3:j%3);
    if(j%3===0)streak(X,Y+.03,Z+.01,X+r*.41,Y+r*.65,Z+.04,size*.52,hot?4:2);
   }
  }
  if(ending)return;
  if(hot){
   for(let i=0;i<12;i++){
    const u=fract(t*.55+i*.618),a=i*2.4+.7*u,r=1.14+u*.89;
    const X=x+r*Math.cos(a)+.18*Math.sin(7*u+i),Y=.36+u*(2.15+fract(i*.31)*2.38),Z=z+r*Math.sin(a);
    const w=.081*Math.sin(Math.PI*u);
    streak(X,Y,Z,X+.043,Y+2*w,Z,w,i%3);
   }
  }else{
   // Destellos escalonados en el perímetro de la placa.
   for(let i=0;i<9;i++){
    const a=i*tau/9+z,r=2.7+fract(i*.63)*2.13;
    const pulse=Math.max(0,Math.cos(t*3.31+2.4*i));
    sparkle(x+Math.cos(a)*r,.29,z+Math.sin(a)*r,.44*pulse**5);
   }
  }
 }
 function stream(show){
  const dir=show.cycle%2?-1:1,sec=show.sec;
  // Tres remolinos se desenrollan en el sentido físico del viento.
  for(let j=0;j<3;j++){
   const v=fract(.28*sec+j*.35),side=j===1?1:-1;
   const gain=show.strength*Math.min(1,8*v,8*(1-v));
   const center=dir*(v*78-39),band=j===2?-4:side*11;
   let lx,ly,lz;
   for(let i=0;i<31;i++){
    const f=i/30,a=sec*2.8-f*5.9+j*2.7;
    const x=center-dir*f*10+dir*Math.sin(a)*1.97;
    const y=1.09+.83*Math.sin(a*.92)+.36*Math.cos(a*2);
    const z=band+Math.cos(a)*2.96+2*Math.sin(x*.21);
    const w=gain*Math.sin(Math.PI*f);
    if(i&&Math.abs(x)<32){
     if(i<19||i>22)streak(lx,ly,lz,x,y,z,.052*w,i<12?5:4);
     if(i%2===0){
      const px=x+Math.sin(i*6.71+sec)*.69,pz=z+Math.cos(i*5.1+sec)*.83,py=y+.41*Math.sin(i+sec*5);
      streak(px,py,pz,px+dir*.34*w,py+Math.cos(i+sec)*.24*w,pz,.15*w,i%5);
     }
    }
    lx=x;ly=y;lz=z;
   }
  }
 }
  // El jugador deja un rastro de cristales que continúa en su trayectoria
 // al cambiar de dirección. Se muestrea el modelo ya interpolado.
 const steps=Array.from({length:6},()=>({x:0,z:0,mark:-1,track:[]}));
 function tracks(players,a,b,t){
  if(!ice)return;
  for(let i=0;i<players.length&&i<steps.length;i++){
   const p=players[i],q=steps[i],{x,z}=p.g.position;
   const dx=x-q.x,dz=z-q.z,n=Math.hypot(dx,dz);
   if(q.mark<0||t-q.mark>.21||n>3||t<q.mark)q.track.length=0;
   const active=site=>site.w>.02&&site.z>=0&&Math.hypot(x-site.x,z-site.y)<4.85;
   if(t-q.mark>.043&&n>.025&&n<2.5&&q.mark>0&&t-q.mark<.21&&(active(a)||active(b))){
    const v=Math.min(1,n/.69),nx=dx/n,nz=dz/n;
    q.track.push({x,z,t,v,nx,nz});
   }
   if(t-q.mark>.043||t<q.mark){q.x=x;q.z=z;q.mark=t}
   while(q.track.length&&(t-q.track[0].t>.36||q.track.length>7))q.track.shift();
   for(let j=1;j<q.track.length;j++){
    const m=q.track[j],l=q.track[j-1],life=Math.max(0,1-(t-m.t)/.36);
    if(m.t-l.t>.09)continue;
    for(const side of [-1,1]){
     const w=side*.34;
     streak(m.x+m.nz*w,.18,m.z-m.nx*w,l.x+l.nz*w,.18,l.z-l.nx*w,.056*life,side<0?1:2);
    }
    const dir=j%2===0?-1:1,dr=dir*(1.21-life)*m.v,sx=m.x+dr*m.nz,sz=m.z-dr*m.nx;
    const y=.16+life*(1-life)*1.81*m.v;
    streak(sx,y,sz,sx+.09*dir,y+.15*life,sz,.066*life,2);
   }
  }
 }
 return (show,a,b,desktop,players=[],t=0)=>{
  const active=hot||ice?a.w>0||b.w>0:!!show;
  mesh.visible=active;
  if(!active){last='';return}
  const key=hot||ice?[a.x,Math.floor(a.z*30),b.x,Math.floor(b.z*30)].join('/'):show.cycle+'/'+Math.floor(show.sec*(desktop?30:22));
  if(last===key&&!ice)return;
  last=key;k=0;
  if(ice||hot){impact(a);impact(b)}else stream(show);
  tracks(players,a,b,t);
  geom.setDrawRange(0,k/4*6);pos.needsUpdate=rgb.needsUpdate=true;
 };
}

// La malla cede hacia atrás en el punto de impacto, sin mover los postes.
// Las hebras comparten el lote de la red superior de cada arco.
function weaveGoal(nets,sign,HX,GW){
 const n=22,h=7;
 const point=(i,j)=>{
  const v=j/h,w=i/n;
  return [sign*(HX+2.5+.31*Math.sin(w*Math.PI)*Math.sin(v*Math.PI)),.09+v*3.39,(w*2-1)*GW];
 };
 function cord(p,q,vertical){
  const r=vertical?.022:.031,tint=vertical?0xe3eeff:0xb2d2ef;
  const lift=(a,d)=>[a[0]+r*d,a[1]+(vertical?0:r*d),a[2]];
  nets.quad(lift(p,-1),lift(p,1),lift(q,1),lift(q,-1),tint);
 }
 for(let j=0;j<h;j++)for(let i=0;i<n;i++){
  if(i)cord(point(i,j),point(i,j+1),true);
  cord(point(i,j),point(i+1,j),false);
 }
}
function netResponse(T,mesh,HX,GW){
 const attr=mesh.geometry.attributes.position,base=attr.array.slice();
 attr.setUsage(T.DynamicDrawUsage);
 let previous=false;
 return function(goal){
  const active=goal&&goal.elapsed<1.05;
  if(!active&&!previous)return;
  previous=!!active;
  attr.array.set(base);
  if(active){
   const side=goal.netSide,z=goal.netZ,age=goal.elapsed;
   for(let i=0;i<base.length;i+=3){
    const x=base[i]*side-HX,y=base[i+1],l=base[i+2];
    if(x<=0)continue;
    const d=Math.hypot(l-z,(y-goal.netY)*.65);
    const t=age-d*.027;
    if(t<=0)continue;
    const edge=Math.min(1,Math.max(0,GW-Math.abs(l)));
    const blend=edge*Math.min(1,x/2.5)*Math.min(1,y*1.33);
    const k=Math.sin(20*t)*Math.exp(-5.5*t-d*.31)*blend;
    attr.array[i]+=side*1.64*k;
    attr.array[i+1]+=.29*k;
   }
  }
  attr.needsUpdate=true;
 };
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
 const district=texture(plates[mode]+'.webp');
 pitchMat.map=district;
 pitchMat.needsUpdate=true;

 const stone=batch(T,root,'Gradas y porterías');
 const block=stone.block;
 const shade=batch(T,root,'Sombras de contacto',{transparent:true,opacity:.38,depthWrite:false});
 const gate=makeTerraces(T,root,district,shade,mode);
 const grove=batch(T,root,'Vegetación y rocas',{map:texture('grove.png'),alphaTest:.53});
 const leaves=[];
 function prop(id,x,z,h,flip=false){
  const source=hot&&id===0?themes.city:theme;
  const [a,b,w,d]=source.sprites[id],half=h*w/d*.5;
  const uv=[a/272,b/204,(a+w)/272,(b+d)/204];
  if(flip)[uv[0],uv[2]]=[uv[2],uv[0]];
  const l=x-half,r=x+half;
  // Mesh vertices are pivoted from the foot of each drawing as the view tilts.
  grove.quad([l,h,z],[r,h,z],[r,0,z],[l,0,z],0xffffff,uv);
  leaves.push({id,x,h,z,l,r});
  for(let i=0;i<3;i++)
   shade.block(x+.12,.024,z+(i-1)*h*.075,half*(i===1?1.76:1.23),0,h*.075,theme.shadow);
 }
 // Extra vegetation is only visible during extreme horizontal pans.
 for(const sign of [-1,1])for(let i=0;i<13;i++){
  const z=-17+i*4.9+random()*1.8;
  prop(ice||hot?0:i%4===1?1:0,sign*(48.24+random()*1.48),z,7.4+random()*1.8,i%2===0);
 }
 const animateTerrace=terraces(T,root,stone,shade,theme,random);
 const plantMesh=grove.finish();
 const gardenShadow=projectedGarden(T,root,plantMesh,leaves);
 const stoneShadow=stadiumShadows(T,root,HX,GW);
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
  weaveGoal(nets,sign,HX,GW);
  block(back,3.48,0,.27,.32,GW*2+.32,dark,band);
  block(line,3.60,0,.44,.39,GW*2+.36,dark,dark);
  block(line,3.80,0,.25,.05,GW*2+.21,pearl,pearl);
  for(const dir of [-1,1])for(let k=0;k<2;k++)
   block(line,3.84,dir*(GW-.24-.68*k),.37,.05,.35,band);
  for(let j=1;j<5;j++)nets.block(line+sign*j*.5,3.48,0,.06,0,GW*2,pearl);
  for(let j=-10;j<=10;j++)nets.block(mid,3.48,j*.5,2.50,0,.064,pearl);
 }
 const walls=stone.finish();shade.finish().renderOrder=-2;
 const web=nets.finish();web.renderOrder=1;
 const netTick=netResponse(T,web,HX,GW);

 const uniforms={uElapsed:{value:0},uSun:{value:1},uClock:{value:0},uShow:{value:0},uBeat:{value:0},uStage:{value:hot?1:ice?2:0}};
 lightSet(gate,4,uniforms);lightSet(walls,2,uniforms);lightSet(plantMesh,3,uniforms);
 const animateAir=atmosphere(T,root,mode,leaves,SCENIC_TEXTURES,random);
 const act=festival(T,root,mode,random);
 const lights=lanterns(T,root,mode,leaves,SCENIC_TEXTURES);
 let lastBreeze=-1;
 const lava=hot ? global.PMD_VOLCANO_FX?.build({THREE:T,scene:root,vents,SCENIC_TEXTURES}) : null;
 let tilt=-1;
 function orient(mix){
  if(mix===tilt)return;
  tilt=mix;root.userData.tilt=mix;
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
 function tick(dt,t,weather,cheer=0,desktop=true,show=null,elapsed=0){
  uniforms.uElapsed.value=elapsed;
  act(show);
  // Match the field when a storm passes, without tinting the players.
  const light=weather ? 1-.32*weather.cloud-.24*weather.dark : 1;
  gate.material.color.setScalar(light);
  walls.material.color.setScalar(light);
  plantMesh.material.color.setScalar(light);
  lava?.tick(dt,t);
  const time=t*.001;
  animateTerrace(time,cheer,light,weather?.rain||0,desktop);
  const wind=weather?.rain||0;
  animateAir(time,wind,cheer,desktop);
  const step=Math.floor(time*15);
  const windy=lastBreeze!==step;
  if(windy){
   // Only the crowns move. Pins at the roots keep shadows and trunks together.
   lastBreeze=step;
   const pos=plantMesh.geometry.attributes.position;
   for(let i=0;i<leaves.length;i++){
    const {id,x,z,h,l,r}=leaves[i];
    if(id===3||(ice||hot)&&id!==0)continue;
    const wave=Math.sin(step*.21+x*.43+z*.16)+.57*Math.cos(step*.095+z*.36);
    const drift=wave*h*(ice ? .014 : .029)*(1+.68*wind);
    gardenShadow.breeze(i,drift);
    pos.setX(i*4,l+drift);pos.setX(i*4+1,r+drift);
   }
   pos.needsUpdate=true;
  }
  const level=sunshine(weather);
  uniforms.uShow.value=show?.strength||0;uniforms.uBeat.value=show?.sec||0;
  uniforms.uClock.value=time;uniforms.uSun.value=level;
  gardenShadow.update(level,windy);
  stoneShadow.material.opacity=.10+.32*level;
  lights(time,level);
 }
 // Evaluate the broad shafts on players and the ball without reading pixels
 // back from WebGL. The fine leaf pattern stays on the receiving surface.
 function leafLight(x,z,time){
  const t=time*(ice ? .52 : .75),across=x+15/33*z-1.66*t,along=z-15/33*x;
  const opening=.52+.252*Math.sin(across*.33+Math.sin(along*.17+t*.39)*.86)
    +.164*Math.sin(across*.68+along*.078+Math.sin(t*.85)*.84)
    +.183*Math.sin(across*.129-.05*along-.48*t);
  const b=Math.min(1,Math.max(0,(opening-.19)/.63));
  return .33+.67*b*b*(3-2*b);
 }
 return {orient,tick,leafLight,netTick,effects:fieldEffects(T,root,mode),visit:wildlife(T,root,mode),ground:terrainGrid(T,true,mode)};

}
global.PixelArena={build,cards,themes,matchView,solar,sunshine,shadowInk,matchEvent,calderaSeats,calderaBench,entranceLift};
})(window);
