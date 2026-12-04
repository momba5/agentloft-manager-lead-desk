// AgentLoft Manager Lead Desk. Another Fabulous Creation by Omnishun.com, built for AgentLoft users. https://omnishun.com/
const fs=require('node:fs'), path=require('node:path');
const model=require('../shared/report-model.cjs');
const args=process.argv.slice(2), get=(flag,fallback)=>args.includes(flag)?args[args.indexOf(flag)+1]:fallback;
if(args.includes('--help')){console.log([
  'node report.cjs (--input snapshot.json | --sample) --mode MODE [options]',
  'MODE: daily|requests|opportunities|team|book|digest|lead|property|searches|trends|changes',
  '--sample             fictional demo data (never for real questions)',
  '--days 1|7|14|30     activity window (default 1)',
  '--owner all|mine|unassigned|ID   (default all)',
  '--self-owner ID      manager\'s own owner ID; defaults to the snapshot\'s self_owner_id',
  '--person ID          for --mode lead',
  '--limit N            for --mode book: most leads to list (default 100), highest priority first',
  '--per-owner N        for --mode digest: most leads per owner (default 5)',
  '--property REF       for --mode property',
  '--previous FILE      older same-scope snapshot, for --mode changes',
  '--full               raw lead objects instead of the compact summary (lead mode is always full)'
].join('\n'));process.exit(0);}
try {
  const input=get('--input',args.includes('--sample')?path.join(__dirname,'../shared/sample.json'):null);
  if(!input)throw new Error('Provide --input snapshot.json or explicitly select --sample.');
  const snapshot=JSON.parse(fs.readFileSync(input,'utf8')), previous=get('--previous');
  // My Leads: an explicit flag wins; otherwise the self ID the manager saved in config, copied into the snapshot at collection.
  const report=model.build(snapshot,{days:Number(get('--days','1')),owner:get('--owner','all'),selfOwnerId:get('--self-owner',snapshot.self_owner_id??undefined),previous:previous?JSON.parse(fs.readFileSync(previous,'utf8')):undefined});
  const mode=get('--mode','daily');let result;
  // Solo: every assigned lead belongs to the manager's own owner ID and no other owner is labeled. Then Claude speaks about "your leads", not a team.
  const selfId=get('--self-owner',snapshot.self_owner_id??null),assigned=new Set((snapshot.people||[]).filter(p=>p.assigned_user_id!=null).map(p=>String(p.assigned_user_id)));
  const solo=selfId!=null&&[...assigned].every(id=>id===String(selfId))&&Object.keys(snapshot.owners||{}).every(id=>id===String(selfId));
  const tz=report.timezone||snapshot.timezone||'UTC';
  const local=v=>{if(!v)return null;const d=new Date(typeof v==='number'?v:Date.parse(v));return Number.isNaN(d.getTime())?null:d.toLocaleString('en-US',{timeZone:tz,dateStyle:'medium',timeStyle:'short'});};
  if(mode==='digest'){
    // One group per current owner, for messaging each agent about their own active leads. Email is kept for that agent's own message only.
    const per=Math.max(1,Number(get('--per-owner','5'))||5),groups=new Map();
    for(const l of report.ranked){
      const id=l.person.assigned_user_id==null?null:String(l.person.assigned_user_id),k=id??'unassigned';
      if(!groups.has(k))groups.set(k,{owner_id:id,owner:l.owner,total:0,leads:[]});
      const g=groups.get(k);g.total++;if(g.leads.length>=per)continue;
      g.leads.push({id:l.person.id,name:l.person.name,stage:l.person.stage,
        opportunity:{kind:l.opportunity.kind,type:l.opportunity.type,why:l.opportunity.why,action:l.opportunity.action,date_local:local(l.opportunity.date)},
        requests:l.requests.map(r=>({type:r.type,date_local:local(r.created_at),message:r.message})),
        listing_views:l.views.filter(v=>v.property).length,page_views:l.views.filter(v=>!v.property).length,
        searches:l.searches.filter(s=>s.created_by_type==='person').map(s=>({title:s.title??null,criteria:s.criteria??null})),
        email:l.person.email||null,has_phone:!!l.person.phone});
    }
    result={per_owner:per,owners:[...groups.values()]};
  }
  else if(mode==='daily')result={metrics:report.metrics,actNow:report.actNow,opportunities:report.ranked,team:report.team,gaps:report.gaps};
  else if(mode==='requests')result=report.actNow;
  else if(mode==='opportunities')result=report.ranked;
  else if(mode==='team')result={team:report.team,gaps:report.gaps};
  else if(mode==='book'){const all=[...report.leads].sort((a,b)=>(b.score-a.score)||((b.latest||0)-(a.latest||0))),limit=Math.max(1,Number(get('--limit','100'))||100);result={total:all.length,shown:Math.min(limit,all.length),leads:all.slice(0,limit)};}
  else if(mode==='lead'){result=report.leads.find(l=>String(l.person.id)===get('--person'));if(!result)throw new Error('Lead not returned in the selected scope.');result={...result,draft:model.draft(result)};}
  else if(mode==='property')result=model.propertyInterest(report,get('--property'));
  else if(mode==='searches')result={covered:report.metrics.covered,total:report.metrics.total,withoutSearch:report.gaps.activeWithoutSearch,searches:report.leads.flatMap(l=>l.searches.map(s=>({...s,lead:l.person.name,owner:l.owner})))};
  else if(mode==='trends')result=report.trend;
  else if(mode==='changes')result=report.changes;
  else throw new Error('Unknown report mode.');
  // Compact view: one line of facts per lead, request text kept, contact values replaced by presence flags.
  const isLead=v=>v&&typeof v==='object'&&v.person&&typeof v.person==='object'&&Array.isArray(v.requests)&&'score' in v;
  const brief=l=>({id:l.person.id,name:l.person.name,owner:l.owner,stage:l.person.stage,active:l.active,score:l.score,
    opportunity:l.opportunity?{...l.opportunity,date_local:local(l.opportunity.date)}:null,
    requests:l.requests.map(r=>({id:r.id,type:r.type,date_local:local(r.created_at),message:r.message,listing:r.listing_id??null})),
    searches:l.searches.length,current_saves:l.saves.filter(s=>s.is_saved===true).length,views:l.views.length,comments:l.comments.length,
    has_email:!!l.person.email,has_phone:!!l.person.phone,latest_local:local(l.latest)});
  const compact=v=>isLead(v)?brief(v):Array.isArray(v)?v.map(compact):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,compact(x)])):v;
  if(mode!=='lead'&&mode!=='digest'&&!args.includes('--full')){
    // Gap lists only need to name the lead; the full summary is already in the ranked lists.
    if(result&&result.gaps)result={...result,gaps:Object.fromEntries(Object.entries(result.gaps).map(([k,v])=>[k,Array.isArray(v)?v.map(l=>isLead(l)?{id:l.person.id,name:l.person.name,owner:l.owner}:l):v]))};
    result=compact(result);
  }
  console.log(JSON.stringify({mode,sample:snapshot.sample===true,solo,assigned_owners:assigned.size,collected_at:report.end,collected_local:local(report.end),window_start:report.start,window_start_local:local(report.start),timezone:report.timezone,owner:report.owner,complete:report.complete,coverage:report.coverage,result},null,2));
}catch(error){console.error(error.message);process.exitCode=1;}
