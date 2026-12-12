import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import { createMatchClient } from '../../src/services/match-client.js';

test('hiring client sends authenticated proposal and decision with only contract fields', async () => {
 const calls=[];
 const client=createMatchClient({
   auth:{currentUser:{getIdToken:async()=> 'test-token'}}, endpoint:'https://example.test',
   fetchImpl:async(url, options)=>{calls.push([url,options.headers.Authorization,JSON.parse(options.body)]);return Response.json({});},
 });
 const terms={requestId:'r1',staffId:'staff',salary:3000.01,contract:2,clause:10000};
 await client.requestStaffHiring({...terms, ignored:'client field'});
 await client.decideStaffHiring({requestId:'r2',offerId:'offer',accept:false});
 assert.deepEqual(calls,[
   ['https://example.test/staff-hiring-request','Bearer test-token',terms],
   ['https://example.test/staff-hiring-decision','Bearer test-token',{requestId:'r2',offerId:'offer',accept:false}],
 ]);
});

test('secure market forwards original hiring, reuses retry IDs and never calls legacy writes', async () => {
 const source=await readFile(new URL('../../src/actions/market.js',import.meta.url),'utf8');
 const calls=[],alerts=[];let id=0,fail=true,closed=false;
 const make=vm.runInNewContext(source.replace(/^import .*;$/gm,'').replace('export function','function')+'\ncreateMarketActions',{
   crypto:{randomUUID:()=> String(++id)}, alert:message=>alerts.push(message),
   db:{collection(){throw Error('Legacy database write attempted');}},
 });
 const context={automaticMatches:true, staffHiringRef:{current:{}}, setLoading(){},setModal(){closed=true;},
   coaches:[{id:'staff',name:'Alex',teamId:'FREE'}],user:{type:'USER',data:{id:'club'}},
   requestStaffHiring:async payload=>{calls.push({...payload});if(fail){fail=false;throw Error('Rede indisponível');}},
   decideStaffHiring:async payload=>calls.push({...payload}),
 };
 const market=make(context,{});
 await market.handleSendCoachOffer('staff','3000.01','2','10000');
 assert.equal(closed,false);
 await market.handleSendCoachOffer('staff','3000.01','2','10000');
 assert.equal(closed,true);
 assert.deepEqual(calls,[{requestId:'1',staffId:'staff',salary:3000.01,contract:2,clause:10000},{requestId:'1',staffId:'staff',salary:3000.01,contract:2,clause:10000}]);
 const decision=make({...context,user:{type:'COACH',data:{id:'staff'}}},{});
 const offer={id:'offer',coachId:'staff',type:'COACH_OFFER',status:'PENDING',serverCreated:true};
 await decision.handleFinalizeCoachContract(offer);
 await decision.rejectOffer(offer);
 await decision.handleCounterCoachOffer(offer,10,2,50);
 await decision.rejectOffer({...offer,serverCreated:false});
 assert.deepEqual(calls.slice(2),[{requestId:'2',offerId:'offer',accept:true},{requestId:'3',offerId:'offer',accept:false}]);
 assert.equal(alerts.some(message=>message.includes('Legacy database')),false);
});
