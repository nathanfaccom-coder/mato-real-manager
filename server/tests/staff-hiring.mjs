import assert from 'node:assert/strict';

// Requires the Auth and Firestore emulators and the gated server test handler.
export async function verifyStaffHiring({db, auth, handle}) {
  const createUser = async (uid, email, type, entityId, collection) => {
    await auth.createUser({uid, email, emailVerified: true});
    await db.doc(`authAccounts/${uid}`).set({active: true, type, entityId, revision: 1});
    await db.doc(`accountEntityOwners/${collection}_${entityId}`).set({uid, type, entityId});
    const response = await fetch(
      'http://127.0.0.1:19099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake',
      {method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({token: await auth.createCustomToken(uid), returnSecureToken: true})},
    );
    assert.equal(response.status, 200);
    const {idToken} = await response.json();
    assert.ok(idToken);
    return idToken;
  };
  const teamUid = 'hiring-team-uid', staffUid = 'hiring-staff-uid';
  const teamId = 'hiring-team', staffId = 'hiring-staff';
  const teamToken = await createUser(teamUid, 'hiring-team@example.test', 'TEAM', teamId, 'teams');
  const staffToken = await createUser(staffUid, 'hiring-staff@example.test', 'COACH', staffId, 'users');
  const team = db.doc(`teams/${teamId}`), staff = db.doc(`users/${staffId}`);
  const incumbent = db.doc('users/hiring-incumbent'), otherRole = db.doc('users/hiring-doctor');
  await team.set({name: 'Clube de teste', status: 'ACTIVE', balance: 20000});
  await staff.set({name: 'Treinador de teste', type: 'COACH', status: 'ACTIVE', teamId: 'FREE',
    contract: 0, salary: 2500, balance: 99});
  await incumbent.set({type: 'COACH', status: 'ACTIVE', teamId, contract: 2});
  await otherRole.set({type: 'DOCTOR', status: 'ACTIVE', teamId, contract: 2});
  const call = (token, route, input) => handle(new Request(`https://example.test/${route}`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json', ...(token ? {Authorization: `Bearer ${token}`} : {})},
    body: JSON.stringify(input),
  }));
  const ok = async response => {
    assert.equal(response.status, 200, await response.clone().text());
    return response.json();
  };
  const proposal = {requestId: 'hiring-proposal', staffId, salary: 3000.01, contract: 2, clause: 10000};
  assert.equal((await call(null, 'staff-hiring-request', proposal)).status, 401);
  const created = await ok(await call(teamToken, 'staff-hiring-request', proposal));
  assert.equal(created.duplicate, false);
  assert.ok(created.offerId);
  const {offerId} = created;
  const offer = db.doc(`offers/${offerId}`);
  assert.deepEqual(await ok(await call(teamToken, 'staff-hiring-request', proposal)), {offerId, duplicate: true});
  assert.equal((await offer.get()).data().status, 'PENDING');
  assert.equal((await team.get()).data().balance, 20000);
  assert.equal((await staff.get()).data().teamId, 'FREE');

  const decision = {requestId: 'hiring-accept', offerId, accept: true};
  assert.equal((await call(teamToken, 'staff-hiring-decision', decision)).status, 409);
  const answers = await Promise.all([
    call(staffToken, 'staff-hiring-decision', decision).then(ok),
    call(staffToken, 'staff-hiring-decision', decision).then(ok),
  ]);
  assert.deepEqual(answers.map(a => a.duplicate).sort(), [false, true]);
  for (const answer of answers) {
    assert.equal(answer.offerId, offerId);
    assert.equal(answer.accepted, true);
  }
  assert.equal((await call(staffToken, 'staff-hiring-decision', {...decision, requestId: 'hiring-repeat'})).status, 409);
  assert.equal((await team.get()).data().balance, 16999.99);
  const hired = (await staff.get()).data();
  assert.deepEqual([hired.teamId, hired.salary, hired.contract, hired.clause, hired.balance],
    [teamId, 3000.01, 2, 10000, 99]);
  const dismissed = (await incumbent.get()).data();
  assert.deepEqual([dismissed.teamId, dismissed.contract], ['FREE', 0]);
  assert.equal((await otherRole.get()).data().teamId, teamId);
  assert.equal((await offer.get()).data().status, 'ACCEPTED');
  const receipt = db.doc(`serverConfig/staffHiringDecision_${staffUid}/operations/${decision.requestId}`);
  assert.deepEqual((await receipt.get()).data().result, {offerId, accepted: true, duplicate: false});
  console.log('PASS: authenticated original hiring, concurrent acceptance and single club debit.');

  const doctorId = 'hiring-counter-doctor';
  const doctorToken = await createUser('hiring-counter-doctor-uid', 'hiring-counter@example.test', 'DOCTOR', doctorId, 'users');
  const doctor = db.doc(`users/${doctorId}`);
  await doctor.set({name: 'Médico de teste', type: 'DOCTOR', status: 'ACTIVE',
    teamId: 'FREE', level: 2, contract: 0, salary: 2500});
  const newOffer = async suffix => {
    const original = await ok(await call(teamToken, 'staff-hiring-request',
      {...proposal, requestId: 'counter-original-' + suffix, staffId: doctorId}));
    const input = {requestId: 'counter-send-' + suffix, offerId: original.offerId,
      expectedRevision: 0, salary: 4000.02, contract: 3, clause: 15000};
    assert.deepEqual(await ok(await call(doctorToken, 'staff-hiring-counter', input)),
      {offerId: original.offerId, revision: 1, duplicate: false});
    return {requestId: 'counter-decision-' + suffix, offerId: original.offerId, expectedRevision: 1};
  };
  const declined = await newOffer('decline');
  const decisionRoute = 'staff-hiring-counter-decision';
  assert.deepEqual(await ok(await call(teamToken, decisionRoute, {...declined, accept: false})),
    {offerId: declined.offerId, revision: 1, accepted: false, duplicate: false});
  assert.equal((await team.get()).data().balance, 16999.99);
  assert.equal((await doctor.get()).data().teamId, 'FREE');

  const revised = {...await newOffer('accept'), accept: true};
  assert.equal((await call(null, decisionRoute, revised)).status, 401);
  assert.equal((await call(doctorToken, decisionRoute, revised)).status, 409);
  assert.equal((await call(teamToken, decisionRoute, {...revised, expectedRevision: 0})).status, 409);
  const revisedResults = await Promise.all([1, 2].map(() => call(teamToken, decisionRoute, revised).then(ok)));
  assert.deepEqual(revisedResults.map(a => a.duplicate).sort(), [false, true]);
  assert.ok(revisedResults.every(a => a.accepted && a.revision === 1 && a.offerId === revised.offerId));
  assert.equal((await team.get()).data().balance, 12999.97);
  assert.equal((await otherRole.get()).data().teamId, 'FREE');
  assert.equal((await staff.get()).data().teamId, teamId);
  const doctorHired = (await doctor.get()).data();
  assert.deepEqual([doctorHired.teamId, doctorHired.salary, doctorHired.contract, doctorHired.clause],
    [teamId, 4000.02, 3, 15000]);
  console.log('PASS: authenticated HTTP counter submission, decline without debit and single concurrent acceptance.');
}
