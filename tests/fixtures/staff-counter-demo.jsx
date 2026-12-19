import React,{useEffect,useRef,useState} from "react";
import {createRoot} from "react-dom/client";
import {OffersScreen} from "../../src/components/OffersScreen.jsx";
import {createStaffCounterActions} from "../../src/actions/staff-hiring-counter.js";
import {subscribeRecipientOffers} from "../../src/services/offers-inbox.js";
import {createMatchClient} from "../../src/services/match-client.js";
import {auth,db} from "./staff-counter-demo-firebase.js";
import "../../styles/colors.css";
import "../../styles/main.css";
import "../../styles/overrides.css";

const users={
  doctor:{type:"DOCTOR",data:{id:"demo-staff",level:2}},
  club:{type:"USER",data:{id:"demo-club"}},
  visitor:{type:"USER",data:{id:"demo-visitor"}},
};
const role=new URLSearchParams(location.search).get("role");
if (!Object.hasOwn(users,role)) throw Error("Invalid demo role.");
const user=users[role];
const client=createMatchClient({auth,endpoint:"http://127.0.0.1:14120"});
await auth.signInWithEmailAndPassword(role+"@example.test","demo-only-password");
window.demo = {
  // Test-only read/replay hooks; both still require the signed-in demo identity.
  readOffer: id => db.collection("offers").doc(id).get({source:"server"}).then(()=>"allowed",e=>e.code),
  replayDecision: input => client.decideStaffHiringCounter(input),
};
function Inbox(){
  const [offers,setOffers]=useState([]);
  const [ready,setReady]=useState(false);
  const [error,setError]=useState("");
  useEffect(()=>subscribeRecipientOffers(db,user.data.id,rows=>{setOffers(rows);setReady(true);},
    e=>setError(e.code)),[]);
  const ref=useRef({});
  const actions=createStaffCounterActions({
    enabled:true,user,ref,submit:client.counterStaffHiring,decide:client.decideStaffHiringCounter,
  });
  return <>
    <div data-testid="listener">{error || (ready?"ready":"waiting")}</div>
    <OffersScreen offers={offers} user={user} teams={[]} players={[]} secureStaffDecisions secureStaffCounters
      onSecureStaffCounter={actions.submitStaffHiringCounter}
      onSecureStaffCounterDecision={actions.decideStaffHiringCounter}/>
  </>;
}
createRoot(document.querySelector("#root")).render(<Inbox/>);
