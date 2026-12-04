const {test}=require('node:test'),assert=require('node:assert/strict'),{execFileSync,spawnSync}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const base=path.join(__dirname,'..','skills','agentloft-manager-lead-desk'),script=path.join(base,'scripts/report.cjs');
const run=(...a)=>JSON.parse(execFileSync(process.execPath,[script,...a],{encoding:'utf8'}));
test('book lists every lead in scope, capped and highest priority first',()=>{
 const all=run('--sample','--mode','book');assert.equal(all.result.total,12);assert.equal(all.result.shown,12);
 const scores=all.result.leads.map(l=>l.score);assert.deepEqual(scores,[...scores].sort((a,b)=>b-a));
 const top=run('--sample','--mode','book','--limit','3');assert.equal(top.result.total,12);assert.equal(top.result.leads.length,3);
});
test('My Leads falls back to the self owner saved in the snapshot, and still refuses without one',()=>{
 const mine=run('--sample','--mode','book','--owner','mine');assert.equal(mine.result.total,4);assert.ok(mine.result.leads.every(l=>l.owner==='You'));
 const tmp=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'lead-desk-')),'noself.json');
 const s=JSON.parse(fs.readFileSync(path.join(base,'shared/sample.json'),'utf8'));s.self_owner_id=null;fs.writeFileSync(tmp,JSON.stringify(s));
 const r=spawnSync(process.execPath,[script,'--input',tmp,'--mode','daily','--owner','mine'],{encoding:'utf8'});
 assert.equal(r.status,1);assert.match(r.stderr,/self owner ID/);
 assert.equal(run('--input',tmp,'--mode','book','--owner','mine','--self-owner','7').result.total,4);
});
test('compact output keeps request text and local times but no contact values',()=>{
 const d=run('--sample','--mode','daily');const avery=d.result.actNow.find(l=>l.id===101);
 assert.equal(d.collected_local,'Dec 2, 2026, 4:00 PM');assert.equal(avery.opportunity.date_local,'Dec 2, 2026, 9:00 AM');
 assert.equal(avery.requests[0].message,'Could we arrange a time to see this home?');assert.equal(avery.has_email,true);
 const text=JSON.stringify(d);assert.ok(!text.includes('@example.invalid'));
 assert.ok(d.result.gaps.activeWithoutSearch.every(g=>Object.keys(g).join()==='id,name,owner'));
 assert.equal(run('--sample','--mode','book','--owner','mine').result.leads.find(l=>l.id===110).latest_local,null);
});
test('--full and lead mode keep raw records',()=>{
 assert.equal(typeof run('--sample','--mode','daily','--full').result.actNow[0].person,'object');
 const lead=run('--sample','--mode','lead','--person','101');assert.equal(lead.result.person.id,101);assert.ok(lead.result.draft.length>20);
});
test('digest groups active leads by current owner, requests first, capped per owner',()=>{
 const d=run('--sample','--mode','digest','--per-owner','2');const owners=d.result.owners;
 const jordan=owners.find(g=>g.owner_id==='29');assert.equal(jordan.owner,'Jordan Ellis');assert.equal(jordan.total,3);assert.equal(jordan.leads.length,2);
 assert.equal(jordan.leads[0].opportunity.kind,'request');assert.equal(jordan.leads[0].opportunity.date_local,'Dec 2, 2026, 10:30 AM');
 const unassigned=owners.find(g=>g.owner_id===null);assert.equal(unassigned.owner,'Unassigned');assert.deepEqual(unassigned.leads.map(l=>l.id),[112]);
 const avery=owners.find(g=>g.owner_id==='7').leads.find(l=>l.id===101);
 assert.equal(avery.email,'avery@example.invalid');assert.equal(avery.listing_views,1);assert.deepEqual(avery.searches,[{title:'Coastal district',criteria:'3+ beds · up to $650,000'}]);
 assert.ok(owners.flatMap(g=>g.leads).every(l=>l.opportunity&&'has_phone' in l));
 const mine=run('--sample','--mode','digest','--owner','mine');assert.deepEqual(mine.result.owners.map(g=>g.owner_id),['7']);
});
test('solo is true only when every assigned lead is the manager\'s own and no other owner is named',()=>{
 const team=run('--sample','--mode','team');assert.equal(team.solo,false);assert.equal(team.assigned_owners,3);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lead-desk-')),s=JSON.parse(fs.readFileSync(path.join(base,'shared/sample.json'),'utf8'));
 for(const p of s.people)if(p.assigned_user_id!=null)p.assigned_user_id=7;s.owners={'7':'You'};
 const one=path.join(dir,'solo.json');fs.writeFileSync(one,JSON.stringify(s));
 const r=run('--input',one,'--mode','team');assert.equal(r.solo,true);assert.equal(r.assigned_owners,1);assert.deepEqual(r.result.team.map(t=>t.name),['You','Unassigned']);
 assert.equal(run('--input',one,'--mode','digest').result.owners.filter(g=>g.owner_id!==null).length,1);
 s.owners={'7':'You','18':'Maya Brooks'};const named=path.join(dir,'named.json');fs.writeFileSync(named,JSON.stringify(s));
 assert.equal(run('--input',named,'--mode','team').solo,false);
 s.owners={'7':'You'};s.self_owner_id=null;const noself=path.join(dir,'noself.json');fs.writeFileSync(noself,JSON.stringify(s));
 assert.equal(run('--input',noself,'--mode','team').solo,false);
});
