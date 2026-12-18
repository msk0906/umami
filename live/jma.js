// 公開ページ用：風・雨・気温と予報を、見る人のブラウザが気象庁から直接読む（server.py は使わない）
{
const RACES={tur:{start:'2026-12-19T15:45',venue:'中山'},afs:{start:'2026-12-20T15:40',venue:'阪神'}};
// run = 直線を走る向き（北が0度、時計回り。航空写真から読み取った目安）
const VEN={'中山':{amedas:'45106',point:'船橋',km:7.6,run:17,office:'120000',area:'120010',areaName:'千葉県北西部'},
'阪神':{amedas:'62051',point:'豊中',km:6.9,run:289,office:'280000',area:'280010',areaName:'兵庫県南部'}};
const DIR=['静穏','北北東','北東','東北東','東','東南東','南東','南南東','南','南南西','南西','西南西','西','西北西','北西','北北西','北'];
const B='https://www.jma.go.jp/bosai/',S={baba:{},wind:{},forecast:{},errors:{},races:RACES};let seen='',fcAt=0;
const stamp=()=>new Date(Date.now()+9*36e5).toISOString().slice(0,19)+'+09:00';
const get=async u=>{const r=await fetch(B+u,{cache:'no-cache'});if(!r.ok)throw Error(r.status);return r};
const wind=async()=>{const t=(await(await get('amedas/data/latest_time.txt')).text()).trim();if(t!==seen){
const m=await(await get('amedas/data/map/'+t.slice(0,19).replace(/\D/g,'')+'.json')).json();
for(const[n,v]of Object.entries(VEN)){const o=m[v.amedas]||{},g=k=>o[k]&&o[k][1]===0?o[k][0]:null,d=g('windDirection');
S.wind[n]={speed:g('wind'),dir:d==null?null:DIR[d],deg:d?d*22.5%360:null,temp:g('temp'),rain10:g('precipitation10m'),rain1h:g('precipitation1h'),point:v.point,km:v.km,run:v.run,observed:t}}seen=t}};
// 予報の発表は1日3回ほどなので、読み直しは10分ごと
const forecast=async()=>{if(Date.now()-fcAt<6e5)return;for(const[n,v]of Object.entries(VEN)){
const d=(await(await get(`forecast/data/forecast/${v.office}.json`)).json())[0],pick=s=>s.areas.find(a=>a.area.code===v.area),days={},[a,b]=d.timeSeries;
a.timeDefines.forEach((t,i)=>days[t.slice(0,10)]={sky:pick(a).weathers[i].replace(/\s+/g,''),wind:pick(a).winds[i].replace(/\s+/g,''),pops:[]});
b.timeDefines.forEach((t,i)=>days[t.slice(0,10)]?.pops.push([+t.slice(11,13),pick(b).pops[i]]));
S.forecast[n]={days,area:v.areaName,reported:d.reportDatetime}}fcAt=Date.now()};
window.liveSource=async()=>{await Promise.all(Object.entries({wind,forecast}).map(async([k,f])=>{try{await f();delete S.errors[k]}catch(e){S.errors[k]=String(e)}}));
S.now=S.checked=stamp();return S};
}
