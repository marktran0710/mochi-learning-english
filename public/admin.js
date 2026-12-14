// Teacher dashboard: live class progress, leaderboards, per-student transcripts, export and reset.
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='mochi-admin-password';
const PHASES=['前測','練習','後測'];
const CODE_LABEL={ok:'達成',unsure:'不確定',item:'品項',meaning:'語意相反',phrase:'請求句型',polite:'禮貌',quantity:'數量',price:'價格',without:'排除食材',confirm:'確認',thanks:'致謝',grammar:'句構'};
let password=sessionStorage.getItem(KEY)||'', data=null, full=[], filter={grade:'all',q:''}, timer=null;

const fmtTime=sec=>{if(sec==null)return '—';sec=Math.max(0,Math.round(sec));const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),x=sec%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0');};
const fmtDate=t=>t?new Date(t*1000).toLocaleString():'—';
async function api(path,opts={}){
 const r=await fetch(path,{...opts,headers:{'Content-Type':'application/json','X-Admin-Password':password,...(opts.headers||{})}});
 const body=await r.json().catch(()=>({}));
 if(!r.ok){const e=new Error(body.error||r.statusText);e.status=r.status;throw e;}
 return body;
}

function renderLogin(msg=''){
 clearInterval(timer);$('logout').hidden=true;
 $('admin').innerHTML=`<section class="panel panelpad login"><h2>教師後台登入</h2><p class="small muted">密碼設定於伺服器 .env 的 ADMIN_PASSWORD。</p><form id="loginForm"><input id="pw" type="password" placeholder="Admin password" autocomplete="current-password" style="width:100%"><div class="space"></div><button class="primary" style="width:100%">登入</button></form><p class="small danger">${esc(msg)}</p></section>`;
 $('pw').focus();
 $('loginForm').onsubmit=async e=>{e.preventDefault();password=$('pw').value;try{await api('/api/admin/login',{method:'POST'});sessionStorage.setItem(KEY,password);start();}catch(err){renderLogin(err.status===401?'密碼錯誤。':err.message);}};
}

async function load(){
 try{const [d,f]=await Promise.all([api('/api/admin/sessions'),api('/api/admin/sessions?full=1')]);data=d;full=f.sessions;render();}
 catch(err){if(err.status===401||err.status===503){sessionStorage.removeItem(KEY);renderLogin(err.status===503?'伺服器未設定 ADMIN_PASSWORD。':'請重新登入。');}else $('live').textContent='● 連線失敗，稍後重試';}
}
function start(){$('logout').hidden=false;load();clearInterval(timer);timer=setInterval(()=>{if(!$('modal').open)load();},10000);}

function status(s){
 const per=s.grade===7?3:4;
 if(s.finished_at)return s.qualified?'<span class="pill">完成 · 上榜</span>':'<span class="pill warn">完成 · 未上榜</span>';
 return `<span class="pill off">進行中 · ${PHASES[s.phase]||''} ${Math.min(s.task_index+1,per)}/${per}</span>`;
}
function phaseCell(sum,p,per){const x=sum[p]||{};return x.done?`${x.passed}/${per}`:'—';}
function sumOf(sum,key){return [0,1,2].reduce((a,p)=>a+((sum[p]||{})[key]||0),0);}

