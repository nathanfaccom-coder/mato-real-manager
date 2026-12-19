import test from 'node:test';
import assert from 'node:assert/strict';
import {requestStaffHiring} from '../../server/staff-hiring-request.js';
import {memoryDB} from '../helpers/memory-db.mjs';
const seed = (role = 'COACH') => ({
  'serverConfig/matchAutomation': {enabled: true, schemaVersion: 1},
  'authAccounts/teamUid': {active: true, type: 'TEAM', entityId: 'club', revision: 1},
  'accountEntityOwners/teams_club': {uid: 'teamUid', type: 'TEAM', entityId: 'club'},
  'authAccounts/staffUid': {active: true, type: role, entityId: 'staff', revision: 1},
  'accountEntityOwners/users_staff': {uid: 'staffUid', type: role, entityId: 'staff'},
  'teams/club': {name: 'Clube', status: 'ACTIVE', balance: 20000},
  'users/staff': {name: 'Profissional', type: role, status: 'ACTIVE', teamId: 'FREE', salary: 2500, balance: 99, contract: 0},
});
const input = {requestId: 'hire-1', staffId: 'staff', salary: 3000.01, contract: 2, clause: 10000};
const request = (db, patch = {}, uid = 'teamUid') => requestStaffHiring(db, uid, {...input, ...patch});
const denied = {code: 'STAFF_HIRING_REJECTED'};
import {decideStaffHiring} from '../../server/staff-hiring-decision.js';
const setup = async () => { const db=memoryDB(seed()); const {offerId}=await request(db); return {db,offerId}; };
const decide = (db,offerId,patch={},uid='staffUid') => decideStaffHiring(db,uid,{requestId:'decision-1',offerId,accept:true,...patch});
const rejected={code:'STAFF_HIRING_DECISION_REJECTED'};
test('acceptance replaces same role and debits exactly once on concurrent retries', async()=>{
 const {db,offerId}=await setup();
 db.values.set('users/old',{type:'COACH',status:'ACTIVE',teamId:'club',contract:2});
 db.values.set('users/doctor',{type:'DOCTOR',status:'ACTIVE',teamId:'club',contract:2});
 const results=await Promise.all([decide(db,offerId),decide(db,offerId)]);
 assert.deepEqual(results.map(x=>x.duplicate),[false,true]);
 assert.equal(db.values.get('teams/club').balance,16999.99);
 assert.equal(db.values.get('users/staff').teamId,'club');
 assert.equal(db.values.get('users/staff').salary,3000.01);
 assert.equal(db.values.get('users/old').teamId,'FREE');
 assert.equal(db.values.get('users/doctor').teamId,'club');
 assert.equal(db.values.get('offers/'+offerId).status,'ACCEPTED');
 await assert.rejects(decide(db,offerId,{requestId:'another'}),rejected);
});
test('refusal leaves employment and funds untouched',async()=>{
 const {db,offerId}=await setup();
 await decide(db,offerId,{accept:false});
 assert.equal(db.values.get('teams/club').balance,20000);
 assert.equal(db.values.get('users/staff').teamId,'FREE');
 assert.equal(db.values.get('offers/'+offerId).status,'REJECTED');
 await assert.rejects(decide(db,offerId),rejected);
});
test('tampering, stale bindings, insufficient funds and match locks fail atomically',async()=>{
 for(const [path,patch] of [['offers/',{salary:1}],['authAccounts/teamUid',{revision:2}],['authAccounts/staffUid',{revision:2}],['teams/club',{balance:1}],['users/staff',{teamId:'other'}],['matchParticipantLocks/team_club',{runId:'live'}]]){
 const {db,offerId}=await setup();const key=path==='offers/'?path+offerId:path;
 db.values.set(key,{...db.values.get(key),...patch});
 const before=structuredClone([...db.values]);await assert.rejects(decide(db,offerId),rejected);assert.deepEqual([...db.values],before);
 }
 const {db,offerId}=await setup();await assert.rejects(decide(db,offerId,{},'teamUid'),rejected);
});
