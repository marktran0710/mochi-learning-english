// Learning analytics for the teacher dashboard: class trends + per-student learning path.
// Plain SVG, no library. Colors validated with the dataviz palette validator on the #fffefa surface:
//   pre/post pair (orange/blue) passes all-pairs CVD checks; scaffold ramp L0–L4 passes the ordinal checks.
const VIZ={pre:'#e0782f',post:'#257de0',bar:'#257de0',skip:'#b3bab4',grid:'#e1e6db',link:'#b9c4bb',
 levels:['#7fba86','#4f9e6c','#2f8a5a','#1f6b4a','#11473a'],good:'#0aac23',warning:'#fbb315',critical:'#dc3c3d'};
const LEVEL_NAMES=['L0 獨立完成','L1 關鍵字','L2 句首','L3 填空框架','L4 完整範例'];
const PROFILES={
 independent:{label:'獨立型',desc:'練習時多數任務第一次就自己完成，幾乎不需要提示。'},
 steady:{label:'穩定型',desc:'偶爾需要低層級提示（關鍵字／句首），之後能自行完成。'},
 trial:{label:'反覆嘗試型',desc:'很少主動要提示，但每題平均 2.5 次以上才達成；可留意是否在猜答案。'},
 reliant:{label:'依賴提示型',desc:'常主動按「提示」（平均每題 1.5 次以上），還沒自己嘗試就先求助；可鼓勵先試一次。'},
 avoidant:{label:'跳過型',desc:'有跳過任務，遇到困難時可能選擇放棄，建議個別關心。'},
 pending:{label:'資料不足',desc:'尚未完成任何練習任務。'}};
const PROFILE_ORDER=['independent','steady','trial','reliant','avoidant','pending'];
const pct=x=>x==null?'—':Math.round(x*100)+'%';
const tipAttr=t=>`data-tip="${esc(t)}" tabindex="0" role="img" aria-label="${esc(t)}"`;

// ---------- computation ----------
function analyzeSession(s){
 const per=curriculum(s.grade,0).tasks.length, rs=s.results||[], ev=s.events||[];
 const ph=p=>rs.filter(r=>r.phase===p);
 const rate=p=>{const x=ph(p);return x.length===per?x.filter(r=>r.passed).length/per:null;};
 const prac=ph(1), n=prac.length;
 const a={id:s.id,student:s.studentId,grade:s.grade,done:!!s.done,pre:rate(0),post:rate(2),
  practice:prac.map(r=>({taskId:r.taskId,peak:r.peak||0,skipped:!!r.skipped})),practiceDone:n,
  hints:prac.reduce((x,r)=>x+(r.hints||0),0),attempts:prac.reduce((x,r)=>x+(r.attempts||0),0),
  skipped:rs.filter(r=>r.skipped).length,kwRetries:ev.filter(e=>e.type==='keyword_retry').length,
  avgPeak:n?prac.reduce((x,r)=>x+(r.peak||0),0)/n:null,indep:n?prac.filter(r=>r.independent).length/n:null,
  errors:{}};
 a.tries=n?a.attempts/n:null;
 // Hints the learner asked for (button) vs. support Mochi raised automatically after a wrong answer.
 a.asked=n?ev.filter(e=>e.type==='hint'&&e.phase===1&&e.reason==='requested').length/n:null;
 for(const e of ev){
  if(e.type==='attempt'&&e.assessment==='retry')a.errors[e.code]=(a.errors[e.code]||0)+1;
  if(e.type==='keyword_retry')a.errors.keywords=(a.errors.keywords||0)+1;
 }
 a.profile=a.skipped?'avoidant':!n?'pending':a.asked>=1.5?'reliant':a.tries>=2.5?'trial':a.indep>=0.67?'independent':'steady';
 return a;
}
// Sessions arrive newest first: keep each student's most recent session per grade.
function latestPerStudent(list){const seen=new Set();return list.filter(a=>{const k=a.student+'|'+a.grade;if(seen.has(k))return false;seen.add(k);return true;});}
const avg=xs=>{const v=xs.filter(x=>x!=null);return v.length?v.reduce((a,b)=>a+b,0)/v.length:null;};

