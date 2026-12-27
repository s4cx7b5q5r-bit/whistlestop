// Always ask for the newest game first. The saved copy is only for when there's no internet.
const scope=self.registration.scope, name='whistlestop-1';
const voices=/voice-uk-\d+\.bin$/;
const assets=['icon.png','voice-uk-1.bin'].map(path=>new URL(path,scope).href);
async function game(response){
 return response.ok && (await response.clone().text()).includes("KEY='whistlestop'");
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const res=await fetch(scope,{cache:'reload'});
 if(!await game(res))throw Error('Waiting for the Whistlestop game page');
 const cache=await caches.open(name);
 await cache.put(scope,res);
 await Promise.allSettled(assets.map(url=>cache.add(url)));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim();
 // Clear out this game's old narrator files and nothing else.
 const cache=await caches.open(name);
 for(const req of await cache.keys())if(voices.test(req.url)&&!assets.includes(req.url))await cache.delete(req);
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET')return;
 const entry=req.url===scope||req.url===scope+'index.html';
 if(!entry&&!assets.includes(req.url))return;
 const newest=req.headers.has('X-Newest');
 event.respondWith((async()=>{
  const cache=await caches.open(name),key=entry?scope:req.url,old=await cache.match(key);
  // A voice file never changes under the same name, so the saved copy is always right.
  if(old&&voices.test(req.url))return old;
  const controller=new AbortController(),timer=old&&!newest?setTimeout(()=>controller.abort(),15000):0;
  try{
   const res=await fetch(req,{cache:newest?'reload':'no-cache',signal:controller.signal});
   if(entry?!await game(res):!res.ok)return newest?res:old||res;
   await cache.put(key,res.clone()).catch(()=>{});
   return res;
  }catch(error){
   // Asking on purpose for the newest game should say so when it can't be reached.
   if(old&&!newest)return old;
   throw error;
  }finally{clearTimeout(timer)}
 })());
});
