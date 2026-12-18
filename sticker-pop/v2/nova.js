/* A 750 ms real-time sticker reveal. All positions below are in camera space. */
const Nova=(()=>{
'use strict';
const names=['虚空摊手','消息轰炸','死亡凝视','绅士谢幕','满屏问号','还我手机'];
const colors=[['#ba65ff','#77eeff','#321065'],['#36a1ff','#ffed56','#0d2463'],['#24ffb3','#adfffd','#044d46'],['#ffae36','#fff39c','#761836'],['#ff57ae','#fff69b','#851b69'],['#ff6223','#ffe356','#711315']];
const PI=Math.PI,TAU=2*PI,{sin,cos,pow}=Math,clamp=x=>Math.min(1,Math.max(0,x)),at=(t,a,b)=>clamp((t-a)/(b-a)),out=t=>1-pow(1-t,3),smooth=t=>t*t*(3-2*t),pulse=(t,p,w)=>Math.exp(-((t-p)*(t-p))/(w*w));
const screen=document.getElementById('nova');
const layer=(w,h=w)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const image=src=>new Promise(resolve=>{let im=new Image();im.onload=()=>resolve(im);im.onerror=()=>resolve(null);im.src='./'+src+'.webp'});
const assets=names.map(async(_,id)=>{
  const [hero,stage]=await Promise.all([image('hero'+id),image('stage'+id)]);
  if(!hero)return null;
  const size=hero.width/(id>2?5:1);
  return {hero,size,stage,path:trace(hero,size)};
});
function rand(seed){return ()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}}
function ramp(g,...stops){stops.forEach(([pos,c])=>g.addColorStop(pos,c));return g}
function box(c,x,y,w,h,r){
 c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);
}
function polygon(c,a,fill,stroke,l=1){c.beginPath();c.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=l;c.strokeStyle=stroke;c.stroke()}}
function star(c,r,fill,stroke){const p=[];for(let i=0;i<10;i++){const v=i*PI*.2-PI/2,s=r*(i%2?.53:1);p.push(s*cos(v),s*sin(v))}polygon(c,p,fill,stroke,r*.09)}
function glint(c,x,y,s,tint='#fff',r=.16){c.save();c.translate(x,y);c.rotate(r);c.scale(s,s);c.fillStyle=tint;c.beginPath();c.moveTo(0,-1);c.quadraticCurveTo(.055,-.07,.76,0);c.quadraticCurveTo(.055,.07,0,1);c.quadraticCurveTo(-.055,.07,-.76,0);c.quadraticCurveTo(-.055,-.07,0,-1);c.fill();c.restore()}
function stamp(c,img,x,y,w,h=w){c.drawImage(img,x-w/2,y-h/2,w,h)}
const bloom=new Map();
function light(c,x,y,w,h,tint,power=1){
 if(!bloom.has(tint)){
   const l=layer(160),p=l.getContext('2d');p.fillStyle=ramp(p.createRadialGradient(80,80,0,80,80,80),[0,'#ffffff'],[.065,tint+'f8'],[.19,tint+'a7'],[.41,tint+'42'],[.72,tint+'10'],[1,tint+'00']);p.fillRect(0,0,160,160);bloom.set(tint,l);
 }
 c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=clamp(power);stamp(c,bloom.get(tint),x,y,w,h);c.restore();
}
// Follow directed pixel boundaries on the alpha mask, then resample the dominant loop.
function trace(img,s){
 const n=168,c=layer(n).getContext('2d');c.drawImage(img,0,0,s,s,0,0,n,n);
 const pix=c.getImageData(0,0,n,n).data,solid=k=>pix[(k<<2)+3]>126,edge=new Map();
 for(let i=n;i<n*(n-1);i++)if(solid(i)){
   if(!solid(i-n))edge.set(i,i+1);if(!solid(i+1))edge.set(i+1,i+n+1);
   if(!solid(i+n))edge.set(i+n+1,i+n);if(!solid(i-1))edge.set(i+n,i);
 }
 let loop=[];
 while(edge.size){let i=edge.keys().next().value,a=[];while(edge.has(i)){a.push([i%n/n-.5,Math.floor(i/n)/n-.5]);const next=edge.get(i);edge.delete(i);i=next}if(a.length>loop.length)loop=a}
 if(loop.length<20)return null;
 const start=loop.reduce((j,p,i)=>p[1]+Math.abs(p[0])*.36<loop[j][1]+Math.abs(loop[j][0])*.36?i:j,0);
 return Array.from({length:360},(_,i)=>{let x=0,y=0;for(let k=0;k<5;k++){const v=loop[(start+Math.floor(i*loop.length/360)+k)%loop.length];x+=v[0];y+=v[1]}return [x/5,y/5]});
}
function outline(c,line,t,s,col){
 if(!line||t>.43)return;
 const u=smooth(at(t,.005,.26));c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=1-at(t,.27,.43);c.lineCap=c.lineJoin='round';
 for(let dir of [-1,1]){
  c.beginPath();let x=0,y=0;
  for(let j=0;j<=180*u;j++){const p=line[(dir*j+360)%360];x=p[0]*s;y=p[1]*s;c.lineTo(x,y)}
  for(const [w,ink] of [[27,col+'46'],[12,col+'ae'],[4,'#ffffff']]){c.strokeStyle=ink;c.lineWidth=w;c.stroke()}
  light(c,x,y,330,92,col);glint(c,x,y,46);
 }
 c.restore();
}
// A foil strip with multiple diffraction bands and a moving etched grain.
function foil(){
 const l=layer(440,760),p=l.getContext('2d');
 p.fillStyle=ramp(p.createLinearGradient(0,0,440,0),[0,'#ffffff00'],[.09,'#6efff633'],[.1,'#ffffffb3'],[.12,'#c1ffff00'],[.18,'#b2acff00'],[.23,'#d282ff69'],[.34,'#747fff75'],[.44,'#82ffff75'],[.51,'#ffffdfdb'],[.53,'#ffffffed'],[.6,'#ffeba977'],[.68,'#fea2fb53'],[.77,'#75eafa00'],[.84,'#bfedff00'],[.85,'#ffffff90'],[.89,'#ffffff00'],[1,'#ffffff00']);p.fillRect(0,0,440,760);
 const r=rand(292);p.globalCompositeOperation='source-atop';
 for(let i=0;i<250;i++){p.fillStyle='#fff';p.globalAlpha=r()*.28;p.fillRect(r()*440,0,r()*1.6,760)}
 for(let i=0;i<290;i++){p.globalAlpha=.7;glint(p,r()*440,r()*760,r()*11+1)}return l;
}
const film=foil(),buffer=layer(512),mat=buffer.getContext('2d');
function develop(a,idx,t,tint){
 const {hero,size:s}=a;
 mat.clearRect(0,0,512,512);mat.drawImage(hero,idx%5*s,Math.floor(idx/5)*s,s,s,0,0,512,512);
 mat.save();mat.globalCompositeOperation='source-atop';
 if(t<.4){
   const k=850*at(t,.115,.36)-185;
   mat.fillStyle=ramp(mat.createLinearGradient(k-135,256,k+115,180),[0,'#ffffff00'],[.32,tint+'58'],[.49,'#ffffff'],[.61,tint],[.76,'#160f31'],[1,'#08061a']);mat.fillRect(0,0,512,512);
 }else if(t<.84){
   mat.translate(256,256);mat.rotate(.42);mat.globalAlpha=.72;mat.drawImage(film,-764+1080*at(t,.4,.84),-380);
 }
 mat.restore();return buffer;
}
// The title is baked once at the start, not typeset each frame.
function plate(id,len){
 const l=layer(880,252),p=l.getContext('2d'),[col,rim,ink]=colors[id];p.translate(440,114);p.lineJoin='round';p.textAlign='center';p.textBaseline='middle';
 const gold=ramp(p.createLinearGradient(0,-50,0,61),[0,'#fff6b0'],[.45,'#ffcb55'],[.56,'#fffacd'],[1,'#ffb13b']);
 const black=ramp(p.createLinearGradient(0,-20,0,67),[0,ink],[1,'#0e0b25']);
 for(const dir of [-1,1]){
   p.save();p.scale(dir,1);
   for(let i=0;i<3;i++){let x=395-i*37,y=-42+36*i;polygon(p,[158,y+42,x,y-38,x-28,y-3,199,y+48],gold,ink,4);polygon(p,[229,y+24,x-15,y-27,x-40,y-3],col)}
   polygon(p,[232,7,303,-3,351,58,264,51],black,'#fff7bf',3);p.restore();
 }
 polygon(p,[-355,43,-243,-31,232,-31,352,43,185,60,0,83,-185,60],black,gold,5);
 p.save();p.transform(1,0,-.18,1,0,0);p.font='1000 122px "PingFang SC", "Microsoft YaHei", sans-serif';
 const gradient=ramp(p.createLinearGradient(0,-60,0,62),[0,'#fff4b2'],[.22,'#fff'],[.49,'#fff'],[.515,'#ffe665'],[.83,'#ffb332'],[1,'#fff2b9']);
 for(const [d,y,fill] of [[30,8,'#0d0b25'],[22,1,gold],[15,1,ink],[9,0,'#130e28'],[3,0,gradient]]){p.strokeStyle=fill;p.lineWidth=d;p.strokeText(names[id],0,y)}
 p.fillStyle=gradient;p.fillText(names[id],0,0);p.restore();
 const text=len>=5?`${len} 连  ·  同款全消`:'4 连  ·  整线消除';
 polygon(p,[-212,69,-154,55,156,55,213,69,172,83,150,117,-152,117,-172,83],black,gold,4);
 p.fillStyle='#fff7cf';p.font='900 38px "Microsoft YaHei", sans-serif';p.fillText(text,0,88);
 for(const d of [-1,1])glint(p,d*164,85,13,'#fff6a0');
 return l;
}

