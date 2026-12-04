// AgentLoft Manager Lead Desk. Another Fabulous Creation by Omnishun.com, built for AgentLoft users. https://omnishun.com/
/* Shared by the dashboard preview and candidate skills. No network access. */
(function (scope) {
  'use strict';
  const DAY=86400000, collections=['people','views','inquiries','saves','searches','comments'];
  const key=x=>String(x), time=x=>Date.parse(x||'') || 0;
  const unique=rows=>Array.from(new Map((rows||[]).map(r=>{if(!/^\d+$/.test(key(r.id))||!Number.isSafeInteger(Number(r.id)))throw new Error('Records need numeric native IDs.');return [key(r.id),r];})).values());
  const dateKey=(value,zone)=>new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:zone}).format(new Date(value));
  function source(input) {
    const s={...input};
    collections.forEach(c=>{s[c]=unique(input[c]);});
    s.properties=input.properties||{}; s.owners=input.owners||{};
    // Archived stage names are the manager's own labels from config.json; AgentLoft's docs give no fixed list.
    s.archived_stages=Array.isArray(input.archived_stages)?input.archived_stages.map(String):[];
    s.coverage=Object.fromEntries(collections.map(c=>[c,{...input.coverage?.[c],complete:Array.isArray(input[c])&&input.coverage?.[c]?.complete===true}]));
    return s;
  }
  function changes(current,previous) {
    if(!previous)return {available:false,reason:'First review: a previous snapshot is needed.',items:[]};
    if(!current.scope_id||current.scope_id!==previous.scope_id)return {available:false,reason:'Snapshot scope could not be matched.',items:[]};
    if(time(previous.collected_at)>=time(current.collected_at))return {available:false,reason:'The comparison must be older than this snapshot.',items:[]};
    if(!['people','searches','saves'].every(c=>current.coverage?.[c]?.complete===true&&previous.coverage?.[c]?.complete===true))return {available:false,reason:'Both snapshots need complete people, searches and save collections.',items:[]};
    const items=[], oldPeople=new Map(unique(previous.people).map(p=>[key(p.id),p]));
    const label=id=>current.owners[key(id)]||(id==null?'Unassigned':'Owner '+id);
    current.people.forEach(p=>{
      const old=oldPeople.get(key(p.id));
      if(!old){items.push({person_id:p.id,type:'Newly returned lead',text:p.name+' is present in this snapshot and absent from the previous one.'});return;}
      ['assigned_user_id','stage','is_subscribed'].forEach(field=>{
        if(Object.hasOwn(p,field)&&Object.hasOwn(old,field)&&p[field]!==old[field])items.push({person_id:p.id,type:field==='assigned_user_id'?'Owner changed':field==='stage'?'Stage changed':'Subscription changed',text:field==='assigned_user_id'?label(old[field])+' to '+label(p[field]):String(old[field])+' to '+String(p[field])});
      });
    });
    ['searches','saves'].forEach(collection=>{
      const old=new Map(unique(previous[collection]).map(x=>[key(x.id),x]));
      current[collection].forEach(x=>{
        const before=old.get(key(x.id));if(!before){items.push({person_id:x.person_id,type:time(x.created_at)>time(previous.collected_at)?'New '+(collection==='saves'?'save record':'search record'):'Newly returned record',text:collection==='saves'?'Saved-property record; current saved state '+String(x.is_saved)+'.':(x.created_by_type==='person'?'Lead-created':'Agent-created')+' search: '+x.title});return;}
        const fields=collection==='saves'?['is_saved']:['criteria','frequency'];
        fields.forEach(f=>{if(Object.hasOwn(x,f)&&Object.hasOwn(before,f)&&JSON.stringify(x[f])!==JSON.stringify(before[f]))items.push({person_id:x.person_id,type:collection==='saves'?'Saved state changed':'Search setup changed',text:f+': '+String(before[f])+' to '+String(x[f])});});
      });
    });
    const present=new Set(current.people.map(p=>key(p.id)));
    oldPeople.forEach(p=>{if(!present.has(key(p.id)))items.push({person_id:p.id,type:'No longer returned',text:'Absent from this snapshot; deletion or changed visibility is unestablished.'});});
    return {available:true,from:previous.collected_at,to:current.collected_at,items};
  }
  function build(raw,options={}) {
    const s=source(raw), end=time(options.now||s.collected_at), days=Number(options.days||1), zone=s.timezone||'America/New_York';
    if(!end||![1,7,14,30].includes(days))throw new Error('Valid snapshot date and 1, 7, 14 or 30 day window required.');
    if(options.owner==='mine'&&options.selfOwnerId==null)throw new Error('My Leads needs a manager-confirmed self owner ID.');
    const start=end-days*DAY, recent=r=>time(r.created_at)>start&&time(r.created_at)<=end;
    const owner=options.owner==='mine'?key(options.selfOwnerId):options.owner||'all';
    const people=s.people.filter(p=>owner==='all'||(owner==='unassigned'?p.assigned_user_id==null:key(p.assigned_user_id)===key(owner)));
    const ids=new Set(people.map(p=>key(p.id))), belongs=r=>ids.has(key(r.person_id));
    const available=c=>s.coverage[c]?.complete===true&&Array.isArray(raw[c]);
    const complete=c=>available(c)&&(!s.coverage[c]?.from||time(s.coverage[c].from)<=start);
    const coveredDay=(date,c)=>available(c)&&(!s.coverage[c]?.from||date>dateKey(s.coverage[c].from,zone));
    const coverage=collections.map(c=>({name:c,complete:complete(c),from:s.coverage[c]?.from||null,to:s.coverage[c]?.to||null}));
    const completeAll=coverage.every(x=>x.complete), eligibleView=r=>!!r.url, archived=new Set(s.archived_stages);
    const views=s.views.filter(r=>belongs(r)&&eligibleView(r)), req=s.inquiries.filter(r=>belongs(r)&&recent(r));
    const saved=s.saves.filter(r=>belongs(r)&&r.is_saved===true), newSaves=saved.filter(recent);
    const newSearches=s.searches.filter(r=>belongs(r)&&r.created_by_type==='person'&&recent(r));
    const leadComments=s.comments.filter(r=>belongs(r)&&r.admin_user_id===null&&recent(r));
    const ownerName=id=>id==null?'Unassigned':s.owners[key(id)]||'Owner '+id;
    const title=id=>s.properties[id]?.title||'Recorded property reference';
    const showing=r=>['request-a-showing','take-a-tour'].includes(r.type);
    const seller=r=>['home-worth-check','free-market-analysis','unlock-home-value'].includes(r.type);
    const activeIds=new Set([...views.filter(recent),...req,...newSaves,...newSearches,...leadComments].map(r=>key(r.person_id)));
    const leads=people.map(person=>{
      const own=r=>key(r.person_id)===key(person.id), vv=views.filter(own), windowViews=vv.filter(recent);
      const rr=req.filter(own).sort((a,b)=>Number(showing(b))-Number(showing(a))||time(b.created_at)-time(a.created_at));
      const ss=s.searches.filter(own), nn=newSearches.filter(own), homes=saved.filter(own), added=newSaves.filter(own), cc=leadComments.filter(own);
      const latest=Math.max(0,...[...windowViews,...rr,...nn,...added,...cc].map(r=>time(r.created_at)));
      const parts={showingRequests:rr.filter(showing).length*100,otherRequests:rr.filter(r=>!showing(r)).length*80,newSaveRecords:added.length*10,leadCreatedSearches:nn.length*10,listingViews:windowViews.filter(v=>v.property).length*2,otherPageViews:windowViews.filter(v=>!v.property).length};
      const viewPoints=Math.min(40,parts.listingViews+parts.otherPageViews), score=Math.min(100,parts.showingRequests+parts.otherRequests+parts.newSaveRecords+parts.leadCreatedSearches+viewPoints);
      let opportunity=null;
      if(rr.length){const r=rr[0];opportunity={kind:'request',type:showing(r)?'Showing request':seller(r)?'Seller inquiry':r.type==='property-question'?'Property question':'Contact request',why:r.message||'A request was submitted.',date:r.created_at,action:showing(r)?'Confirm preferred times and check showing availability.':seller(r)?'Confirm the property and selling timeline; offer a valuation conversation.':r.type==='property-question'?'Verify the property detail and address the question.':person.assigned_user_id==null?'Confirm ownership and clarify the lead’s next step.':'Clarify their needs and agree on the next step.'};}
      else if(archived.has(person.stage)&&activeIds.has(key(person.id)))opportunity={kind:'signal',type:'Reactivation candidate',why:'Fresh recorded activity on a currently archived lead.',date:new Date(latest).toISOString(),action:'Confirm the current stage and whether their plans have changed.'};
      else if(nn.length)opportunity={kind:'signal',type:'New search',why:nn[0].title+' · '+nn[0].criteria,date:nn[0].created_at,action:'Confirm their search criteria and buying timeline.'};
      else if(added.length)opportunity={kind:'signal',type:'Home saved',why:'A new current-save record for '+title(added[0].listing_id)+'.',date:added[0].created_at,action:'Ask what appeals to them and whether they need more information.'};
      else if(cc.length)opportunity={kind:'signal',type:'Search refinement',why:cc[0].comment,date:cc[0].created_at,action:'Discuss the feedback and confirm whether the search needs adjusting.'};
      else if(windowViews.length){
        const groups=new Map(); vv.filter(v=>time(v.created_at)>end-14*DAY&&time(v.created_at)<=end).forEach(v=>{const reference=v.property||v.url;if(!groups.has(reference))groups.set(reference,[]);groups.get(reference).push(v);});
        const repeated=Array.from(groups.entries()).find(([,rows])=>rows.some(recent)&&new Set(rows.map(v=>dateKey(v.created_at,zone))).size>=2);
        if(repeated){const knownProperty=!!repeated[1][0].property;opportunity={kind:'signal',type:knownProperty?'Repeat property interest':'Repeat page interest',why:repeated[1].length+' recorded views across multiple dates in the last 14 days: '+(knownProperty?title(repeated[0]):repeated[1][0].page_title||repeated[0])+'.',date:new Date(latest).toISOString(),action:knownProperty?'Ask whether this home fits their plans and if they need help evaluating it.':'Confirm what information would be useful for their current plans.'};}
      }
      return {person,owner:ownerName(person.assigned_user_id),active:activeIds.has(key(person.id)),score,parts,viewPoints,opportunity,requests:rr,searches:ss,saves:homes,views:windowViews,comments:s.comments.filter(own),latest};
    });
    const ranked=leads.filter(l=>l.opportunity).sort((a,b)=>Number(b.opportunity.kind==='request')-Number(a.opportunity.kind==='request')||b.score-a.score||b.latest-a.latest||a.person.name.localeCompare(b.person.name));
    const groups=Array.from(new Set([...Object.keys(s.owners),...people.map(p=>p.assigned_user_id==null?'unassigned':key(p.assigned_user_id))]));
    const team=groups.map(id=>{const book=leads.filter(l=>id==='unassigned'?l.person.assigned_user_id==null:key(l.person.assigned_user_id)===id);return {id,name:id==='unassigned'?'Unassigned':ownerName(id),leads:book.length,active:book.filter(l=>l.active).length,requests:book.filter(l=>l.requests.length).length,opportunities:book.filter(l=>l.opportunity).length,covered:book.filter(l=>l.searches.length).length};}).filter(g=>owner==='all'||g.id===key(owner));
    const dates=Array.from({length:14},(_,i)=>dateKey(end-(13-i)*DAY,zone));
    const trend=dates.map(date=>{
      const match=r=>dateKey(r.created_at,zone)===date&&time(r.created_at)<=end;
      const v=views.filter(match),r=s.inquiries.filter(belongs).filter(match),h=saved.filter(match),se=s.searches.filter(x=>belongs(x)&&x.created_by_type==='person').filter(match),c=s.comments.filter(x=>belongs(x)&&x.admin_user_id===null).filter(match);
      const known=collections.every(c=>coveredDay(date,c));
      return {date,active:known?new Set([...v,...r,...h,...se,...c].map(x=>key(x.person_id))).size:null,views:coveredDay(date,'views')?v.length:null,inquiries:coveredDay(date,'inquiries')?r.length:null,saves:coveredDay(date,'saves')?h.length:null,searches:coveredDay(date,'searches')?se.length:null};
    });
    const gaps={unassigned:leads.filter(l=>l.person.assigned_user_id==null),unmapped:leads.filter(l=>l.person.assigned_user_id!=null&&!s.owners[key(l.person.assigned_user_id)]),activeWithoutSearch:leads.filter(l=>l.active&&!l.searches.length),missingPhone:leads.filter(l=>!l.person.phone),archivedActive:archived.size?leads.filter(l=>l.active&&archived.has(l.person.stage)):null};
    const difference=changes(s,options.previous?source(options.previous):null);
    difference.items=difference.items.filter(x=>ids.has(key(x.person_id))||owner==='all');
    return {snapshot:s,days,start:new Date(start).toISOString(),end:new Date(end).toISOString(),timezone:zone,owner,complete:completeAll,coverage,leads,ranked,actNow:ranked.filter(l=>l.opportunity.kind==='request'),team,trend,gaps,changes:difference,metrics:{active:activeIds.size,inquiries:req.length,newSaves:newSaves.length,newSearches:newSearches.length,views:views.filter(recent).length,covered:leads.filter(l=>l.searches.length).length,total:leads.length}};
  }
  function propertyInterest(report,reference) {
    return report.leads.map(l=>({lead:l,views:l.views.filter(v=>v.property===reference),saves:l.saves.filter(x=>x.listing_id===reference),requests:l.requests.filter(x=>x.listing_id===reference),comments:l.comments.filter(x=>x.listing_id===reference)})).filter(x=>x.views.length+x.saves.length+x.requests.length+x.comments.length);
  }
  function draft(lead) {
    const first=lead.person.name.split(' ')[0], request=lead.requests[0];
    if(request&&['request-a-showing','take-a-tour'].includes(request.type))return 'Hi '+first+', thanks for asking to see this home. What day and time would work for you? I can check availability and help arrange the next step.';
    if(request&&['home-worth-check','free-market-analysis','unlock-home-value'].includes(request.type))return 'Hi '+first+', thanks for asking about your home’s value. What would you most like to understand about pricing or timing? I can help you plan the next step.';
    if(request?.type==='property-question')return 'Hi '+first+', thanks for your question about the home. Let me verify that detail for you. Is there anything else you would like to know?';
    return 'Hi '+first+', how are your plans coming along? Let me know if your search or timing has changed, and I can help you work through the next step.';
  }
  const api={build,changes,propertyInterest,draft,source};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else scope.AgentLoftReport=api;
})(typeof globalThis!=='undefined'?globalThis:this);