// ---------- small chart pieces ----------
const empty=msg=>`<p class="small muted vizempty">${esc(msg)}</p>`;
const legend=items=>`<div class="vlegend">${items.map(([c,l,shape])=>`<span><i class="sw ${shape||''}" style="--c:${c}"></i>${esc(l)}</span>`).join('')}</div>`;
function xAxis(x,ticks,y1,y2,fmt){return ticks.map(t=>`<line x1="${x(t)}" x2="${x(t)}" y1="${y1}" y2="${y2}" stroke="${VIZ.grid}"/><text x="${x(t)}" y="${y2+15}" text-anchor="middle" class="vt">${fmt(t)}</text>`).join('');}
function niceTicks(max){const step=max<=5?1:max<=10?2:max<=25?5:Math.ceil(max/50)*10;const t=[];for(let v=0;v<=max;v+=step)t.push(v);if(t.at(-1)<max)t.push(t.at(-1)+step);return t;}
// Horizontal bar from the baseline with a rounded data end (4px) and a value label at the end.
function hbar(x0,y,w,h,color,tip){const r=Math.min(4,w/2,h/2);return `<path d="M${x0},${y}h${Math.max(0,w-r)}a${r},${r} 0 0 1 ${r},${r}v${h-2*r}a${r},${r} 0 0 1 -${r},${r}h-${Math.max(0,w-r)}z" fill="${color}" ${tip?tipAttr(tip):''}/>`;}

// Pre → post achievement per student (dumbbell). One x-axis: % of tasks achieved.
function dumbbellChart(rows){
 rows=rows.filter(r=>r.pre!=null);
 if(!rows.length)return empty('尚無完成前測的學生。');
 rows.sort((a,b)=>((b.post??b.pre)-b.pre)-((a.post??a.pre)-a.pre)||a.student.localeCompare(b.student));
 const W=560,L=96,R=20,T=10,rowH=26,H=T+rows.length*rowH+26,x=v=>L+v*(W-L-R);
 let g=xAxis(x,[0,.25,.5,.75,1],T,H-24,t=>t*100+'%');
 rows.forEach((r,i)=>{
  const y=T+i*rowH+rowH/2,gain=r.post==null?'後測未完成':`進步 ${r.post-r.pre>=0?'+':''}${Math.round((r.post-r.pre)*100)} 個百分點`;
  g+=`<text x="${L-10}" y="${y+4}" text-anchor="end" class="vl">${esc(r.student)}</text>`;
  g+=`<g ${tipAttr(`${r.student}（G${r.grade}）\n前測 ${pct(r.pre)} → 後測 ${pct(r.post)}\n${gain}`)}><rect x="${L}" y="${y-rowH/2}" width="${W-L-R}" height="${rowH}" fill="transparent"/>`;
  if(r.post!=null)g+=`<line x1="${x(r.pre)}" x2="${x(r.post)}" y1="${y}" y2="${y}" stroke="${VIZ.link}" stroke-width="2"/>`;
  g+=`<circle cx="${x(r.pre)}" cy="${y}" r="5.5" fill="${VIZ.pre}" stroke="#fffefa" stroke-width="2"/>`;
  if(r.post!=null)g+=`<circle cx="${x(r.post)}" cy="${y}" r="5.5" fill="${VIZ.post}" stroke="#fffefa" stroke-width="2"/>`;
  g+='</g>';
 });
 return legend([[VIZ.pre,'前測'],[VIZ.post,'後測']])+`<svg viewBox="0 0 ${W} ${H}" class="vsvg">${g}</svg>`;
}

