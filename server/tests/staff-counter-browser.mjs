import assert from "node:assert/strict";
import {generateKeyPairSync} from "node:crypto";
import {createServer as httpServer} from "node:http";
import {fileURLToPath} from "node:url";
import {initializeApp,deleteApp,cert} from "firebase-admin/app";
import {getAuth} from "firebase-admin/auth";
import {initializeFirestore} from "firebase-admin/firestore";
import {OAuth2Client} from "google-auth-library";
import {createServer as viteServer} from "vite";
import {chromium} from "playwright";
import {createMatchHandler} from "../match-http.js";

assert.equal(process.env.FIRESTORE_EMULATOR_HOST,"127.0.0.1:18080");
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,"127.0.0.1:19099");
const projectId="demo-mato-real";
const origin="http://127.0.0.1:14119", apiOrigin="http://127.0.0.1:14120";
const {privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
const credential=cert({projectId,clientEmail:"emulator@demo-mato-real.iam.gserviceaccount.com",
  privateKey:privateKey.export({type:"pkcs8",format:"pem"})});
const app=initializeApp({projectId,credential}), auth=getAuth(app), db=initializeFirestore(app,{preferRest:true});
const emulatorAuth=new OAuth2Client();
emulatorAuth.setCredentials({access_token:"owner"});
db.settings({authClient:emulatorAuth});
const match=createMatchHandler({db,auth,enabled:true,origin});
const decisions=[];
let dropDecision=false;
const api=httpServer(async (req,res)=>{
  try{
    const chunks=[];
    for await (const chunk of req) chunks.push(chunk);
    const body=Buffer.concat(chunks);
    const response=await match(new Request(apiOrigin+req.url,{method:req.method,headers:req.headers,
      ...(body.length?{body}:{})}));
    if(req.method==="POST" && req.url==="/staff-hiring-counter-decision" && response.ok){
      decisions.push({payload:JSON.parse(body),result:await response.clone().json()});
      if(dropDecision){dropDecision=false;res.destroy();return;}
    }
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  }catch(err){
    console.error("Demo HTTP adapter:",err.message);
    res.writeHead(500).end();
  }
});
const demoFirebase=fileURLToPath(new URL("../../tests/fixtures/staff-counter-demo-firebase.js",import.meta.url));
const vite=await viteServer({configFile:false,optimizeDeps:{entries:["tests/fixtures/staff-counter-demo.html"]},server:{host:"127.0.0.1",port:14119,strictPort:true},plugins:[
  {name:"staff-counter-emulator",enforce:"pre",resolveId(id,importer){
    if(id==="../services/firebase.js" && importer?.endsWith("/src/components/OffersScreen.jsx"))
      return demoFirebase;
  }},
]});
let browser;
const createUser=async(role,type,entityId,collection)=>{
  const email=role+"@example.test";
  const user=await auth.createUser({uid:"demo-"+role,email,emailVerified:true,password:"demo-only-password"});
  await db.doc("authAccounts/"+user.uid).set({active:true,type,entityId,revision:1});
  await db.doc("accountEntityOwners/"+collection+"_"+entityId).set({uid:user.uid,type,entityId});
  return user.uid;
};
const balance=async()=>(await db.doc("teams/demo-club").get()).data().balance;
const button=(page,name)=>page.getByRole("button",{name,exact:true});
const ready=async page=>{await page.getByTestId("listener").filter({hasText:"ready"}).waitFor({timeout:20000});};
const inbox=async(page,count)=>page.getByRole("heading",{name:"Caixa de Entrada ("+count+")",exact:true}).waitFor({timeout:20000});
async function makeOffer(uid,suffix){
  const signed=await fetch("http://127.0.0.1:19099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake",{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({token:await auth.createCustomToken(uid),returnSecureToken:true}),
  });
  assert.equal(signed.status,200);
  const {idToken}=await signed.json();
  const response=await match(new Request(apiOrigin+"/staff-hiring-request",{
    method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+idToken},
    body:JSON.stringify({requestId:"demo-original-"+suffix,staffId:"demo-staff",salary:3000.01,contract:2,clause:10000}),
  }));
  assert.equal(response.status,200,await response.clone().text());
  return (await response.json()).offerId;
}
try{
  await new Promise((resolve,reject)=>api.on("error",reject).listen(14120,"127.0.0.1",resolve));
  await vite.listen();
  const [clubUid]=await Promise.all([
    createUser("club","TEAM","demo-club","teams"),
    createUser("doctor","DOCTOR","demo-staff","users"),
    createUser("visitor","TEAM","demo-visitor","teams"),
    db.doc("serverConfig/matchAutomation").set({enabled:true,schemaVersion:1}),
    db.doc("teams/demo-club").set({name:"Clube demo",status:"ACTIVE",balance:20000}),
    db.doc("users/demo-staff").set({name:"Médico demo",type:"DOCTOR",status:"ACTIVE",teamId:"FREE",level:2}),
  ]);
  browser=await chromium.launch({...(
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?
      {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{}),
  });
  const allowed=new Set([origin,apiOrigin,"http://127.0.0.1:19099","http://127.0.0.1:18080"]);
  async function open(role){
    const context=await browser.newContext({viewport:{width:360,height:780},isMobile:true,hasTouch:true,
      serviceWorkers:"block"});
    await context.route("**/*",r=>allowed.has(new URL(r.request().url()).origin)?r.continue():r.abort());
    const page=await context.newPage();
    page.on("pageerror",e=>console.error(role+" page:",e.message));
    await page.goto(origin+"/tests/fixtures/staff-counter-demo.html?role="+role);
    await ready(page);
    await inbox(page,0);
    return page;
  }
  const [staff,club,visitor]=await Promise.all(["doctor","club","visitor"].map(open));
  const loadCounts=new Map([[staff,0],[club,0]]);
  for(const p of loadCounts.keys())p.on("load",()=>loadCounts.set(p,loadCounts.get(p)+1));
  for(const scenario of ["decline","accept"]){
    const id=await makeOffer(clubUid,scenario);
    await inbox(staff,1);
    assert.equal(await visitor.evaluate(id=>window.demo.readOffer(id),id),"permission-denied");
    await inbox(visitor,0);
    await button(staff,"NEGOCIAR").click();
    const salary=staff.getByRole("textbox",{name:"Salário da contraproposta"});
    await salary.fill("4.000,02");
    await staff.getByRole("textbox",{name:"Multa da contraproposta"}).fill("15.000,00");
    await staff.getByRole("combobox",{name:"Contrato (temporadas)"}).selectOption("3");
    assert.equal(await salary.inputValue(),"4.000,02");
    assert.ok(await staff.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await button(staff,"ENVIAR CONTRAPROPOSTA").click();
    await Promise.all([inbox(staff,0),inbox(club,1)]);
    const revised=(await db.doc("offers/"+id).get()).data();
    assert.deepEqual([revised.recipientId,revised.counterRevision,revised.salary,revised.contract,revised.clause],
      ["demo-club",1,4000.02,3,15000]);
    assert.equal(await balance(),20000);
    if(scenario==="decline"){
      await button(club,"RECUSAR CONTRAPROPOSTA").click();
      await inbox(club,0);
      assert.equal(await balance(),20000);
      assert.equal((await db.doc("offers/"+id).get()).data().status,"REJECTED");
    }else{
      dropDecision=true;
      await button(club,"ACEITAR CONDIÇÕES").click();
      await inbox(club,0);
      const first=decisions.at(-1);
      assert.equal(first.payload.offerId,id);
      assert.equal(first.result.duplicate,false);
      assert.equal(await balance(),15999.98);
      // The real listener removed the button after commit, even with the
      // response lost. Replay through the same authenticated browser client.
      assert.equal((await club.evaluate(payload=>window.demo.replayDecision(payload),first.payload)).duplicate,true);
      assert.deepEqual(decisions.at(-1).payload,first.payload);
      assert.equal(await balance(),15999.98);
      assert.equal((await db.doc("users/demo-staff").get()).data().teamId,"demo-club");
    }
  }
  assert.deepEqual([...loadCounts.values()],[0,0]);
  console.log("PASS: two mobile inboxes move the counter without reload; decline and single debit after dropped accept response. Foreign demo identity cannot read it.");
} finally {
  await browser?.close();
  await vite.close();
  await new Promise(resolve=>api.close(resolve));
  await db.terminate();
  await deleteApp(app);
}
