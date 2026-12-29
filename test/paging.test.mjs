import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const code=await readFile(new URL('../chatgpt-year-in-review/assets/wheel.js',import.meta.url),'utf8');
const {wheelIntent,readerIntent}=runInNewContext(code+'\n;({wheelIntent,readerIntent})');

function pages(trace){
  const wheel=wheelIntent();
  return trace.map(([time,delta])=>wheel(delta,time)).filter(Boolean);
}

test('one wheel or touchpad impulse advances once despite rebounds and decaying tails',()=>{
  assert.deepEqual(pages([[0,100],[64,100]]),[1]);
  assert.deepEqual(pages([[0,3],[16,17],[26,44],[39,30],[53,12],[67,23],[80,11],[96,8]]),[1]);
  assert.deepEqual(pages([[0,70],[18,40],[44,19],[185,16],[201,7]]),[1]);
  assert.deepEqual(pages([[0,25],[13,37],[25,16],[36,-2],[49,9],[54,6]]),[1]);
});

test('separate wheel ticks are not blocked by an unfinished transition',()=>{
  assert.deepEqual(pages([[0,100],[140,100],[295,100],[470,100]]),[1,1,1,1]);
  assert.deepEqual(pages([[0,-2],[16,-3],[32,-4],[52,-1],[202,-26]]),[-1,-1]);
  assert.deepEqual(pages([[0,80],[40,8],[85,-62],[106,-10]]),[1,-1]);
});

test('the final scene absorbs entry momentum, reads continuously, then exits only on a fresh upward gesture',()=>{
  const scroll=readerIntent(300);
  assert.equal(scroll(52,330,0),'hold');
  assert.equal(scroll(35,376,0),'hold');
  assert.equal(scroll(50,560,0),'read');
  assert.equal(scroll(-100,800,50),'read');
  assert.equal(scroll(-40,932,0),'hold');
  assert.equal(scroll(-90,1140,0),'back');
  assert.equal(scroll(-90,1170,0),'hold');
});

test('an incoming weak wheel tail does not scroll the first lines away',()=>{
  const read=readerIntent(300,100);
  assert.equal(read(40,438,0),'hold');
  assert.equal(read(100,568,0),'read');
});

test('a new flick accelerates out of the first tail without an idle interval',()=>{
  const two=[[0,9],[12,38],[24,59],[42,32],[58,13],[75,6],[95,2],
    [112,3],[125,13],[139,40],[152,61],[170,28],[201,8],[245,3],[279,1]];
  assert.deepEqual(pages(two),[1,1]);
  assert.deepEqual(pages(two.map(([t,d])=>[t,-d])),[-1,-1]);
});

test('a lighter second swipe can follow a strong one, even during animation',()=>{
  assert.deepEqual(pages([[0,96],[16,78],[32,38],[56,12],[72,4],[87,1],[104,4],[119,9],[130,14],[145,5]]),[1,1]);
  assert.deepEqual(pages([[0,100],[90,100],[190,100]]),[1,1,1]);
});

test('repeated fluctuations during a long flick are not new gestures',()=>{
  assert.deepEqual(pages([[0,10],[15,64],[32,46],[43,34],[60,22],[70,27],[88,21],
    [105,23],[120,20],[140,15],[160,7],[180,4],[210,6],[240,4],[260,1]]),[1]);
});

test('a second flick into the letter starts native reading without a pause',()=>{
  const scroll=readerIntent(0,70);
  assert.equal(scroll(38,20,0),'hold');
  assert.equal(scroll(12,50,0),'hold');
  assert.equal(scroll(2,74,0),'hold');
  assert.equal(scroll(18,95,0),'read');
  assert.equal(scroll(48,117,18),'read');
});
