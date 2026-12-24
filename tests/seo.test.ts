import test from 'node:test';
import assert from 'node:assert/strict';
import sitemap from '../src/app/sitemap';
import robots from '../src/app/robots';
import {origin,pages,publicMetadata} from '../src/lib/seo';

test('sitemap only advertises public pages with matching canonical and social URLs',()=>{
 const entries=sitemap();
 assert.deepEqual(entries.map(row=>new URL(row.url).pathname),['/','/pricing','/faq']);
 for(const path of Object.keys(pages) as (keyof typeof pages)[]){
   const meta=publicMetadata(path);
   assert.equal(meta.alternates?.canonical,new URL(path,origin).href);
   assert.equal(meta.openGraph?.url,meta.alternates?.canonical);
   assert.ok(entries.some(row=>row.url===meta.alternates?.canonical));
 }
 assert.equal(robots().sitemap,`${origin}/sitemap.xml`);
});
