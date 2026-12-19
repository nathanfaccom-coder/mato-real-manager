export function createMatchClient({auth,endpoint,fetchImpl=fetch}) {
 async function request(route,payload) {
  const identity=auth.currentUser;
  if(!identity)throw Error('Entre na sua conta para acompanhar partidas.');
  const token=await identity.getIdToken(route==='staff-contract-decision'||route==='admin-product-delete'||route==='fixture-review'||route==='fixture-approve'||route==='match-correction-review'||route==='match-correct');
  if(auth.currentUser!==identity)throw Error('A sessão mudou. Entre novamente.');
  const response=await fetchImpl(`${endpoint}/${route}`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(payload),credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)});
  if(response.status===401)throw Error((route.startsWith('fixture-')||route==='match-correction-review'||route==='match-correct')?'Confirme novamente sua senha de ADM para continuar.':'Sessão expirada. Entre novamente.');
  if(route==='staff-hiring-request'&&response.status===409)throw Object.assign(Error('Contratação indisponível. Confira os termos e o vínculo.'),{code:'STAFF_HIRING_REJECTED'});
  if(route==='staff-hiring-decision'&&response.status===409)throw Object.assign(Error('Proposta de contratação indisponível. Atualize a caixa de entrada.'),{code:'STAFF_HIRING_DECISION_REJECTED'});
  if(route==='staff-hiring-counter'&&response.status===409)throw Object.assign(Error('Não foi possível enviar a contraproposta. Atualize a caixa de entrada e confira os termos e o vínculo.'),{code:'STAFF_HIRING_COUNTER_REJECTED'});
  if(route==='staff-hiring-counter-decision'&&response.status===409)throw Object.assign(Error('Não foi possível decidir a contraproposta. Atualize a caixa de entrada antes de tentar novamente.'),{code:'STAFF_HIRING_COUNTER_DECISION_REJECTED'});
  if(route==='staff-contract-request'&&response.status===409)throw Object.assign(Error('Pedido recusado. Confira seu vínculo e o salário antes de tentar novamente.'),{code:'STAFF_CONTRACT_REQUEST_REJECTED'});
  if(route==='staff-contract-decision'&&response.status===409)throw Object.assign(Error('A proposta mudou ou não possui recibo válido. Consulte novamente.'),{code:'STAFF_CONTRACT_DECISION_REJECTED'});
  if(route==='staff-buyout'&&response.status===409)throw Object.assign(Error('As condições mudaram. Confira a rescisão novamente.'),{code:'STAFF_BUYOUT_REVIEW_REQUIRED'});
  if(route==='staff-dismiss'&&response.status===409)throw Object.assign(Error('As condições mudaram. Confira a rescisão novamente.'),{code:'STAFF_DISMISS_REVIEW_REQUIRED'});
  if(route==='surgery-execute'&&response.status===409)throw Object.assign(Error('As condições mudaram. Confira a cirurgia novamente.'),{code:'SURGERY_REVIEW_REQUIRED'});
  if(!response.ok)throw Error('Não foi possível consultar ou atualizar a partida. Confira a conexão e sua autorização.');
  const result=await response.json();
  if(auth.currentUser!==identity)throw Error('A sessão mudou. Entre novamente.');
  return result;
 }
 return {
  requestStaffHiring:({requestId,staffId,salary,contract,clause})=>request('staff-hiring-request',{requestId,staffId,salary,contract,clause}),
  decideStaffHiring:({requestId,offerId,accept})=>request('staff-hiring-decision',{requestId,offerId,accept}),
  counterStaffHiring:({requestId,offerId,expectedRevision,salary,contract,clause})=>request('staff-hiring-counter',{requestId,offerId,expectedRevision,salary,contract,clause}),
  decideStaffHiringCounter:({requestId,offerId,expectedRevision,accept})=>request('staff-hiring-counter-decision',{requestId,offerId,expectedRevision,accept}),
  requestStaffContract:({requestId,kind,requestedSalary})=>request('staff-contract-request',{requestId,kind,requestedSalary}),
  decideStaffContract:({requestId,offerId,accept})=>request('staff-contract-decision',{requestId,offerId,accept}),
  reviewStaffBuyout:()=>request('staff-buyout-review',{}),
  buyoutStaff:({requestId,quote})=>request('staff-buyout',{requestId,quote}),
  reviewStaffDismissal:staffId=>request('staff-dismiss-review',{staffId}),
  dismissStaff:({requestId,staffId,quote})=>request('staff-dismiss',{requestId,staffId,quote}),
  deleteProduct:({requestId,productId,admin=false})=>request(admin?'admin-product-delete':'product-delete',{requestId,productId}),
  manufacture:({requestId,productId,name,desc,img,cat,power,price,quantity})=>request('manufacture',{requestId,productId,name,desc,img,cat,power,price,quantity}),
  purchase:({requestId,productId,sellerId,giftPlayerId,expectedPrice})=>request('purchase',{requestId,productId,sellerId,giftPlayerId,expectedPrice}),
  trainCoach:({requestId,type,playerIds})=>request('coach-training',{requestId,type,playerIds}),
  consumeStaffItem:({requestId,itemId})=>request('staff-consume',{requestId,itemId}),
  consumeItem:({requestId,itemId})=>request('consume-item',{requestId,itemId}),
  equipItem:({requestId,itemId})=>request('equip-item',{requestId,itemId}),
  trainSolo:({requestId,type})=>request('solo-training',{requestId,type}),
  reviewSurgery:playerId=>request('surgery-review',{playerId}),
  operate:({requestId,playerId,procedureId,quote})=>request('surgery-execute',{requestId,playerId,procedureId,quote}),
  evaluatePlayer:({requestId,playerId})=>request('medical-evaluate',{requestId,playerId}),
  doctorStudy:({requestId})=>request('doctor-study',{requestId}),
  staffPerks:()=>request('staff-perks',{}),
  chooseStaffPerk:({revision,perkId})=>request('staff-perk-choose',{revision,perkId}),
  assistantPerks:()=>request('assistant-perks',{}),
  chooseAssistantPerk:({revision,perkId})=>request('assistant-perk-choose',{revision,perkId}),
  study:({requestId})=>request('staff-study',{requestId}),
  recover:({requestId,playerIds})=>request('staff-recovery',{requestId,playerIds}),
  standings:({competitionId,seasonId})=>request('competition-standings',{competitionId,seasonId}),
  reviewCorrection:matchId=>request('match-correction-review',{matchId}),
  correct:({matchId,expectedRevision,reason,score,ownGoals,players})=>request('match-correct',{matchId,expectedRevision,reason,score,ownGoals,players:Object.fromEntries(Object.entries(players).map(([id,{goals,assists,tackles,saves,yellows,reds,rating}])=>[id,{goals,assists,tackles,saves,yellows,reds,rating}]))}),
  reviewFixture:fixtureId=>request('fixture-review',{fixtureId}),
  approveFixture:({fixtureId,homeId,awayId,competitionId,seasonId,approved,expectedRevision,reason})=>request('fixture-approve',{fixtureId,homeId,awayId,competitionId,seasonId,approved,expectedRevision,reason}),
  list:()=>request('match-list',{}),
  read:matchId=>request('match-view',{matchId}),
  start:({requestId,fixtureId,homeId,awayId})=>request('start',fixtureId?{requestId,fixtureId}:{requestId,homeId,awayId}),
  command:({matchId,requestId,kind,formation,posture,changes,playerId,penaltyAt})=>request('command',{matchId,requestId,kind,...(kind==='tactics'?{formation,posture}:kind==='substitutions'?{changes:changes.map(({outId,inId})=>({outId,inId}))}:{playerId,penaltyAt})}),
 };
}
