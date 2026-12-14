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

const menuAdditions = {
  'Sunny Café': [
    { name: 'chicken wrap', category: 'meal', price: 7 },
    { name: 'tomato soup', category: 'side', price: 4 },
    { name: 'water', category: 'drink', price: 1 }
  ],
  'Mochi Bistro': [
    { name: 'chicken nuggets', category: 'meal', price: 6 },
    { name: 'onion rings', category: 'side', price: 4 },
    { name: 'iced tea', category: 'drink', price: 3 }
  ],
  'Maple Café': [
    { name: 'grilled chicken', category: 'meal', price: 10 },
    { name: 'fruit cup', category: 'side', price: 4 },
    { name: 'milk', category: 'drink', price: 2 }
  ]
};

const cap = s => s[0].toUpperCase()+s.slice(1);
const article = s => /^[aeiou]/.test(s)?'an':'a';
function curriculum(grade,phase){
 const m=banks[grade][phase]; const f=m.food,d=m.drink,e=m.extra,i=m.ingredient; const a=article(f), b=['pasta','soup','fries'].includes(e)?'some':article(e); 
 const displayedItems = [
  { name: f, category: 'meal', price: m.price },
  { name: e, category: e==='pasta'?'meal':'side', price: m.price + 1 },
  { name: d, category: 'drink', price: 3 },
  ...menuAdditions[m.name]
 ];
 const mealItems = [...new Set(displayedItems.filter(x=>x.category==='meal').map(x=>x.name))];
 const drinkItems = [...new Set(displayedItems.filter(x=>x.category==='drink').map(x=>x.name))];
 const availableReplacements = displayedItems
  .filter(x=>x.category!=='drink'&&x.name!==f)
  .map(x=>x.name);
 const targetGroups = (items, ...features) => [[...items], ...features];
 // target: keyword groups the learner is encouraged to use (each group = accepted alternatives). Meaning decides pass/retry; target only adds feedback.
 const task=(id,title,goal,prompt,keywords,starter,frame,model,requirements,concept,target)=>({id,title,goal,prompt,keywords,starter,frame,model,requirements,concept,target});
 const order=task('order','Order a meal','從菜單選一份餐點，並用英文禮貌點餐。','Hi! Welcome! What would you like to eat?',`${mealItems.join(' / ')} · please`,'I would like…',`I would like ${a} ___, please.`,`I would like ${a} ${f}, please.`,{kind:'order',items:mealItems,otherItems:displayedItems,slot:'meal',nextStep:grade===7?'You can choose a drink in the next step.':''},'Which meal on the menu do you want?',targetGroups(mealItems,['please']));
 let tasks;
 if(grade===7) tasks=[order,
 task('drink','Choose a drink','從菜單選一杯飲料。','Great! What would you like to drink?',`${drinkItems.join(' / ')} · please`,'Can I have…','Can I have ___, please?',`Can I have ${d}, please?`,{kind:'order',items:drinkItems,otherItems:displayedItems,slot:'drink'},'Which drink would you choose?',targetGroups(drinkItems,['please'])),
 task('confirm','Confirm the order','確認你點的餐點與飲料。','So, your order is ready. Is that right?','yes · right','Yes, that…','Yes, that is ___.','Yes, that is right.',{kind:'confirm'},'Is the order the same as your choice?',[['yes'],['right','correct']])];
 if(grade===8) tasks=[
 task('quantity','Order two meals','從菜單選一份餐點並點兩份。','Hello! What would you like to order?',`two · ${mealItems.join(' / ')}`,'I would like…','I would like two ___, please.',`I would like two ${f==='sandwich'?'sandwiches':f+'s'}, please.`,{kind:'quantity',items:mealItems,quantity:2,slot:'meal'},'How many meals do you need?',targetGroups(['two','2'],mealItems)),
 task('price','Ask the price','詢問你所點餐點的價格。','Anything you would like to know about the meal?','how much · price · cost','How much…','How much does it cost?','How much does the meal cost?',{kind:'price'},'What question asks about money?',[['how much','price','cost']]),
 task('request','Make a special request',`要求不要加 ${i}。`,`The meal comes with ${i}. Any special requests?`,`without · no · ${i}`,'Could I have it…','Could I have it without ___?',`Could I have it without ${i}?`,{kind:'without',item:i},'Which ingredient do you want to leave out?',[['without','no'],[i]]),
 task('confirm','Confirm the order','確認餐點數量與特殊需求。','Please confirm your order.','yes · correct','Yes, that…','Yes, that is ___.','Yes, that is correct.',{kind:'confirm'},'Does this match your request?',[['yes'],['correct','right']])];
 if(grade===9) tasks=[order,
 task('alternative','Handle sold-out food',`原本的 ${f} 售完，從菜單選一項替代餐點。`,`I'm sorry, the ${f} is sold out. Would you like something else?`,`${availableReplacements.join(' / ')} · instead`,'Could I have…',`Could I have ___ instead?`,`Could I have ${b} ${e} instead?`,{kind:'alternative',items:availableReplacements,exclude:[f],slot:'replacement'},'Which available dish can replace the sold-out meal?',targetGroups(availableReplacements,['instead'])),
 task('request','Clarify a special request',`要求替代餐點不要加 ${i}。`,`The ${e} comes with ${i}. How would you like it?`,`without · ${i}`,'Could you make it…','Could you make it without ___?',`Could you make it without ${i}?`,{kind:'without',item:i},'What should the kitchen remove?',[['without'],[i]]),
 task('confirm','Confirm and close','確認替代餐點與特殊要求，並禮貌結束對話。','Please confirm your order.','yes · thank you','Yes, that…','Yes, that is right. ___ you!','Yes, that is right. Thank you!',{kind:'close'},'How can you confirm and thank the waiter?',[['yes'],['thank you','thanks']])];
 return { menu: { ...m, items: displayedItems }, tasks };
}
if(typeof module!=='undefined')module.exports={curriculum};
