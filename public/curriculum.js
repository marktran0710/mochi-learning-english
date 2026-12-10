// Curriculum authored for the prototype; edit here to change lessons.
const banks = {
  7: [
    {name:'Sunny Café', food:'sandwich', drink:'orange juice', extra:'salad', price:5},
    {name:'Mochi Bistro', food:'burger', drink:'lemonade', extra:'fries', price:7},
    {name:'Maple Café', food:'pizza', drink:'apple juice', extra:'soup', price:8}
  ],
  8: [
    {name:'Sunny Café', food:'sandwich', drink:'tea', extra:'salad', price:6, ingredient:'onions'},
    {name:'Mochi Bistro', food:'burger', drink:'lemonade', extra:'fries', price:7, ingredient:'onions'},
    {name:'Maple Café', food:'taco', drink:'apple juice', extra:'soup', price:8, ingredient:'cheese'}
  ],
  9: [
    {name:'Sunny Café', food:'sandwich', drink:'tea', extra:'salad', price:6, ingredient:'onions'},
    {name:'Mochi Bistro', food:'burger', drink:'lemonade', extra:'pasta', price:7, ingredient:'onions'},
    {name:'Maple Café', food:'pizza', drink:'apple juice', extra:'soup', price:8, ingredient:'cheese'}
  ]
};
const cap = s => s[0].toUpperCase()+s.slice(1);
const article = s => /^[aeiou]/.test(s)?'an':'a';
function curriculum(grade,phase){
 const m=banks[grade][phase]; const f=m.food,d=m.drink,e=m.extra,i=m.ingredient; const a=article(f), b=['pasta','soup','fries'].includes(e)?'some':article(e); 
 // target: keyword groups the learner is encouraged to use (each group = accepted alternatives). Meaning decides pass/retry; target only adds feedback.
 const task=(id,title,goal,prompt,keywords,starter,frame,model,requirements,concept,target)=>({id,title,goal,prompt,keywords,starter,frame,model,requirements,concept,target});
 const order=task('order','Order a meal',`用英文禮貌地點一份 ${f}。`,'Hi! Welcome! What would you like to eat?',`${f} · please`,'I would like…',`I would like ${a} ___, please.`,`I would like ${a} ${f}, please.`,{kind:'order',item:f},'Which meal on the menu do you want?',[[f],['please']]);
 let tasks;
 if(grade===7) tasks=[order,
 task('drink','Choose a drink',`點一杯 ${d}。`,'Great! What would you like to drink?',`${d} · please`,'Can I have…','Can I have ___, please?',`Can I have ${d}, please?`,{kind:'order',item:d},'Which drink would you choose?',[[d],['please']]),
 task('confirm','Confirm the order','確認餐點與飲料都正確。',`So, ${a} ${f} and ${d}. Is that right?`,'yes · right','Yes, that…','Yes, that is ___.','Yes, that is right.',{kind:'confirm'},'Is the order the same as your choice?',[['yes'],['right','correct']])];
 if(grade===8) tasks=[
 task('quantity','Order two meals',`點兩份 ${f}。`,'Hello! What would you like to order?',`two · ${f}`,'I would like…',`I would like ___ ${f==='sandwich'?'sandwiches':f+'s'}, please.`,`I would like two ${f==='sandwich'?'sandwiches':f+'s'}, please.`,{kind:'quantity',item:f},'How many meals do you need?',[['two','2'],[f]]),
 task('price','Ask the price',`詢問 ${f} 的價格。`,'Anything you would like to know about the meal?','how much · price','How much…',`How much is the ___?`,`How much is the ${f}?`,{kind:'price',item:f},'What question asks about money?',[['how much','price']]),
 task('request','Make a special request',`要求不要加 ${i}。`,`The meal comes with ${i}. Any special requests?`,`without · no · ${i}`,'Could I have it…','Could I have it without ___?',`Could I have it without ${i}?`,{kind:'without',item:i},'Which ingredient do you want to leave out?',[['without','no'],[i]]),
 task('confirm','Confirm the order','確認兩份餐點與特殊需求。',`Two ${f==='sandwich'?'sandwiches':f+'s'} without ${i}, please confirm.`,'yes · correct','Yes, that…','Yes, that is ___.','Yes, that is correct.',{kind:'confirm'},'Does this match your request?',[['yes'],['correct','right']])];
 if(grade===9) tasks=[order,
 task('alternative','Handle sold-out food',`原本的 ${f} 售完，改點 ${e}。`,`I'm sorry, the ${f} is sold out. Would you like something else?`,`${e} · instead`,'Could I have…',`Could I have ${b} ___ instead?`,`Could I have ${b} ${e} instead?`,{kind:'alternative',item:e},'Which available dish can replace the sold-out meal?',[[e],['instead']]),
 task('request','Clarify a special request',`確認替代餐點不要加 ${i}。`,`The ${e} comes with ${i}. How would you like it?`,`without · ${i}`,'Could you make it…','Could you make it without ___?',`Could you make it without ${i}?`,{kind:'without',item:i},'What should the kitchen remove?',[['without'],[i]]),
 task('confirm','Confirm and close','確認新餐點，並禮貌結束對話。',`That's ${b} ${e} without ${i}. Is everything correct?`,'yes · thank you','Yes, that…','Yes, that is right. ___ you!','Yes, that is right. Thank you!',{kind:'close'},'How can you confirm and thank the waiter?',[['yes'],['thank you','thanks']])];
 return {menu:m,tasks};
}
if(typeof module!=='undefined')module.exports={curriculum};
