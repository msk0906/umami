// 整理シートに、当日の天気・風を重ねて表示する
// このPCでは server.py から、公開ページでは jma.js（window.liveSource）から値を受け取る
{
const $=i=>document.getElementById(i);let key=null,D=null,fail=0;
const css=document.createElement('style');
css.textContent=`#live{margin-bottom:28px}#live .in{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:10px}
#live .b{background:var(--soft);border-radius:8px;padding:10px 14px;font-size:13px;line-height:1.5;color:var(--mute)}#live .b b{display:block;font-size:20px;line-height:1.35;color:var(--ink)}
#live .bad{color:var(--red);font-weight:700}#live .s{grid-column:1/-1;font-size:13px;color:var(--mute)}
#live .in{grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));align-items:start}#live .co svg{display:block;width:100%;max-width:480px;margin:8px auto 4px;background:var(--bg);border:1px solid var(--line);border-radius:10px}
#live .co text{fill:var(--ink);font-size:14px;font-weight:700;text-anchor:middle}#live .co .m{fill:var(--mute);font-weight:500}#live .co .k{fill:none;stroke:var(--ink);stroke-width:2.5}#live .co .w{stroke:light-dark(#a87400,#f0b840);fill:light-dark(#a87400,#f0b840);stroke-width:4}`;
css.textContent+=`#live .hrs{display:flex;overflow-x:auto;margin:8px 0;padding-bottom:4px}#live .hrs>div{flex:1 0 50px;text-align:center;padding:5px 0;border-radius:8px;line-height:1.45;white-space:nowrap}#live .hrs .on{background:var(--bg);box-shadow:inset 0 0 0 1.5px var(--ink)}
#live .hrs i{display:block;font-style:normal;font-size:22px;line-height:1.3}#live .hrs strong{display:block;color:var(--ink);font-size:15px}#live .hrs .wet{color:light-dark(#1559b0,#8ab8ff);font-weight:700}`;
document.head.append(css);
const box=document.createElement('section');box.id='live';box.innerHTML='<div class="in" aria-live="off"></div>';
$('babaBox').before(box);   // 「馬場」タブのいちばん上に置く
const hm=s=>s?s.slice(11,16):'―',md=s=>s.slice(0,10).replaceAll('-','/'),
jd=s=>esc(s).replace(/(\d+)月(\d+)日/,(x,m,d)=>[D.now.slice(0,4),m.padStart(2,'0'),d.padStart(2,'0')].join('/'));
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const age=s=>s?(new Date(D.now)-new Date(s))/6e4:1e9;
const old=(s,m)=>age(s)>m?` <span class="bad">${Math.round(age(s))}分前のまま</span>`:'';
// 風向は「吹いてくる方角」。走る向きと同じ方角から吹けば向かい風
const rel=w=>{if(w.speed==null)return'';if(w.speed<.3||w.deg==null)return'ほぼ無風';
const c=Math.cos((w.deg-w.run)*Math.PI/180),a=Math.abs(c);
return a<.38?'直線はほぼ横風':`直線は${a<.92?'斜めの':''}${c>0?'向かい風':'追い風'}`};
// 競馬場ごとのコースの形と数字（芝はAコース）。出どころはJRAのコース紹介。
// 形は平面図から読み取った芝コースの中心線で、座標は平面図のもの。ゴール前の直線が下。left=左回り、loop={内外:[線,直線m,1周m]}
const CO={'札幌':{"left":0,"goal":201,"box":[50,31,522,288],"mid":[286,150],"back":[286,31],"dirt":["264.3","1487"],"loop":{"":["M393 288H178A128.5 128.5 0 0 1 178 31H393A128.5 128.5 0 0 1 393 288Z","266.1","1640.9"]}},
'函館':{"left":0,"goal":226,"box":[29,20.5,531,252],"mid":[280,128],"back":[280,20.5],"dirt":["260.3","1475.8"],"loop":{"":["M415 252H145A115.7 115.7 0 0 1 145 20.5H415A115.7 115.7 0 0 1 415 252Z","262.1","1626.6"]}},
'福島':{"left":0,"goal":206,"box":[31,50,531,274],"mid":[281,155],"back":[281,50],"dirt":["295.7","1444.6"],"loop":{"":["M419 274H143A112 112 0 0 1 143 50H419A112 112 0 0 1 419 274Z","292","1600"]}},
'新潟':{"left":1,"goal":430,"box":[17,39.5,515,153],"mid":[371,92],"back":[371,39.5],"dirt":["353.9","1472.5"],"loop":{"外":["M158 153H458A56.7 56.7 0 0 0 458 39.5H158A56.7 56.7 0 0 0 158 153Z","658.7","2223"],"内":["M284 153H458A56.7 56.7 0 0 0 458 39.5H284A56.7 56.7 0 0 0 284 153Z","358.7","1623"],"直":["M17 153H515","1000",""]}},
'東京':{"left":1,"goal":399,"box":[27,58,501,283],"mid":[264,164],"back":[264,59],"dirt":["501.6","1899"],"loop":{"":["M105 283L415 279C455 279 501 240 501 180C501 115 455 62 390 60L135 58C65 58 27 120 27 188C27 240 60 283 105 283Z","525.9","2083.1"]}},
'中山':{"left":0,"goal":235,"box":[97,18,515,319],"mid":[305,210],"back":[250,21],"dirt":["308","1493"],"loop":{"外":["M420 319H190C130 319 96 270 97 215C98 175 103 145 108 118C122 65 150 18 200 18C330 20 425 85 485 145C505 167 515 190 515 218C515 280 470 319 420 319Z","310","1839.7"],"内":["M420 319H190C130 319 96 270 97 215C98 160 140 120 190 120H415C475 122 515 165 515 218C515 280 470 319 420 319Z","310","1667.1"]}},
'中京':{"left":1,"goal":381,"box":[18,25,487,231],"mid":[252,130],"back":[270,38],"dirt":["410.7","1530"],"loop":{"":["M120 231H400C450 231 487 195 487 148C487 100 455 55 405 50L130 26C68 24 18 72 18 135C18 188 60 231 120 231Z","412.5","1705.9"]}},
'京都':{"left":0,"goal":284,"box":[160,21,542,207],"mid":[345,120],"back":[290,50],"dirt":["329.1","1607.6"],"loop":{"外":["M450 207H230C190 207 160 175 160 137C160 100 175 73 205 67L400 29C430 23 455 21 480 21C520 21 542 75 542 125C542 175 510 207 450 207Z","403.7","1894.3"],"内":["M450 207H230C190 207 160 175 160 137C160 100 175 73 205 67L400 29C475 18 529 75 529 128C529 175 495 207 450 207Z","328.4","1782.8"]}},
'阪神':{"left":0,"goal":167,"box":[71,25,553,288],"mid":[255,190],"back":[190,97],"dirt":["352.7","1517.6"],"loop":{"外":["M410 288H150C100 288 71 255 71 205C71 165 95 137 130 125L420 29C500 8 553 85 553 150C553 205 520 245 475 272C455 284 435 288 410 288Z","473.6","2089"],"内":["M380 288H150C100 288 71 255 71 205C71 165 95 137 130 125L320 62C400 38 452 120 452 200C452 250 420 288 380 288Z","356.5","1689"]}},
'小倉':{"left":0,"goal":215,"box":[31,24,539,250],"mid":[285,130],"back":[285,24],"dirt":["291.3","1445.4"],"loop":{"":["M426 250H144A113 113 0 0 1 144 24H426A113 113 0 0 1 426 250Z","293","1615.1"]}}};
// 方角（北が0度）を図の上の角度に直す。ゴール前の直線は、右回りなら左へ、左回りなら右へ走る
const ang=(d,run,left)=>(((d-run+(left?90:270))%360)+360)%360;
// 線の途中3か所に、走る向きの矢印を置く
const heads=(d,s)=>{const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',d);const n=p.getTotalLength();
return [.36,.62,.88].map(f=>{const a=p.getPointAtLength(n*f-1),b=p.getPointAtLength(n*f+1);return `<path class="k" transform="translate(${b.x} ${b.y}) rotate(${Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI}) scale(${1/s})" d="M-4-6L4 0-4 6"/>`}).join('')};
const track=(C,io)=>{const[x0,y0,x1,y1]=C.box,s=Math.min(375/(x1-x0),200/(y1-y0)),tx=262-s*(x0+x1)/2,ty=132-s*(y0+y1)/2,at=([x,y])=>[tx+s*x,ty+s*y];
const on=C.loop[io][0],ln=(d,c,w,x='')=>`<path d="${d}" fill="none" stroke="var(--${c})" stroke-width="${w/s}" ${x}/>`,two=(d,c,a,b,f)=>ln(d,c,a)+ln(d,f,b);
const rest=Object.entries(C.loop).filter(([k])=>k!==io&&k!=='直').map(([,v])=>two(v[0],'line',11,8,'bg')).join('');
return {at,s,svg:`<g transform="translate(${tx} ${ty}) scale(${s})">${io==='直'?'':`<path d="${on}" fill="var(--soft)"/>`}${rest}${two(on,'ink',14,9,'soft')}${ln(on,'mute',1,`stroke-dasharray="${5/s} ${5/s}"`)}${heads(on,s)}</g>`}};
const course=(v,R,B,W)=>{const C=CO[v],dirt=R.sf==='ダ',io=!C?'':v==='新潟'&&!dirt&&R.m===1000?'直':!dirt&&C.loop[R.io]?R.io:C.loop['内']?'内':'';
const wn=W&&W.speed!=null?`${W.speed.toFixed(1)}m/s`:'観測なし',ok=W&&W.speed>=.3&&W.deg!=null;
const T=C&&track(C,io),[mx,my]=T?T.at(C.mid):[],[gx,gy]=T?T.at([C.goal,C.box[3]]):[],[bx,by]=T?T.at(v==='中山'&&io==='内'?[305,120]:C.back):[],n=C&&(dirt?C.dirt:C.loop[io].slice(1)),A=dirt||!R.abc||R.abc==='A';
return `<div class="b co"><b>${v}</b>${B?`芝 ${esc(B.turf)} ／ ダート ${esc(B.dirt)} ／ 天候 ${esc(B.sky)||'―'}<br>${jd(B.at)}（JRA）${old(B.checked,3)}`:window.liveSource?'':'馬場と天候は取得できていません'}
${C?`<svg viewBox="0 0 460 270" role="img" aria-label="${v}のコース図。${ok?`${W.dir}の風 ${wn}、${rel(W)}`:`風 ${wn}`}">${T.svg}<path d="M${gx} ${gy-9}v18" stroke="var(--ink)" stroke-width="5"/><text x="${gx}" y="${gy+25}">ゴール</text>${io==='直'?'':`<text class="m" x="${bx}" y="${by-14}">向正面</text>`}
${ok?`<g class="w" transform="translate(${mx} ${my-10}) rotate(${ang(W.deg+180,W.run,C.left)}) scale(.85)"><path d="M0 24V-10"/><path d="M0-25l10 17h-20z"/></g>`:''}<text x="${mx}" y="${my+(ok?30:5)}">${W&&W.speed!=null&&W.speed<.3?'ほぼ無風':'風 '+wn}</text>
${W?`<circle class="k" cx="38" cy="46" r="21"/><g transform="translate(38 46) rotate(${ang(0,W.run,C.left)})"><path d="M0 13V-8" stroke="var(--ink)" stroke-width="2.5"/><path d="M0-15l6 10h-12z" fill="var(--ink)"/></g><text x="${38+31*Math.sin(ang(0,W.run,C.left)*Math.PI/180)}" y="${50-31*Math.cos(ang(0,W.run,C.left)*Math.PI/180)}" style="font-size:12px">N</text>`:''}</svg>
${io==='直'?'直線コース・1000m':`${C.left?'左':'右'}${!dirt&&io?`・${io}回り`:'回り'}${A?`・直線 ${n[0]}m・1周 ${n[1]}m（${dirt?'ダート':'芝Aコース'}）`:`（芝${esc(R.abc)}コース）`}`}`:''}${W?`<br><strong>${W.speed==null?'風の観測なし':(ok?W.dir+'の風、':'')+rel(W)}</strong><br>気温 ${W.temp??'―'}℃・雨 10分 ${W.rain10??'―'}mm／1時間 ${W.rain1h??'―'}mm<br>${md(W.observed)} ${hm(W.observed)}の観測（${W.point}、競馬場から約${Math.round(W.km)}km）${old(W.observed,35)}`:'<br>今の風は取得できていません'}</div>`};
// 1時間ごとの予報。Open-Meteo から、この画面が直接読む（PC用も公開用も同じ）。読み直しは10分ごと
const AT={'札幌':[43.077,141.325],'函館':[41.782,140.776],'福島':[37.765,140.481],'新潟':[37.948,139.187],'東京':[35.662,139.485],'中山':[35.726,139.961],'中京':[35.066,136.989],'京都':[34.906,135.725],'阪神':[34.78,135.363],'小倉':[33.843,130.873]};
const HR={};
const hourly=async v=>{const c=HR[v]??={t:0};if(!AT[v]||Date.now()-c.t<6e5)return;c.t=Date.now();
try{const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${AT[v][0]}&longitude=${AT[v][1]}&hourly=weather_code,temperature_2m,precipitation,precipitation_probability,wind_speed_10m,wind_direction_10m&wind_speed_unit=ms&timezone=Asia%2FTokyo&forecast_days=14`);if(!r.ok)throw Error(r.status);
c.h=(await r.json()).hourly;c.at=new Date(Date.now()+9*36e5).toISOString();c.bad=0}catch{c.bad=1;c.t=Date.now()-54e4}draw()};
const SKY=c=>c==null?['','―']:c<2?['☀️','晴れ']:c===2?['🌤️','晴れ間']:c===3?['☁️','くもり']:c<50?['🌫️','霧']:c<58?['🌦️','小雨']:c<66?['🌧️','雨']:c<68?['🌨️','みぞれ']:c<78?['❄️','雪']:c<83?['🌧️','にわか雨']:c<87?['❄️','にわか雪']:['⛈️','雷雨'];
const D8=['北','北東','東','南東','南','南西','西','北西'];
const strip=(v,R,day)=>{const c=HR[v]||{},h=c.h,go=Math.round(+R.start.slice(11,13)+R.start.slice(14,16)/60),x=h?h.time.map((t,i)=>[t,i]).filter(([t,i])=>t.slice(0,10)===day&&+t.slice(11,13)>=8&&+t.slice(11,13)<=17&&h.temperature_2m[i]!=null):[];
const bad=c.bad?' <span class="bad">1時間ごとの予報の取得に失敗（1分後にやり直します）</span>':'';
if(!x.length)return (h?'1時間ごとの予報は、範囲の外です':c.bad?'':'1時間ごとの予報を読み込んでいます')+bad;
return `<div class="hrs">${x.map(([t,i])=>{const n=+t.slice(11,13),[ic,w]=SKY(h.weather_code[i]),mm=h.precipitation[i],pr=h.precipitation_probability[i],ws=h.wind_speed_10m[i],wd=h.wind_direction_10m[i];
return `<div${n===go?' class="on"':''}>${n}時<i aria-hidden="true">${ic}</i>${w}<strong>${Math.round(h.temperature_2m[i])}℃</strong><span${mm>0?' class="wet"':''}>${mm==null?'―':mm.toFixed(1)+'mm'}</span><br>${pr==null?'―':pr+'%'}<br>${wd==null?'―':D8[Math.round(wd/45)%8]}<br>${ws==null?'―':ws.toFixed(1)+'m'}</div>`}).join('')}</div>上から天気・気温・雨量（その時刻までの1時間）・雨の確率・風向・風速（毎秒）。枠は発走に近い時刻<br><a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>の予報（${md(c.at)} ${hm(c.at)}に取得）${bad}`};
// タブが隠れている間は幅がないので、位置は覚えておき、「馬場」を開いたときに合わせる
let left=null;
box.addEventListener('scroll',e=>{if(e.target.clientWidth)left=e.target.scrollLeft},true);
const place=()=>{const s=box.querySelector('.hrs'),on=s?.querySelector('.on');if(s?.clientWidth)s.scrollLeft=left??(on?on.offsetLeft-s.offsetLeft-s.clientWidth/2:0)};
$('tab-baba').addEventListener('click',place);
const draw=()=>{if(!key||!D)return;const R=window.SHEET_RACES?.[key]||D.races[key],v=R.venue,B=D.baba[v],W=D.wind[v],F=D.forecast[v],day=R.start.slice(0,10),h=[];
h.push(course(v,{...R,io:R.io??'外'},B,W));
const f=F?.days[day],pp=(f?.pops||[]).filter(p=>p[0]>=6&&p[0]<18).map(p=>`${p[0]}〜${p[0]+6}時 ${p[1]}%`).join('・');
h.push(`<div class="b"><b>${md(day)}の1時間ごとの予報</b>${strip(v,R,day)}${f?`<br>気象庁の発表（${F.area}）：${esc(f.sky)}、${esc(f.wind)}${pp?'。雨の確率 '+pp:''}（${md(F.reported)} ${hm(F.reported)}）`:''}</div>`);
const NM={baba:'天候',wind:'風',forecast:'予報'},er=Object.keys(D.errors);
h.push(`<div class="s">${fail?`<span class="bad">取得プログラムにつながりません。「ライブ開始」の黒い画面が開いているか見てください。下の数字は${hm(D.now)}のものです。</span>`:`毎分取得中・最後の取得 ${hm(D.checked)}`}${er.length?` <span class="bad">取得に失敗：${er.map(e=>NM[e]).join('・')}（前回の値を表示）</span>`:''}</div>`);
// 描き直しても、横に動かした位置を保つ。初めて出すときは発走の時刻が見える所に合わせる
box.firstChild.innerHTML=h.join('');place();hourly(v);
document.querySelectorAll('#missUl li').forEach(l=>{if(l.textContent==='当日の天気・風・オッズは入れていません')l.textContent='オッズは、先入観を避けるために入れていません。風は競馬場そのものではなく、近くの気象庁の観測所の値です。直線の向きは航空写真から読み取った目安です'})};
const load=async()=>{try{if(window.liveSource){D=await window.liveSource();draw();return}const r=await fetch('/live.json',{cache:'no-store'});if(!r.ok)throw 0;D=await r.json();fail=0}catch{fail=1}draw()};
$('races').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(b){key=b.dataset.s;left=null;$('hn').parentElement.querySelectorAll('#hn+.note.x').forEach(x=>x.remove());draw();if(!window.liveSource)extra()}});
// netkeiba（有料）の要約を重ねる。このPCの画面だけに出す
const c2=document.createElement('style');
c2.textContent=`.mm{display:inline-block;font-size:11px;font-weight:700;border-radius:4px;padding:0 5px;border:1px solid var(--line);color:var(--mute)}.rw .rn:has(.mm){white-space:normal}.mm.r{color:var(--red);border-color:currentColor}.nk{border-left:3px solid var(--g);padding:2px 0 2px 12px;margin:10px 0}.nk p{margin:0}`;
document.head.append(c2);
const WORD=[['S','スタートで'],['直線','直線で'],['4角','4コーナーで'],['3角','3コーナーで'],['2角','2コーナーで']];
const full=m=>{const w=WORD.find(x=>m.startsWith(x[0]));return w?w[1]+m.slice(w[0].length):m};
const bad=m=>/不利|接触/.test(m);
// かっこの中は横に並んだ馬を内から順に書いたもの。3頭以上のいちばん外だけを「外」と数える
const wide=e=>['3コーナー','4コーナー'].filter(k=>e.corner?.[k]&&e.corner[k][1]>=3&&e.corner[k][0]===e.corner[k][1]);
let turn=0;
const extra=async()=>{const k=key,me=++turn;let X;try{X=(await(await fetch('/extra.json',{cache:'no-store'})).json())[k]}catch{}if(!X||me!==turn)return;
document.querySelectorAll('#list details.h').forEach(h=>{const no=h.id.slice(1),R=X.runs[no]||{},rows=[...h.querySelectorAll('.rw')];
rows.forEach(w=>{const e=R[w.querySelector('.c-d').textContent];if(!e)return;
if(e.memo)w.querySelector('.rn').insertAdjacentHTML('afterbegin',`<span class="mm${bad(e.memo)?' r':''}">${esc(e.memo)}</span> `);
const t=[];if(e.memo)t.push(`<b>${esc(full(e.memo))}</b>（netkeibaの備考）`);
if(e.corner)t.push('並び：'+Object.entries(e.corner).map(([n,[i,c]])=>`${n} ${c===1?'並ぶ馬なし':`横${c}頭の${i===1?'いちばん内':i===c?'いちばん外':`内から${i}番目`}`}`).join('・'));
if(e.idx!=null)t.push(`馬場指数 ${e.idx>0?'+':''}${e.idx}${e.baba?`　馬場：${esc(e.baba)}`:''}`);
w.querySelector('.rd').insertAdjacentHTML('beforeend',t.map(x=>`<div>${x}</div>`).join(''))});
const near=rows.filter(w=>w.querySelector('.lt,.rd div')&&!/取消/.test(w.querySelector('.pp').textContent)).slice(0,5).map(w=>{const d=w.querySelector('.c-d').textContent,e=R[d]||{},o=wide(e),x=[];if(e.memo)x.push(full(e.memo));if(o.length)x.push(o.join('・')+'で3頭以上並んだいちばん外');
return x.length?`<li>${d} ${esc([...w.querySelector('.rn').childNodes].filter(n=>n.nodeType===3).map(n=>n.data.trim()).join(''))}（${w.querySelector('.pp').textContent.split('/')[0]}着）：<b>${esc(x.join('、'))}</b></li>`:''}).join('');
const c=X.comment[no];h.querySelector('.link').insertAdjacentHTML('beforebegin',`${c?`<h3>今回の厩舎コメント（要約）</h3><div class="nk"><p>${esc(c)}</p></div>`:''}<h3>近5走の不利・出遅れ・外を回った走り</h3>${near?`<ul>${near}</ul>`:'<p class="note">近5走に記載なし。「不利がなかった」という意味ではありません。</p>'}`);
const m=$('c'+no);if(c&&m)m.querySelector('.hd').insertAdjacentHTML('afterend',`<div class="nk"><p><b>厩舎コメント</b>（デイリースポーツ・要約）：${esc(c)}</p></div>`)});
$('hn').insertAdjacentHTML('afterend','<p class="note x">厩舎コメント・備考・馬場指数は、netkeibaの有料ページの要約です（2026/12/18に取得）。このPCの画面だけに出しています。馬場指数は小さいほど時計が速い馬場です。「いちばん外」はJRAのコーナー通過順のかっこ（横に並んだ馬を内から順に書いたもの）から数えた目安で、実際に走った距離ではありません。</p>')};
load();setInterval(load,window.liveSource?60000:15000);
}
