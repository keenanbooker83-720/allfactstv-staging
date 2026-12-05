type NewsEnv = { FRED_API_KEY?: string; SEC_USER_AGENT?: string };
const firms = [{name:'Apple',cik:'0000320193'},{name:'Microsoft',cik:'0000789019'},{name:'Alphabet',cik:'0001652044'},{name:'NVIDIA',cik:'0001045810'},{name:'Amazon',cik:'0001018724'}];
const series = [{id:'UNRATE',name:'Unemployment rate',unit:'%'},{id:'FEDFUNDS',name:'Federal funds rate',unit:'%'},{id:'CPIAUCSL',name:'Consumer price index',unit:'index'},{id:'GDP',name:'Gross domestic product',unit:'billions USD'}];
type Item = {title:string; source:string; date:string; url:string; detail?:string};
async function json(url:string,agent?:string) {
  const r=await fetch(url,{headers:{Accept:'application/json',...(agent?{'User-Agent':agent}:{})},signal:AbortSignal.timeout(12000)});
  if(!r.ok) throw Error('Provider HTTP '+r.status);
  return r.json();
}
async function gdelt():Promise<Item[]> {
  const q=new URLSearchParams({query:'(world OR government OR economy OR business) sourcelang:english',mode:'artlist',format:'json',maxrecords:'50',sort:'datedesc',timespan:'24h'});
  const data=await json('https://api.gdeltproject.org/api/v2/doc/doc?'+q);
  return (data.articles||[]).filter((a:{url?:string})=>/^https?:\/\//i.test(a.url||'')).map((a:{title:string;domain:string;seendate:string;url:string})=>({title:a.title,source:a.domain,date:a.seendate,url:a.url}));
}
async function edgar(env:NewsEnv):Promise<Item[]> {
  if(!env.SEC_USER_AGENT) throw Error('SEC contact configuration required');
  const groups=await Promise.all(firms.map(async f=>{
    const data=await json('https://data.sec.gov/submissions/CIK'+f.cik+'.json',env.SEC_USER_AGENT);
    const r=data.filings.recent;
    return r.accessionNumber.slice(0,12).map((a:string,i:number)=>({title:f.name+' — '+r.form[i],source:'SEC EDGAR',date:r.filingDate[i],url:'https://www.sec.gov/Archives/edgar/data/'+Number(f.cik)+'/'+a.replace(/-/g,'')+'/'+encodeURIComponent(r.primaryDocument[i])}));
  }));
  return groups.flat().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,40);
}
async function fred(env:NewsEnv):Promise<Item[]> {
  if(!env.FRED_API_KEY) throw Error('FRED API key configuration required');
  return Promise.all(series.map(async s=>{
    const q=new URLSearchParams({series_id:s.id,api_key:env.FRED_API_KEY!,file_type:'json',sort_order:'desc',limit:'20'});
    const data=await json('https://api.stlouisfed.org/fred/series/observations?'+q);
    const v=data.observations.find((x:{value:string})=>x.value!=='.');
    if(!v) throw Error('No published observation for '+s.id);
    return {title:s.name,source:'FRED / original data provider',date:v.date,detail:v.value+' '+s.unit,url:'https://fred.stlouisfed.org/series/'+s.id};
  }));
}
export async function newsApi(path:string,env:NewsEnv):Promise<Response> {
  const feeds:Record<string,()=>Promise<Item[]>>={'/api/news/gdelt':gdelt,'/api/news/sec':()=>edgar(env),'/api/news/fred':()=>fred(env)};
  const loader=feeds[path];
  if(!loader)return Response.json({error:'Unknown news feed'},{status:404});
  try {
    const items=await loader();
    return Response.json({items,fetchedAt:new Date().toISOString()},{headers:{'Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff'}});
  } catch(e) {
    const msg=e instanceof Error?e.message:'Provider unavailable';
    return Response.json({error:msg.includes('configuration required')?msg:'Provider temporarily unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});
  }
}