// For each practice task: how many students needed each top scaffold level (stacked, ordinal ramp).
function scaffoldChart(grade,list){
 const tasks=curriculum(grade,1).tasks, ss=list.filter(a=>a.grade===grade&&a.practiceDone);
 if(!ss.length)return empty(`G${grade} 尚無練習資料。`);
 const counts=tasks.map(t=>{const c=[0,0,0,0,0,0];for(const a of ss){const r=a.practice.find(p=>p.taskId===t.id);if(r)c[r.skipped?5:Math.min(4,r.peak)]++;}return c;});
 const max=Math.max(1,...counts.map(c=>c.reduce((a,b)=>a+b,0))),ticks=niceTicks(max);
 const W=560,L=150,R=20,T=6,rowH=34,bh=18,H=T+tasks.length*rowH+24,x=v=>L+v/ticks.at(-1)*(W-L-R);
 let g=xAxis(x,ticks,T,H-24,t=>t);
 tasks.forEach((t,i)=>{
  const y=T+i*rowH+(rowH-bh)/2;let acc=0;
  g+=`<text x="${L-10}" y="${y+bh/2+4}" text-anchor="end" class="vl">${esc(t.title.length>16?t.title.slice(0,15)+'…':t.title)}</text>`;
  counts[i].forEach((n,k)=>{if(!n)return;const x0=x(acc)+(acc?1:0),x1=x(acc+n)-1;acc+=n;
   const name=k===5?'跳過':LEVEL_NAMES[k],color=k===5?VIZ.skip:VIZ.levels[k];
   g+=`<rect x="${x0}" y="${y}" width="${Math.max(1,x1-x0)}" height="${bh}" rx="2" fill="${color}" ${tipAttr(`${t.title}\n${name}：${n} 人`)}/>`;});
 });
 return `<svg viewBox="0 0 ${W} ${H}" class="vsvg" aria-label="G${grade} 練習任務鷹架分佈">${g}</svg>`;
}

// Single-series horizontal bar chart with direct value labels.
function barList(items,unit){
 items=items.filter(i=>i.value>0);
 if(!items.length)return empty('尚無資料。');
 const max=Math.max(...items.map(i=>i.value)),W=560,L=110,R=40,rowH=26,bh=14,H=items.length*rowH+4,x=v=>v/max*(W-L-R);
 let g='';
 items.forEach((it,i)=>{const y=i*rowH+(rowH-bh)/2+2;
  g+=`<text x="${L-10}" y="${y+bh/2+4}" text-anchor="end" class="vl">${esc(it.label)}</text>`;
  g+=`<rect x="${L}" y="${y-5}" width="${W-L-R+R}" height="${bh+10}" fill="transparent" ${tipAttr(it.tip||`${it.label}：${it.value} ${unit}`)}/>`;
  g+=hbar(L,y,Math.max(2,x(it.value)),bh,it.color||VIZ.bar);
  g+=`<text x="${L+x(it.value)+6}" y="${y+bh/2+4}" class="vl vnum">${it.value}</text>`;});
 return `<svg viewBox="0 0 ${W} ${H}" class="vsvg">${g}</svg>`;
}

