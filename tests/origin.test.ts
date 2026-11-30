import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sameOrigin} from '../lib/origin';
test('Proteção de origem usa o host real, inclusive em servidor ligado a 0.0.0.0',()=>{
  for(const host of ['127.0.0.1:3000','localhost:3000','familia.example.com']) assert.ok(sameOrigin({headers:new Headers({origin:`https://${host}`,host})}));
  assert.equal(sameOrigin({headers:new Headers({origin:'https://malicioso.example',host:'familia.example.com'})}),false);
  assert.equal(sameOrigin({headers:new Headers({host:'familia.example.com'})}),false);
});
