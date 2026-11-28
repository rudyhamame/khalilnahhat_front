import assert from 'node:assert';import {test} from 'node:test';
import {altForLabel,iconAltFor,norm,ALT,decorate} from './adminAltText.js';
test('admin alt text: known labels get a description in both languages, unknown ones none, icons get a label',()=>{
 assert.match(altForLabel('  Send quote ',false),/quote to the client/i);
 assert.match(altForLabel('Send quote',true),/[؀-ۿ]/);
 assert.equal(altForLabel('Totally unknown label'),'');
 assert.equal(iconAltFor('aw-icon-button ae-close-button'),'Close');
 assert.equal(iconAltFor('x-delete-icon',true),'حذف');
 assert.equal(iconAltFor('plain'),'');
 for(const [key,[en,ar]] of ALT)assert.ok(key===norm(key)&&en.length>10&&/[؀-ۿ]/.test(ar),`entry ${key} must be normalized, with English and Arabic text`);
});

test('auto labels use valid DOMStringMap keys for hyphenated aria attributes',()=>{
 const attributes=new Map([['name','amount']]);
 const input={type:'number',labels:[],dataset:new Proxy({}, {set(target,key,value){assert.doesNotMatch(key,/-[a-z]/);target[key]=value;return true;}}),getAttribute:key=>attributes.get(key)||null,hasAttribute:key=>attributes.has(key),setAttribute:(key,value)=>attributes.set(key,value)};
 const root={querySelectorAll:selector=>selector==='input,select,textarea'?[input]:[]};
 decorate(root);decorate(root);assert.equal(input.getAttribute('aria-label'),'amount');assert.equal(input.dataset.altOwnariaLabel,'1');
});
