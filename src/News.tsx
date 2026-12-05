import { useEffect, useState } from 'react';
import './News.css';
const channels = [
  {id:'gdelt',name:'World News',provider:'GDELT',description:'International headlines from news publishers worldwide.',mark:'WORLD'},
  {id:'sec',name:'Corporate News',provider:'SEC EDGAR',description:'Official filings from selected major U.S. companies.',mark:'BUSINESS'},
  {id:'fred',name:'Economic News',provider:'FRED',description:'Published U.S. economic indicators and financial statistics.',mark:'ECONOMY'}
];
type Item={title:string;source:string;date:string;url:string;detail?:string};
export default function News({search=''}:{search?:string}){
  const id=window.location.pathname.split('/').filter(Boolean)[1];
  const channel=channels.find(c=>c.id===id);
  const [items,setItems]=useState<Item[]>([]);
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(!!channel);
  const [fetched,setFetched]=useState('');
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    if(!channel)return;
    const abort=new AbortController();
    setLoading(true);setError('');
    fetch('/api/news/'+channel.id,{signal:abort.signal}).then(async r=>{
      const data=await r.json();
      if(!r.ok)throw Error(data.error||'Feed unavailable');
      if(!abort.signal.aborted){setItems(data.items||[]);setFetched(data.fetchedAt||'');}
    }).catch(e=>{if(!abort.signal.aborted){setError(e.message);setItems([]);}}).finally(()=>{if(!abort.signal.aborted)setLoading(false);});
    return ()=>abort.abort();
  },[channel,refresh]);
  const matches=(s:string)=>s.toLowerCase().includes(search.trim().toLowerCase());
  return <section className="body-content news-content">
    <div className="eyebrow eyebrow-dark"><span/> ALL FACTS TV / NEWS</div>
    <h1>{channel?channel.name:'News'}</h1>
    {!channel?<><p>Choose a channel to read current reporting, corporate filings or economic data.</p>
      <div className="news-grid">{channels.filter(c=>matches(c.name+' '+c.provider+' '+c.description)).map(c=><a key={c.id} className="news-product" href={'/news/'+c.id+'/'}><div className="news-cover"><span>ALL FACTS TV</span><b>{c.mark}</b><small>{c.provider}</small></div><h2>{c.name}</h2><p>{c.description}</p><span className="news-action">Open channel ›</span></a>)}</div></>:<>
      <a className="news-back" href="/news/">‹ All news channels</a>
      <p>{channel.description} Source: {channel.provider}.</p>
      <button className="outline-btn" disabled={loading} onClick={()=>setRefresh(n=>n+1)}>Refresh feed</button>
      {loading&&<p role="status">Loading feed…</p>}
      {error&&<p role="alert">{error}. Please try again later.</p>}
      {!loading&&!error&&<><p className="news-time">Retrieved {fetched?new Date(fetched).toLocaleString():'—'} · Source dates may differ.</p>
      <div className="news-items">{items.filter(i=>matches(i.title+' '+i.source)).map((item,i)=><article className="news-entry" key={item.url+i}><small>{item.source} · {item.date}</small><h2><a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a></h2>{item.detail&&<strong>{item.detail}</strong>}<a className="news-action" href={item.url} target="_blank" rel="noopener noreferrer">View original source ↗</a></article>)}</div>
      {!items.length&&<p>No current records returned by the provider.</p>}</>}
    </>}
  </section>;
}
