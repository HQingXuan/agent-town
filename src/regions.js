import { fresh } from './progress.js';

// Districts are appended in purchase order so plot numbers and car routes never move.
function region(id, name, kanji, x, cost, description, coords, parking) {
  return { id, name, kanji, x, cost, description, parking,
    plots: coords.map(([x,z]) => ({ x, z, region:id })) };
}
export const factorySpaces=12, districtSpaces=6;
export const center = region('center','Sakuragawa','桜川',0,0,'Shopping street',[
  [-109,-38],[-43,-38],[43,-38],[109,-38],[-109,38],[-43,38],[43,38],[109,38],
]);
export const heights = region('heights','Momiji Heights','紅葉台',-332,1200,
  'West • A hillside shrine, canal bridges and a station lined with maple trees.',[
    [-445,-39],[-282,-46],[-222,-38],[-448,44],[-389,38],[-242,42],
  ],-305);
export const port = region('port','Aoba Port','青葉港',332,1800,
  'East • A fish market, container cranes and ferries along the breakwater.',[
    [222,-39],[279,-43],[359,-38],[417,-44],[244,41],[396,45],
  ],315);
export const regions = [heights,center,port];
export const regionById = id => regions.find(r => r.id === id);
export const ownedRegions = town => regions.filter(r => town.districts.includes(r.id));
export function plotAt(town,i) {
  for (const id of town.districts) {
    const region = regionById(id);
    if (i < region.plots.length) return region.plots[i];
    i -= region.plots.length;
  }
}
export function loadTown(saved) {
  if (!Array.isArray(saved?.cars) || !Array.isArray(saved.lots)) return null;
  const ids = saved.districts ?? [center.id];
  if (!Array.isArray(ids) || ids[0] !== center.id || new Set(ids).size !== ids.length ||
      !ids.every(regionById) || saved.lots.length !== ids.reduce((n,id)=>n+regionById(id).plots.length,0)) return null;
  const { cup, ...town } = saved; // the season replaced the old three-round cup
  return { ...fresh(), ...town, districts:ids };
}

// Pan along the avenue at street scale. Further zooming allows free movement
// inside the current viewport, including at the two ends of town.
export function townCamera(horizontal=1) {
  let anchor=0, offset=0, vertical=0, zoom=1;
  const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
  return (town, scale, dx=0, dy=0, focus) => {
    const owned=ownedRegions(town);
    zoom=clamp(scale,1,2.65);
    const margin=164*(1-1/zoom);
    if (focus) { anchor=focus.x; offset=vertical=0; }
    offset-=dx*328/zoom;
    const excess=offset-clamp(offset,-margin,margin);
    anchor=clamp(anchor+excess/horizontal,owned[0].x,owned.at(-1).x);
    offset-=excess;
    const height=111*(1-1/zoom);
    vertical=clamp(vertical-dy*222/zoom,-height,height);
    const x=anchor+offset/horizontal;
    const nearest=owned.reduce((a,b)=>Math.abs(x-a.x)<Math.abs(x-b.x)?a:b);
    return { anchor,offset,vertical,zoom,nearest };
  };
}
