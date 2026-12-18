// 整理シートに、当日の天気・風を重ねて表示する
// このPCでは server.py から、公開ページでは jma.js（window.liveSource）から値を受け取る
{
const $=i=>document.getElementById(i);let key=null,D=null,fail=0;
const css=document.createElement('style');
css.textContent=`#live{border-bottom:1px solid var(--line)}#live .in{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:10px}
#live .b{background:var(--soft);border-radius:8px;padding:10px 14px;font-size:13px;line-height:1.5;color:var(--mute)}#live .b b{display:block;font-size:20px;line-height:1.35;color:var(--ink)}
#live .bad{color:var(--red);font-weight:700}#live .s{grid-column:1/-1;font-size:13px;color:var(--mute)}
#live .in{grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));align-items:start}#live .co svg{display:block;width:100%;max-width:480px;margin:8px auto 4px;background:var(--bg);border:1px solid var(--line);border-radius:10px}
#live .co text{fill:var(--ink);font-size:14px;font-weight:700;text-anchor:middle}#live .co .m{fill:var(--mute);font-weight:500}#live .co .k{fill:none;stroke:var(--ink);stroke-width:2.5}#live .co .w{stroke:light-dark(#a87400,#f0b840);fill:light-dark(#a87400,#f0b840);stroke-width:4}`;
document.head.append(css);
const box=document.createElement('section');box.id='live';box.className='band';box.style.paddingBlock='14px';box.innerHTML='<div class="in" aria-live="off"></div>';
document.querySelector('#sheet>header').after(box);
const hm=s=>s?s.slice(11,16):'―',md=s=>s.slice(0,10).replaceAll('-','/'),
jd=s=>esc(s).replace(/(\d+)月(\d+)日/,(x,m,d)=>[D.now.slice(0,4),m.padStart(2,'0'),d.padStart(2,'0')].join('/'));
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const age=s=>s?(new Date(D.now)-new Date(s))/6e4:1e9;
const old=(s,m)=>age(s)>m?` <span class="bad">${Math.round(age(s))}分前のまま</span>`:'';
const card=(h,b,t)=>`<div class="b">${h}<b>${b}</b>${t}</div>`;
// 風向は「吹いてくる方角」。走る向きと同じ方角から吹けば向かい風
const rel=w=>{if(w.speed==null)return'';if(w.speed<.3||w.deg==null)return'ほぼ無風';
const c=Math.cos((w.deg-w.run)*Math.PI/180),a=Math.abs(c);
return a<.38?'直線はほぼ横風':`直線は${a<.92?'斜めの':''}${c>0?'向かい風':'追い風'}`};
// 芝・Aコースの数字。出どころはJRAのコース紹介
const CO={'中山外':['右・外回り','310m','1839.7m'],'中山内':['右・内回り','310m','1667.1m'],'阪神外':['右・外回り','473.6m','2089m'],'阪神内':['右・内回り','356.5m','1689m']};
// 図はゴール前の直線を下に置き、右回りなので左へ走る。方角（北が0度）を図の上の角度に直す
const ang=(d,run)=>(((d-run+270)%360)+360)%360;
const course=(v,io,B,W)=>{const c=CO[v+io],wn=W&&W.speed!=null?`${W.speed.toFixed(1)}m/s`:'観測なし',ok=W&&W.speed>=.3&&W.deg!=null;
return `<div class="b co"><b>${v}</b>${B?`芝 ${esc(B.turf)} ／ ダート ${esc(B.dirt)} ／ 天候 ${esc(B.sky)||'―'}<br>${jd(B.at)}（JRA）${old(B.checked,3)}`:window.liveSource?'':'馬場と天候は取得できていません'}
<svg viewBox="0 0 460 215" role="img" aria-label="${v}のコース図。${ok?`${W.dir}の風 ${wn}、${rel(W)}`:`風 ${wn}`}"><rect class="k" x="103" y="45" width="254" height="136" rx="68"/><rect x="114" y="56" width="232" height="114" rx="57" fill="var(--soft)" stroke="var(--ink)" stroke-width="2.5"/><rect x="108.5" y="50.5" width="243" height="125" rx="62.5" fill="none" stroke="var(--mute)" stroke-dasharray="5 5"/>
<path class="k" d="M280 44l9 6.5-9 6.5M292 169l-9 6.5 9 6.5M102 119l6.5-9 6.5 9"/><path d="M172 169v13" stroke="var(--ink)" stroke-width="5"/><text class="m" x="230" y="35">向正面</text><text x="172" y="202">ゴール</text>
${ok?`<g class="w" transform="translate(230 101) rotate(${ang(W.deg+180,W.run)})"><path d="M0 28V-12"/><path d="M0-28l10 17h-20z"/></g>`:''}<text x="230" y="157">${W&&W.speed!=null&&W.speed<.3?'ほぼ無風':'風 '+wn}</text>
${W?`<circle class="k" cx="412" cy="42" r="23"/><g transform="translate(412 42) rotate(${ang(0,W.run)})"><path d="M0 13V-8" stroke="var(--ink)" stroke-width="2.5"/><path d="M0-15l6 10h-12z" fill="var(--ink)"/></g><text x="${412+33*Math.sin(ang(0,W.run)*Math.PI/180)}" y="${47-33*Math.cos(ang(0,W.run)*Math.PI/180)}" style="font-size:12px">N</text>`:''}</svg>
${c?`${c[0]}・直線 ${c[1]}・1周 ${c[2]}（Aコース）`:''}${W?`<br><strong>${W.speed==null?'風の観測なし':(ok?W.dir+'の風、':'')+rel(W)}</strong><br>気温 ${W.temp??'―'}℃・雨 10分 ${W.rain10??'―'}mm／1時間 ${W.rain1h??'―'}mm<br>${md(W.observed)} ${hm(W.observed)}の観測（${W.point}、競馬場から約${Math.round(W.km)}km）${old(W.observed,35)}`:'<br>今の風は取得できていません'}</div>`};
const draw=()=>{if(!key||!D)return;const R=window.SHEET_RACES?.[key]||D.races[key],v=R.venue,B=D.baba[v],W=D.wind[v],F=D.forecast[v],day=R.start.slice(0,10),h=[];
h.push(course(v,R.io??'外',B,W));
const f=F?.days[day],pp=(f?.pops||[]).filter(p=>p[0]>=6&&p[0]<18).map(p=>`${p[0]}〜${p[0]+6}時 ${p[1]}%`).join('・');
h.push(f?card(`${md(day)}の予報（${F.area}）`,esc(f.sky),`${esc(f.wind)}${pp?'<br>雨の確率 '+pp:''}<br>${md(F.reported)} ${hm(F.reported)} 気象庁発表`):card('レース日の予報','―','予報の範囲の外です'));
const NM={baba:'天候',wind:'風',forecast:'予報'},er=Object.keys(D.errors);
h.push(`<div class="s">${fail?`<span class="bad">取得プログラムにつながりません。「ライブ開始」の黒い画面が開いているか見てください。下の数字は${hm(D.now)}のものです。</span>`:`毎分取得中・最後の取得 ${hm(D.checked)}`}${er.length?` <span class="bad">取得に失敗：${er.map(e=>NM[e]).join('・')}（前回の値を表示）</span>`:''}</div>`);
box.firstChild.innerHTML=h.join('');
document.querySelectorAll('#missUl li').forEach(l=>{if(l.textContent==='当日の天気・風・オッズは入れていません')l.textContent='オッズは、先入観を避けるために入れていません。風は競馬場そのものではなく、近くの気象庁の観測所の値です。直線の向きは航空写真から読み取った目安です'})};
const load=async()=>{try{if(window.liveSource){D=await window.liveSource();draw();return}const r=await fetch('/live.json',{cache:'no-store'});if(!r.ok)throw 0;D=await r.json();fail=0}catch{fail=1}draw()};
$('races').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(b){key=b.dataset.s;$('hn').parentElement.querySelectorAll('#hn+.note.x').forEach(x=>x.remove());draw();if(!window.liveSource)extra()}});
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
