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
// A contrastive clause starts a new scope: "No burger, but lemonade" still requests lemonade.
function negatedAt(words,i){
 let start=Math.max(0,i-4);
 for(let k=start;k<i;k++)if(['but','however','actually'].includes(words[k]))start=k+1;
 return words.slice(start,i).some(w=>NEGATORS.has(w));
}
function itemOptions(requirements={}){
 const raw=Array.isArray(requirements.items)?requirements.items:requirements.item?[requirements.item]:[];
 return raw.map(x=>typeof x==='string'?{name:x}:x).filter(x=>x&&typeof x.name==='string');
}
function matchAllowedItem(text,requirements={}){
 const words=normalize(text).split(' ');
 const matches=itemOptions(requirements).map(item=>({...item,index:findPhrase(words,item.name)})).filter(x=>x.index>=0);
 return {matches,selected:matches.find(x=>!negatedAt(words,x.index))||null,words};
}
function wrongCategoryChoice(text,requirements={}){
 if(requirements.kind!=='order'||!requirements.slot||!requirements.otherItems)return null;
 if(matchAllowedItem(text,requirements).selected)return null;
 const {matches,words}=matchAllowedItem(text,{items:requirements.otherItems});
 return matches.find(x=>x.category&&x.category!==requirements.slot&&!negatedAt(words,x.index))||null;
}
function isDrinkDecline(text){
 const s=normalize(text);
 return /^(no|no thanks|no thank you|nope|nah)( please)?$/.test(s)||/^i (do not|don't|dont) want (a )?drink$/.test(s);
}
function correctionChoice(text,requirements={}){
 const {matches,words}=matchAllowedItem(text,requirements);
 const positive=matches.filter(x=>!negatedAt(words,x.index));
 const to=words.lastIndexOf('to');
 const afterTo=positive.filter(x=>x.index>to);
 if(to>=0&&afterTo.length)return afterTo[0];
 const instead=words.indexOf('instead');
 const beforeInstead=positive.filter(x=>x.index<instead);
 if(instead>=0&&beforeInstead.length)return beforeInstead.at(-1);
 return positive.at(-1)||matches.find(x=>x.category==='ingredient')||null;
}
function disagreesWithOrder(text){
 const s=normalize(text);
 return (/^(no|nope|nah)\b/.test(s)&&!/^no problem\b/.test(s))||/\b(not(?: quite)? (?:right|correct)|isn't (?:right|correct)|is not (?:right|correct)|not the (?:right|correct)|not what i (?:ordered|asked for)|wrong|incorrect|change|replace|switch|instead|mistake)\b/.test(s);
}
const UNSURE=/^(i (do not|don't|dont) know|idk|no idea|help|not sure|i am not sure|i'm not sure|dunno|i don't understand|what|\?)$/;
const AFFIRM=/\b(yes|yeah|yep|yup|ya|sure|correct|right|exactly|perfect|ok|okay|alright|absolutely|definitely|of course|sounds good|that's it|that is it|that's all|good|great|fine)\b/;
const DENY=/^(no|nope|nah)\b(?! problem)|\b(not(?: quite)? (right|correct|good|ok|okay|it)|not the (right|correct)|not what i (ordered|asked for)|isn't (right|correct)|is not (right|correct)|wrong|incorrect|change|replace|switch|instead|mistake)\b/;
const THANKS=/\b(thank|thanks|thankyou|thx|appreciate)\b/;
const PRICE=/\b(how much|how many dollars|what(?:'s| is) (?:the )?(?:[a-z]+ ){0,3}(?:price|cost)|what does (?:the |a |an )?(?:[a-z]+ ){0,3}cost|(?:can|could) you tell me (?:the )?(?:price|cost)(?: of)?|do you know (?:the )?(?:price|cost) of)\b/;
const EXCLUDE=/\b(without|no|hold|leave|remove|skip|don't|dont|do not|not|allergic|minus|take out|take off|except)\b/;
const NUMBERS=/\b(one|three|four|five|six|1|3|4|5|6)\b/;
function assessLocal(text,task){
 const s=normalize(text), r=task.requirements, words=s?s.split(' '):[];
 if(!/[a-z]/.test(s) || UNSURE.test(s))return {result:'retry',code:'unsure'};
 const itemMatch=matchAllowedItem(text,r), hasItem=itemMatch.matches.length>0;
 let selected=itemMatch.selected;
 switch(r.kind){
 case 'order':
 case 'alternative':
 case 'update':
  if(!hasItem)return {result:'retry',code:'item'};
  selected=selected||itemMatch.matches.find(x=>x.category==='ingredient')||null;
  if(!selected)return {result:'retry',code:'meaning'};
  break;
 case 'quantity':
  if(!hasItem)return {result:'retry',code:'item'};
  if(!selected)return {result:'retry',code:'meaning'};
  if(!/\b(two|2|couple|pair)\b/.test(s)||NUMBERS.test(s))return {result:'retry',code:'quantity'};
  break;
 case 'price':
  if(!PRICE.test(s))return {result:'retry',code:'price'};
  const mentioned=matchAllowedItem(text,{items:r.otherItems||r.items}).matches.find(x=>!negatedAt(words,x.index));
  if(mentioned&&(r.item?mentioned.name!==r.item:!itemOptions(r).some(x=>x.name===mentioned.name)))return {result:'retry',code:'item'};
  break;
 case 'without':
  if(!hasItem)return {result:'retry',code:'item'};
  if(!EXCLUDE.test(s))return {result:'retry',code:'without'};
  break;
 case 'confirm':
  if(DENY.test(s)||!AFFIRM.test(s))return {result:'retry',code:'confirm'};
  break;
 case 'close':
  if(DENY.test(s)||!AFFIRM.test(s))return {result:'retry',code:'confirm'};
  if(!THANKS.test(s))return {result:'retry',code:'thanks'};
  break;
 }
 return {result:'pass',code:'ok',matchedItem:selected?.name||null,matchedCategory:selected?.category||null};
}
// Returns the target keyword groups the learner did not use, e.g. ['please'] or ['without / no'].
function targetCheck(text,task){
 const words=normalize(text).split(' ');
 return (task.target||[]).filter(group=>!group.some(k=>findPhrase(words,k)>=0)).map(group=>group.join(' / '));
}

function extraMenuItems(text, grade, phase) {
  const menu = curriculum(grade, phase).menu;
  const words = normalize(text).split(' ');
  const items = menu.items || [
    { name: menu.food, category: 'meal' },
    { name: menu.extra, category: 'side' },
    { name: menu.drink, category: 'drink' }
  ];
  return items
    .filter(item => item.category !== 'drink')
    .map(item => item.name)
    .map(name => ({ name, index: name ? findPhrase(words, name) : -1 }))
    .filter(item => item.index >= 0 && !negatedAt(words, item.index))
    .map(item => item.name);
}

function pluralMealName(name){
 const forms={sandwich:'sandwiches',burger:'burgers',pizza:'pizzas',taco:'tacos','chicken wrap':'chicken wraps','chicken nuggets':'chicken nuggets','grilled chicken':'portions of grilled chicken',pasta:'portions of pasta'};
 return forms[name]||(/s$/.test(name)?name:name+'s');
}

const feedback={unsure:'That’s okay. Let’s work on one small step.',item:'Check the menu and focus on the requested item.',meaning:'Check whether your sentence expresses the intended choice.',phrase:'Try expressing what you want as a request.',polite:'Try making your request more polite.',quantity:'Focus on the number of meals.',price:'Try asking a question about the price.',without:'Make it clear which ingredient you do not want.',confirm:'Focus on confirming whether the order is right.',thanks:'Add a polite closing.',grammar:'Check the sentence structure and try again.',ok:'Nice work! You completed this step.'};
function taskFeedback(code,task,text=''){
 const r=task.requirements||{};
 if(code==='item'&&r.kind==='order'){
  if(r.slot==='drink'&&isDrinkDecline(text)){
   const choices=itemOptions(r).map(x=>x.name[0].toUpperCase()+x.name.slice(1)).join(' or ');
   return `“No, thanks” politely declines a drink. This practice asks you to order one. Choose: ${choices}.`;
  }
  const mismatch=wrongCategoryChoice(text,r);
  if(mismatch){
   const label={meal:'meal',drink:'drink',side:'side dish'}[mismatch.category]||'menu item';
   const expected=r.slot==='drink'?'drink':'meal';
   const choices=itemOptions(r).map(x=>x.name[0].toUpperCase()+x.name.slice(1)).join(' or ');
   const next=r.nextStep?` ${r.nextStep}`:'';
   return `The menu lists “${mismatch.name[0].toUpperCase()+mismatch.name.slice(1)}” as a ${label}. This step asks for a ${expected}. Choose: ${choices}.${next}`;
  }
  return r.slot==='drink'?'Choose one drink shown on the menu.':'Choose one meal shown on the menu.';
 }
 if(code==='item'&&r.kind==='alternative')return 'Choose a different available item from the menu.';
 if(code==='item'&&r.kind==='update')return 'Choose the item or ingredient you want to change.';
 if(code==='quantity')return `Order ${r.quantity||2} of one meal shown on the menu.`;
 if(code==='price')return `Ask how much${r.item?` the ${r.item}`:' it'} costs.`;
 if(code==='without')return `Say which ingredient you want to leave out.`;
 if(code==='confirm')return 'Tell me whether the order I repeated is right. If not, tell me what to change.';
 return feedback[code]||feedback.grammar;
}
function partialFeedback(missing){return `Your meaning is clear — nice! Now try again using the target words: ${missing.join(', ')}.`;}
const levels=['Independent','Keywords','Sentence starter','Fill-in frame','Worked example'];
function createSession(grade,studentId){return {version:3,id:globalThis.crypto?.randomUUID?.()||String(Date.now())+Math.random().toString(36).slice(2),grade,studentId,alias:studentId,phase:0,index:0,level:0,peak:0,attempts:0,hints:0,retries:0,streak:0,order:{},events:[],results:[],messages:[],done:false,between:false,started:new Date().toISOString()};}
function supportText(task,level){return [task.concept,task.keywords,task.starter,task.frame,task.model][level];}
function makeEvent(s,type,fields={}){s.events.push({time:new Date().toISOString(),phase:s.phase,task:s.index,type,...fields});}
function saveOrderChoice(s,task,text,assessment){
 const r=task.requirements||{},match=matchAllowedItem(text,r).selected;
 if(!match)return null;
 const menu=curriculum(s.grade,s.phase).menu;
 const known=menu.items?.find(x=>x.name===match.name);
 const category=match.category||known?.category;
 s.order ||= {};
 if(r.slot==='meal')s.order.meal=match.name;
 if(r.slot==='drink'){s.order.drink=match.name;s.order.drinkStatus='selected';}
 if(r.slot==='replacement')s.order.replacement=match.name;
 if(r.quantity)s.order.quantity=r.quantity;
 if(r.kind==='without'&&r.item)s.order.without=r.item;
 return {name:match.name,category};
}
function applyOrderCorrection(s,match){
 const menu=curriculum(s.grade,s.phase).menu;
 const known=menu.items?.find(x=>x.name===match.name);
 const category=match.category||known?.category||(match.name===menu.ingredient?'ingredient':null);
 s.order ||= {};
 if(category==='drink')s.order.drink=match.name;
 else if(category==='ingredient')s.order.without=match.name;
 else if(s.grade===9)s.order.replacement=match.name;
 else s.order.meal=match.name;
}
function hint(s,task,reason='requested'){
 if(s.phase!==1||s.between||s.done||s.level>=4)return null;
 // Full worked example is only after an actual attempt and at least two failed attempts.
 if(s.level===3 && (s.attempts===0||s.retries<2))return {blocked:true,text:'Try the fill-in frame first. Mochi will help you again if needed.'};
 const before=s.level; s.level++; s.peak=Math.max(s.peak,s.level);s.hints++;
 makeEvent(s,'hint',{reason,from:before,to:s.level});return {level:s.level,text:supportText(task,s.level)};
}
function record(s,task,text,assessment,source,mode){
 if(s.done||s.between)return null;
 s.order ||= {};
 if(task.id==='drink'&&isDrinkDecline(text)){s.order.drink=null;s.order.drinkStatus='declined';}
 if(task.id==='confirm'&&s.phase===1&&disagreesWithOrder(text)){
  s.order.awaitingCorrection=true;
  s.attempts++;s.retries++;
  makeEvent(s,'order_correction',{taskId:task.id,text,assessment:'retry',code:'confirm',level:s.level,source,mode});
  return {finished:false,reprompt:true,dialogue:true,feedback:'Okay. Tell me what you would like to change.'};
 }
 if(task.id==='repair'){
  const selected=correctionChoice(text,task.requirements);
  if(!selected){s.attempts++;s.retries++;makeEvent(s,'order_correction_attempt',{taskId:task.id,text,assessment:'retry',code:'item',level:s.level,source,mode});return {finished:false,dialogue:true,feedback:'Choose the item or ingredient you want to change.'};}
  s.attempts++;
  applyOrderCorrection(s,selected);
  s.order.awaitingCorrection=false;
  makeEvent(s,'order_update',{taskId:task.id,text,selected:selected.name,source,mode});
  return {finished:false,reprompt:true,dialogue:true,feedback:selected.category==='ingredient'?`Okay, I’ll leave out ${selected.name}. Let’s check the order again.`:`Okay, I changed the order to ${selected.name}. Let’s check it again.`};
 }
 s.attempts++; const before=s.level;
 const passed=assessment.result==='pass', missing=passed?targetCheck(text,task):[];
 const selected=passed?saveOrderChoice(s,task,text,assessment):null;
 makeEvent(s,'attempt',{taskId:task.id,text,selected:selected?.name||'',source,assessment:assessment.result,code:assessment.code,level:before,mode,keywords:passed?!missing.length:null,missing:missing.join('; ')});
 // Pre/post-test: record only, no correctness feedback and no retry.
 if(s.phase!==1)return {finished:true,passed,keywords:passed?!missing.length:null,missing,feedback:'Response recorded.'};
 // Practice: the task is complete only when the meaning is right AND the target keywords are used.
 if (passed && !missing.length) {
  let successFeedback = feedback.ok;

  if (task.id === 'drink') {
    const extra = extraMenuItems(text, s.grade, s.phase);
    successFeedback = `Good choice: ${selected?.name||task.requirements.items?.[0]||'that drink'}.`;

    if (extra.length) {
      successFeedback += ` You also mentioned ${extra.join(' and ')}; this question asks about the drink.`;
    }

    if (/\ba fries\b/i.test(text)) {
      successFeedback += ' Grammar tip: say "some fries," not "a fries."';
    }
  } else if(task.requirements.kind==='quantity'&&selected)successFeedback=`Good job. You ordered ${task.requirements.quantity||2} ${pluralMealName(selected.name)}.`;
  else if(['order','alternative'].includes(task.id)&&selected)successFeedback=`Nice choice: ${selected.name}.`;
  else if(task.id==='confirm')successFeedback=task.requirements.kind==='close'?'Order confirmed. Thank you for closing politely.':'Order confirmed.';

  return {
    finished: true,
    passed: true,
    keywords: true,
    missing,
    feedback: successFeedback
  };
}
 s.retries++;
 if(passed){makeEvent(s,'keyword_retry',{taskId:task.id,missing:missing.join('; ')});const h=s.retries>=2?hint(s,task,'target-language'):null;return {finished:false,keywordsMissing:true,missing,feedback:partialFeedback(missing),hint:h};}
 // Initial uncertainty or failed attempt triggers a concept check before lexical hints.
 if(s.retries===1 && s.level===0){makeEvent(s,'concept_check');const concept=wrongCategoryChoice(text,task.requirements)||isDrinkDecline(text)?null:task.concept;return {finished:false,feedback:taskFeedback(assessment.code,task,text),concept};}
 // Subsequent failed attempts raise support; high support never escalates without bound.
 const h=hint(s,task,'adaptive'); return {finished:false,feedback:taskFeedback(assessment.code,task,text),hint:h};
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
function nextPhase(s){if(!s.between||s.done)return;s.phase++;s.index=0;s.between=false;s.streak=0;s.order={};makeEvent(s,'phase_start');}
function stats(s,phase){const rs=s.results.filter(x=>phase==null||x.phase===phase);return {total:rs.length,passed:rs.filter(x=>x.passed).length,independent:rs.filter(x=>x.independent).length,keywords:rs.filter(x=>x.passed&&x.keywords!==false).length,hints:rs.reduce((a,x)=>a+x.hints,0),attempts:rs.reduce((a,x)=>a+x.attempts,0)};}
// Ranking rule: no skipped task anywhere and every transfer (phase 2) task passed.
function qualifies(s){
 if(!s.done)return false;
 const per=curriculum(s.grade,0).tasks.length;
 return s.results.length===per*3 && !s.results.some(r=>r.skipped) && s.results.filter(r=>r.phase===2&&r.passed).length===per;
}
if(typeof module!=='undefined'){global.curriculum=require('./curriculum').curriculum;module.exports={assessLocal,targetCheck,createSession,hint,record,finish,nextPhase,stats,qualifies,levels};}
