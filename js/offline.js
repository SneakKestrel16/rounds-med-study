'use strict';
// Website and installed app only: keeps a copy of the app so it opens without internet.
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
