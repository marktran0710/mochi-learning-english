// Deterministic assessment and scaffolding. No answer is revealed in levels 0–3.
function normalize(s){return s.toLowerCase().replace(/[’‘]/g,"'").replace(/[^a-z0-9' ]/g,' ').replace(/\s+/g,' ').trim();}
function assessLocal(text,task){
 const s=normalize(text), r=task.requirements;
 if(!s || /^(i (do not|don't|dont) know|idk|no idea|help|not sure|i am not sure|i'm not sure)$/.test(s))return {result:'retry',code:'unsure'};
 const item=r.item?new RegExp('\\b'+r.item.replace(/s$/,'')+'(?:s|es)?\\b').test(s):true;
 const request=/\b(i (would|will) like|i'd like|id like|i (want|need|will have)|i'll have|ill have|(can|could|may) i (have|get|order)|can you (give|bring|make)|could you (give|bring|make)|let me have|i (would|will) have)\b/.test(s);
 const polite=/\b(please|thank|thanks|would|could|may|can)\b|\bi'd\b/.test(s);
 const shortOrder=item && /\bplease\b/.test(s) && s.split(' ').length>=2;
 const negative=/\b(no|not|never|don't|dont|without)\b/.test(s);
 const confirm=/\b(yes|correct|right|exactly|that's it|that is it|sounds good|perfect)\b/.test(s) && !negative;
 const qty=/\b(two|2)\b/.test(s)&&! /\b(three|3|four|4|five|5)\b/.test(s);
 switch(r.kind){
 case 'order': if(!item)return {result:'retry',code:'item'}; if(negative)return {result:'retry',code:'meaning'}; if(!(request||shortOrder))return {result:'retry',code:'phrase'}; if(!polite)return {result:'retry',code:'polite'}; break;
 case 'quantity': if(!item)return {result:'retry',code:'item'}; if(!qty)return {result:'retry',code:'quantity'}; if(negative||!(request||shortOrder))return {result:'retry',code:'phrase'}; if(!polite)return {result:'retry',code:'polite'}; break;
 case 'price': if(!/\b(how much|what (is|s) the price|what's the price|price of|how much does|how much is|how much are)\b/.test(s))return {result:'retry',code:'price'}; if(!item && !/\b(it|this|that|meal|food|one|they|these)\b/.test(s) && !/^(how much|what's the price|what is the price)$/.test(s))return {result:'retry',code:'item'}; break;
 case 'without': if(!item)return {result:'retry',code:'item'}; if(!/\b(without|no|hold|leave out|remove|don't add|do not add|not have)\b/.test(s))return {result:'retry',code:'without'}; if(!(request||polite||/^(no|without|hold)\b/.test(s)))return {result:'retry',code:'polite'}; break;
 case 'alternative': if(!item)return {result:'retry',code:'item'}; if(negative||!(request||shortOrder||/\b(instead|how about|what about)\b/.test(s)))return {result:'retry',code:'phrase'}; if(!polite)return {result:'retry',code:'polite'}; break;
 case 'confirm': if(!confirm)return {result:'retry',code:'confirm'}; break;
 case 'close': if(!confirm)return {result:'retry',code:'confirm'}; if(!/\b(thank you|thanks|thankyou)\b/.test(s))return {result:'retry',code:'thanks'}; break;
 }
 return {result:'pass',code:'ok'};
}
const feedback={unsure:'That’s okay. Let’s work on one small step.',item:'Check the menu and focus on the requested item.',meaning:'Check whether your sentence expresses the intended choice.',phrase:'Try expressing what you want as a request.',polite:'Try making your request more polite.',quantity:'Focus on the number of meals.',price:'Try asking a question about the price.',without:'Make it clear which ingredient you do not want.',confirm:'Focus on confirming whether the order is right.',thanks:'Add a polite closing.',grammar:'Check the sentence structure and try again.',ok:'Nice work! You completed this step.'};
const levels=['Independent','Keywords','Sentence starter','Fill-in frame','Worked example'];
function createSession(grade,alias){return {version:1,id:globalThis.crypto?.randomUUID?.()||String(Date.now()),grade,alias,phase:0,index:0,level:0,peak:0,attempts:0,hints:0,retries:0,streak:0,events:[],results:[],messages:[],done:false,between:false,started:new Date().toISOString()};}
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
 makeEvent(s,'attempt',{taskId:task.id,text,source,assessment:assessment.result,code:assessment.code,level:before,mode});
 if(assessment.result==='pass'||s.phase!==1){return {finished:true,passed:assessment.result==='pass',feedback:s.phase===1?feedback[assessment.code]:'Response recorded.'};}
 s.retries++;
 // Initial uncertainty or failed attempt triggers a concept check before lexical hints.
 if(s.retries===1 && s.level===0){makeEvent(s,'concept_check');return {finished:false,feedback:feedback[assessment.code],concept:task.concept};}
 // Subsequent failed attempts raise support; high support never escalates without bound.
 const h=hint(s,task,'adaptive'); return {finished:false,feedback:feedback[assessment.code]||feedback.grammar,hint:h};
}
function finish(s,task,passed,skipped=false){
 const independent=passed&&s.peak===0&&s.attempts===1;
 s.results.push({phase:s.phase,taskId:task.id,title:task.title,passed,skipped,independent,attempts:s.attempts,hints:s.hints,peak:s.peak});
 makeEvent(s,'task_complete',{taskId:task.id,passed,skipped,independent,peak:s.peak});
 if(passed&&s.level>0){makeEvent(s,'fade',{from:s.level,to:Math.max(0,s.level-1)});s.level=Math.max(0,s.level-1);}
 s.streak=independent?s.streak+1:0;
 s.level=0;s.peak=0;s.attempts=0;s.hints=0;s.retries=0;s.index++;
 if(s.index>=curriculum(s.grade,s.phase).tasks.length){if(s.phase===2){s.done=true;s.finished=new Date().toISOString();}else{s.between=true;}}
}
function nextPhase(s){if(!s.between||s.done)return;s.phase++;s.index=0;s.between=false;s.streak=0;makeEvent(s,'phase_start');}
function stats(s,phase){const rs=s.results.filter(x=>phase==null||x.phase===phase);return {total:rs.length,passed:rs.filter(x=>x.passed).length,independent:rs.filter(x=>x.independent).length,hints:rs.reduce((a,x)=>a+x.hints,0),attempts:rs.reduce((a,x)=>a+x.attempts,0)};}
if(typeof module!=='undefined'){global.curriculum=require('./curriculum').curriculum;module.exports={assessLocal,createSession,hint,record,finish,nextPhase,stats,levels};}
