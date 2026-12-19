import test from 'node:test';
import assert from 'node:assert/strict';
import {memoryDB} from '../helpers/memory-db.mjs';
import {requestStaffHiring} from '../../server/staff-hiring-request.js';
import {counterStaffHiring} from '../../server/staff-hiring-counter.js';
import {decideStaffHiringCounter} from '../../server/staff-hiring-counter-decision.js';

async function setup() {
  const db = memoryDB({
    'serverConfig/matchAutomation':{enabled:true,schemaVersion:1},
    'authAccounts/teamUid':{active:true,type:'TEAM',entityId:'club',revision:3},
    'accountEntityOwners/teams_club':{uid:'teamUid',type:'TEAM',entityId:'club'},
    'authAccounts/staffUid':{active:true,type:'DOCTOR',entityId:'staff',revision:4},
    'accountEntityOwners/users_staff':{uid:'staffUid',type:'DOCTOR',entityId:'staff'},
    'teams/club':{status:'ACTIVE',balance:20000},
    'users/staff':{status:'ACTIVE',type:'DOCTOR',level:2,teamId:'FREE'},
    'users/incumbent':{status:'ACTIVE',type:'DOCTOR',teamId:'club',contract:1},
    'users/coach':{status:'ACTIVE',type:'COACH',teamId:'club',contract:2},
  });
  const {offerId} = await requestStaffHiring(db,'teamUid',
    {requestId:'original',staffId:'staff',salary:3000.01,contract:2,clause:10000});
  await counterStaffHiring(db,'staffUid',{requestId:'revision1',offerId,expectedRevision:0,salary:4000.02,contract:3,clause:15000});
  const decide = (patch = {}, uid = 'teamUid') => decideStaffHiringCounter(db,uid,
    {requestId:'decision1',offerId,expectedRevision:1,accept:true,...patch});
  const set = (path, patch) => db.values.set(path,{...db.values.get(path),...patch});
  return {db,offerId,decide,set};
}
const rejected = {code:'STAFF_HIRING_COUNTER_DECISION_REJECTED'};
test('duplicate club accept settles revised cents once and replaces only the same role', async () => {
  const {db,offerId,decide} = await setup();
  const r = await Promise.all([decide(),decide()]);
  const first = {offerId,revision:1,accepted:true,duplicate:false};
  assert.deepEqual(r,[first,{...first,duplicate:true}]);
  assert.equal(db.values.get('teams/club').balance,15999.98);
  assert.deepEqual(db.values.get('users/staff'),
    {teamId:'club',status:'ACTIVE',type:'DOCTOR',level:2,salary:4000.02,contract:3,clause:15000});
  assert.equal(db.values.get('users/incumbent').teamId,'FREE');
  assert.equal(db.values.get('users/coach').teamId,'club');
  await assert.rejects(decide({accept:false}),rejected);
  await assert.rejects(decide({requestId:'another'}),rejected);
});
test('accept and cancel are mutually exclusive; cancellation changes no roster or money', async () => {
  for (const accept of [true,false]) {
    const {db,offerId,decide} = await setup();
    const state = [...db.values].filter(([k])=>k.startsWith('teams/') || k.startsWith('users/'));
    const result = await Promise.allSettled([decide({accept}),decide({accept:!accept,requestId:'other'})]);
    assert.deepEqual(result.map(r=>r.status),['fulfilled','rejected']);
    assert.equal(db.values.get('offers/'+offerId).status,accept?'ACCEPTED':'REJECTED');
    if (!accept) assert.deepEqual([...db.values].filter(([k])=>k.startsWith('teams/') || k.startsWith('users/')),state);
    assert.equal((await decide({accept})).duplicate,true);
  }
});
test('stale revision, wrong actor and invalid terms do not change state', async () => {
  const {db,offerId,decide,set} = await setup();
  const before = [...db.values];
  await assert.rejects(decide({expectedRevision:0}),rejected);
  await assert.rejects(decide({salary:1}),rejected);
  await assert.rejects(decide({},'staffUid'),rejected);
  assert.deepEqual([...db.values],before);
  set('offers/'+offerId,{salary:1});
  const after = [...db.values];
  await assert.rejects(decide(),rejected);
  assert.deepEqual([...db.values],after);
});
test('settlement rechecks funds, free status, lock and ambiguous same-role roster', async () => {
  for (const [path,patch] of [
    ['teams/club',{balance:4000.01}],['users/staff',{teamId:'elsewhere'}],
    ['matchParticipantLocks/team_club',{set:true}],['users/second',{type:'DOCTOR',status:'ACTIVE',teamId:'club'}],
  ]) {
    const {db,decide,set} = await setup();
    set(path,patch);
    const before = [...db.values];
    await assert.rejects(decide(),rejected);
    assert.deepEqual([...db.values],before);
  }
});
test('receipt does not replay after either party is re-bound', async () => {
  for (const path of ['authAccounts/teamUid','authAccounts/staffUid']) {
    const {db,decide,set} = await setup();
    await decide();
    set(path,{revision:8});
    const before = [...db.values];
    await assert.rejects(decide(),rejected);
    assert.deepEqual([...db.values],before);
  }
});
