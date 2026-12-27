import {NODES,EDGES,distFrom,WORLD} from '../web/js/geo.js';import {TOWNS,SHOPS,PREFS} from '../web/js/data.js';
console.log('towns',TOWNS.length,'nodes',NODES.length,'edges',EDGES.length,'shops',SHOPS.length,'prefs',PREFS.length,'islands',TOWNS.filter(t=>t.region=='islands').length,WORLD);
for(const w of [0,1]){const d=distFrom(20,w);console.log(w,'unreach',NODES.filter((n,i)=>d[i]>900&&(w||!n.abroad)).length,'max',Math.max(...d.filter(x=>x<900)))}
const c=[];for(let i=0;i<TOWNS.length;i++)for(let j=0;j<i;j++){const d=Math.hypot(NODES[i].x-NODES[j].x,NODES[i].y-NODES[j].y);if(d<130)c.push(TOWNS[i].name+'-'+TOWNS[j].name+':'+d.toFixed(0))}console.log('near towns',c.join(' '));
