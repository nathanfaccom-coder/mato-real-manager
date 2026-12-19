import {validDocumentId} from '../src/matches/validate.js';

const roles = ['COACH', 'DOCTOR', 'SCOUT', 'ASSISTANT'];
const reject = () => Object.assign(Error('Contratação indisponível ou dados inválidos.'), {code: 'STAFF_HIRING_REJECTED'});
const cents = value => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  const n = Math.round(value * 100);
  return Number.isSafeInteger(n) && Math.abs(value * 100 - n) <= 0.00001 ? n : null;
};

// Submission only: never changes salary, employment or balances.
export async function requestStaffHiring(db, uid, input, {now = Date.now()} = {}) {
  if (!validDocumentId(uid) || !input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(k => !['requestId', 'staffId', 'salary', 'contract', 'clause'].includes(k)) ||
      !validDocumentId(input.requestId) || !validDocumentId(input.staffId) ||
      ![1, 2, 3].includes(input.contract)) throw reject();
  const salary = cents(input.salary), clause = cents(input.clause);
  if (salary === null || salary <= 0 || clause === null) throw reject();
  const terms = {salary: salary / 100, contract: input.contract, clause: clause / 100};
  const offerRef = db.collection('offers').doc();
  return db.runTransaction(async tx => {
    const ref = (c, id) => db.collection(c).doc(id);
    const read = async r => { const s = await tx.get(r); return s.exists ? s.data() : null; };
    const gate = await read(ref('serverConfig', 'matchAutomation'));
    if (gate?.enabled !== true || gate.schemaVersion !== 1) throw reject();
    const account = await read(ref('authAccounts', uid));
    if (account?.active !== true || account.type !== 'TEAM' || !validDocumentId(account.entityId) ||
        !Number.isSafeInteger(account.revision) || account.revision < 1) throw reject();
    const teamId = account.entityId;
    const owner = await read(ref('accountEntityOwners', `teams_${teamId}`));
    if (owner?.uid !== uid || owner.type !== 'TEAM' || owner.entityId !== teamId) throw reject();
    const receiptRef = ref(`serverConfig/staffHiring_${uid}/operations`, input.requestId);
    const prior = await read(receiptRef);
    if (prior) {
      if (prior.teamId !== teamId || prior.bindingRevision !== account.revision || prior.staffId !== input.staffId ||
          Object.keys(terms).some(k => prior.terms?.[k] !== terms[k])) throw reject();
      return {...prior.result, duplicate: true};
    }
    const team = await read(ref('teams', teamId));
    const staff = await read(ref('users', input.staffId));
    if (team?.status !== 'ACTIVE' || staff?.status !== 'ACTIVE' || !roles.includes(staff.type) ||
        staff.teamId !== 'FREE' || cents(team.balance) === null || cents(team.balance) < salary) throw reject();
    const staffOwner = await read(ref('accountEntityOwners', `users_${input.staffId}`));
    if (!validDocumentId(staffOwner?.uid) || staffOwner.type !== staff.type || staffOwner.entityId !== input.staffId) throw reject();
    const staffAccount = await read(ref('authAccounts', staffOwner.uid));
    if (staffAccount?.active !== true || staffAccount.type !== staff.type || staffAccount.entityId !== input.staffId ||
        !Number.isSafeInteger(staffAccount.revision) || staffAccount.revision < 1) throw reject();
    if (await read(ref('matchParticipantLocks', `team_${teamId}`))) throw reject();
    const result = {offerId: offerRef.id, duplicate: false};
    tx.set(offerRef, {type: 'COACH_OFFER', coachId: input.staffId, staffType: staff.type,
      recipientId: input.staffId, senderId: teamId, teamId, teamName: team.name || 'Clube',
      coachName: staff.name || 'Profissional', ...terms, status: 'PENDING', createdAt: now,
      serverCreated: true, sourceUid: uid, sourceRequestId: input.requestId});
    tx.set(receiptRef, {teamId, bindingRevision: account.revision, staffId: input.staffId,
      staffUid: staffOwner.uid, staffBindingRevision: staffAccount.revision, role: staff.type, terms, createdAt: now, result});
    return result;
  });
}