function orbit(c,rx,ry,tilt,t,col,front=false){
 c.save();c.rotate(tilt);c.scale(1,ry/rx);c.globalCompositeOperation='lighter';
 const a=t*TAU,start=front?0:PI;
 c.beginPath();c.arc(0,0,rx,start,start+PI);c.strokeStyle=col+'61';c.lineWidth=4;c.stroke();
 for(let j=0;j<2;j++){
  const h=(a+j*PI+TAU*4)%TAU;
  for(let i=0;i<13;i++){
   const e=(h-i*.105+TAU)%TAU;if(e<start||e>start+PI)continue;
   c.beginPath();c.arc(0,0,rx,e-.115,e);c.strokeStyle=i<3?'#fff':col;c.lineWidth=13-i;c.stroke();
  }
  if(h>=start&&h<start+PI){c.save();c.translate(rx*cos(h),rx*sin(h));c.scale(1,rx/ry);light(c,0,0,260,180,col);glint(c,0,0,68);c.restore()}
 }
 c.restore();
}
function bolt(c,x,y,X,Y,r,col){
 const dx=X-x,dy=Y-y;c.save();c.globalCompositeOperation='lighter';c.beginPath();c.moveTo(x,y);
 for(let i=1;i<=22;i++){
   const q=i/22,b=(r()-.5)*.13*sin(PI*q),u=x+dx*q+dy*b,v=y+dy*q-dx*b;c.lineTo(u,v);
   if(i%6===0){c.lineTo(u+48,v-16);c.lineTo(u+108,v+25);c.moveTo(u,v)}
 }
 for(const [w,v] of [[38,col+'1a'],[14,col+'74'],[3,'#fff']]){c.lineWidth=w;c.strokeStyle=v;c.stroke()}c.restore();
}
function prop(c,id,j,k,t,col,rim){
 c.save();const alt=j%2===0;
 if(id===0){
   c.scale(.78+.23*cos(t*8+j),1);c.fillStyle='#342163';c.beginPath();c.arc(0,0,38,0,TAU);c.fill();
   const g=c.createRadialGradient(-18,-22,1,0,0,43);ramp(g,[0,'#fff'],[.14,rim],[.43,col],[.87,'#2c0d69'],[1,'#eba7ff']);c.fillStyle=g;c.fill();
   c.rotate(-.4);c.beginPath();c.ellipse(0,0,60,13,0,0,PI);c.strokeStyle='#fff7ba';c.lineWidth=5;c.stroke();glint(c,29,-20,22);
 }else if(id===1){
   c.rotate(.09*sin(t*12+j));c.lineJoin='round';c.fillStyle=alt?'#fff249':'#e6fcff';c.strokeStyle=alt?'#ff9800':'#26caff';c.lineWidth=5;box(c,-58,-42,116,84,21);c.fill();c.stroke();polygon(c,[-26,36,-20,63,7,36],c.fillStyle);
   if(!alt){for(let i=-1;i<2;i++){c.beginPath();c.arc(25*i,0,8,0,TAU);c.fillStyle='#135cc8';c.fill()}}
   else{c.fillStyle='#fa4152';c.font='italic 1000 80px Arial';c.textAlign='center';c.fillText('!!',-4,28)}
 }else if(id===2){
   c.scale(.68+.35*cos(j+t*9),1.4);
   polygon(c,[0,-71,40,-5,0,68,-38,6],col,'#fff',3);polygon(c,[0,-71,40,-5,0,17],'#dff');polygon(c,[40,-5,0,17,0,68],'#049389');polygon(c,[0,-71,-38,6,0,17],'#93fdf1');polygon(c,[0,68,-23,2,0,-71],'#ffffff87');glint(c,0,-66,34);
 }else if(id===3){
   c.scale(.8+.26*sin(j+t*7),1);box(c,-42,-58,84,116,8);c.fillStyle='#fff2c4';c.strokeStyle='#ffb62f';c.lineWidth=4;c.fill();c.stroke();
   c.fillStyle=alt?'#bb103a':'#280e27';c.font='bold 24px serif';c.textAlign='center';c.fillText('A',-27,-31);c.font='bold 55px serif';c.fillText(alt?'♦':'♠',0,20);glint(c,33,-49,22);
 }else if(id===4){
   const g=ramp(c.createRadialGradient(-9,-15,6,0,0,65),[0,'#fde3ff77'],[.48,'#d61e9788'],[.83,'#ff80dfac'],[.96,'#faf9bfef'],[1,'#f4ddff18']);c.beginPath();c.arc(0,0,65,0,TAU);c.fillStyle=g;c.fill();c.font='italic 1000 93px Arial';c.fillStyle='#fffaab';c.strokeStyle='#9b236d';c.lineWidth=10;c.textAlign='center';c.strokeText('?',-4,30);c.fillText('?',-4,30);glint(c,-38,-45,27);
 }else{
   c.rotate(-.4);const g=ramp(c.createLinearGradient(0,-76,0,62),[0,'#ffab39'],[.35,'#ffff8e'],[.6,'#ffd749'],[1,'#ce5303']);
   c.fillStyle=g;c.beginPath();c.moveTo(-57,-24);c.quadraticCurveTo(3,-61,65,-22);c.quadraticCurveTo(56,50,0,58);c.quadraticCurveTo(-37,44,-57,-24);c.fill();c.strokeStyle='#fff392';c.lineWidth=4;c.stroke();
   for(let i=0;i<4;i++){c.beginPath();c.moveTo(-35+i*23,-23);c.lineTo(-22+i*17,23);c.strokeStyle='#b1390045';c.stroke()}
 }
 c.restore();
}
function scatter(c,id,t,front,col,rim,w,h){
 const r=rand(id*751+119),launch=out(at(t,.24,.58)),alpha=at(t,.2,.32)*(1-at(t,.81,.97));
 if(!alpha)return;
 c.save();c.globalAlpha*=alpha;
 for(let j=0;j<16;j++){
   const i=j>>1,d=j%2?-1:1,z=r(),rot=r()-.5,sz=.47+r()*.6;
   if(front!==(i%3===1))continue;
   const k=(t-.45)*(front?1.12:.54),y0=[-600,-300,-87,176,433,655,-524,234][i];
   const d0=[202,364,430,431,378,252,672,775][i];
   const x=d*(d0+z*64+120*k)*launch+sin(t*6+z)*25;
   const y=(y0+z*80-38)*(launch+k*.4)+d*26+70*k;
   if(Math.abs(y)>h*.5+130||Math.abs(x)>w*.5+116)continue;
   c.save();c.translate(x,y);c.rotate(rot*1.3+k*(id===4?1:3)*d);const s=launch*sz*(front?1.35:1);c.scale(s,s);prop(c,id,j,k,t,col,rim);c.restore();
 }
 c.restore();
}
function dust(c,t,w,h,col,rim,front){
 const r=rand(front?581:88),boom=out(at(t,.22,.73));
 c.save();c.globalCompositeOperation='lighter';
 for(let j=0;j<(front?42:104);j++){
  const angle=r()*TAU,z=r(),size=r(),phase=r(),a=cos(angle),b=sin(angle),dst=Math.min(w/(Math.abs(a)*2),h/(Math.abs(b)*2));
  const depth=front?1.55:.84;
  const dist=dst*(.28+z*.98)*(.55+boom*.46+(t-.43)*depth)+(1-boom)*100;
  const x=dist*a,y=dist*b;
  if(Math.abs(x)>w/2+80||Math.abs(y)>h/2+80||front&&dist<285)continue;
  c.save();c.translate(x,y);c.globalAlpha*=.35+.6*pow(cos(t*6+phase*12),2);const hue=j%4?rim:col;
  if(j%3===0){const s=(front?39:21)*(size+.18);light(c,0,0,5*s,3*s,hue,.68);glint(c,0,0,s,'#fff',t*.7+phase)}
  else{c.rotate(angle);const len=(6+size*25+145*pulse(t,.31,.13))*depth;
   polygon(c,[0,-1-size*2,len,0,0,1+size*2,-len*.32,0],hue)}
  c.restore();
 }
 c.restore();
}
function stage(c,a,id,t,w,h,col,rim,ink){
 c.save();c.fillStyle='#09071c';c.fillRect(-w,-h,w*2,h*2);
 const pop=out(at(t,.18,.46)),enter=out(at(t,0,.22)),tx=(1-pop)*52-t*45,ty=t*38;
 const s=Math.max(1350,Math.max(w,h)*1.10)*(1.05+(1-enter)*.32-pop*.11+t*.08);
 c.save();c.translate(tx,ty);c.rotate([.32,.12,0,0,-.18,-.16][id]*(t-.5));c.globalAlpha=.22+.73*enter;
 if(a.stage)c.drawImage(a.stage,-s/2,-s/2,s,s);else light(c,0,0,1800,1800,col);
 c.restore();
 const v=ramp(c.createRadialGradient(0,0,20,0,0,Math.max(w,h)*.58),[0,ink+'28'],[.45,'#0b04242e'],[1,'#030120d8']);c.fillStyle=v;c.fillRect(-w,-h,w*2,h*2);
 c.save();c.globalCompositeOperation='lighter';c.rotate(t*(id%2?-.22:.22));c.globalAlpha=.22+.37*pulse(t,.31,.1);
 const r=rand(812);for(let i=0;i<66;i++){
  const angle=r()*TAU,d=221+r()*280+pop*114,e=d+450+r()*830,b=(i%4?1:20)*r()+.8;
  c.save();c.rotate(angle);polygon(c,[d,0,e,-b,e,b],(i%3?col:rim)+(i%4?'b0':'36'));c.restore();
 }
 c.restore();
 // The motifs occupy a plane between the painted stage and the live sticker.
 c.save();c.translate(-tx*.47,-ty*.47);const grow=.53+.42*enter+.15*pop-.09*t;c.scale(grow,grow);
 if(id===0){
   orbit(c,480,128,-.41,t*.83,col);orbit(c,532,158,.36,-t*.77,rim);
 }else if(id===1){
   const rr=rand(Math.floor(t*14));for(let i=0;i<8;i++){const q=i*PI/4+.17;bolt(c,cos(q)*212,sin(q)*212,cos(q+.18)*1260,sin(q+.18)*1260,rr,col)}
 }else if(id===2){
   c.save();c.rotate(t*.32);for(let i=0;i<12;i++){
     c.rotate(PI/6);polygon(c,[0,464,-102,304,0,200,102,304],null,'#eeffddac',3);polygon(c,[0,523,-18,451,0,409,18,451],'#cfffff6b','#f6ffff',2);glint(c,0,461,24);
   }c.restore();
 }else if(id===3){
   c.save();c.globalCompositeOperation='lighter';for(let d of [-1,1])for(let j=0;j<3;j++){
    let x=(490-j*130)*d;c.save();c.translate(x,-h*.56);c.rotate(d*(.26+.18*sin(t*6+j)));polygon(c,[0,0,427,h*1.3,-427,h*1.3],'#ffd66727');c.restore();
   }c.restore();
 }else if(id===4){
   for(let d of [-1,1])orbit(c,514,251,.69*d,d*.76*t,'#ffadf3');
 }else{
   c.save();c.rotate(-t*1.7);c.globalCompositeOperation='lighter';
   for(let i=0;i<18;i++){c.rotate(TAU/18);polygon(c,[350,0,370,110,274,272,304,111,264,-42],'#ff8b165c','#ffe4276c',3);light(c,360,0,176,260,'#ff3e0c',.62)}c.restore();
 }
 c.save();c.rotate(id%2?-t*.46:t*.41);c.globalCompositeOperation='lighter';
 for(const radius of [355,371,406]){c.beginPath();c.arc(0,0,radius,0,TAU);c.strokeStyle=radius===371?'#fff1a7ae':col+'97';c.lineWidth=radius===371?4:2;c.stroke()}
 for(let i=0;i<60;i++){c.rotate(PI/30);if(i%5===0)polygon(c,[0,420,-11,399,0,369,11,399],rim,'#fff',2);else {c.fillStyle='#fffbbddd';c.fillRect(-1.5,382,3,10)}}
 c.restore();c.restore();
 if(t<.6){
   c.save();c.globalAlpha=1-at(t,.24,.6);c.globalCompositeOperation='lighter';c.beginPath();c.arc(0,0,100+out(at(t,.21,.64))*940,0,TAU);c.strokeStyle=rim;c.lineWidth=5;c.stroke();c.restore();
 }
 light(c,0,0,1340,1100,col,.39+.47*pulse(t,.27,.12));
 dust(c,t,w,h,col,rim,false);scatter(c,id,t,false,col,rim,w,h);
 c.restore();
}

