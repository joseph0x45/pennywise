'use strict';

const CACHE = 'pennywise-v1';
const PRECACHE = ['/', '/index.html', '/manifest.json', '/icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const { request } = e;
  const url = new URL(request.url);

  // HTML navigation: network-first so updates are picked up, fall back to cache offline
  if (request.mode === 'navigate') {
    e.respondWith(
      fetch(request).catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Google Font files (fonts.gstatic.com): cache-first — URLs are content-addressed
  if (url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.match(request).then(hit => hit || fetch(request).then(res => {
        if (res.ok) caches.open(CACHE).then(c => c.put(request, res.clone()));
        return res;
      }))
    );
    return;
  }

  // Google Fonts CSS (fonts.googleapis.com): stale-while-revalidate
  if (url.hostname === 'fonts.googleapis.com') {
    e.respondWith(
      caches.open(CACHE).then(c =>
        c.match(request).then(hit => {
          const fresh = fetch(request).then(res => {
            if (res.ok) c.put(request, res.clone());
            return res;
          }).catch(() => hit);
          return hit || fresh;
        })
      )
    );
    return;
  }

  // Same-origin static assets: cache-first
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.match(request).then(hit => hit || fetch(request).then(res => {
        if (res.ok) caches.open(CACHE).then(c => c.put(request, res.clone()));
        return res;
      }))
    );
  }
});
