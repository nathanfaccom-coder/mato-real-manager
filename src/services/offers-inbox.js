// Read only the current recipient's inbox; the server moves the recipient
// when staff send a counteroffer. Firestore rules remain authoritative.
export function subscribeRecipientOffers(db, recipientId, next, error) {
  return db.collection("offers").where("recipientId", "==", recipientId)
    .onSnapshot(snapshot => next(snapshot.docs.map(doc => ({...doc.data(), id:doc.id}))), error);
}
