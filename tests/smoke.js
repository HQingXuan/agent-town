// Exercise a first session and reload without DOM or storage dependencies.
import assert from 'node:assert/strict';
import { newTown, act, advance } from '../src/engine.js';
import { position } from '../src/map.js';

let town = newTown();
function play(action) {
  const response = act(town, action);
  assert.ok(response.ok, response.error);
  return response.result;
}
play({type:'build',plot:5,building:'factory'});
play({type:'buy',model:'mochi-mini'});
play({type:'build',plot:3,building:'depot'});
play({type:'assign',car:1,plot:3});
for (let frame=0;frame<60*60;frame++) {
  advance(town,1/60);
  const {x,z} = position(town,town.cars[0],0);
  assert.ok(Number.isFinite(x) && Number.isFinite(z));
  if (frame===500) town=JSON.parse(JSON.stringify(town));
}
assert.ok(town.cars[0].earned >= 180);
play({type:'assign',car:1,plot:null});
play({type:'build',building:'shop',plot:1});
play({type:'repair',car:1});
play({type:'upgrade',car:1,part:'engine'});
play({type:'sponsor',sponsor:'wins'});
const result=play({type:'race',car:1,setup:'balanced'});
assert.ok(result.won);
console.log('Passed: build, buy, dispatch, save, resume, recall, service, race.');
