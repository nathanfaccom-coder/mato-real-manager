import {validDocumentId} from '../src/matches/validate.js';

const roles = ['COACH', 'DOCTOR', 'SCOUT', 'ASSISTANT'];
const reject = () => Object.assign(Error('Contraproposta indisponível ou dados inválidos.'), {code:'STAFF_HIRING_COUNTER_REJECTED'});
const cents = n => typeof n === 'number' && Number.isFinite(n) && n >= 0 &&
  Number.isSafeInteger(Math.round(n * 100)) && Math.abs(n * 100 - Math.round(n * 100)) <= 0.00001
  ? Math.round(n * 100) : null;
const sameTerms = (a, b) => ['salary', 'contract', 'clause'].every(k => a?.[k] === b?.[k]);

// One staff-to-club counter. An existing original is revision 0; its counter is revision 1.
export async function counterStaffHiring(db, uid, input, {now = Date.now()} = {}) {
  if (!validDocumentId(uid) || !input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(k => !['requestId','offerId','expectedRevision','salary','contract','clause'].includes(k)) ||
      !validDocumentId(input.requestId) || !validDocumentId(input.offerId) || input.expectedRevision !== 0 ||
      ![1,2,3].includes(input.contract)) throw reject();
  const salary = cents(input.salary), clause = cents(input.clause);
  if (salary === null || salary <= 0 || clause === null) throw reject();
  const terms = {salary: salary / 100, contract: input.contract, clause: clause / 100};
  return db.runTransaction(async tx => {
    const ref = (c, id) => db.collection(c).doc(id);
    const read = async r => {const s = await tx.get(r); return s.exists ? s.data() : null;};
    const gate = await read(ref('serverConfig', 'matchAutomation'));
    if (gate?.enabled !== true || gate.schemaVersion !== 1) throw reject();
    const actor = await read(ref('authAccounts', uid));
    if (actor?.active !== true || !roles.includes(actor.type) || !validDocumentId(actor.entityId) ||
        !Number.isSafeInteger(actor.revision) || actor.revision < 1) throw reject();
    const staffId = actor.entityId;
    const owner = await read(ref('accountEntityOwners', 'users_' + staffId));
    if (owner?.uid !== uid || owner.type !== actor.type || owner.entityId !== staffId) throw reject();
    const offerRef = ref('offers', input.offerId), offer = await read(offerRef);
    if (offer?.type !== 'COACH_OFFER' || offer.serverCreated !== true || offer.coachId !== staffId ||
        !validDocumentId(offer.sourceUid) || !validDocumentId(offer.sourceRequestId)) throw reject();
    const sourceRef = ref('serverConfig/staffHiring_' + offer.sourceUid + '/operations', offer.sourceRequestId);
    const source = await read(sourceRef);
    if (source?.result?.offerId !== input.offerId || source.staffId !== staffId || source.staffUid !== uid ||
        source.staffBindingRevision !== actor.revision || source.role !== actor.type ||
        !validDocumentId(source.teamId) || offer.teamId !== source.teamId || offer.staffType !== actor.type) throw reject();
    const teamId = source.teamId;
    const director = await read(ref('authAccounts', offer.sourceUid));
    const teamOwner = await read(ref('accountEntityOwners', 'teams_' + teamId));
    if (director?.active !== true || director.type !== 'TEAM' || director.entityId !== teamId ||
        director.revision !== source.bindingRevision || teamOwner?.uid !== offer.sourceUid ||
        teamOwner.type !== 'TEAM' || teamOwner.entityId !== teamId) throw reject();
    const opRef = ref('serverConfig/staffHiringCounter_' + uid + '/operations', input.requestId);
    const prior = await read(opRef);
    if (prior) {
      if (prior.offerId !== input.offerId || prior.staffId !== staffId || prior.staffRevision !== actor.revision ||
          prior.teamId !== teamId || prior.directorRevision !== director.revision ||
          source.counter?.requestId !== input.requestId || source.counter.revision !== 1 ||
          !sameTerms(prior.terms, terms) || !sameTerms(source.counter.terms, terms)) throw reject();
      return {...prior.result, duplicate:true};
    }
    if (source.counter || source.decision || offer.status !== 'PENDING' ||
        (offer.counterRevision !== undefined && offer.counterRevision !== 0) ||
        offer.recipientId !== staffId || offer.senderId !== teamId ||
        !sameTerms(offer, source.terms) || (offer.luvas !== undefined && offer.luvas !== 0)) throw reject();
    const staff = await read(ref('users', staffId));
    const team = await read(ref('teams', teamId));
    if (staff?.status !== 'ACTIVE' || staff.type !== actor.type || staff.teamId !== 'FREE' ||
        !Number.isSafeInteger(staff.level) || staff.level < 2 || team?.status !== 'ACTIVE' ||
        await read(ref('matchParticipantLocks', 'team_' + teamId))) throw reject();
    const result = {offerId:input.offerId, revision:1, duplicate:false};
    tx.update(offerRef, {...terms, status:'COUNTERED', senderId:staffId, recipientId:teamId, counterRevision:1});
    tx.update(sourceRef, {counter:{requestId:input.requestId, revision:1, terms, at:now}});
    tx.set(opRef, {offerId:input.offerId, staffId, staffRevision:actor.revision, teamId,
      directorRevision:director.revision, terms, result});
    return result;
  });
}
