import test from 'node:test';
import assert from 'node:assert/strict';
import {memoryDB} from '../helpers/memory-db.mjs';
import {requestStaffHiring} from '../../server/staff-hiring-request.js';
import {decideStaffHiring} from '../../server/staff-hiring-decision.js';
import {counterStaffHiring} from '../../server/staff-hiring-counter.js';

async function setup(level = 2, role = 'COACH') {
  const db = memoryDB({
    'serverConfig/matchAutomation':{enabled:true,schemaVersion:1},
    'authAccounts/teamUid':{active:true,type:'TEAM',entityId:'club',revision:1},
    'accountEntityOwners/teams_club':{uid:'teamUid',type:'TEAM',entityId:'club'},
    'authAccounts/staffUid':{active:true,type:role,entityId:'staff',revision:1},
    'accountEntityOwners/users_staff':{uid:'staffUid',type:role,entityId:'staff'},
    'teams/club':{status:'ACTIVE',balance:20000},
    'users/staff':{status:'ACTIVE',type:role,level,teamId:'FREE'},
  });
  const {offerId} = await requestStaffHiring(db,'teamUid',
    {requestId:'original',staffId:'staff',salary:3000.01,contract:2,clause:10000});
  const input = {requestId:'staff-counter',offerId,expectedRevision:0,salary:4000.02,contract:3,clause:15000};
  const send = (patch = {}, uid = 'staffUid') => counterStaffHiring(db,uid,{...input,...patch});
  const acceptOriginal = () => decideStaffHiring(db,'staffUid',{requestId:'old-accept',offerId,accept:true});
  return {db,offerId,input,send,acceptOriginal};
}
const rejected = {code:'STAFF_HIRING_COUNTER_REJECTED'};
test('one counter records private revised terms and routes to the club without settling', async () => {
  for (const role of ['COACH','DOCTOR','SCOUT','ASSISTANT']) {
    const {db,offerId,send} = await setup(2,role);
    const balances = [db.values.get('teams/club'),db.values.get('users/staff')];
    const results = await Promise.all([send(),send()]);
    assert.deepEqual(results,[{offerId,revision:1,duplicate:false},{offerId,revision:1,duplicate:true}]);
    const offer = db.values.get('offers/'+offerId);
    assert.equal(offer.status,'COUNTERED');
    assert.equal(offer.recipientId,'club');
    assert.equal(offer.senderId,'staff');
    const source = db.values.get('serverConfig/staffHiring_teamUid/operations/original');
    assert.equal(source.terms.salary,3000.01);
    assert.deepEqual(source.counter.terms,{salary:4000.02,contract:3,clause:15000});
    assert.deepEqual([db.values.get('teams/club'),db.values.get('users/staff')],balances);
    await assert.rejects(send({salary:5000}),rejected);
    await assert.rejects(send({requestId:'second-counter'}),rejected);
  }
});
test('wrong actor, below level 2 and malformed or stale terms never change the offer', async () => {
  const {db,send} = await setup(2);
  const before = [...db.values];
  for (const invalid of [{salary:1.001},{clause:-1},{contract:4},{expectedRevision:1},{luvas:1}])
    await assert.rejects(send(invalid),rejected);
  await assert.rejects(send({},'teamUid'),rejected);
  await assert.rejects(send({},'outsider'),rejected);
  assert.deepEqual([...db.values],before);
  for (const role of ['COACH','DOCTOR','SCOUT','ASSISTANT']) {
    const lower = await setup(1,role);
    await assert.rejects(lower.send(),rejected);
  }
});
test('original staff acceptance and counter submission cannot both win', async () => {
  for (const first of ['counter','accept']) {
    const {db,send,acceptOriginal,offerId} = await setup();
    const p = first === 'counter' ? [send(),acceptOriginal()] : [acceptOriginal(),send()];
    const results = await Promise.allSettled(p);
    assert.deepEqual(results.map(r=>r.status),['fulfilled','rejected']);
    assert.equal(db.values.get('offers/'+offerId).status,first==='counter'?'COUNTERED':'ACCEPTED');
    assert.equal(db.values.get('teams/club').balance,first==='counter'?20000:16999.99);
  }
});
test('a counter receipt does not replay after either identity revision changes', async () => {
  for (const uid of ['staffUid','teamUid']) {
    const {db,send} = await setup();
    await send();
    const key='authAccounts/'+uid;
    db.values.set(key,{...db.values.get(key),revision:2});
    await assert.rejects(send(),rejected);
  }
});
