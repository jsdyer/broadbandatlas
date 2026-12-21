import {analyse, changes, distance, nearExit, signalAtZero, states} from './route.mjs';

const id = key => document.getElementById(key);
function el(tag, text, cls) {
  const node=document.createElement(tag);
  if (text) node.textContent=text;
  if (cls) node.className=cls;
  return node;
}
const params = new URLSearchParams(location.search);
let data, baseline, labels, route, rows, chosen, limit, shown;
let filter=states.includes(params.get('filter')) ? params.get('filter') : '';
const position = r => [23+(r[4]/1e5+66.1)*110,15+(45.15-r[3]/1e5)*111];
function drawRoute() {
  const xy=route.runs.map(position);
  id('trace').setAttribute('d','M'+xy.map(p=>p.map(v=>v.toFixed(1)).join(',')).join('L'));
  id('places').replaceChildren();
  for (const [station,name,offset,raise] of [
    [0,id('direction').value==='WB'?'Lower Sackville':'Yarmouth',10,-6],
    [route.metres,id('direction').value==='WB'?'Yarmouth':'Lower Sackville',10,-6],
    [route.exits.find(e=>e[1]==='26')?.[0],'Digby',-7,-11],
    [route.exits.find(e=>e[1]==='12')?.[0],'Kentville',-9,18]
  ]) {
    if(station===undefined) continue;
    const [x,y]=xy[route.runs.findLastIndex(r=>r[0]<=station)];
    for (const tag of ['text','circle']) {
      const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
      if(tag==='circle'){
        node.setAttribute('cx',x); node.setAttribute('cy',y); node.setAttribute('r',3);
      }else{
        node.setAttribute('x',x>228?x-offset:x+offset); node.setAttribute('y',y+(x>228?15:raise));
        node.setAttribute('text-anchor',x>228?'end':'start');
        node.textContent=name;
      }
      id('places').append(node);
    }
  }
}

function choose(span,button) {
  chosen=span;
  document.querySelector('#stretches [aria-pressed=true]')?.setAttribute('aria-pressed','false');
  button.setAttribute('aria-pressed','true');
  const [x,y]=position([0,0,0,span.lat,span.lon]);
  id('pin').setAttribute('visibility','visible');
  id('pin').setAttribute('cx',x); id('pin').setAttribute('cy',y);
  id('place-caption').textContent=nearExit(route,span.start)+' · '+labels[span.state];
  id('observation-result').textContent='Selected stretch starts at '+distance(span.start)+'.';
  id('observation').value='';
}

function showMore() {
  limit+=15;
  for(const li of id('stretches').children) li.classList.toggle('later',Number(li.value)>limit);
  id('more').hidden=limit>=shown.length;
}

function details() {
  const d=id('direction').value, first=id('first').value, second=id('second').value;
  shown=rows.filter(r=>!filter || filter===r.state);
  const query=new URLSearchParams({direction:d,first,second,edition:data.source.slice(0,12)});
  if(filter) query.set('filter',filter);
  id('share').href='?'+query;
  id('all').disabled=!filter;
  for(const b of id('legend').children) b.setAttribute('aria-pressed',b.className===filter);
  id('heading').textContent=(filter?labels[filter]:'All stretches')+' · '+shown.length;
  id('stretches').replaceChildren();
  for(const [i,span] of shown.entries()){
    const li=el('li',null,span.state);
    li.value=i+1;
    const point=el('button',distance(span.start)+' – '+distance(span.end));
    point.setAttribute('aria-pressed','false');
    point.append(el('small',nearExit(route,span.start)));
    point.addEventListener('click',()=>choose(span,point));
    li.append(point,el('span',labels[span.state]),el('strong',distance(span.end-span.start)));
    if (span.key!==null) {
      const link=el('a','Road '+span.key+' ↗');
      link.href='../#'+new URLSearchParams({region:'NS',lat:span.lat/1e5,lon:span.lon/1e5,mobile:span.key,first,second,edition:data.source.slice(0,12)});
      li.append(link);
    } else li.append(el('small','No match'));
    id('stretches').append(li);
    if(!i) choose(span,point);
  }
  limit=0;
  showMore();
  id('csv').disabled=id('observation').disabled=!shown.length;
  id('empty').textContent=shown.length?'':'No stretches in this group. Choose another group or show all stretches.';
  if(!shown.length){
    chosen=null;
    id('pin').setAttribute('visibility','hidden');
    id('place-caption').textContent='Highway 101 · Nova Scotia';
    id('observation-result').textContent='';
    id('observation').value='';
  }
}

