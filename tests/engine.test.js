const assert=require('node:assert/strict');const {curriculum}=require('../public/curriculum');const E=require('../public/engine');
let count=0;
for(const grade of [7,8,9])for(const phase of [0,1,2])for(const t of curriculum(grade,phase).tasks){assert.equal(E.assessLocal(t.model,t).result,'pass',`${grade}/${phase}/${t.id}: ${t.model}`);assert.equal(E.assessLocal('I do not know',t).result,'retry');count+=2;}
let s=E.createSession(7,'test');let t=curriculum(7,0).tasks[0];assert.equal(E.hint(s,t),null);assert.equal(E.record(s,t,'idk',E.assessLocal('idk',t),'text','local').finished,true);E.finish(s,t,false);for(const t of curriculum(7,0).tasks.slice(1)){E.record(s,t,t.model,E.assessLocal(t.model,t),'text','local');E.finish(s,t,true);}assert.equal(s.between,true);E.nextPhase(s);assert.equal(s.phase,1);t=curriculum(7,1).tasks[0];
for(let i=0;i<3;i++)assert.equal(E.hint(s,t).level,i+1);assert.equal(E.hint(s,t).blocked,true);assert.equal(s.level,3);E.record(s,t,'idk',E.assessLocal('idk',t),'text','local');assert.equal(s.level,3);E.record(s,t,'idk',E.assessLocal('idk',t),'text','local');assert.equal(s.level,4);E.record(s,t,t.model,E.assessLocal(t.model,t),'text','local');E.finish(s,t,true);assert.equal(s.level,0);assert.equal(s.results.at(-1).independent,false);assert.equal(s.results.at(-1).peak,4);assert.ok(s.events.some(e=>e.type==='fade'));assert.equal(E.assessLocal('No burger please',t).result,'retry');
const t9=curriculum(9,1).tasks[1];assert.equal(E.assessLocal('Could I have a burger please?',t9).result,'retry');assert.equal(E.assessLocal('Could I have pasta instead?',t9).result,'pass');
for(const t of curriculum(7,1).tasks.slice(1)){E.record(s,t,t.model,E.assessLocal(t.model,t),'text','local');E.finish(s,t,true);}E.nextPhase(s);assert.equal(E.hint(s,curriculum(7,2).tasks[0]),null);for(const t of curriculum(7,2).tasks){E.record(s,t,t.model,E.assessLocal(t.model,t),'text','local');E.finish(s,t,true);}assert.equal(s.done,true);assert.equal(E.stats(s,2).independent,3);console.log(`PASS: ${count} curriculum checks and state-transition assertions.`);
// Lenient meaning-based assessment + separate keyword feedback.
{
 const pass=(text,t)=>assert.equal(E.assessLocal(text,t).result,'pass',`should pass: ${text}`);
 const fail=(text,t,code)=>{const a=E.assessLocal(text,t);assert.equal(a.result,'retry',`should retry: ${text}`);if(code)assert.equal(a.code,code,text);};
 let n=0;
 for(const grade of [7,8,9])for(const phase of [0,1,2])for(const t of curriculum(grade,phase).tasks){assert.deepEqual(E.targetCheck(t.model,t),[],`model uses all keywords: ${t.model}`);n++;}
 const [order,drink,conf]=curriculum(7,1).tasks; // burger, lemonade
 pass('I want a burger',order);assert.deepEqual(E.targetCheck('I want a burger',order),['please']);
 pass('Burger',order);pass('a burger for me',order);pass('burgr please',order);pass('Give me two burgers',order);
 assert.deepEqual(E.targetCheck('A burger, please',order),[]);
 fail("I don't want the burger",order,'meaning');fail('I would like a pizza',order,'item');fail('idk',order,'unsure');
 pass('lemonaid',drink);pass('Yeah',conf);pass('Sure, sounds good',conf);assert.deepEqual(E.targetCheck('Yeah',conf),['yes','right / correct']);
 fail("No, that's wrong",conf,'confirm');fail('not right',conf,'confirm');
 const [qty,price,req]=curriculum(8,1).tasks; // burger, onions
 pass('Two burgers',qty);pass('2 burger please',qty);fail('three burgers please',qty,'quantity');fail('a burger please',qty,'quantity');
 pass("What's the cost?",price);assert.deepEqual(E.targetCheck("What's the cost?",price),['how much / price / cost']);pass('how much',price);fail('I like burgers',price,'price');
 pass('Hold the onions',req);assert.deepEqual(E.targetCheck('Hold the onions',req),['without / no']);pass('No onions',req);fail('Extra onions please',req,'without');
 const close=curriculum(9,1).tasks[3];
 pass('Perfect, thanks!',close);pass('Yes, thank you',close);fail('Thank you',close,'confirm');fail('Yes',close,'thanks');fail('No, thanks',close,'confirm');
 // keyword flag is stored on the result; still counts as passed.
 const s2=E.createSession(7,'S02');const t0=curriculum(7,0).tasks[0];const out=E.record(s2,t0,'I want a sandwich',E.assessLocal('I want a sandwich',t0),'text','local');
 assert.equal(out.passed,true);assert.equal(out.keywords,false);E.finish(s2,t0,out.passed,false,out.keywords);assert.equal(s2.results[0].keywords,false);assert.equal(s2.results[0].passed,true);
 // practice: right meaning without keywords -> retry (not finished); with keywords -> finished.
 {const sp=E.createSession(7,'S03');sp.phase=1;const tp=curriculum(7,1).tasks[0];
  const r1=E.record(sp,tp,'I want a burger',E.assessLocal('I want a burger',tp),'text','local');
  assert.equal(r1.finished,false);assert.equal(r1.keywordsMissing,true);assert.deepEqual(r1.missing,['please']);assert.equal(sp.retries,1);
  const r2=E.record(sp,tp,'A burger, please',E.assessLocal('A burger, please',tp),'text','local');
  assert.equal(r2.finished,true);assert.equal(r2.passed,true);assert.equal(r2.keywords,true);}
 // ranking qualification
 assert.equal(E.qualifies(s),true);const s3=JSON.parse(JSON.stringify(s));s3.results[0].skipped=true;assert.equal(E.qualifies(s3),false);
 const s4=JSON.parse(JSON.stringify(s));s4.results.find(r=>r.phase===2).passed=false;assert.equal(E.qualifies(s4),false);
 console.log(`PASS: ${n} keyword checks and lenient-assessment cases.`);
}
