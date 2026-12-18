// 整理シートに、当日の天気・風を重ねて表示する
// このPCでは server.py から、公開ページでは jma.js（window.liveSource）から値を受け取る
{
const $=i=>document.getElementById(i);let key=null,D=null,fail=0;
const css=document.createElement('style');
css.textContent=`#live{border-bottom:1px solid var(--line)}#live .in{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:10px}
#live .b{background:var(--soft);border-radius:8px;padding:10px 14px;font-size:13px;line-height:1.5;color:var(--mute)}#live .b b{display:block;font-size:20px;line-height:1.35;color:var(--ink)}
#live .bad{color:var(--red);font-weight:700}#live .s{grid-column:1/-1;font-size:13px;color:var(--mute)}`;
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
const draw=()=>{if(!key||!D)return;const R=D.races[key],v=R.venue,B=D.baba[v],W=D.wind[v],F=D.forecast[v],day=R.start.slice(0,10),h=[];
if(B||!window.liveSource)h.push(B?card(`${v}の天候（JRA）`,esc(B.sky)||'―',`芝 ${esc(B.turf)}・ダート ${esc(B.dirt)}<br>${jd(B.at)}${old(B.checked,3)}`):card(`${v}の天候（JRA）`,'取得できていません',''));
h.push(W?card(`今の風（${W.point}、競馬場から約${Math.round(W.km)}km）`,W.speed==null?'観測なし':`${W.dir??''}の風 ${W.speed.toFixed(1)}m/s`,`${rel(W)}<br>気温 ${W.temp??'―'}℃・雨 10分 ${W.rain10??'―'}mm／1時間 ${W.rain1h??'―'}mm<br>${md(W.observed)} ${hm(W.observed)}の観測${old(W.observed,35)}`):card('今の風','取得できていません',''));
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
const extra=async()=>{const k=key;let X;try{X=(await(await fetch('/extra.json',{cache:'no-store'})).json())[k]}catch{}if(!X||k!==key)return;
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
