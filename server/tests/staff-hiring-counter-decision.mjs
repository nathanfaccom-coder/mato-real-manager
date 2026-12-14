import assert from 'node:assert/strict';
import {requestStaffHiring} from '../staff-hiring-request.js';
import {counterStaffHiring} from '../staff-hiring-counter.js';
import {decideStaffHiringCounter} from '../staff-hiring-counter-decision.js';

// Exercises real Firestore transactions on the demo project. HTTP coverage is separate.
export async function verifyStaffHiringCounterDecision({db}) {
  const seed = async name => {
    const teamId = 'counter-club-' + name, uid = 'counter-director-' + name;
    const staffId = 'counter-staff-' + name, staffUid = 'counter-worker-' + name;
    const team = db.doc('teams/' + teamId), staff = db.doc('users/' + staffId);
    const incumbent = db.doc('users/counter-incumbent-' + name);
    const other = db.doc('users/counter-other-' + name);
    const batch = db.batch();
    batch.set(team, {status:'ACTIVE',balance:20000});
    batch.set(staff, {status:'ACTIVE',type:'DOCTOR',teamId:'FREE',level:2});
    batch.set(incumbent, {status:'ACTIVE',type:'DOCTOR',teamId,contract:1});
    batch.set(other, {status:'ACTIVE',type:'COACH',teamId,contract:2});
    batch.set(db.doc('authAccounts/' + uid), {active:true,type:'TEAM',entityId:teamId,revision:1});
    batch.set(db.doc('accountEntityOwners/teams_' + teamId), {uid,type:'TEAM',entityId:teamId});
    batch.set(db.doc('authAccounts/' + staffUid), {active:true,type:'DOCTOR',entityId:staffId,revision:1});
    batch.set(db.doc('accountEntityOwners/users_' + staffId), {uid:staffUid,type:'DOCTOR',entityId:staffId});
    await batch.commit();
    const {offerId} = await requestStaffHiring(db,uid,{requestId:'original',staffId,salary:3000.01,contract:2,clause:10000});
    await counterStaffHiring(db,staffUid,{requestId:'counter',offerId,expectedRevision:0,salary:4000.02,contract:3,clause:15000});
    const decide = (patch = {}) => decideStaffHiringCounter(db,uid,{requestId:'decision',offerId,expectedRevision:1,accept:true,...patch});
    return {teamId,team,staff,incumbent,other,offer:db.doc('offers/' + offerId),decide};
  };
  const rejected={code:'STAFF_HIRING_COUNTER_DECISION_REJECTED'};
  const same=await seed('replay');
  await assert.rejects(same.decide({expectedRevision:0}),rejected);
  await same.team.update({balance:4000.01});
  await assert.rejects(same.decide(),rejected);
  await same.team.update({balance:20000});
  const replay=await Promise.all([same.decide(),same.decide()]);
  assert.deepEqual(replay.map(x=>x.duplicate).sort(),[false,true]);
  assert.equal((await same.team.get()).data().balance,15999.98);
  const hired=(await same.staff.get()).data();
  assert.deepEqual([hired.teamId,hired.salary,hired.contract,hired.clause],[same.teamId,4000.02,3,15000]);
  assert.equal((await same.incumbent.get()).data().teamId,'FREE');
  assert.equal((await same.other.get()).data().teamId,same.teamId);

  const race=await seed('race');
  const result=await Promise.allSettled([race.decide(),race.decide({requestId:'cancel',accept:false})]);
  assert.equal(result.filter(x=>x.status==='fulfilled').length,1);
  const accepted=result[0].status==='fulfilled';
  assert.equal((await race.offer.get()).data().status,accepted?'ACCEPTED':'REJECTED');
  assert.equal((await race.team.get()).data().balance,accepted?15999.98:20000);
  assert.equal((await race.staff.get()).data().teamId,accepted?race.teamId:'FREE');
  assert.equal((await race.incumbent.get()).data().teamId,accepted?'FREE':race.teamId);
  assert.equal((await race.other.get()).data().teamId,race.teamId);
  console.log('PASS: revised staff hiring accepts once, preserves other roles, and settles only when acceptance wins.');
}