// ---------- class section ----------
function classAnalytics(full,grade){
 const all=full.map(analyzeSession).filter(a=>grade==='all'||String(a.grade)===grade);
 const latest=latestPerStudent(all);
 if(!latest.length)return `<section class="panel panelpad"><p class="eyebrow">Class analytics</p><h3 style="margin-top:0">班級學習分析</h3>${empty('還沒有學生資料。')}</section>`;
 const both=latest.filter(a=>a.pre!=null&&a.post!=null);
 const gain=avg(both.map(a=>a.post-a.pre)),prac=latest.filter(a=>a.practiceDone);
 const hintsPerTask=prac.length?prac.reduce((s,a)=>s+a.hints,0)/prac.reduce((s,a)=>s+a.practiceDone,0):null;
 const tiles=[[pct(avg(latest.map(a=>a.pre))),'前測平均達成率'],[pct(avg(latest.map(a=>a.post))),'後測平均達成率'],
  [gain==null?'—':(gain>=0?'+':'')+Math.round(gain*100)+' pp',`平均進步（${both.length} 人完成前後測）`],
  [hintsPerTask==null?'—':hintsPerTask.toFixed(1),'練習時每題平均提示數']];
 const errs={};for(const a of all)for(const [k,v] of Object.entries(a.errors))errs[k]=(errs[k]||0)+v;
 const errItems=Object.entries(errs).map(([k,v])=>({label:k==='keywords'?'未用關鍵字':(CODE_LABEL[k]||k),value:v})).sort((a,b)=>b.value-a.value);
 const prof=PROFILE_ORDER.map(k=>({label:PROFILES[k].label,value:latest.filter(a=>a.profile===k).length,tip:`${PROFILES[k].label}：${latest.filter(a=>a.profile===k).length} 人\n${PROFILES[k].desc}\n${latest.filter(a=>a.profile===k).map(a=>a.student).join('、')}`}));
 const grades=grade==='all'?[7,8,9].filter(g=>latest.some(a=>a.grade===g&&a.practiceDone)):[+grade];
 return `<section class="panel panelpad"><p class="eyebrow">Class analytics · ${grade==='all'?'全部年級':'G'+grade}</p><h3 style="margin-top:0">班級學習分析</h3>
 <p class="small muted">每位學生取最近一次 session。滑鼠移到圖上可看細節；上方年級篩選也會套用到這裡。</p>
 <div class="cards">${tiles.map(([v,l])=>`<div class="card"><b>${v}</b><span class="small muted">${l}</span></div>`).join('')}</div>
 <div class="vizgrid">
  <div class="viz"><h4>前測 → 後測：每位學生的進步</h4><p class="small muted">任務達成率；依進步幅度排序，線越長進步越多。</p>${dumbbellChart(latest)}</div>
  <div class="viz"><h4>練習任務難度：學生需要的最高提示層級</h4><p class="small muted">越深色代表需要越多鷹架；深色多的任務就是班上的難點。</p>${legend([...VIZ.levels.map((c,i)=>[c,LEVEL_NAMES[i]]),[VIZ.skip,'跳過']])}${grades.length?grades.map(g=>(grades.length>1?`<p class="small vsub">G${g}</p>`:'')+scaffoldChart(g,latest)).join(''):empty('尚無練習資料。')}</div>
  <div class="viz"><h4>常見錯誤類型</h4><p class="small muted">所有作答中被判定「再試一次」的原因（次數）。</p>${barList(errItems,'次')}</div>
  <div class="viz"><h4>學習型態分佈</h4><p class="small muted">依練習階段的提示、嘗試與跳過次數自動歸類；滑鼠移上可看說明與名單。</p>${barList(prof,'人')}</div>
 </div></section>`;
}