function compare(){
  const d=id('direction').value, first=id('first').value, second=id('second').value;
  route=data[d];
  drawRoute();
  const {lengths,spans,longest,pairLongest}=analyse(route,first,second);
  rows=spans;
  labels={both:'Both', first:first+' only',second:second+' only', neither:'Neither', unknown:'Unmatched'};
  id('added-label').textContent=second+' adds';
  id('added').textContent=distance(lengths.second);
  id('gap-label').textContent='Longest stretch missing '+first;
  id('long').textContent=distance(longest);
  id('pair').textContent=distance(pairLongest);
  id('scope').textContent=distance(route.metres)+' · '+d;
  id('strip').replaceChildren();
  id('strip').setAttribute('aria-label','Provider listing by distance. Totals follow.');
  for(const {start,end,state} of spans) {
    const bar=el('span',null,state);
    bar.title=labels[state]+' · '+distance(start)+' to '+distance(end);
    bar.style.left=(start/route.metres*100)+'%';
    bar.style.width=((end-start)/route.metres*100)+'%';
    id('strip').append(bar);
  }
  id('ticks').replaceChildren(...[0,50,100,150,200,250,300].map(n=>{
    const tick=el('small',n+'');
    tick.style.left=n*1e5/route.metres+'%';
    return tick;
  }));
  id('legend').replaceChildren(...states.map(s=>{
    const b=el('button',labels[s],s);
    b.append(el('strong',distance(lengths[s])));
    b.addEventListener('click',()=>{filter=filter===s?'':s; details()});
    return b;
  }));
  id('known').textContent=distance(route.matched)+' matched. '+distance(lengths.unknown)+' unknown and excluded from gaps. Select a group to filter.';
  let note='ISED export '+data.issued+' · Provincial route '+data.roadDate+'. ';
  if(data.source===baseline.source) note+='First edition. Changes will appear after an update.';
  else {
    const delta=data.roadDate===baseline.roadDate && data.step===baseline.step && changes(baseline[d],route,first,second);
    note+=delta ? distance(delta.changed)+' changed groups since '+baseline.issued+'. '+distance(delta.uncertain)+' unmatched in at least one edition. Changes can reflect revised geography or filings.' : 'Route geometry changed. Editions cannot be compared directly.';
  }
  if(params.has('edition') && params.get('edition')!==data.source.slice(0,12)) note+='This link was saved against another edition.';
  id('notice').textContent=(data===baseline?'Current file unavailable. Showing the saved edition. ':'')+note;
  id('edition').textContent='ISED archive SHA-256 '+data.source;
  details();
}

function csv(){
  const rows=[['direction','primary','second','start_m','end_m','length_m','group','first_road_id','ISED_export','NSRN_date','ISED_sha256','licence']];
  for(const s of shown) rows.push([id('direction').value,id('first').value,id('second').value,s.start,s.end,s.end-s.start,s.state,s.key??'',data.issued,data.roadDate,data.source,'ISED ISP Roads (Open Government Licence - Canada) / NSRN (Nova Scotia Open Government Licence)']);
  const content=rows.map(row=>row.map(v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n');
  const a=el('a');
  a.download='NS101-'+id('direction').value+'-'+data.issued+'.csv';
  a.href=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}));
  a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

async function load(path) {
  const res=await fetch(path);
  if (!res.ok) throw Error('Route unavailable');
  const file=await res.json();
  for (const d of ['WB','EB']) analyse(file[d],'Eastlink','Rogers');
  return file;
}
async function start() {
  baseline=await load('./baseline.json');
  data=await load('./current.json').catch(()=>baseline);
  const names=[...new Set(['WB','EB'].flatMap(d=>data[d].runs.flatMap(r=>r[2])))].sort();
  for (const key of ['first','second']){
    id(key).replaceChildren(...names.map(n=>new Option(n,n)));
    const value=params.get(key) || (key==='first'?'Eastlink':'Rogers');
    id(key).value=names.includes(value)?value:names[0];
    const other=id(key==='first'?'second':'first');
    id(key).onchange=()=>{
      if(id(key).value===other.value) other.value=id(key).dataset.previous;
      update();
    };
  }
  if(id('first').value===id('second').value) id('second').value=names.find(n=>n!==id('first').value);
  function update(){
    for (const k of ['first','second']) id(k).dataset.previous=id(k).value;
    compare();
  }
  id('direction').value=params.get('direction')==='EB'?'EB':'WB';
  id('direction').onchange=update;
  id('swap').onclick=()=>{
    [id('first').value,id('second').value]=[id('second').value,id('first').value];
    update();
  };
  id('more').onclick=showMore;
  id('all').onclick=()=>{filter=''; details()};
  id('print').onclick=()=>window.print();
  id('csv').onclick=csv;
  id('observation').onchange=async()=>{
    const file=id('observation').files[0], selected=chosen;
    if(!file || !selected) return;
    const out=id('observation-result');
    if (file.size>8e6){out.textContent='Choose a report smaller than 8 MB.';return}
    try{
      const readings=signalAtZero(JSON.parse(await file.text()));
      if (selected===chosen && file===id('observation').files[0]) out.textContent=distance(selected.start)+' · '+labels[selected.state]+' · Walk A '+readings[0]+' · Walk B '+readings[1];
    }catch{out.textContent='Could not read this file. Choose a Signal Walk JSON report.'}
  };
  update();
  id('plan').hidden=false;
}
start().catch(()=>{id('notice').textContent='Could not read the route. Reload or return to Broadband Atlas for nearby road searches.'});
