(() => {
'use strict';
const $=s=>document.querySelector(s), el=(tag,cls='')=>Object.assign(document.createElement(tag),{className:cls});
const stage=$('#stage'),board=$('#field'),ctx=board.getContext('2d'),W=420,H=574,LIMIT=94,DT=1/120,TAU=Math.PI*2;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches, clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const R=[21,26,32,39,47,56,66,79,94], NAMES=['暖阳','弯月','云朵','橘子','芽芽','花铃','小熊','小龙','瓜王'];
const font='"PingFang SC","Microsoft YaHei",system-ui,sans-serif';
const sheet=new Image(), sea=new Image(), originals=[], faces=[], changed=new Set();
sheet.src='./faces.webp';sea.src='./sea.webp';
function size(){
 const v=$('#viewport'),w=v.clientWidth,h=v.clientHeight,small=w/h<1.09||w<660&&h>560;
 stage.classList.toggle('compact',small);stage.classList.toggle('tall',small&&h/w>1.94);stage.style.setProperty('--fit',Math.min(w/stage.offsetWidth,h/stage.offsetHeight,1.6));
 const scale=clamp(Math.ceil(board.getBoundingClientRect().width*devicePixelRatio/W),1,3);
 if(board.width!==W*scale){board.width=W*scale;board.height=H*scale;}
 ctx.setTransform(scale,0,0,scale,0,0);
}
window.addEventListener('resize',size);size();
const circle=(c,x,y,r)=>{c.beginPath();c.arc(x,y,r,0,TAU)};
function crop(img,x,y,d,border=false){
 const can=el('canvas');can.width=can.height=288;const c=can.getContext('2d');
 c.imageSmoothingQuality='high';circle(c,144,144,144);c.clip();c.fillStyle='#ffedce';c.fillRect(0,0,288,288);c.drawImage(img,x,y,d,d,0,0,288,288);
 if(border){c.lineWidth=12;c.strokeStyle='#693825';c.stroke();}
 return can;
}
function putFace(c,k,x,y,r){c.drawImage(faces[k],x-r,y-r,2*r,2*r)}
function thumb(k,canvas=el('canvas')){canvas.width=canvas.height=188;putFace(canvas.getContext('2d'),k,94,94,94);return canvas;}
function path(){
 const path=$('#path');path.replaceChildren();
 for(const [j,k] of [0,1,2,5,4,3,6,7,8].entries()){
  const btn=el('button');btn.style.order=k;btn.append(thumb(k));btn.title=`第 ${k+1} 级 · ${NAMES[k]}`;btn.setAttribute('aria-label',btn.title);btn.onclick=avatars;path.append(btn);
 }
 thumb(next,$('.preview canvas'));
}
let tipTimer;function tip(text,ms=1800){clearTimeout(tipTimer);const b=$('#toast');b.textContent=text;b.hidden=false;tipTimer=setTimeout(()=>b.hidden=true,ms);}
function setting(id,v){try{if(v===undefined)return localStorage.getItem('penggua-v1-'+id);localStorage.setItem('penggua-v1-'+id,v)}catch{}}
let ac,sound=setting('audio')!=='off';
function enable(){try{if(!sound)return;ac??=new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume().catch(()=>{})}catch{}}
function ping(freq,t=.16,type='sine',delay=0,to=freq){
 if(!sound||!ac)return;
 const o=ac.createOscillator(),v=ac.createGain(),now=ac.currentTime+delay;o.type=type;o.frequency.setValueAtTime(freq,now);o.frequency.exponentialRampToValueAtTime(to,now+t);v.gain.setValueAtTime(.0001,now);v.gain.exponentialRampToValueAtTime(.10,now+.009);v.gain.exponentialRampToValueAtTime(.0001,now+t);
 o.connect(v).connect(ac.destination);o.start(now);o.stop(now+t+.02);
}
function speaker(){const b=$('#sound');b.querySelector('use').setAttribute('href',sound?'#speaker':'#muted');b.title=sound?'关闭音效':'打开音效';b.setAttribute('aria-label',b.title)}
$('#sound').onclick=()=>{sound=!sound;setting('audio',sound?'on':'off');speaker();enable();ping(780)};speaker();
let balls=[],fx=[],score=0,record=+setting('record')||0,energy=0,current=1,next=0,aim=210,wait=0,pass=0,fail=0,combo=0,maxCombo=0,chain=0,won=0,t=0,drops=0,kick=0;
let held=null,paused=false,over=false,seed=1,randState=1,running=false,ready=false;
const newSeed=()=>Math.floor(1+Math.random()*2147483646);
const readSeed=()=>/^#g[0-9a-z]{1,7}$/.test(location.hash)?parseInt(location.hash.slice(2),36)%2147483647:0;
function rand(){randState=randState*16807%2147483647;return randState/2147483647;}
function roll(){const n=rand();return n<.29?0:n<.58?1:n<.83?2:3;}
function showScore(){
 if(score>record){record=score;setting('record',record)}
 $('#score').textContent=score;$('#best').textContent=record;$('#hud').classList.toggle('big',record>=10000);
 const pat=$('#pat');pat.classList.toggle('full',energy>=5);pat.title=energy>=5?'拍一拍，让头像跳起来':`每合成一次蓄一格能量（${energy}/5）`;pat.setAttribute('aria-label','拍一拍 '+pat.title);
 $('#meter').innerHTML='<i class="on"></i>'.repeat(energy)+'<i></i>'.repeat(5-energy);
}
function add(k,x,y,vx=0,vy=0,age=0,pop=false){let b={k,x,y,vx,vy,r:R[k],age,pop,angle:0};balls.push(b);return b;}
function start(key){
 seed=randState=key||newSeed();t=pass=wait=fail=score=energy=chain=maxCombo=combo=drops=kick=won=0;paused=over=running=false;held=null;balls=[];fx=[];
 current=1;next=0;aim=210;
 for(const [k,x,y] of [[2,32,542],[3,103,535],[0,163,553],[4,231,527],[1,304,548],[3,373,535],[0,64,479],[2,139,458],[1,196,451],[2,287,458],[0,343,478]])add(k,x,y,0,0,2);
 for(let i=0;i<220;i++)physics(false);
 showScore();path();$('#hint').hidden=false;$('#warning').hidden=true;$('#back').hidden=true;
}
function burst(x,y,k,points){
 const colors=['#ff5e43','#ffc126','#37cca4','#ed78be','#ff9332','#fff'];
 if(!reduce)for(let i=0;i<16;i++){
  const a=TAU*i/16,d=80+Math.random()*170;
  fx.push({x,y,vx:Math.cos(a)*d,vy:Math.sin(a)*d-70,life:0,max:.48+Math.random()*.3,color:colors[i%6],r:2+Math.random()*4});
 }
 fx.push({x:clamp(x,73,W-73),y:y-R[k]*.62,vx:0,vy:-84,life:0,max:.95,points,combo});
}
function fuse(a,b){
 const k=a.k+1,x=clamp((a.x+b.x)/2,R[k],W-R[k]),y=Math.min(H-R[k],(a.y+b.y)/2);
 balls.splice(balls.indexOf(b),1);balls.splice(balls.indexOf(a),1);
 add(k,x,y,(a.vx+b.vx)*.18,-103,0,true);
 combo=chain>0?combo+1:1;maxCombo=Math.max(maxCombo,combo);chain=1.05;
 const pts=(1<<k)*5*Math.min(combo,5);score+=pts;energy=Math.min(5,energy+1);
 showScore();burst(x,y,k,pts);
 const f=[261.63,329.63,392,440,523.25,659.3,783.99,880,1046.5][k];ping(f*.72,.15,'sine',0,f);ping(f*1.5,.24,'triangle',.06);
 if(k===8){won=1.3;for(let i=0;i<7;i++)ping([523,659,784,1047,784,1047,1319][i],.35,'sine',.18+i*.1)}
}
function physics(merges=true){
 for(const b of balls){
  b.ox=b.x;b.oy=b.y;b.age+=DT;b.vy=Math.min(b.vy+1510*DT,1020);b.x+=b.vx*DT;b.y+=b.vy*DT;b.touch=false;
 }
 let pair=null;
 for(let iter=0;iter<7;iter++){
  for(let i=0;i<balls.length;i++){
   const a=balls[i];
   for(let j=i+1;j<balls.length;j++){
    const b=balls[j],r=a.r+b.r,dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy;
    if(d2>(r+.05)*(r+.05))continue;
    if(merges&&!pair&&!won&&a.k===b.k&&a.k<8&&a.age>.075&&b.age>.075)pair=[a,b];
    if(d2>=r*r)continue;
    const d=Math.sqrt(d2)||.0001,nx=d2?dx/d:1,ny=dy/d,s=(r-d)*.95,ratio=b.r*b.r/(a.r*a.r+b.r*b.r);
    a.x-=nx*s*ratio;a.y-=ny*s*ratio;b.x+=nx*s*(1-ratio);b.y+=ny*s*(1-ratio);a.touch=b.touch=true;
   }
  }
  for(const b of balls){b.x=clamp(b.x,b.r,W-b.r);if(b.y>H-b.r){b.y=H-b.r;b.touch=true;}}
 }
 for(const b of balls){
  let vx=(b.x-b.ox)/DT,vy=(b.y-b.oy)/DT;
  if((b.x===b.r&&b.vx< -100)||(b.x===W-b.r&&b.vx>100))vx=-b.vx*.19;
  if(b.y===H-b.r&&b.vy>170)vy=-b.vy*.135;
  b.vx=clamp(vx*(b.touch?.96:.998),-565,565);b.vy=clamp(vy*(b.touch?.93:1),-690,1020);
  if(Math.abs(b.vx)<1.8)b.vx=0;if(b.touch&&Math.abs(b.vy)<2.4)b.vy=0;
  b.angle=reduce?0:clamp(b.angle*.975+b.vx*DT*.45/b.r,-.44,.44);
 }
 if(pair)fuse(...pair);
}
function step(){
 t+=DT;wait=Math.max(0,wait-DT);chain-=DT;kick=Math.max(0,kick-DT);
 if(!running)return;
 physics();
 for(const p of fx){p.x+=p.vx*DT;p.y+=p.vy*DT;p.life+=DT;if(!p.points)p.vy+=520*DT;}
 if(fx.length)fx=fx.filter(p=>p.life<p.max);
 if(won>0){won-=DT;if(won<=0)finish(true);return;}
 const high=balls.some(b=>b.age>.72&&b.y-b.r<LIMIT-1&&Math.abs(b.vy)<125);
 if(high){
  fail+=DT;const s=Math.max(1,Math.ceil(3-fail));if(s!==pass){pass=s;ping(305,.23,'sine',0,180);$('#warning').hidden=false;$('#warning').textContent=`越线了！还剩 ${s} 秒`;}
  if(fail>=3)finish(false);
 }else if(fail){fail=pass=0;$('#warning').hidden=true;}
}
function drop(){
 if(!ready||over||paused||wait>0||won)return;
 running=true;$('#hint').hidden=true;drops++;
 add(current,clamp(aim,R[current],W-R[current]),44,0,40);ping(480,.135,'sine',0,190);
 current=next;next=roll();aim=clamp(aim,R[current],W-R[current]);thumb(next,$('.preview canvas'));wait=.43;
}
$('#pat').onclick=()=>{
 if(!ready||over||paused||won)return;
 if(energy<5){tip(`再合成 ${5-energy} 次，就能拍一拍啦！`);return;}
 enable();energy=0;showScore();kick=.36;
 for(const b of balls){b.vy=-185-Math.random()*245;b.vx=(W/2-b.x)*.45+(Math.random()-.5)*480;}
 ping(120,.3,'triangle',0,400);ping(260,.28,'triangle',.12,580);
};
function aimAt(e){const b=board.getBoundingClientRect(),s=b.width/(W+6);aim=clamp((e.clientX-b.left)/s-3,R[current],W-R[current]);}
board.onpointerdown=e=>{if(e.button!==0||held!==null||paused||over||!ready||won)return;enable();held=e.pointerId;board.setPointerCapture(held);aimAt(e);};
board.onpointermove=e=>{if(!paused&&!over&&(e.pointerId===held||!e.buttons&&e.pointerType==='mouse'))aimAt(e)};
board.onpointerup=e=>{if(e.pointerId===held){held=null;aimAt(e);drop()}};
board.onlostpointercapture=board.onpointercancel=e=>{if(e.pointerId===held)held=null};
window.onkeydown=e=>{if(paused){if(e.key==='Escape')closeDialog();return;}if(over||!ready)return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();aim=clamp(aim+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?3:12),R[current],W-R[current]);}
 if((e.code==='Space'||e.code==='Enter')&&!e.repeat&&e.target.tagName!=='BUTTON'){e.preventDefault();enable();drop()}
};
function tile(k,x,y,r,a=0){
 ctx.save();ctx.translate(x,y);if(a)ctx.rotate(a);
 ctx.fillStyle='#80341039';circle(ctx,0,3,r);ctx.fill();putFace(ctx,k,0,0,r);ctx.restore();
}
function guide(){
 const r=R[current], y=44+(!reduce&&!held?Math.sin(t*3)*2:0);
 let top=H-r;
 for(const b of balls){const dx=b.x-aim;if(Math.abs(dx)<b.r+r)top=Math.min(top,b.y-Math.sqrt((b.r+r)**2-dx*dx))}
 ctx.save();ctx.globalAlpha=wait?clamp((.43-wait)*4,0,1):1;
 if(top>y+r*2+12){
  ctx.save();ctx.strokeStyle=held===null?'#b572368a':'#995020b9';ctx.lineWidth=held===null?3:4;ctx.setLineDash([3,10]);ctx.lineCap='round';ctx.lineDashOffset=reduce?0:-t*21;
  ctx.beginPath();ctx.moveTo(aim,y+r);ctx.lineTo(aim,top-r);ctx.stroke();ctx.restore();
  ctx.lineWidth=2;ctx.strokeStyle='#ae672c88';ctx.fillStyle='#ffc24142';circle(ctx,aim,top,r-1);ctx.fill();ctx.stroke();
  if(held!==null){ctx.save();ctx.globalAlpha=.43;putFace(ctx,current,aim,top,r);ctx.restore();}
  else{ctx.lineWidth=4;ctx.strokeStyle='#cb8139';ctx.lineCap=ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(aim-7,top-3);ctx.lineTo(aim,top+4);ctx.lineTo(aim+7,top-3);ctx.stroke();}
 }
 tile(current,aim,y,r);ctx.restore();
}
function draw(){
 ctx.clearRect(0,0,W,H);ctx.save();ctx.lineCap='round';
 if(kick>0&&!reduce)ctx.translate(Math.sin(kick*90)*kick*15,Math.sin(kick*72)*kick*11);
 if(fail){ctx.fillStyle=`rgba(255,87,58,${.1+.055*Math.sin(t*12)})`;ctx.fillRect(0,0,W,LIMIT);}
 ctx.strokeStyle=fail?'#ff3b2f':'#ef7252';ctx.lineWidth=3;ctx.setLineDash([9,8]);ctx.beginPath();ctx.moveTo(0,LIMIT);ctx.lineTo(W,LIMIT);ctx.stroke();ctx.setLineDash([]);
 ctx.fillStyle='#f4734e';ctx.beginPath();ctx.moveTo(0,LIMIT-10);ctx.lineTo(13,LIMIT);ctx.lineTo(0,LIMIT+10);ctx.fill();ctx.beginPath();ctx.moveTo(W,LIMIT-10);ctx.lineTo(W-13,LIMIT);ctx.lineTo(W,LIMIT+10);ctx.fill();
 if(!over&&!won)guide();
 for(const b of balls){let scale=1;if(b.pop&&b.age<.26&&!reduce)scale=1-.25*Math.cos(b.age*29)*(1-b.age/.26);tile(b.k,b.x,b.y,b.r*scale,b.angle);}
 for(const p of fx){ctx.save();ctx.globalAlpha=Math.min(1,(p.max-p.life)*3.5);
  if(p.points){ctx.font='1000 23px '+font;ctx.textAlign='center';ctx.lineJoin='round';ctx.lineWidth=6;let label='+'+p.points+(p.combo>1?`  ${p.combo} 连碰`:'');ctx.fillStyle='#f24617';ctx.strokeStyle='#fff';ctx.strokeText(label,p.x,p.y);ctx.fillText(label,p.x,p.y)}
  else{ctx.fillStyle=p.color;circle(ctx,p.x,p.y,p.r);ctx.fill();}ctx.restore();
 }
 ctx.restore();
}
let prev=0,acc=0;
function frame(now){
 const dt=prev?Math.min(.075,(now-prev)/1000):0;prev=now;
 if(ready&&!paused&&!document.hidden){acc+=dt;while(acc>=DT&&!paused){step();acc-=DT;}draw();}
 requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange',()=>{held=null;prev=0});
const content=$('#content');let backAction=null;
function dialog(title,body='',onBack=null){
 paused=true;held=null;backAction=onBack;$('#heading').textContent=title;content.innerHTML=body;$('#back').hidden=false;$('#close').hidden=over&&!onBack;stage.inert=true;$('#dialog').scrollTop=0;
}
function closeDialog(){
 if(backAction){backAction();return;}
 if(over)return;
 $('#back').hidden=true;paused=false;stage.inert=false;prev=0;held=null;$('#toast').hidden=true;draw();
}
function restart(key){over=false;backAction=null;closeDialog();start(key);}
function button(txt,fn,cls='btn sea'){const b=el('button',cls);b.textContent=txt;b.onclick=fn;return b;}
function row(...buttons){const a=el('div','actions');a.append(...buttons);content.append(a)}
function line(){const a=el('div','line');faces.forEach((f,k)=>a.append(thumb(k)));return a;}
$('#close').onclick=closeDialog;$('#back').onclick=e=>{if(e.target===$('#back'))closeDialog()};
$('#rules').onclick=()=>{
 dialog('怎么碰出瓜王？',`<p><b>① 瞄准投下</b>　点一下就投，或按住左右拖动、松手投下。电脑也能用方向键和空格。</p><p><b>② 两两升级</b>　相同头像相碰，变成下一级。连续合成最高得 5 倍分。两只小龙合出瓜王就赢啦！</p>`);
 content.append(line());content.insertAdjacentHTML('beforeend','<p><b>③ 拍一拍</b>　每合成 5 次攒满能量，点「拍一拍」把全场弹起来，能救急，也能连碰。</p><p><b>④ 小心红线</b>　头像停在红线上方连续 3 秒就结束。下落中的头像不算。</p>');
 row(button('换头像',avatars,'btn plain'),button('开碰！',closeDialog,'btn red'));
};
$('#reset').onclick=()=>{
 dialog('重新开一局？','<p class="sub">本局进度将清空，最高分和当前头像保留。</p>');
 row(button('继续玩',closeDialog,'btn plain'),button('重新开始',()=>restart(0),'btn red'));
};
function finish(win){
 over=true;$('#warning').hidden=true;
 if(!win)ping(343,.45,'triangle',0,110);
 dialog(win?'瓜王诞生！':'碰到红线啦！');endScreen(win);
}
function endScreen(win){
 const best=Math.max(...balls.map(b=>b.k));
 const im=thumb(best);im.className='winner';content.append(im);
 content.insertAdjacentHTML('beforeend',`<div class="result">${score} 分</div><p class="sub">${drops} 次投放　·　最高 ${maxCombo} 连碰　·　第 ${best+1} 级</p>`);
 row(button('复制挑战',()=>share(win)),button('再来一局',()=>restart(0),'btn red'));
 content.append(button('重玩同一局',()=>restart(seed),'link'));
}
async function share(win){
 const url=location.href.split('#')[0]+'#g'+seed.toString(36);
 const txt=`🍉《群友碰碰瓜》我拿了 ${score} 分，${win?'合出瓜王了！':'最高 '+maxCombo+' 连碰！'}\n同样的出场顺序，谁能超过我？\n${url}`;
 try{await navigator.clipboard.writeText(txt);tip('已复制，发到群里挑战吧！')}catch{
  let a=content.querySelector('textarea');if(!a){a=el('textarea');a.readOnly=true;content.append(a)}a.value=txt;a.focus();a.select();tip('长按选中的文字复制');
 }
}
const pick=$('#pick');let mode=-1;
function select(k){mode=k;pick.value='';pick.multiple=k===-2;pick.click()}
function avatars(){
 dialog('换头像 · 合成图鉴','<p class="sub">点任意一格换图，按 1 → 9 的顺序合成</p>');
 const grid=el('div','lineup');
 faces.forEach((f,k)=>{
  const slot=button('',()=>select(k),'slot');slot.title='更换第 '+(k+1)+' 级头像';
  slot.append(thumb(k));const id=el('em',changed.has(k)?'changed':''),name=el('span');id.textContent=k+1;name.textContent=changed.has(k)?'已更换':NAMES[k];slot.append(id,name);grid.append(slot);
 });content.append(grid);
 row(button('导入头像卡',()=>select(-1)),button('批量选图',()=>select(-2),'btn plain'));
 content.insertAdjacentHTML('beforeend','<p class="sub">头像只在当前页面使用，刷新后重置，不会上传。</p>');
 content.append(button('恢复默认',()=>{originals.forEach((o,i)=>faces[i]=o);changed.clear();path();avatars();draw();tip('已恢复默认头像')},'link'),button('生成头像卡',makeCard,'link'));
 row(button('回到游戏',closeDialog,'btn red'));
}
$('#swap').onclick=avatars;
const CARD=960,HEIGHT=1200,center=k=>[191+(k%3)*289,344+Math.floor(k/3)*277];
async function readImage(file){
 if(!/^image\/(png|jpe?g|webp|gif)$/i.test(file.type))throw Error('请选择 PNG、JPG、WebP 或 GIF 图片');
 if(file.size>20*1024*1024)throw Error('请使用小于 20 MB 的图片');
 const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();return img}finally{URL.revokeObjectURL(url)}
}
pick.onchange=async()=>{
 const files=[...pick.files].slice(0,9),slot=mode;if(!files.length)return;
 try{
  const updates=[];
  if(slot===-1){
   const img=await readImage(files[0]);const ratio=img.width/CARD;
   if(Math.abs(img.height/ratio-HEIGHT)>8)throw Error('请选择完整头像卡，普通图片请点格子更换');
   for(let k=0;k<9;k++){const [x,y]=center(k);updates.push([k,crop(img,(x-115)*ratio,(y-115)*ratio,230*ratio,true)])}
  }else{
   for(const [i,file] of files.entries()){
    const img=await readImage(file),d=Math.min(img.width,img.height);
    updates.push([slot===-2?i:slot,crop(img,(img.width-d)/2,(img.height-d)/2,d,true)]);
   }
  }
  for(const [k,face] of updates){faces[k]=face;changed.add(k)}
  path();draw();avatars();tip(slot===-1?'已装上整套头像！':`已更换 ${updates.length} 枚头像`);
 }catch(e){tip(e.message.length<35?e.message:'图片读取失败，请换张图片试试')}
 pick.value='';
};
async function makeCard(){
 const card=el('canvas');card.width=CARD;card.height=HEIGHT;const c=card.getContext('2d');c.imageSmoothingQuality='high';
 try{await Promise.all([sea.decode(),$('h1 img').decode()])}catch{tip('背景图加载失败，请稍后再试');return}
 c.drawImage(sea,-550,0,2080,1200);c.drawImage($('h1 img'),164,0,632,197);
 c.fillStyle='#854320';c.beginPath();c.roundRect(32,190,896,994,64);c.fill();c.fillStyle='#ffbe55';c.beginPath();c.roundRect(38,196,884,972,58);c.fill();
 c.fillStyle='#fffae9';c.beginPath();c.roundRect(49,207,862,950,48);c.fill();
 c.lineWidth=12;c.strokeStyle='#f6b449';c.lineJoin='round';c.lineCap='round';
 for(let k=0;k<9;k++){
  const [x,y]=center(k);c.fillStyle='#ffe1a3';circle(c,x,y+6,122);c.fill();putFace(c,k,x,y,118);
  if(k%3!==2){c.beginPath();c.moveTo(x+138,y-12);c.lineTo(x+150,y);c.lineTo(x+138,y+12);c.stroke()}
 }
 c.textAlign='center';c.fillStyle='#743517';c.font='900 35px '+font;c.fillText('保存这张头像卡，在游戏里点',480,1070);c.fillStyle='#028473';c.font='900 42px '+font;c.fillText('「换头像」→「导入头像卡」',480,1126);
 const img=new Image();img.id='saveCard';img.src=card.toDataURL('image/png');img.alt='群友碰碰瓜头像卡';
 dialog('保存头像卡','',avatars);content.append(img);content.insertAdjacentHTML('beforeend','<p class="sub">长按保存图片。分享前请征得头像主人的同意。</p>');
 row(button('返回',avatars,'btn plain'),button('下载图片',()=>{const a=el('a');a.download='群友碰碰瓜-头像卡.png';a.href=img.src;a.click()}));
}
async function init(){
 try{
  await sheet.decode();for(let k=0;k<9;k++){originals[k]=faces[k]=crop(sheet,k%3*288,Math.floor(k/3)*288,288)}
  start(readSeed());ready=true;size();stage.classList.add('ready');draw();requestAnimationFrame(frame);
 }catch(e){console.error(e);tip('头像加载失败，请刷新页面重试',30000)}
}
init();
})();
