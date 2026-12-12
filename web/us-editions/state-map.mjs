const byId = id=>document.getElementById(id);
const svg = byId('us-map'), select=byId('us-state'), metric=byId('us-tech');
const ns='http://www.w3.org/2000/svg', format = new Intl.NumberFormat('en-US');
const colors=['#dbeaf2','#aacfe4','#6ba8c8','#347a9e','#164d70'];
async function json(path){const r=await fetch(path);if(!r.ok)throw Error();return r.json();}
async function load(){
  const [shapes,record]=await Promise.all([json('state-shapes.json'),json('../sources/fcc-states.json')]);
  const more={'60':'American Samoa','66':'Guam','69':'Northern Mariana Islands','72':'Puerto Rico','78':'U.S. Virgin Islands'};
  const names=Object.fromEntries(shapes.map(s=>[s.id,s.name]));Object.assign(names,more);
  const techs=[...new Set(Object.values(record.states).flatMap(row=>Object.keys(row)))].sort();
  for(const t of techs) metric.add(new Option(t,t));
  const params=new URLSearchParams(location.search);
  metric.value=techs.includes(params.get('tech'))?params.get('tech'):(techs.find(x=>/fiber|fibre/i.test(x))||techs[0]);
  for(const [id,name] of Object.entries(names).sort((a,b)=>a[1].localeCompare(b[1])))select.add(new Option(name,id));
  select.value=Object.hasOwn(names,params.get('state'))?params.get('state'):'53';
  const paths=new Map();
  for(const s of shapes){
    const path=document.createElementNS(ns,'path');path.setAttribute('d',s.d);path.setAttribute('stroke','#fff');path.setAttribute('stroke-width','0.8');
    const title=document.createElementNS(ns,'title');title.textContent=s.name;path.append(title);
    path.addEventListener('click',()=>{select.value=s.id;render();});svg.append(path);paths.set(s.id,path);
  }
  function render(){
    const state=select.value,tech=metric.value;
    const amount=id=>record.states[id]?.[tech];
    const breaks=[10000,100000,1000000,5000000];
    for(const [id,path] of paths){
      const value=amount(id);
      path.setAttribute('fill',value==null?'#dedede':colors[breaks.filter(b=>value>=b).length]);
      path.querySelector('title').textContent=names[id]+' · '+(value==null?'No file reported':format.format(value)+' rows');
      path.setAttribute('stroke',id===state?'#101828':'#fff');path.setAttribute('stroke-width',id===state?'2.5':'0.8');
    }
    if(paths.has(state))svg.append(paths.get(state));
    const value=amount(state);
    byId('us-reading').textContent=names[state]+' · '+tech+' · '+(value==null?'No file listed for this technology.':format.format(value)+' records in FCC location-coverage files.');
    byId('us-vintage').textContent='FCC availability as of '+record.release+'.';
    const u=new URL(location.href);u.searchParams.set('state',state);u.searchParams.set('tech',tech);history.replaceState(null,'',u);
  }
  metric.addEventListener('change',render);select.addEventListener('change',render);render();
}
load().catch(()=>{byId('us-reading').textContent='The U.S. state data could not load. Open the FCC map below.';});
