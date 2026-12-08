import test from 'node:test';
import assert from 'node:assert/strict';
import { instagramRichPayload } from '../dist/telegram.js';
const media = [{kind:'video'},{kind:'image'}];
const url = 'https://www.instagram.com/reel/abc123/';
test('rich source, original text and all media bindings', () => {
  const p=instagramRichPayload('A < B & C\nline\n\n#tag',media,url);
  assert.match(p.html,/Репост з Instagram/);
  assert.match(p.html,/A &lt; B &amp; C<br\/>line/);
  assert.match(p.html,/Оригінал в Instagram/);
  assert.ok(p.html.includes(url));
  assert.deepEqual(p.media.map(x=>x.media),[
    {type:'video',media:'attach://ig_0'},{type:'photo',media:'attach://ig_1'}
  ]);
});
test('reject non Instagram URL and attribute injection',()=>{
  for(const url of ['https://evil.test/', 'https://www.instagram.com/reel/a/"']) {
    assert.throws(()=>instagramRichPayload('test',media,url),/invalid Instagram/);
  }
});
