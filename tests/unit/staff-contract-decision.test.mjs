import test from 'node:test';
import assert from 'node:assert/strict';
import {requestStaffContract} from '../../server/staff-contract-request.js';
import {decideStaffContract} from '../../server/staff-contract-decision.js';
import {memoryDB} from '../helpers/memory-db.mjs';

const seed = (role = 'COACH') => ({
  'serverConfig/matchAutomation': {enabled: true, schemaVersion: 1},
  'authAccounts/teamUid': {active: true, type: 'TEAM', entityId: 'club', revision: 1},
  'accountEntityOwners/teams_club': {uid: 'teamUid', type: 'TEAM', entityId: 'club'},
  'authAccounts/staffUid': {active: true, type: role, entityId: 'staff', revision: 1},
  'accountEntityOwners/users_staff': {uid: 'staffUid', type: role, entityId: 'staff'},
  'teams/club': {name: 'Time', status: 'ACTIVE', balance: 20000},
  'users/staff': {name: 'Profissional', type: role, status: 'ACTIVE',
    teamId: 'club', salary: 2500, balance: 99, contract: 3},
});
const proposal = (db, kind = 'RAISE', salary = 3000.01, id = 'staff-request') =>
  requestStaffContract(db, 'staffUid', {requestId: id, kind, requestedSalary: salary});
const decision = (db, offerId, accept = true, requestId = 'director-request') =>
  decideStaffContract(db, 'teamUid', {requestId, offerId, accept});

test('verified staff proposal has private provenance and director raises salary once', async () => {
  const db = memoryDB(seed());
  const {offerId} = await proposal(db);
  const offer = db.values.get('offers/' + offerId);
  const source = db.values.get('serverConfig/staffContractRequest_staffUid/operations/staff-request');
  assert.equal(offer.sourceUid, 'staffUid');
  assert.equal(offer.sourceRequestId, 'staff-request');
  assert.equal(source.result.offerId, offerId);
  assert.equal(source.teamId, 'club');
  assert.equal(source.currentSalary, 2500);
  const result = await Promise.all([decision(db, offerId), decision(db, offerId)]);
  assert.deepEqual(result.map(x => x.duplicate), [false, true]);
  assert.equal(db.values.get('users/staff').salary, 3000.01);
  assert.equal(db.values.get('teams/club').balance, 20000);
  assert.equal(db.values.get('offers/' + offerId).status, 'ACCEPTED');
  assert.equal(db.values.get('serverConfig/staffContractDecision_teamUid/operations/director-request').bindingRevision, 1);
  await assert.rejects(decision(db, offerId, false), {code: 'STAFF_CONTRACT_DECISION_REJECTED'});
  await assert.rejects(decision(db, offerId, true, 'another-director-request'), {code: 'STAFF_CONTRACT_DECISION_REJECTED'});
});

test('forged public offer and altered salary cannot bypass private source receipt', async () => {
  const db = memoryDB(seed());
  const {offerId} = await proposal(db);
  db.values.set('offers/forged', {...db.values.get('offers/' + offerId), status: 'PENDING'});
  const before = structuredClone([...db.values]);
  await assert.rejects(decision(db, 'forged'), {code: 'STAFF_CONTRACT_DECISION_REJECTED'});
  assert.deepEqual([...db.values], before);
  db.values.get('offers/' + offerId).requestedSalary = 900000;
  await assert.rejects(decision(db, offerId), {code: 'STAFF_CONTRACT_DECISION_REJECTED'});
  assert.equal(db.values.get('users/staff').salary, 2500);
  db.values.get('offers/' + offerId).requestedSalary = 3000.01;
  db.values.get('offers/' + offerId).recipientId = 'other';
  await assert.rejects(decision(db, offerId), {code: 'STAFF_CONTRACT_DECISION_REJECTED'});
  assert.equal(db.values.get('users/staff').teamId, 'club');
});

test('outsiders, wrong binding, stale current salary and active match locks fail closed', async () => {
  for (const [path, patch] of [
    ['authAccounts/teamUid', {active: false}],
    ['accountEntityOwners/teams_club', {uid: 'other'}],
    ['authAccounts/teamUid', {type: 'COACH'}],
    ['teams/club', {status: 'PENDING'}],
    ['users/staff', {salary: 2501}],
    ['users/staff', {teamId: 'other'}],
    ['users/staff', {type: 'PLAYER'}],
    ['matchParticipantLocks/team_club', {runId: 'live'}],
  ]) {
    const db = memoryDB(seed()), {offerId} = await proposal(db);
    db.values.set(path, {...db.values.get(path), ...patch});
    const before = structuredClone([...db.values]);
    await assert.rejects(decision(db, offerId), {code: 'STAFF_CONTRACT_DECISION_REJECTED'});
    assert.deepEqual([...db.values], before);
  }
  const db = memoryDB(seed()), {offerId} = await proposal(db);
  await assert.rejects(decideStaffContract(db, 'staffUid', {
    requestId: 'invalid-actor', offerId, accept: true,
  }), {code: 'STAFF_CONTRACT_DECISION_REJECTED'});
  await assert.rejects(decideStaffContract(db, 'teamUid', {
    requestId: 'unknown-field', offerId, accept: true, amount: 1,
  }), {code: 'STAFF_CONTRACT_DECISION_REJECTED'});
});

test('legacy creation receipts without immutable club evidence are rejected', async () => {
  const db = memoryDB(seed()), {offerId} = await proposal(db);
  const receipt = db.values.get('serverConfig/staffContractRequest_staffUid/operations/staff-request');
  delete receipt.teamId;
  const before = structuredClone([...db.values]);
  await assert.rejects(decision(db, offerId), {code: 'STAFF_CONTRACT_DECISION_REJECTED'});
  assert.deepEqual([...db.values], before);
});

test('director rejection has no employment or financial side effects', async () => {
  const db = memoryDB(seed()), {offerId} = await proposal(db);
  const originalStaff = structuredClone(db.values.get('users/staff'));
  assert.equal((await decision(db, offerId, false)).accepted, false);
  assert.deepEqual(db.values.get('users/staff'), originalStaff);
  assert.equal(db.values.get('teams/club').balance, 20000);
  assert.equal(db.values.get('offers/' + offerId).status, 'REJECTED');
});

test('amicable departure for all four staff roles releases contract without fine and replays', async () => {
  for (const role of ['COACH', 'DOCTOR', 'SCOUT', 'ASSISTANT']) {
    const db = memoryDB(seed(role));
    const {offerId} = await proposal(db, 'RESIGN_REQ', null);
    const first = await decision(db, offerId);
    assert.equal(first.kind, 'RESIGN_REQ');
    const staff = db.values.get('users/staff');
    assert.equal(staff.teamId, 'FREE');
    assert.equal(staff.salary, 2500);
    assert.equal(staff.contract, 0);
    assert.equal(staff.balance, 99);
    assert.equal(db.values.get('teams/club').balance, 20000);
    assert.equal((await decision(db, offerId)).duplicate, true);
    db.values.get('authAccounts/teamUid').revision = 2;
    await assert.rejects(decision(db, offerId), {code: 'STAFF_CONTRACT_DECISION_REJECTED'});
  }
});
