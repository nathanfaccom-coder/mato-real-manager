import test from 'node:test';
import assert from 'node:assert/strict';
import {memoryDB} from '../helpers/memory-db.mjs';
import {createMatchHandler} from '../../server/match-http.js';

const setup=({enabled=true,gate=true}={})=>{
 const db=memoryDB({
  'serverConfig/matchAutomation':{enabled:gate,schemaVersion:1},
  'authAccounts/teamUid':{active:true,type:'TEAM',entityId:'club',revision:3},
  'accountEntityOwners/teams_club':{uid:'teamUid',type:'TEAM',entityId:'club'},
  'authAccounts/staffUid':{active:true,type:'DOCTOR',entityId:'staff',revision:4},
  'accountEntityOwners/users_staff':{uid:'staffUid',type:'DOCTOR',entityId:'staff'},
  'teams/club':{status:'ACTIVE',balance:20000},
  'users/staff':{status:'ACTIVE',type:'DOCTOR',level:2,teamId:'FREE'},
 });
 const auth={async verifyIdToken(token,checkRevoked){
  assert.equal(checkRevoked,true);
  if(!['teamUid','staffUid','otherUid'].includes(token))throw Error('invalid token');
  return {uid:token};
 }};
 const handler=createMatchHandler({db,auth,enabled});
 const post=(route,uid,body,extraHeaders={})=>handler(new Request('https://example.test/'+route,{
  method:'POST',headers:{...(uid?{authorization:'Bearer '+uid}:{}),'content-type':'application/json',...extraHeaders},
  body:JSON.stringify(body),
 }));
 const original=async()=>{
  const res=await post('staff-hiring-request','teamUid',{requestId:'original',staffId:'staff',salary:3000.01,contract:2,clause:10000});
  assert.equal(res.status,200);
  return (await res.json()).offerId;
 };
 return {db,post,original};
};
const counter=(offerId)=>({requestId:'counter',offerId,expectedRevision:0,salary:4000.02,contract:3,clause:15000});
const decision=(offerId,accept=true)=>({requestId:'decision',offerId,expectedRevision:1,accept});

test('counter routes fail closed when disabled or unauthenticated',async()=>{
 const off=setup({enabled:false});
 const on=setup();
 for(const route of ['staff-hiring-counter','staff-hiring-counter-decision']){
  assert.equal((await off.post(route,'teamUid',{})).status,503);
  assert.equal((await on.post(route,null,{})).status,401);
  assert.equal((await on.post(route,'invalid',{})).status,401);
  assert.equal((await on.post(route,'teamUid',{},{origin:'https://elsewhere.test'})).status,403);
 }
});
test('counter over HTTP rejects missing ownership/stale revision, then settles exactly once',async()=>{
 const {db,post,original}=setup();
 const id=await original();
 assert.equal((await post('staff-hiring-counter','teamUid',counter(id))).status,409);
 const sent=await post('staff-hiring-counter','staffUid',counter(id));
 assert.equal(sent.status,200);
 assert.deepEqual(await sent.json(),{offerId:id,revision:1,duplicate:false});
 assert.equal(db.values.get('teams/club').balance,20000);
 assert.equal(db.values.get('users/staff').teamId,'FREE');
 const refuse=await post('staff-hiring-counter-decision','otherUid',decision(id));
 assert.equal(refuse.status,409);
 assert.deepEqual(await refuse.json(),{error:'Contraproposta indisponível ou dados inválidos.'});
 assert.equal((await post('staff-hiring-counter-decision','teamUid',{...decision(id),expectedRevision:0})).status,409);
 const settled=await Promise.all([1,2].map(()=>post('staff-hiring-counter-decision','teamUid',decision(id))));
 assert.deepEqual(settled.map(r=>r.status),[200,200]);
 assert.deepEqual((await Promise.all(settled.map(r=>r.json()))).map(r=>r.duplicate).sort(),[false,true]);
 assert.equal(db.values.get('teams/club').balance,15999.98);
 assert.equal(db.values.get('users/staff').salary,4000.02);
});
test('declining a counter over HTTP changes neither employment nor balance',async()=>{
 const {db,post,original}=setup();
 const id=await original();
 assert.equal((await post('staff-hiring-counter','staffUid',counter(id))).status,200);
 const res=await post('staff-hiring-counter-decision','teamUid',decision(id,false));
 assert.equal(res.status,200);
 assert.deepEqual(await res.json(),{offerId:id,revision:1,accepted:false,duplicate:false});
 assert.equal(db.values.get('offers/'+id).status,'REJECTED');
 assert.equal(db.values.get('teams/club').balance,20000);
 assert.equal(db.values.get('users/staff').teamId,'FREE');
});
test('private backend gate blocks both routes even when HTTP is enabled',async()=>{
 const {db,post,original}=setup();
 const id=await original();
 assert.equal((await post('staff-hiring-counter','staffUid',counter(id))).status,200);
 db.values.set('serverConfig/matchAutomation',{enabled:false,schemaVersion:1});
 assert.equal((await post('staff-hiring-counter','staffUid',counter(id))).status,409);
 assert.equal((await post('staff-hiring-counter-decision','teamUid',decision(id))).status,409);
 assert.equal(db.values.get('teams/club').balance,20000);
 assert.equal(db.values.get('offers/'+id).status,'COUNTERED');
});
