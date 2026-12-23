const cacheName='velvet-shell-v6';
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(["/assets/js/radio.js","/assets/js/broadcasts.js","/assets/css/lounge.css","/assets/js/lounge.js","/assets/midnight.png","/assets/velvet-180.png","/assets/velvet-192.png","/assets/velvet-512.png","/assets/velvet.svg","/assets/css/base.css","/assets/css/components.css","/assets/css/layout.css","/assets/css/luxury-redesign.css","/assets/css/midnight.css","/assets/css/mobile.css","/assets/css/nano-redesign.css","/assets/css/pages.css","/assets/css/tokens.css","/assets/js/app.js","/assets/js/core/catalog.js","/assets/js/core/player.js","/assets/js/core/playlists.js","/assets/js/core/sanitize.js","/assets/js/core/search.js","/assets/js/core/state.js","/assets/js/core/storage.js","/assets/js/core/tracks.js","/assets/js/core/ui.js","/assets/js/core/youtube.js","/assets/js/data/catalog.js","/assets/js/features/artists.js","/assets/js/features/audio.js","/assets/js/features/home.js","/assets/js/features/library.js","/assets/js/features/search.js","/assets/js/features/stations.js","/assets/js/pages/artists-page.js","/assets/js/pages/home-page.js","/assets/js/pages/library-page.js","/assets/js/pages/search-page.js","/assets/js/pages/stations-page.js","/assets/js/ui/templates.js","/index.html","/search.html","/library.html","/artists.html","/stations.html","/velvet.webmanifest"])));
});
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==location.origin||!(req.mode==='navigate'||url.pathname.startsWith('/assets/')||url.pathname==='/velvet.webmanifest'))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    const path=url.pathname==='/'?'/index.html':url.pathname;
    try{
      const response=await fetch(req);
      if(response.ok && !response.redirected)await cache.put(path,response.clone()).catch(()=>{});
      return response;
    }catch{
      return await cache.match(path) || (req.mode==='navigate' && await cache.match('/index.html')) || Response.error();
    }
  })());
});


self.addEventListener('activate',event=>{
  event.waitUntil(Promise.all(['velvet-shell-v1','velvet-shell-v2','velvet-shell-v3','velvet-shell-v4','velvet-shell-v5'].map(key=>caches.delete(key))).then(()=>self.clients.claim()));
});


