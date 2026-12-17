import assert from 'node:assert/strict';
import test from 'node:test';
import {createStaffCounterActions} from '../../src/actions/staff-hiring-counter.js';
import {staffCounterAction} from '../../src/game/staff-counter-eligibility.js';

const staff=(type='DOCTOR',level=2)=>({type,data:{id:'staff',level}});
const club={type:'USER',data:{id:'club'}};
const pending={id:'offer',type:'COACH_OFFER',serverCreated:true,status:'PENDING',
  coachId:'staff',teamId:'club',recipientId:'staff'};
const revised={...pending,status:'COUNTERED',recipientId:'club',counterRevision:1};
const fixture=(user, overrides={})=>{
  const calls=[];
  const options={enabled:true,user,ref:{current:{}},submit:async p=>calls.push(p),
    decide:async p=>calls.push(p),...overrides};
  return {calls,options,api:createStaffCounterActions(options)};
};

test('only eligible staff can counter and only the recipient club can decide revision 1',()=>{
  for (const role of ['COACH','DOCTOR','SCOUT','ASSISTANT'])
    assert.equal(staffCounterAction(staff(role),pending),'submit');
  assert.equal(staffCounterAction(staff('COACH',1),pending),null);
  assert.equal(staffCounterAction(staff('PLAYER'),pending),null);
  assert.equal(staffCounterAction(staff(),{...pending,recipientId:'other'}),null);
  assert.equal(staffCounterAction(staff(),{...pending,serverCreated:false}),null);
  assert.equal(staffCounterAction(club,revised),'decide');
  assert.equal(staffCounterAction(club,{...revised,counterRevision:0}),null);
  assert.equal(staffCounterAction(club,{...revised,teamId:'other'}),null);
  assert.equal(staffCounterAction(staff(),revised),null);
});
test('client never sends with the feature off, incomplete terms or an invalid revision',async()=>{
  const off=fixture(staff(),{enabled:false});
  assert.equal((await off.api.submitStaffHiringCounter(pending,'4000.02',3,15000)).state,'rejected');
  const on=fixture(staff());
  assert.equal((await on.api.submitStaffHiringCounter(pending,'',3,15000)).state,'invalid');
  assert.equal((await on.api.submitStaffHiringCounter({...pending,counterRevision:1},4000,3,15000)).state,'rejected');
  assert.deepEqual([...off.calls,...on.calls],[]);
});
test('submission coalesces clicks, preserves the retry ID and holds exact terms until known',async()=>{
  let finish, retry=false;
  const calls=[];
  const {api,options}=fixture(staff(),{submit:async p=>{
    calls.push(p);
    if(!retry) await new Promise((_,reject)=>{finish=()=>reject(Error('lost response'));});
  }});
  const sending=api.submitStaffHiringCounter(pending,'4000.02','3','15000');
  assert.equal((await api.submitStaffHiringCounter(pending,'4000.02','3','15000')).state,'unknown');
  assert.equal(calls.length,1);
  finish();
  assert.equal((await sending).state,'unknown');
  retry=true;
  const reopened=createStaffCounterActions(options);
  assert.equal((await reopened.submitStaffHiringCounter(pending,'4001','3','15000')).state,'unknown');
  assert.equal((await reopened.submitStaffHiringCounter(pending,'4000.02','3','15000')).state,'done');
  assert.equal(calls.length,2);
  assert.deepEqual(calls[0],calls[1]);
  const {requestId, ...data}=calls[0];
  assert.ok(requestId);
  assert.deepEqual(data,{offerId:'offer',expectedRevision:0,salary:4000.02,contract:3,clause:15000});
});
test('club decline preserves false, and definitive conflict ends the attempt',async()=>{
  const calls=[];
  const {api}=fixture(club,{decide:async payload=>{
    calls.push(payload);
    if(calls.length===1)throw Object.assign(Error(),{code:'STAFF_HIRING_COUNTER_DECISION_REJECTED'});
  }});
  assert.equal((await api.decideStaffHiringCounter(revised,false)).state,'rejected');
  assert.equal((await api.decideStaffHiringCounter(revised,false)).state,'done');
  assert.ok(calls.every(p=>p.accept===false && p.expectedRevision===1));
  assert.notEqual(calls[0].requestId,calls[1].requestId);
});