// ---------- per-student learning path ----------
function studentTimeline(s){
 const atts=(s.events||[]).filter(e=>e.type==='attempt');
 if(!atts.length)return empty('尚無作答紀錄。');
 const state=e=>e.assessment!=='pass'?'retry':e.phase===1&&e.keywords===false?'keywords':'pass';
 const STATE={pass:[VIZ.good,'達成'],keywords:[VIZ.warning,'意思對、未用關鍵字'],retry:[VIZ.critical,'未達成']};
 const W=760,L=92,R=16,T=24,B=30,H=230,n=atts.length,step=(W-L-R)/Math.max(n,1),x=i=>L+step*(i+.5),y=l=>T+(4-l)*((H-T-B)/4);
 const title=e=>curriculum(s.grade,e.phase).tasks[e.task]?.title||'';
 let g='';
 // phase bands
 [0,1,2].forEach(p=>{const idx=atts.map((e,i)=>e.phase===p?i:-1).filter(i=>i>=0);if(!idx.length)return;
  const x0=L+step*idx[0],x1=L+step*(idx.at(-1)+1);
  g+=`<rect x="${x0}" y="${T-18}" width="${x1-x0}" height="${H-B-T+18}" fill="${p===1?'#f3f6ec':'#faf7ef'}"/><text x="${(x0+x1)/2}" y="${T-6}" text-anchor="middle" class="vt">${PHASES[p]}</text>`;});
 for(let l=0;l<=4;l++)g+=`<line x1="${L}" x2="${W-R}" y1="${y(l)}" y2="${y(l)}" stroke="${VIZ.grid}"/><text x="${L-8}" y="${y(l)+4}" text-anchor="end" class="vt">${LEVEL_NAMES[l]}</text>`;
 // task boundaries
 atts.forEach((e,i)=>{if(i&&(e.phase!==atts[i-1].phase||e.task!==atts[i-1].task))g+=`<line x1="${L+step*i}" x2="${L+step*i}" y1="${T}" y2="${H-B}" stroke="#d3dbcd" stroke-dasharray="3 3"/>`;});
 g+=`<polyline points="${atts.map((e,i)=>`${x(i)},${y(e.level||0)}`).join(' ')}" fill="none" stroke="${VIZ.link}" stroke-width="2"/>`;
 atts.forEach((e,i)=>{const st=state(e),[c,label]=STATE[st],cx=x(i),cy=y(e.level||0);
  const tip=`#${i+1} ${PHASES[e.phase]} · ${title(e)}\n「${e.text}」\n${label}${st==='retry'?'：'+(CODE_LABEL[e.code]||e.code):st==='keywords'?'：缺 '+e.missing:''}\n作答時提示層級 ${LEVEL_NAMES[e.level||0]}`;
  const mark=st==='retry'?`<path d="M${cx-5},${cy-5}L${cx+5},${cy+5}M${cx+5},${cy-5}L${cx-5},${cy+5}" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>`
   :st==='keywords'?`<rect x="${cx-5}" y="${cy-5}" width="10" height="10" transform="rotate(45 ${cx} ${cy})" fill="${c}" stroke="#fffefa" stroke-width="2"/>`
   :`<circle cx="${cx}" cy="${cy}" r="5.5" fill="${c}" stroke="#fffefa" stroke-width="2"/>`;
  g+=`<g ${tipAttr(tip)}><rect x="${cx-Math.max(step/2,6)}" y="${cy-12}" width="${Math.max(step,12)}" height="24" fill="transparent"/>${mark}</g>`;});
 g+=`<text x="${(L+W-R)/2}" y="${H-8}" text-anchor="middle" class="vt">作答順序 →（共 ${n} 次）</text>`;
 return legend([[VIZ.good,'達成','dot'],[VIZ.warning,'意思對、未用關鍵字（練習需重試）','diamond'],[VIZ.critical,'未達成','cross']])+`<svg viewBox="0 0 ${W} ${H}" class="vsvg" aria-label="學習歷程">${g}</svg>`;
}
function studentInsight(s,full){
 const a=analyzeSession(s),peers=latestPerStudent(full.map(analyzeSession).filter(x=>x.grade===s.grade)),p=PROFILES[a.profile];
 const cmp=(v,c)=>v==null?'—':`${pct(v)} <span class="small muted">（班級 ${pct(c)}）</span>`;
 return `<div class="cards"><div class="card"><b>${cmp(a.pre,avg(peers.map(x=>x.pre)))}</b><span class="small muted">前測達成率</span></div><div class="card"><b>${cmp(a.post,avg(peers.map(x=>x.post)))}</b><span class="small muted">後測達成率</span></div><div class="card"><b>${a.tries==null?'—':a.tries.toFixed(1)}</b><span class="small muted">練習每題平均嘗試（班級 ${avg(peers.map(x=>x.tries))?.toFixed(1)??'—'}）</span></div><div class="card"><b>${p.label}</b><span class="small muted">${p.desc}</span></div></div>
 <h3>學習歷程</h3><p class="small muted">每個點是一次作答；高度是作答當下的提示層級。往上走代表需要更多幫助，往下走代表提示逐漸撤除、越來越獨立。</p>${studentTimeline(s)}`;
}

// ---------- tooltip (hover + keyboard focus) ----------
(()=>{
 const tip=document.createElement('div');tip.className='viztip';tip.hidden=true;document.body.appendChild(tip);
 const show=(t,cx,cy)=>{const host=t.closest('dialog')||document.body;if(tip.parentNode!==host)host.appendChild(tip);tip.textContent=t.dataset.tip;tip.hidden=false;
  const w=tip.offsetWidth,h=tip.offsetHeight;tip.style.left=Math.min(innerWidth-w-8,cx+14)+'px';tip.style.top=(cy+h+18>innerHeight?cy-h-12:cy+14)+'px';};
 document.addEventListener('mousemove',e=>{const t=e.target.closest?.('[data-tip]');if(t)show(t,e.clientX,e.clientY);else tip.hidden=true;});
 document.addEventListener('focusin',e=>{const t=e.target.closest?.('[data-tip]');if(t){const r=t.getBoundingClientRect();show(t,r.right,r.top);}else tip.hidden=true;});
 document.addEventListener('scroll',()=>{tip.hidden=true;},true);
 window.hideVizTip=()=>{tip.hidden=true;};
})();
