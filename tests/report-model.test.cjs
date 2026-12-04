const {test}=require('node:test'),assert=require('node:assert/strict');
const model=require('../skills/agentloft-manager-lead-desk/shared/report-model.cjs'),sample=require('../skills/agentloft-manager-lead-desk/shared/sample.json'),previous=require('../skills/agentloft-manager-lead-desk/shared/sample-previous.json');
const copy=()=>JSON.parse(JSON.stringify(sample));
test('same distinct people produce team totals and disjoint personal/owner books',()=>{
 const all=model.build(sample),mine=model.build(sample,{owner:'mine',selfOwnerId:7}),maya=model.build(sample,{owner:'18'}),jordan=model.build(sample,{owner:'29'}),unassigned=model.build(sample,{owner:'unassigned'});
 assert.equal(all.leads.length,12);assert.equal(mine.leads.length,4);
 assert.equal(mine.leads.length+maya.leads.length+jordan.leads.length+unassigned.leads.length,all.leads.length);
 assert.equal(all.metrics.active,mine.metrics.active+maya.metrics.active+jordan.metrics.active+unassigned.metrics.active);
 assert.equal(new Set(all.ranked.map(l=>l.person.id)).size,all.ranked.length);
});
test('My Leads cannot silently mean nobody without configured self owner',()=>assert.throws(()=>model.build(sample,{owner:'mine'}),/self owner ID/));
test('showing request wins, score is bounded and view is counted once',()=>{
 const s=copy(),a=model.build(s).leads.find(l=>l.person.id===101);assert.equal(a.opportunity.kind,'request');assert.equal(a.score,100);
 const j=model.build(s).leads.find(l=>l.person.id===109);assert.equal(j.parts.listingViews,2);assert.equal(j.parts.otherPageViews,0);
 s.views.push(...Array.from({length:100},(_,i)=>({id:9000+i,person_id:109,url:'https://example.invalid/property/demo-101',property:'DEMO-101',created_at:s.collected_at})));
 const l=model.build(s).leads.find(l=>l.person.id===109);assert.equal(l.viewPoints,40);assert.equal(l.score,40);
});
test('agent-created searches and agent comments are not new buyer activity',()=>{
 const s=copy();s.views=[];s.inquiries=[];s.saves=[];s.searches=[{id:1,person_id:111,created_by_type:'user',created_at:s.collected_at}];s.comments=[{id:2,person_id:111,admin_user_id:18,created_at:s.collected_at,comment:'Agent note'}];
 const r=model.build(s);assert.equal(r.metrics.active,0);assert.equal(r.ranked.length,0);assert.equal(r.metrics.newSearches,0);
});
test('an omitted comment author is unknown, not a lead comment',()=>{
 const s=copy();s.views=[];s.inquiries=[];s.saves=[];s.searches=[];s.comments=[{id:1,person_id:111,created_at:s.collected_at,comment:'Unknown author'}];assert.equal(model.build(s).ranked.length,0);
});
test('current unsaved records are excluded',()=>{
 const r=model.build(sample,{days:7});assert.equal(r.leads.find(l=>l.person.id===109).saves.length,0);
});
test('archived stages come only from the manager config',()=>{
 const s=copy();delete s.archived_stages;const none=model.build(s);assert.equal(none.gaps.archivedActive,null);assert.ok(!none.ranked.some(l=>l.opportunity.type==='Reactivation candidate'));
 const own=copy();own.archived_stages=['Inactive Example'];own.people=own.people.map(p=>p.stage==='Closed Out'?{...p,stage:'Inactive Example'}:p);const r=model.build(own);assert.ok(Array.isArray(r.gaps.archivedActive));
});
test('a single recent page view does not become a repeat-interest opportunity',()=>{
 const s=copy();s.views=[{id:1,person_id:108,url:'https://example.invalid/property/one',property:'DEMO-101',created_at:s.collected_at}];s.inquiries=[];s.saves=[];s.searches=[];s.comments=[];
 const r=model.build(s);assert.equal(r.metrics.active,1);assert.equal(r.ranked.length,0);
});
test('repeated views on one ET date do not become cross-date repeat interest',()=>{
 const s=copy();s.views=[{id:1,person_id:108,url:'https://example.invalid/property/one',property:'DEMO-101',created_at:'2026-12-02T06:00:00Z'},{id:2,person_id:108,url:'https://example.invalid/property/one',property:'DEMO-101',created_at:'2026-12-02T20:00:00Z'}];s.inquiries=[];s.saves=[];s.searches=[];s.comments=[];assert.equal(model.build(s).ranked.length,0);
});
test('partial collections cannot certify a complete report, history or snapshot comparison',()=>{
 const s=copy();s.coverage.views.complete=false;const r=model.build(s,{previous});assert.equal(r.complete,false);assert.equal(r.trend[0].active,null);
 s.coverage.people.complete=false;assert.equal(model.build(s,{previous}).changes.available,false);
});
test('missing collections remain incomplete even when metadata incorrectly claims complete',()=>{
 const s=copy();delete s.views;const r=model.build(s);assert.equal(r.complete,false);assert.equal(r.coverage.find(x=>x.name==='views').complete,false);
});
test('first run, scope mismatch and future baseline return unknown comparison',()=>{
 assert.equal(model.build(sample).changes.available,false);assert.equal(model.build(sample,{previous:{...previous,scope_id:'different'}}).changes.available,false);assert.equal(model.build(sample,{previous:sample}).changes.available,false);
});
test('observed owner, stage, search and saved-state changes keep separate meanings',()=>{
 const c=model.build(sample,{previous}).changes;assert.equal(c.available,true);
 for(const type of ['Owner changed','Stage changed','Search setup changed','Saved state changed','Newly returned lead','New search record'])assert(c.items.some(x=>x.type===type),type);
});
test('matching property interest uses the supplied reference; a different one stays empty',()=>{
 const r=model.build(sample,{days:7});assert(model.propertyInterest(r,'DEMO-202').some(x=>x.lead.person.id===107));assert.equal(model.propertyInterest(r,'UNKNOWN').length,0);
});
test('native record duplication does not inflate events or priority',()=>{
 const s=copy();s.views.push({...s.views[0]});s.inquiries.push({...s.inquiries[0]});s.people.push({...s.people[0]});
 assert.deepEqual(model.build(s).metrics,model.build(sample).metrics);
});
test('current coverage denominator counts leads, not number of search records',()=>{
 const r=model.build(sample);assert.equal(r.metrics.covered,7);assert.equal(r.metrics.total,12);
});
test('draft is relevant to the request and produces no action',()=>{
 const l=model.build(sample).leads.find(l=>l.person.id===103),draft=model.draft(l);assert(draft.includes('home’s value'));assert.equal(typeof draft,'string');
});
test('missing required comparison data cannot be repaired by optimistic metadata',()=>{
 const s=copy();delete s.searches;assert.equal(model.build(s,{previous}).changes.available,false);
});
test('non-native record IDs are rejected before they reach interface attributes',()=>{
 const s=copy();s.people[0].id='1\" onclick=\"bad';assert.throws(()=>model.build(s),/numeric native IDs/);
});
test('history outside the covered window stays unknown, while a covered day has counts',()=>{
 const s=copy();s.coverage.views.from='2026-12-01T20:59:59Z';
 const daily=model.build(s);assert.equal(daily.complete,true);assert.equal(daily.trend[0].active,null);assert.notEqual(daily.trend.at(-1).active,null);
 const fortnight=model.build(s,{days:14});assert.equal(fortnight.complete,false);
});
