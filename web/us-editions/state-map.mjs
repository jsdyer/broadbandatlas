const $=id=>document.getElementById('us-'+id);
const svg=$('map'), select=$('state'), tech=$('tech'), mode=$('mode'), speed=$('speed'), area=$('area');
const ns='http://www.w3.org/2000/svg', format=new Intl.NumberFormat('en-US');
const colors=['#dbeaf2','#aacfe4','#6ba8c8','#347a9e','#164d70'];
const namesForTech={'Any Terrestrial':'All terrestrial (no satellite)','Any Technology':'Any, including satellite','Fiber':'Fibre','Fiber to the Premises':'Fibre to the premises'};
const pct=value=>value>0&&value<0.0005?'<0.1%':value<1&&value>=.9995?'>99.9%':(100*value).toFixed(1)+'%';
async function json(path){const r=await fetch(path);if(!r.ok)throw Error();return r.json();}
async function load(){
  const [shapes,record,data]=await Promise.all([json('state-shapes.json'),json('../sources/fcc-states.json'),json('../sources/fcc-summary.json')]);
  const names=Object.fromEntries(shapes.map(s=>[s.id,s.name]));
  Object.assign(names,{'60':'American Samoa','66':'Guam','69':'Northern Mariana Islands','72':'Puerto Rico','78':'U.S. Virgin Islands'});
  const params=new URLSearchParams(location.search);
  function choose(el,value,backup){el.value=[...el.options].some(o=>o.value===value)?value:backup;}
  for(const [id,name] of Object.entries(names).sort((a,b)=>a[1].localeCompare(b[1])))select.add(new Option(name,id));
  for(const tier of data.tiers)speed.add(new Option(tier.replace('_','/'),tier));
  choose(select,params.get('state'),'53');choose(area,params.get('area'),'Total');choose(speed,params.get('speed'),'100_20');
  choose(mode,params.get('mode'),params.has('tech')?'files':'share');
  const previous={files:'Fiber to the Premises',share:'Any Terrestrial'};
  if(params.get('tech'))previous[mode.value]=params.get('tech');
  function options(){
    const files=mode.value==='files';
    const techs=[...new Set(files?Object.values(record.states).flatMap(Object.keys):Object.values(data.states).flatMap(r=>Object.keys(r.Total.shares)))].sort();
    tech.replaceChildren(...techs.map(t=>new Option(namesForTech[t]||t,t)));
    choose(tech,previous[mode.value],techs[0]);
    speed.parentElement.hidden=area.parentElement.hidden=files;
    $('about').textContent=files?'Each row represents one provider reporting service at a location. More people or more providers can mean more rows. Choose residential availability to compare coverage.':'Compare the share of residential units where a provider reports service at the selected speed or faster. Terrestrial service excludes satellite. This measures availability, not subscriptions or measured speeds.';
    const bins=files?['<10k','10k–99k','100k–999k','1m–4.9m','5m+']:['<60%','60–<80%','80–<90%','90–<95%','95–100%'];
    $('legend').replaceChildren(...[...bins,'No data'].map((s,i)=>{
      const span=document.createElement('span');span.style.background=colors[i]||'#c9c9c9';span.style.color=i===3||i===4?'white':'#142538';span.textContent=s;return span;
    }));
  }
  const paths=new Map();
  for(const s of shapes){
    const path=document.createElementNS(ns,'path');path.setAttribute('d',s.d);
    path.append(document.createElementNS(ns,'title'));
    path.addEventListener('click',()=>{select.value=s.id;render();});svg.append(path);paths.set(s.id,path);
  }
  function render(){
    const state=select.value,t=tech.value,files=mode.value==='files',idx=data.tiers.indexOf(speed.value);
    previous[mode.value]=t;
    const share=(id,part)=>data.states[id]?.[part]?.shares[t]?.[idx];
    const amount=id=>files?record.states[id]?.[t]:share(id,area.value);
    const label=n=>n==null?'No data':files?format.format(n)+' rows':pct(n);
    const breaks=files?[10000,100000,1000000,5000000]:[.6,.8,.9,.95];
    for(const [id,path] of paths){
      const value=amount(id);
      path.setAttribute('fill',value==null?'#c9c9c9':colors[breaks.filter(b=>value>=b).length]);
      path.querySelector('title').textContent=names[id]+' · '+label(value);
      path.setAttribute('stroke',id===state?'#101828':'#fff');path.setAttribute('stroke-width',id===state?'2.5':'0.8');
    }
    if(paths.has(state))svg.append(paths.get(state));
    const value=amount(state),units=data.states[state]?.[area.value]?.units;
    $('reading').textContent=names[state]+' · '+label(value)+(files?'':' · '+area.selectedOptions[0].text);
    $('detail').textContent=files?tech.selectedOptions[0].text+' · FCC location coverage records. Multiple providers can report one location.':
      value==null?'No FCC summary for this combination. Try another area or technology.':
      tech.selectedOptions[0].text+' at '+speed.selectedOptions[0].text+' Mbps or faster. Based on '+format.format(units)+' residential units. Urban '+label(share(state,'Urban'))+' · Rural '+label(share(state,'Rural'))+'.';
    $('vintage').textContent='FCC availability as of '+(files?record:data).release+'.';
    const u=new URL(location.href);
    for(const [k,v] of Object.entries({state,tech:t,mode:mode.value,area:files?'':area.value,speed:files?'':speed.value}))v?u.searchParams.set(k,v):u.searchParams.delete(k);
    history.replaceState(null,'',u);
  }
  for(const el of [select,tech,speed,area])el.onchange=render;
  mode.onchange=()=>{options();render();};options();render();
}
load().catch(()=>{$('reading').textContent='The U.S. state data could not load. Use the FCC map below.';});
