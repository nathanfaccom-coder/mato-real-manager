import firebase from "firebase/compat/app";
import "firebase/compat/auth";
import "firebase/compat/firestore";

if (location.hostname !== "127.0.0.1" || location.port !== "14119")
  throw Error("Use the demo only on its loopback server.");
const app=firebase.initializeApp({
  apiKey:"demo-api-key", projectId:"demo-mato-real", appId:"demo-counter",
});
export {firebase};
export const auth=app.auth();
auth.useEmulator("http://127.0.0.1:19099", {disableWarnings:true});
export const db=app.firestore();
db.settings({experimentalForceLongPolling:true, experimentalAutoDetectLongPolling:false, merge:true});
db.useEmulator("127.0.0.1",18080);