function heroPlane(c,a,id,t,col,rim,ink){
 const enter=out(at(t,0,.22)),rush=out(at(t,.20,.34)),hit=pulse(t,.32,.075),exit=pow(at(t,.84,1),2),act=at(t,.26,.86);
 let sx=1,sy=1,x=0,y=0,roll=0,index=0;
 const s=[719,592,704,644,762,627][id];
 switch(id){
  case 0: y=26*cos(PI*act*1.35);roll=.07*cos(act*6);sx=1+.08*sin(PI*act);break;
  case 1: x=-46*(1-act);roll=-.18+.32*act+.022*sin(t*62);y=17*hit;sy=1+.07*pulse(t,.57,.07);break;
  case 2: sx=.90+.23*act;sy=.98+.10*act;roll=.16*(1-act)-.11;y=-7-29*act;break;
  case 3: index=Math.round(21*at(t,.27,.81));x=-57+58*act;y=18-42*act;roll=-.09+.16*act;break;
  case 4: index=Math.round(at(t,.24,.91)*20)%16;roll=-.08+.17*sin(act*PI*2);sy=1-.085*sin(act*PI*4);x=-47+57*sin(act*PI);break;
  case 5: index=Math.round(23*at(t,.25,.89));const scream=pulse(t,.81,.1);roll=.08-.19*act;sy=sx=1+.13*scream;y=-22*scream;break;
 }
 c.save();c.translate(x,y+65*(1-enter));c.rotate(roll+(.27-.62*(id%2))*(1-enter)-exit*.15);
 const scale=(.28+.52*enter+.2*rush+.115*hit-.69*exit);
 c.transform(scale*sx*(.72+.28*enter),.045*(1-rush),.24*(1-enter),scale*sy,0,0);
 c.globalAlpha*=1-exit;
 const pic=develop(a,index,t,col);
 // Chromatic ghosts ease into registration on the impact frame.
 if(t<.41){c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=.23*(1-at(t,.22,.41));
   for(const d of [-1,1])stamp(c,pic,d*42*(1-rush),-14,s*1.13);c.restore();}
 c.save();c.globalAlpha*=.62;stamp(c,pic,0,16,s*1.018);c.restore();
 stamp(c,pic,0,0,s);outline(c,a.path,t,s,rim);
 if(t>.26){
  const glow=sin(PI*at(t,.26,.96));
  if(id===0){
   for(const d of [-1,1]){
    const xx=s*(d<0?-.363:.339),yy=s*(d<0?.075:.15),k=glow*(.9+.16*sin(t*28+d));
    c.save();c.translate(xx,yy);const hue=d<0?'#967bff':'#f150ff';
    light(c,0,0,k*307,k*290,hue,.94);light(c,0,0,357,7,hue,k);glint(c,0,0,k*64,'#fff',d*t*2);
    c.rotate(d*t*12);c.scale(1,.51);c.beginPath();c.arc(0,0,83*k,0,TAU);c.strokeStyle=rim;c.lineWidth=3;c.stroke();c.restore();
   }
  }else if(id===1){
   const xx=-s*.279,yy=s*.11;light(c,xx,yy,305,195,rim,glow);glint(c,xx,yy,58*glow);
   if(t>.45&&t<.81){const r=rand(Math.floor(t*18));bolt(c,xx,yy,-572,36,r,rim);bolt(c,xx,yy,-409,-500,r,col)}
  }else if(id===2){
   for(const [xx,yy,d] of [[-.246,-.096,-1],[.141,-.03,1]]){
    const p=pulse(t,.61,.132);c.save();c.translate(s*xx,s*yy);c.rotate(.15+d*.07);
    light(c,0,0,262,128,col,p);light(c,0,0,614,17,rim,p);glint(c,0,0,72*p);
    c.globalAlpha*=p;c.globalCompositeOperation='lighter';polygon(c,[0,-2,1333*d,-43,1333*d,23,0,2],col+'8d');polygon(c,[0,-3,1300*d,-11,1300*d,4,0,2],'#fff');c.restore();
   }
  }else if(id===3){
   const xx=s*(.315-.39*act),yy=s*(-.22-.115*act);light(c,xx,yy,390,46,rim,glow);glint(c,xx,yy,64*glow,'#fff',t);
  }else if(id===4){
   glint(c,s*.35,-s*.151,59*glow,'#fffeba',-.3);glint(c,s*.30,-s*.21,29*glow);
  }else{
   const p=pulse(t,.81,.095);c.save();c.globalAlpha*=p;for(let d of [-1,1]){c.save();c.translate(-34,-60);c.scale(d,1);for(let i=0;i<3;i++){c.rotate(-.24);polygon(c,[247,3,448,-19,415,16],rim,'#ff8522',4)}c.restore()}c.restore();
  }
 }
 c.restore();
}
function caption(c,id,t,title,len,col,rim){
 const u=out(at(t,.24,.49));if(!u)return;
 const z=u+.08*pulse(t,.433,.08);c.save();c.globalAlpha*=at(t,.24,.35)*(1-at(t,.86,.98));c.translate(0,348+75*(1-u));c.rotate(-.064);c.scale(z,z);
 light(c,0,-13,1240,200,col,.68);stamp(c,title,0,0,840,241);
 const w=len>5?60:77;
 for(let j=0;j<len;j++){
   const a=at(t,.245+j*.033,.34+j*.033),dx=j-(len-1)*.5;
   if(!a)continue;
   c.save();c.translate(dx*w,-102+dx*dx*2.6);c.scale(a,a);c.rotate(.11*dx+(1-a)*1.4);
   const g=ramp(c.createLinearGradient(0,-35,0,37),[0,'#fff'],[.48,'#fff89c'],[.52,'#ffca15'],[1,'#ff8c24']);
   star(c,43,'#5c211d','#ffdb5f');star(c,36,g,'#fffeda');glint(c,-12,-11,15);c.restore();
 }
 const p=at(t,.42,.82);if(p>0&&p<1){light(c,p*650-325,-42,245,53,rim,.8);glint(c,p*650-325,-42,46)}c.restore();
}
function make(canvas,a,id,len,px,py){
 const w=canvas.width,h=canvas.height,c=canvas.getContext('2d'),zoom=Math.min(w/1000,h/1230),W=w/zoom,H=h/zoom;
 const title=plate(id,len),[col,rim,ink]=colors[id];
 return tick=>{
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);
  const t=clamp(tick),begin=out(at(t,0,.19)),end=smooth(at(t,.85,1)),impact=pulse(t,.302,.047);
  const x=(px-.5)*W*(1-begin+end),y=(py-.46)*H*(1-begin+end);
  const shake=impact*16;
  c.setTransform(zoom,0,0,zoom,w*.5,h*.46);c.save();
  if(t<.12||t>.88){
    // Expand out of the actual matched line; finish back on the same tiles.
    const k=t<.12?out(t/.12):1-smooth(at(t,.88,1));const r=(W+H)*.6*k;
    c.beginPath();c.ellipse(x,y,r*1.8,r,-.24,0,TAU);c.clip();
  }
  const cx=sin(t*103)*shake,cy=cos(t*142)*shake;
  c.translate(cx*.45,cy*.45);
  stage(c,a,id,t,W,H,col,rim,ink);
  c.translate(cx*.55+x,cy*.55+y);
  heroPlane(c,a,id,t,col,rim,ink);
  if(id===0&&t>.26){c.save();c.globalAlpha=at(t,.26,.39)*.76;orbit(c,480,168,-.41,t*.83,col,true);c.restore()}
  scatter(c,id,t,true,col,rim,W,H);dust(c,t,W,H,col,rim,true);
  caption(c,id,t,title,len,col,rim);
  if(impact>.005){light(c,0,0,2300,1760,rim,impact*.73);light(c,0,0,1960,91,'#fff3cc',impact)}
  c.restore();
  const streak=pulse(t,.035,.042)+pulse(t,.945,.031);
  if(streak>.01){light(c,x,y,W*2,42,rim,streak);light(c,x,y,460,269,col,streak);glint(c,x,y,160*streak,'#fff',.2)}
 };
}
// Synchronous sound design: reverse air, a low impact and a different tuned flourish per sticker.
function chime(ac,id,len,when){
 if(!ac)return;
 try{
 const now=when??ac.currentTime;
 function sound(source,start,vol,attack,duration){
    const g=ac.createGain(),t=now+start;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    source.connect(g);g.connect(ac.destination);source.start(t);source.stop(t+duration+.006);
 }
 function tone(start,f,end,vol,dur,shape='sine'){
   const o=ac.createOscillator();o.type=shape;o.frequency.setValueAtTime(f,now+start);o.frequency.exponentialRampToValueAtTime(end,now+start+dur*.66);sound(o,start,vol,.009,dur);
 }
 const air=ac.createBuffer(1,Math.floor(.58*ac.sampleRate),ac.sampleRate),wave=air.getChannelData(0);let sum=0;const r=rand(418);
 for(let j=0;j<wave.length;j++){sum=.82*sum+.36*(r()-.5);wave[j]=sum}
 const noise=ac.createBufferSource();noise.buffer=air;sound(noise,0,.29,.189,.55);
 tone(0,205,810,.052,.245,'triangle');tone(.189,142,33,.245,.47);tone(.211,246,76,.079,.28,'triangle');
 const notes=[[622,932,1245,1397],[587,880,1175,1760],[740,1480,1109,2217],[523,659,784,1046],[784,1046,1568,1318],[440,554,659,880]][id];
 notes.forEach((n,j)=>{tone(.213+.042*j,n*.987,n,.076,.36);tone(.235+.039*j,n*2,n*2.004,.025,.24)});
 if(len>=5)tone(.427,notes[0]*3,notes[0]*3,.029,.305);
 }catch{}
}
async function play(id,len,x,y,audio){
 try{
   const a=await Promise.race([assets[id],new Promise(r=>setTimeout(()=>r(null),400))]);if(!a)return;
   const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(1050000/(innerWidth*innerHeight)));
   const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio);
   if(screen.width!==w||screen.height!==h){screen.width=w;screen.height=h}
   const draw=make(screen,a,id,len,x/innerWidth,y/innerHeight);
   await new Promise((done,fail)=>{
     let start,last=0;
     function frame(){
       try{
         const ms=performance.now();
         if(start===undefined){start=ms;chime(audio,id,len);screen.hidden=false}
         // Even a severe frame stall shouldn't skip the revealed sticker entirely.
         let t=(ms-start)/750;
         if(t>.82&&last<.4)t=.68;
         if(t>=.999){done();return}
         last=t;draw(t);requestAnimationFrame(frame);
       }catch(e){fail(e)}
     }
     requestAnimationFrame(frame);
   });
 }catch(e){console.warn('Reveal unavailable',e)}finally{screen.hidden=true}
}
return {names,play};
})();
