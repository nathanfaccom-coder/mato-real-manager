const staffRoles = ["COACH", "DOCTOR", "SCOUT", "ASSISTANT"];

// UX guard only. Both routes repeat the ownership/revision checks on the server.
export function staffCounterAction(user, offer) {
  if (!user?.data?.id || !offer?.id || offer.type !== "COACH_OFFER" ||
      offer.serverCreated !== true || offer.recipientId !== user.data.id) return null;
  if (offer.status === "PENDING" && offer.counterRevision == null &&
      staffRoles.includes(user.type) && offer.coachId === user.data.id &&
      Number.isSafeInteger(user.data.level) && user.data.level >= 2) return "submit";
  if (offer.status === "COUNTERED" && offer.counterRevision === 1 &&
      user.type === "USER" && offer.teamId === user.data.id) return "decide";
  return null;
}
