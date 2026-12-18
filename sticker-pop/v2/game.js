(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const N=7, K=6, TOTAL=N*N, LIMIT=25, key='stickerpop.v1.';
 const names=['摊手黑猫','震惊看手机','大脸白猫','礼帽狗头','问号熊','玩手机橘猫'];
 const board=$('board'), tray=$('tiles'), fx=$('effects'), shade=$('shade');
 const defaultTip=$('tip').textContent;
 const col=i=>i%N, row=i=>Math.floor(i/N), neighbor=(i,j)=>Math.abs(col(i)-col(j))+Math.abs(row(i)-row(j))===1;
 const at=(x,y)=>`translate(${x*100}%,${y*100}%)`, wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const saved=name=>{try{return localStorage.getItem(key+name)}catch{return null}};
 const store=(name,value)=>{try{localStorage.setItem(key+name,value)}catch{}};
 let g, nodes=[], selected=-1, busy=false, down=null, cursor=-1, best=Number(saved('best'))||0;
 let audio, sound=saved('sound')!=='0', tipTimer, shoutTimer;
 const lowMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let cinematic=saved('burst')===null?!lowMotion:saved('burst')==='1';
 const time=t=>lowMotion?Math.min(65,t):t;
 const swap=(a,i,j)=>{[a[i],a[j]]=[a[j],a[i]]};

 // A challenge link encodes only the initial random seed, never player information.
 function roll(n){
   g.rand=(Math.imul(1664525,g.rand)+1013904223)>>>0;
   return Math.floor(n*g.rand/4294967296);
 }
 function scan(a){
   const hits=new Set(), runs=[];
   for(const d of [1,N])for(let i=0;i<TOTAL;i++){
     if(d===1?col(i)>0&&a[i-1]===a[i]:row(i)>0&&a[i-N]===a[i])continue;
     let len=1;
     while((d===1?col(i)+len:row(i)+len)<N && a[i+len*d]===a[i])len++;
     if(len<3)continue;
     runs.push({i,d,len});
     for(let k=0;k<len;k++)hits.add(i+k*d);
   }
   return {hits,runs};
 }
 function options(a){
   const list=[];
   for(let i=0;i<TOTAL;i++)for(const j of [i+1,i+N]){
     if(j>=TOTAL||!neighbor(i,j)||a[i]===a[j])continue;
     swap(a,i,j);
     const {hits,runs}=scan(a);
     swap(a,i,j);
     if(hits.size)list.push({i,j,value:hits.size+Math.max(...runs.map(r=>r.len))*20});
   }
   return list.sort((x,y)=>y.value-x.value);
 }
 function fresh(){
   for(;;){
     const a=[];
     for(let i=0;i<TOTAL;i++){
       let t;
       do{t=roll(K)}while((col(i)>1&&a[i-1]===t&&a[i-2]===t)||(row(i)>1&&a[i-N]===t&&a[i-N*2]===t));
       a.push(t);
     }
     if(options(a).length>=5 && new Set(a).size===K)return a;
   }
 }
 function remix(){
   const a=[...g.a];
   for(let t=0;t<180;t++){
     for(let i=TOTAL-1;i>0;i--)swap(a,i,roll(i+1));
     if(!scan(a).hits.size&&options(a).length>=4)return a;
   }
   return fresh();
 }
 function save(){store('game',g.left>0?JSON.stringify(g):'')}
 function getSeed(){const hash=location.hash.slice(1);return /^[a-f0-9]{1,8}$/i.test(hash)?parseInt(hash,16):null}
 function restore(){
   try{
     const o=JSON.parse(saved('game'));
     if(!o||!Number.isInteger(o.rand)||!Number.isInteger(o.seed)|| (getSeed()!==null&&o.seed!==getSeed()))return false;
     if(![o.left,o.score,o.mixes,o.combo,o.prev,...o.counts].every(n=>Number.isInteger(n)&&n>=0)||o.left<1||o.left>LIMIT||o.mixes>2||o.counts.length!==K)return false;
     if(o.a.length!==TOTAL||!o.a.every(t=>Number.isInteger(t)&&t>=0&&t<K)||scan(o.a).hits.size||!options(o.a).length)return false;
     g=o;return true;
   }catch{return false}
 }
 function unlock(){
   if(!sound)return;
   try{
     if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();
     if(audio.state==='suspended')audio.resume().catch(()=>{});
   }catch{}
 }
 function play(notes,gap=.06,duration=.17,vol=.06){
   if(!audio||!sound)return;
   try{
     notes.forEach((hz,i)=>{
       const t=audio.currentTime+i*gap,osc=audio.createOscillator(),gain=audio.createGain();
       osc.type='sine';osc.frequency.setValueAtTime(hz*.85,t);osc.frequency.exponentialRampToValueAtTime(hz,t+.03);
       gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(vol,t+.012);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
       osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+duration+.02);
     });
   }catch{}
 }
 function audioUI(){
   $('sound').setAttribute('aria-pressed',String(sound));$('sound').setAttribute('aria-label',sound?'关闭音效':'开启音效');
 }
 function message(text='',ms=2600){
   clearTimeout(tipTimer);
   $('tip').textContent=text||(g.left<=5?`最后 ${g.left} 步，找找能四连的表情！`:defaultTip);
   if(text)tipTimer=setTimeout(()=>message(),ms);
 }
 function shout(text){
   clearTimeout(shoutTimer);const el=$('callout');el.textContent=text;
   if(!text)return;
   el.getAnimations().forEach(a=>a.cancel());
   el.animate([{scale:.55,opacity:0},{scale:1.12,opacity:1,offset:.18},{scale:1,opacity:1,offset:.73},{scale:1,opacity:0}],{duration:750,fill:'forwards'});
   shoutTimer=setTimeout(()=>{el.textContent=''},755);
 }
 function bounce(el){if(!lowMotion)el.animate([{transform:'scale(1)'},{transform:'scale(1.23) rotate(-5deg)'},{transform:'scale(1)'}],{duration:260})}
 function update(){
   $('score').value=g.score;$('best').value=best;$('steps').value=g.left;$('count').textContent=g.mixes;
   $('shuffle').disabled=!g.mixes;$('steps').style.color=g.left<=5?'#fff239':'';
 }
 function piece(i){
   const p=document.createElement('div'),img=new Image();img.src=`./f${g.a[i]}.webp`;img.alt=names[g.a[i]];img.draggable=false;
   p.className='piece';p.append(img);p.setAttribute('role','gridcell');tray.append(p);nodes[i]=p;locate(i);
   return p;
 }
 function locate(i){
   const p=nodes[i];p.style.setProperty('--x',`${col(i)*100}%`);p.style.setProperty('--y',`${row(i)*100}%`);
   p.setAttribute('aria-label',`${row(i)+1}行${col(i)+1}列 ${names[g.a[i]]}`);
 }
 function paint(){
   tray.replaceChildren();nodes=[];
   for(let i=0;i<TOTAL;i++){
     const img=piece(i).firstElementChild;
     if(!lowMotion)img.animate([{transform:'scale(.22)',opacity:0},{transform:'scale(1.09)',opacity:1},{transform:'scale(1)'}],{duration:275,delay:(row(i)+col(i))*15,fill:'backwards'});
   }
   update();
 }
 function start(resume=false){
   if(!resume||!restore()){
     const fixed=resume?getSeed():null;
     // Offer a special move on a fresh board. A shared seed always replays exactly.
     for(let k=0;k<20;k++){
       const seed=fixed??Math.floor(Math.random()*4294967296);
       g={seed,rand:seed,left:LIMIT,score:0,mixes:2,combo:0,counts:Array(K).fill(0),prev:best};g.a=fresh();
       if(fixed!==null||options(g.a)[0].value>=84)break;
     }
     save();
   }
   down=null;busy=false;selected=-1;cursor=-1;fx.replaceChildren();shout('');paint();message();
   if(resume&&getSeed()!==null&&g.left===LIMIT)message('同款开局！25 步，比比谁得分更高',4000);
 }
 function clear(){
   selected=-1;cursor=-1;
   for(const p of nodes)if(p)p.className='piece';
 }
 function suggest(){
   if(busy||!shade.hidden)return;
   unlock();play([672,890]);clear();
   const {i,j}=options(g.a)[0];
   for(const [a,b] of [[i,j],[j,i]]){
     const p=nodes[a];p.classList.add('suggest');
     p.style.setProperty('--dx',`${(col(b)-col(a))*100}%`);p.style.setProperty('--dy',`${(row(b)-row(a))*100}%`);
   }
   nodes[j].classList.add('arrow');nodes[j].style.setProperty('--angle',j-i===1?'0deg':'90deg');
   message('交换这两个高亮的表情试试');
 }
 async function shuffle(auto){
   if(!auto&&(busy||!g.mixes||!shade.hidden))return;
   busy=true;clear();down=null;
   if(!auto){unlock();g.mixes--;update()}
   play([784,659,523,392],.045);message(auto?'没有可消的组合，已免费洗牌':'重新排好啦，洗牌不扣步数');
   const ms=time(260);
   tray.animate([{transform:'scale(1)'},{transform:'scale(.74) rotate(-8deg)',opacity:0}],{duration:ms});
   await wait(ms);g.a=remix();paint();save();play([523,659,784]);await wait(time(335));busy=false;
 }
 async function slide(i,j){
   const ms=time(146);swap(g.a,i,j);swap(nodes,i,j);
   for(const [a,b] of [[i,j],[j,i]]){
     locate(a);nodes[a].animate([{transform:at(col(b),row(b))},{transform:at(col(a),row(a))}],{duration:ms,easing:'ease-in-out'});
   }
   await wait(ms);
 }
 function effect(cls,x,y,frames,duration){
   const e=document.createElement('div');e.className=cls;e.style.left=`${x}%`;e.style.top=`${y}%`;fx.append(e);
   const ani=e.animate(frames,{duration,easing:'ease-out',fill:'forwards'});ani.onfinish=()=>e.remove();return e;
 }
 const center=x=>(x+.5)*100/N;
 function spark(i){
   if(lowMotion)return;
   for(let k=0;k<5;k++){
     const theta=(k+Math.random()*.4)*Math.PI*2/5,l=5+Math.random()*6;
     effect('dust',center(col(i)),center(row(i)),[
       {opacity:1,transform:'translate(-50%,-50%) scale(1.2)'},
       {opacity:0,transform:`translate(${Math.cos(theta)*l}em,${Math.sin(theta)*l}em) rotate(180deg) scale(.35)`}
     ],360+Math.random()*110).style.setProperty('--c',['#fff052','#ff6d90','#fff','#47ffe5','#fff'][k]);
   }
 }
 function beam(r){
   if(lowMotion)return;
   const h=r.d===1;
   effect(h?'beam':'beam v',h?0:center(col(r.i)),h?center(row(r.i)):0,[{scale:.2},{scale:1,offset:.35},{scale:1,opacity:0}],330);
 }
 async function pop({runs,hits},combo){
   const specials=runs.filter(r=>r.len>=4).sort((a,b)=>b.len-a.len);
   if(cinematic&&specials.length){
     const shown=new Set();
     for(const r of specials){
       const id=g.a[r.i];if(shown.has(id))continue;shown.add(id);
       const a=nodes[r.i].getBoundingClientRect(),b=nodes[r.i+r.d*(r.len-1)].getBoundingClientRect();
       await Nova.play(id,r.len,(a.x+b.right)/2,(a.y+b.bottom)/2,sound?audio:null);
     }
   }
   let type=3;
   for(const r of runs){
     type=Math.max(type,r.len);
     if(r.len>=5){g.a.forEach((t,i)=>{if(t===g.a[r.i])hits.add(i)})}
     else if(r.len===4){beam(r);for(let x=0;x<N;x++)hits.add(r.i+x*r.d-(r.d===1?col(r.i):row(r.i)*N))}
   }
   const points=hits.size*10*combo;
   g.score+=points;g.combo=Math.max(g.combo,combo);
   if(g.score>best){best=g.score;store('best',best)}
   update();bounce($('score'));
   const multi=combo>1?`${combo} 连击`:'',special=type>=5?'同款全消！':type===4?'整线消除！':runs.length>1?'双消！':'';
   if(multi||special){shout([multi,special].filter(Boolean).join(' · '));bounce(document.querySelector(combo%2?'.left img':'.right img'))}
   const pitch=392*Math.pow(2,Math.min(combo-1,6)/6);
   play(type>3?[pitch,pitch*1.25,pitch*1.5,pitch*2]:[pitch,pitch*1.5,pitch*2],.055,.23,.07);
   const first=runs[0],mid=first.i+Math.floor(first.len/2)*first.d;
   const px=Math.max(18,Math.min(82,center(col(mid))));let py=center(row(mid));if((multi||special)&&py<59&&py>20)py=60;
   effect('gain',px,py,[{opacity:0,scale:.6},{opacity:1,scale:1.16,offset:.25},{opacity:1,scale:1,offset:.65},{opacity:0,translate:'0 -1em'}],590).textContent=`+${points}`;
   const ms=time(218);
   for(const i of hits){
     g.counts[g.a[i]]++;spark(i);
     nodes[i].firstElementChild.animate([{transform:'scale(1)'},{transform:'scale(1.23) rotate(-8deg)',filter:'brightness(1.55)',offset:.35},{transform:'scale(0) rotate(18deg)',opacity:0}],{duration:ms,fill:'forwards'});
   }
   await wait(ms);
   for(const i of hits){nodes[i].remove();nodes[i]=null;g.a[i]=-1}
 }
 async function gravity(){
   let delay=0;
   function fall(from,i){
     const dist=row(i)-from,ms=time(190+dist*45);delay=Math.max(delay,ms);
     nodes[i].animate([{transform:at(col(i),from)},{transform:at(col(i),row(i)+.09),offset:.78},{transform:at(col(i),row(i)-.045),offset:.9},{transform:at(col(i),row(i))}],{duration:ms,easing:'cubic-bezier(.43,.09,.76,1)'});
   }
   for(let x=0;x<N;x++){
     let dest=N-1;
     for(let y=N-1;y>=0;y--){
       const j=x+y*N;if(g.a[j]===-1)continue;
       const i=x+dest*N;
       if(dest!==y){swap(g.a,i,j);swap(nodes,i,j);locate(i);fall(y,i)}
       dest--;
     }
     for(let y=dest;y>=0;y--){const i=y*N+x;g.a[i]=roll(K);piece(i);fall(y-dest-1,i)}
   }
   await wait(delay+time(35));
 }
 async function attempt(i,j){
   if(busy||!shade.hidden||!neighbor(i,j)||j<0||j>=TOTAL)return;
   busy=true;clear();down=null;message();play([350],0,.09,.04);
   await slide(i,j);let result=scan(g.a);
   if(!result.hits.size){
     play([245,196],.075,.15,.038);await slide(j,i);message('这一步没连上，不扣步数哦');busy=false;return;
   }
   g.left--;update();bounce($('steps'));let combo=0;
   while(result.hits.size){await pop(result,++combo);await gravity();result=scan(g.a)}
   if(!g.left){save();await wait(450);busy=false;finish();return}
   if(!options(g.a).length){await shuffle(true);return}
   save();busy=false;
   if(combo>=3)message(`${combo} 连击！最后一波拿了 ${combo} 倍分`);else message();
 }
 function pick(i){
   if(i<0||busy||!shade.hidden)return;
   if(selected>=0&&neighbor(selected,i)){attempt(selected,i);return}
   const same=selected===i;clear();if(same)return;
   play([520],0,.12,.042);selected=i;nodes[i].classList.add('chosen');
 }
 const cellAt=(x,y)=>{
   const r=tray.getBoundingClientRect();if(x<r.left||x>=r.right||y<r.top||y>=r.bottom)return -1;
   return Math.floor((y-r.top)*N/r.height)*N+Math.floor((x-r.left)*N/r.width);
 };
 board.addEventListener('pointerdown',e=>{
   if(busy||!e.isPrimary||!shade.hidden||e.button!==0)return;
   unlock();const i=cellAt(e.clientX,e.clientY);if(i<0)return;
   board.setPointerCapture(e.pointerId);down={id:e.pointerId,x:e.clientX,y:e.clientY,i};
 });
 function drag(e,end){
   if(!down||e.pointerId!==down.id)return;
   const {i,x,y}=down,dx=e.clientX-x,dy=e.clientY-y;
   if(Math.max(Math.abs(dx),Math.abs(dy))>tray.clientWidth/N*.35){
     down=null;const j=i+(Math.abs(dx)>Math.abs(dy)?Math.sign(dx):N*Math.sign(dy));attempt(i,j);
   }else if(end){down=null;pick(i)}
 }
 board.addEventListener('pointermove',e=>drag(e,false));board.addEventListener('pointerup',e=>drag(e,true));
 board.addEventListener('pointercancel',()=>{down=null});board.addEventListener('contextmenu',e=>e.preventDefault());
 board.addEventListener('keydown',e=>{
   if(busy||!shade.hidden)return;
   const d={ArrowUp:-N,ArrowDown:N,ArrowLeft:-1,ArrowRight:1}[e.key];
   if(!d&&e.key!=='Enter'&&e.key!==' '&&e.key!=='Escape')return;
   e.preventDefault();unlock();if(e.key==='Escape'){clear();return}
   if(cursor<0)cursor=selected<0?24:selected;
   if(!d){pick(cursor);return}
   const i=cursor,j=i+d;if(!neighbor(i,j)||j<0||j>=TOTAL)return;
   if(selected>=0){attempt(selected,j);return}
   clear();cursor=j;nodes[j].classList.add('chosen');
 });

 let modalAction=null,lastFocus;
 function dialog(title,index,details,ok,action,back=''){
   $("secondary").onclick=()=>g.left?close():share();
   clear();down=null;shout('');lastFocus=document.activeElement;
   $('caption').textContent=title;$('details').innerHTML=details;
   document.querySelector('.mascot').src=`./f${index}.webp`;
   $('primary').textContent=ok;$('secondary').textContent=back;$('secondary').hidden=!back;
   shade.hidden=false;modalAction=action;document.querySelector('main').inert=true;$('primary').focus({preventScroll:true});
 }
 function close(){
   if(busy)return;
   document.querySelector('main').inert=false;shade.hidden=true;modalAction=null;lastFocus?.focus({preventScroll:true});
 }
 function again(){
   close();if(location.hash){try{history.replaceState(null,'',location.pathname)}catch{}}
   play([392,523,659,784]);start();
 }
 function finish(){
   const max=Math.max(...g.counts),id=g.counts.indexOf(max);
   play([523,659,784,1046,784,1046],.10,.31);
   dialog(g.score>g.prev?'刷新最高分！':'挑战结束！',id,
     `<strong>${g.score} 分</strong>最高 ${g.combo} 连击 · 消除了 ${g.counts.reduce((a,b)=>a+b)} 个表情<br>本局消得最多：${names[id]} × ${max}`,'再来一局',again,'复制挑战');
 }
 async function share(){
   const text=`表情消消乐｜25 步拿了 ${g.score} 分，最高 ${g.combo} 连击！同一盘开局，来超我？\n${location.origin}${location.pathname}#${g.seed.toString(16)}`;
   try{await navigator.clipboard.writeText(text);if(!shade.hidden)$('secondary').textContent='已复制！'}
   catch{
     if(shade.hidden)return;
     const box=$('details').querySelector('textarea')||document.createElement('textarea');
     box.value=text;box.readOnly=true;box.rows=4;$('details').append(box);box.focus();box.select();$('secondary').textContent='长按复制';
   }
 }
 $('sound').onclick=()=>{sound=!sound;store('sound',sound?'1':'0');audioUI();unlock();play([659,784])};
 $('hint').onclick=suggest;$('shuffle').onclick=()=>shuffle(false);
 $('gallery').onclick=()=>{
   if(busy)return;unlock();play([523,784]);
   const cards=names.map((name,i)=>`<button class="card" aria-label="预览${name}：${Nova.names[i]}" style="background-image:url(./stage${i}.webp)"><img alt="" src="./f${i}.webp"><span>${Nova.names[i]}</span></button>`).join('');
   dialog('特效图鉴',3,`点表情预览，不消耗步数<div class="collection">${cards}</div><label class="setting"><input id="burst" type="checkbox" ${cinematic?'checked':''}>四连及以上自动播放</label>`,'回到棋盘',close,'全部播放');
   $('burst').onchange=e=>{cinematic=e.target.checked;store('burst',cinematic?'1':'0')};
   const buttons=[...document.querySelectorAll('.card')];
   async function preview(ids){
     if(busy)return;busy=true;unlock();
     const reel=ids.length>1;
     if(reel)shade.classList.add('reel');
     try{
       for(const id of ids){const r=buttons[id].getBoundingClientRect();
         const x=reel?innerWidth*.5:r.left+r.width/2,y=reel?innerHeight*.46:r.top+r.height/2;
         await Nova.play(id,reel?4+id%2:5,x,y,sound?audio:null);
       }
     }finally{shade.classList.remove('reel');busy=false}
   }
   buttons.forEach((b,i)=>b.onclick=()=>preview([i]));
   $('secondary').onclick=()=>preview([0,1,2,3,4,5]);
 };
 $('help').onclick=()=>{
   if(busy)return;unlock();play([523,659]);
   dialog('25 步冲高分',4,`<p>滑动表情，或依次点选两个相邻表情来交换。横竖连成 <b>3 个</b>就能消除，一步没消掉不扣步数。</p>
     <p><b>四连</b> 清掉整行或整列<br><b>五连及以上</b> 清掉全盘同款<br><b>连续掉落消除</b> 第几波就得几倍分，每个表情基础 10 分。</p>
     <p>点「特效」预览或关闭全屏动画。提示不限次，洗牌 2 次。最高分保存在本机，结算后可复制挑战。</p>`,'知道了',close);
 };
 $('restart').onclick=()=>{
   if(busy)return;unlock();play([523]);
   dialog('重新开局？',0,'本局进度将清空，最高分会保留。','重开',again,'继续玩');
 };
 $('primary').onclick=()=>{if(!busy){unlock();modalAction?.()}};
 shade.addEventListener('click',e=>{if(e.target===shade&&g.left)close()});
 document.addEventListener('keydown',e=>{if(!shade.hidden&&e.key==='Escape'&&g.left)close()});
 audioUI();start(true);
})();