function render(){
 hideVizTip();
 const prof=Object.fromEntries(full.map(s=>[s.id,analyzeSession(s).profile]));
 $('live').textContent='● 更新於 '+new Date().toLocaleTimeString();
 const all=data.sessions, now=Date.now()/1000;
 const rows=all.filter(s=>(filter.grade==='all'||String(s.grade)===filter.grade)&&s.student_id.toLowerCase().includes(filter.q.toLowerCase()));
 const finished=all.filter(s=>s.finished_at);
 const boards=[7,8,9].map(g=>{const es=data.leaderboards[g]||[];return `<section class="panel panelpad"><p class="eyebrow">Leaderboard</p><h3 style="margin-top:0">🏆 G${g}</h3>${es.length?`<div class="tablewrap"><table><thead><tr><th>#</th><th>學號</th><th>時間</th></tr></thead><tbody>${es.slice(0,10).map(e=>`<tr><td>${e.rank<=3?['🥇','🥈','🥉'][e.rank-1]:e.rank}</td><td>${esc(e.studentId)}</td><td>${fmtTime(e.duration)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="small muted">尚無上榜者</p>'}</section>`;}).join('');
 $('admin').innerHTML=`<p class="eyebrow">Class overview</p><h1 style="margin:0">教師後台</h1>
 <div class="cards"><div class="card"><b>${all.length}</b><span class="small muted">全部 session</span></div><div class="card"><b>${all.length-finished.length}</b><span class="small muted">進行中</span></div><div class="card"><b>${finished.length}</b><span class="small muted">已完成</span></div><div class="card"><b>${finished.filter(s=>s.qualified).length}</b><span class="small muted">符合上榜條件</span></div></div>
 ${classAnalytics(full,filter.grade)}
 <div class="space"></div>
 <div class="boards">${boards}</div>
 <div class="space"></div>
 <section class="panel panelpad"><h3 style="margin-top:0">學生紀錄</h3>
 <div class="toolbar"><select id="fGrade"><option value="all">全部年級</option>${[7,8,9].map(g=>`<option value="${g}" ${filter.grade==String(g)?'selected':''}>G${g}</option>`).join('')}</select><input id="fQ" placeholder="搜尋學號" value="${esc(filter.q)}"><span class="spacer" style="flex:1"></span><button class="secondary" id="csv">匯出全部 CSV</button><button class="secondary" id="json">匯出全部 JSON</button><button class="ghost danger" id="wipe">清除全部資料</button></div>
 <div class="tablewrap"><table class="sessions"><thead><tr><th>學號</th><th>年級</th><th>狀態</th><th>前測</th><th>練習</th><th>後測</th><th>未用關鍵字</th><th>跳過</th><th>提示</th><th>學習型態</th><th>用時</th><th>開始</th></tr></thead><tbody>
 ${rows.map(s=>{const per=s.grade===7?3:4,sum=s.summary;return `<tr data-id="${esc(s.id)}"><td><strong>${esc(s.student_id)}</strong></td><td>G${s.grade}</td><td>${status(s)}</td><td>${phaseCell(sum,0,per)}</td><td>${phaseCell(sum,1,per)}</td><td>${phaseCell(sum,2,per)}</td><td>${sumOf(sum,'noKeywords')}</td><td>${sumOf(sum,'skipped')}</td><td>${sumOf(sum,'hints')}</td><td>${prof[s.id]?`<span class="pill${prof[s.id]==='avoidant'||prof[s.id]==='reliant'?' warn':prof[s.id]==='pending'?' off':''}" ${tipAttr(PROFILES[prof[s.id]].desc)}>${PROFILES[prof[s.id]].label}</span>`:'—'}</td><td>${s.finished_at?fmtTime(s.duration):fmtTime(now-s.started_at)+'…'}</td><td class="small">${fmtDate(s.started_at)}</td></tr>`;}).join('')||'<tr><td colspan="12" class="muted">沒有紀錄</td></tr>'}
 </tbody></table></div><p class="notice">「未用關鍵字」= 語意正確、算達成，但沒有使用目標關鍵字的題數。上榜條件：不跳過任何任務，且後測全部達成；依伺服器記錄的總完成時間排名。</p></section>`;
 $('fGrade').onchange=e=>{filter.grade=e.target.value;render();};
 $('fQ').oninput=e=>{filter.q=e.target.value;const pos=e.target.selectionStart;render();$('fQ').focus();$('fQ').setSelectionRange(pos,pos);};
 document.querySelectorAll('tr[data-id]').forEach(tr=>tr.onclick=()=>detail(tr.dataset.id));
 $('csv').onclick=exportCsv;$('json').onclick=exportJson;
 $('wipe').onclick=async()=>{if(!confirm('確定要刪除所有學生紀錄與排行榜嗎？此動作無法復原。建議先匯出。'))return;await api('/api/admin/delete',{method:'POST',body:JSON.stringify({all:true})});load();};
}

async function detail(id){
 const {session:s,duration,qualified}=await api('/api/admin/session?id='+encodeURIComponent(id));
 const attempts=(s.events||[]).filter(e=>['attempt','order_correction','order_correction_attempt','order_update'].includes(e.type));
 const title=(p,i)=>curriculum(s.grade,p).tasks[i]?.title||'';
 $('modalContent').innerHTML=`<p class="eyebrow">Student detail</p><h2 style="margin:0;outline:none" tabindex="-1" autofocus>${esc(s.studentId)} · G${s.grade}</h2>
 <p class="small muted">${s.done?`完成 · 用時 ${fmtTime(duration)} · ${qualified?'上榜':'未上榜'}`:'進行中'} · 開始 ${esc(new Date(s.started).toLocaleString())}</p>
 ${studentInsight(s,full)}
 <h3>各任務結果</h3><div class="tablewrap"><table><thead><tr><th>階段</th><th>任務</th><th>結果</th><th>關鍵字</th><th>獨立首次</th><th>嘗試</th><th>提示</th><th>最高鷹架</th></tr></thead><tbody>${(s.results||[]).map(r=>`<tr><td>${PHASES[r.phase]}</td><td>${esc(r.title)}</td><td>${r.skipped?'跳過':r.passed?'達成':'未達成'}</td><td>${r.passed?(r.keywords===false?'未使用':'✓'):'—'}</td><td>${r.independent?'✓':'—'}</td><td>${r.attempts}</td><td>${r.hints}</td><td>L${r.peak}</td></tr>`).join('')}</tbody></table></div>
 <h3>作答紀錄</h3><div class="tablewrap"><table class="transcript"><thead><tr><th>時間</th><th>階段</th><th>任務</th><th>學生回答</th><th>判定</th><th>缺少關鍵字</th></tr></thead><tbody>${attempts.map(e=>{const decision=e.type==='order_correction'?'要求修改訂單':e.type==='order_update'?`訂單已更新：${esc(e.selected)}`:e.type==='order_correction_attempt'?'修改內容未辨認':`${e.assessment==='pass'?'✓ ':'✗ '}${esc(CODE_LABEL[e.code]||e.code)}`;return `<tr><td class="small">${esc(new Date(e.time).toLocaleTimeString())}</td><td>${PHASES[e.phase]}</td><td>${esc(title(e.phase,e.task))}</td><td>${esc(e.text)}</td><td>${decision}${e.mode&&e.mode!=='local'?` <span class="small muted">(${esc(e.mode)})</span>`:''}</td><td>${esc(e.missing||'')}</td></tr>`;}).join('')||'<tr><td colspan="6" class="muted">尚無作答</td></tr>'}</tbody></table></div>
 <div class="actions" style="margin-top:18px"><button class="ghost danger" id="del">刪除這筆紀錄</button></div>`;
 $('del').onclick=async()=>{if(!confirm(`刪除 ${s.studentId} 的這筆紀錄？`))return;await api('/api/admin/delete',{method:'POST',body:JSON.stringify({id})});$('modal').close();load();};
 if(!$('modal').open)$('modal').showModal();
}

function download(name,content,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function cell(s){let x=String(s??'');if(/^[=+\-@\t\r]/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"';}
async function exportJson(){const {sessions}=await api('/api/admin/sessions?full=1');download(`mochi-all-${Date.now()}.json`,JSON.stringify(sessions,null,2),'application/json');}
async function exportCsv(){
 const {sessions}=await api('/api/admin/sessions?full=1');
 const cols=['session','studentId','grade','duration','qualified','time','phase','task','taskId','type','text','selected','source','assessment','code','keywords','missing','level','mode','reason','from','to','passed','skipped','independent','peak','confidence','error'];
 const rows=sessions.flatMap(s=>(s.events||[]).map(e=>({...e,session:s.id,studentId:s.studentId,grade:s.grade,duration:s.duration==null?'':Math.round(s.duration),qualified:s.qualified})));
 download(`mochi-all-${Date.now()}.csv`,'﻿'+[cols.join(','),...rows.map(r=>cols.map(k=>cell(r[k])).join(','))].join('\r\n'),'text/csv;charset=utf-8');
}

$('closeModal').onclick=()=>$('modal').close();
$('logout').onclick=()=>{sessionStorage.removeItem(KEY);password='';renderLogin();};
if(password)start();else renderLogin();
