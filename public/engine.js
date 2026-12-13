// Deterministic assessment and scaffolding. No answer is revealed in levels 0–3.
// Assessment has two separate parts:
//   1. assessLocal  -> is the communicative meaning right? (pass / retry + one code)
//   2. targetCheck  -> did the learner use the target keywords? (practice: required to finish the task; pre/post-test: recorded only)
function normalize(s){return String(s??'').toLowerCase().replace(/[’‘`]/g,"'").replace(/[^a-z0-9' ]/g,' ').replace(/\s+/g,' ').trim();}
function stem(w){return w.length>=4?w.replace(/(?:es|s)$/,''):w;}
function edits(a,b){
 if(Math.abs(a.length-b.length)>2)return 3;
 let prev=Array.from({length:b.length+1},(_,j)=>j);
 for(let i=1;i<=a.length;i++){const row=[i];for(let j=1;j<=b.length;j++)row[j]=Math.min(prev[j]+1,row[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=row;}
 return prev[b.length];
}
// Word match tolerant to plurals and small typos / speech-recognition slips (burgr, sandwhich, lemonaid).
function wordMatch(w,t){
 if(w===t)return true;
 const a=stem(w),b=stem(t);
 if(a===b)return true;
 if(/^\d+$/.test(t)||b.length<4)return false;
 return edits(a,b)<=(b.length>=7?2:1);
}
// Position of the phrase in the word list, or -1.
function findPhrase(words,phrase){
 const p=normalize(phrase).split(' ');
 for(let i=0;i+p.length<=words.length;i++)if(p.every((t,k)=>wordMatch(words[i+k],t)))return i;
 return -1;
}
const NEGATORS=new Set(['no','not',"don't",'dont','never','without',"doesn't","won't",'hate','nothing']);
// True when a negation word appears in the few words before the item ("I don't want the burger").
function negatedAt(words,i){for(let k=Math.max(0,i-4);k<i;k++)if(NEGATORS.has(words[k]))return true;return false;}
const UNSURE=/^(i (do not|don't|dont) know|idk|no idea|help|not sure|i am not sure|i'm not sure|dunno|i don't understand|what|\?)$/;
const AFFIRM=/\b(yes|yeah|yep|yup|ya|sure|correct|right|exactly|perfect|ok|okay|alright|absolutely|definitely|of course|sounds good|that's it|that is it|that's all|good|great|fine)\b/;
const DENY=/^(no|nope|nah)\b(?! problem)|\b(not (right|correct|good|ok|okay|it)|isn't (right|correct)|is not (right|correct)|wrong|incorrect|change|mistake)\b/;
const THANKS=/\b(thank|thanks|thankyou|thx|appreciate)\b/;
const PRICE=/\b(how much|price|prices|cost|costs|how many dollars|expensive|cheap)\b/;
const EXCLUDE=/\b(without|no|hold|leave|remove|skip|don't|dont|do not|not|allergic|minus|take out|take off|except)\b/;
const NUMBERS=/\b(one|three|four|five|six|1|3|4|5|6)\b/;
function assessLocal(text,task){
 const s=normalize(text), r=task.requirements, words=s?s.split(' '):[];
 if(!/[a-z]/.test(s) || UNSURE.test(s))return {result:'retry',code:'unsure'};
 const at=r.item?findPhrase(words,r.item):-1, hasItem=at>=0;
 switch(r.kind){
 case 'order':
 case 'alternative':
  if(!hasItem)return {result:'retry',code:'item'};
  if(negatedAt(words,at))return {result:'retry',code:'meaning'};
  break;
 case 'quantity':
  if(!hasItem)return {result:'retry',code:'item'};
  if(negatedAt(words,at))return {result:'retry',code:'meaning'};
  if(!/\b(two|2|couple|pair)\b/.test(s)||NUMBERS.test(s))return {result:'retry',code:'quantity'};
  break;
 case 'price':
  if(!PRICE.test(s))return {result:'retry',code:'price'};
  break;
 case 'without':
  if(!hasItem)return {result:'retry',code:'item'};
  if(!EXCLUDE.test(s))return {result:'retry',code:'without'};
  break;
 case 'confirm':
  if(DENY.test(s)||!AFFIRM.test(s))return {result:'retry',code:'confirm'};
  break;
 case 'close':
  if(DENY.test(s)||!(AFFIRM.test(s)||THANKS.test(s)&&!/\bno\b/.test(s)))return {result:'retry',code:'confirm'};
  if(!THANKS.test(s))return {result:'retry',code:'thanks'};
  break;
 }
 return {result:'pass',code:'ok'};
}
// Returns the target keyword groups the learner did not use, e.g. ['please'] or ['without / no'].
function targetCheck(text,task){
 const words=normalize(text).split(' ');
 return (task.target||[]).filter(group=>!group.some(k=>findPhrase(words,k)>=0)).map(group=>group.join(' / '));
}
const feedback={unsure:'That’s okay. Let’s work on one small step.',item:'Check the menu and focus on the requested item.',meaning:'Check whether your sentence expresses the intended choice.',phrase:'Try expressing what you want as a request.',polite:'Try making your request more polite.',quantity:'Focus on the number of meals.',price:'Try asking a question about the price.',without:'Make it clear which ingredient you do not want.',confirm:'Focus on confirming whether the order is right.',thanks:'Add a polite closing.',grammar:'Check the sentence structure and try again.',ok:'Nice work! You completed this step.'};
function partialFeedback(missing){return `Your meaning is clear — nice! Now try again using the target words: ${missing.join(', ')}.`;}
const levels=['Independent','Keywords','Sentence starter','Fill-in frame','Worked example'];
function createSession(grade,studentId){return {version:2,id:globalThis.crypto?.randomUUID?.()||String(Date.now())+Math.random().toString(36).slice(2),grade,studentId,alias:studentId,phase:0,index:0,level:0,peak:0,attempts:0,hints:0,retries:0,streak:0,events:[],results:[],messages:[],done:false,between:false,started:new Date().toISOString()};}
function supportText(task,level){return [task.concept,task.keywords,task.starter,task.frame,task.model][level];}
function makeEvent(s,type,fields={}){s.events.push({time:new Date().toISOString(),phase:s.phase,task:s.index,type,...fields});}
function hint(s,task,reason='requested'){
 if(s.phase!==1||s.between||s.done||s.level>=4)return null;
 // Full worked example is only after an actual attempt and at least two failed attempts.
 if(s.level===3 && (s.attempts===0||s.retries<2))return {blocked:true,text:'Try the fill-in frame first. Mochi will help you again if needed.'};
 const before=s.level; s.level++; s.peak=Math.max(s.peak,s.level);s.hints++;
 makeEvent(s,'hint',{reason,from:before,to:s.level});return {level:s.level,text:supportText(task,s.level)};
}
function record(s,task,text,assessment,source,mode){
 if(s.done||s.between)return null;
 s.attempts++; const before=s.level;
 const passed=assessment.result==='pass', missing=passed?targetCheck(text,task):[];
 makeEvent(s,'attempt',{taskId:task.id,text,source,assessment:assessment.result,code:assessment.code,level:before,mode,keywords:passed?!missing.length:null,missing:missing.join('; ')});
 // Pre/post-test: record only, no correctness feedback and no retry.
 if(s.phase!==1)return {finished:true,passed,keywords:passed?!missing.length:null,missing,feedback:'Response recorded.'};
 // Practice: the task is complete only when the meaning is right AND the target keywords are used.
 if(passed&&!missing.length)return {finished:true,passed:true,keywords:true,missing,feedback:feedback.ok};
 s.retries++;
 if(passed){makeEvent(s,'keyword_retry',{taskId:task.id,missing:missing.join('; ')});return {finished:false,keywordsMissing:true,missing,feedback:partialFeedback(missing)};}
 // Initial uncertainty or failed attempt triggers a concept check before lexical hints.
 if(s.retries===1 && s.level===0){makeEvent(s,'concept_check');return {finished:false,feedback:feedback[assessment.code],concept:task.concept};}
 // Subsequent failed attempts raise support; high support never escalates without bound.
 const h=hint(s,task,'adaptive'); return {finished:false,feedback:feedback[assessment.code]||feedback.grammar,hint:h};
}
function finish(s,task,passed,skipped=false,keywords=null){
 const independent=passed&&s.peak===0&&s.attempts===1;
 s.results.push({phase:s.phase,taskId:task.id,title:task.title,passed,skipped,independent,keywords:passed?keywords!==false:null,attempts:s.attempts,hints:s.hints,peak:s.peak});
 makeEvent(s,'task_complete',{taskId:task.id,passed,skipped,independent,peak:s.peak,keywords:passed?keywords!==false:null});
 if(passed&&s.level>0){makeEvent(s,'fade',{from:s.level,to:Math.max(0,s.level-1)});s.level=Math.max(0,s.level-1);}
 s.streak=independent?s.streak+1:0;
 s.level=0;s.peak=0;s.attempts=0;s.hints=0;s.retries=0;s.index++;
 if(s.index>=curriculum(s.grade,s.phase).tasks.length){if(s.phase===2){s.done=true;s.finished=new Date().toISOString();}else{s.between=true;}}
}
function nextPhase(s){if(!s.between||s.done)return;s.phase++;s.index=0;s.between=false;s.streak=0;makeEvent(s,'phase_start');}
function stats(s,phase){const rs=s.results.filter(x=>phase==null||x.phase===phase);return {total:rs.length,passed:rs.filter(x=>x.passed).length,independent:rs.filter(x=>x.independent).length,keywords:rs.filter(x=>x.passed&&x.keywords!==false).length,hints:rs.reduce((a,x)=>a+x.hints,0),attempts:rs.reduce((a,x)=>a+x.attempts,0)};}
// Ranking rule: no skipped task anywhere and every transfer (phase 2) task passed.
function qualifies(s){
 if(!s.done)return false;
 const per=curriculum(s.grade,0).tasks.length;
 return s.results.length===per*3 && !s.results.some(r=>r.skipped) && s.results.filter(r=>r.phase===2&&r.passed).length===per;
}
if(typeof module!=='undefined'){global.curriculum=require('./curriculum').curriculum;module.exports={assessLocal,targetCheck,createSession,hint,record,finish,nextPhase,stats,qualifies,levels};}
