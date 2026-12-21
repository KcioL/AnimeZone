/* Service worker d'AnimeZone.

   Le code du site passe par le réseau d'abord, pour qu'une mise en ligne
   s'applique immédiatement. Les images et les bibliothèques versionnées
   restent en cache. */

const VERSION = "animezone-v24";

const COQUE = [
  "./", "./index.html", "./style.css", "./app.js",
  "./firebase-config.js", "./manifest.json",
  "./polices/inter-latin-300-normal.woff2",
  "./polices/inter-latin-400-normal.woff2",
  "./polices/inter-latin-500-normal.woff2",
  "./polices/inter-latin-600-normal.woff2",
  "./polices/bricolage-grotesque-latin-wght-normal.woff2"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(VERSION)
      .then((c) => Promise.allSettled(COQUE.map((u) => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((noms) => Promise.all(noms.filter((n) => n !== VERSION).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  /* SDK Firebase : indispensable au démarrage, et son URL porte un numéro de
     version. Sans lui en cache, l'import échoue hors ligne et aucune ligne de
     app.js ne s'exécute. Les polices ne figurent plus ici : elles sont servies
     par le site lui-même et suivent la règle des fichiers locaux. */
  const BIBLIOTHEQUES = ["www.gstatic.com"];

  if (BIBLIOTHEQUES.includes(url.hostname)) {
    e.respondWith(caches.match(req).then((c) => c || fetch(req).then((rep) => {
      if (rep.ok) { const copie = rep.clone(); caches.open(VERSION).then((ca) => ca.put(req, copie)); }
      return rep;
    })));
    return;
  }

  // Données : jamais interceptées. AniList, Firestore et l'authentification
  // doivent rester en direct.
  if (url.origin !== self.location.origin) return;

  /* « no-cache » n'empêche pas la mise en cache : il oblige le navigateur à
     demander au serveur si sa copie est encore bonne, au lieu de la servir
     les yeux fermés. Sans cela, l'en-tête que GitHub Pages pose sur ses
     fichiers (dix minutes) l'autorise à répondre sans rien demander, et une
     mise en ligne reste invisible pendant ce temps — même si le service
     worker, lui, passe bien par le réseau. La réponse est un 304 de quelques
     octets tant que le fichier n'a pas changé. */
  const FRAIS = { cache: "no-cache" };

  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req, FRAIS).then((rep) => {
        const copie = rep.clone();
        caches.open(VERSION).then((c) => c.put("./index.html", copie));
        return rep;
      }).catch(() => caches.match("./index.html"))
    );
    return;
  }

  // Le code évolue avec la page : même stratégie qu'elle, sans quoi les deux
  // se désynchronisent et l'affichage casse après une mise en ligne.
  if (/\.(css|js|json)$/.test(url.pathname)) {
    e.respondWith(
      fetch(req, FRAIS).then((rep) => {
        if (rep.ok) { const copie = rep.clone(); caches.open(VERSION).then((c) => c.put(req, copie)); }
        return rep;
      }).catch(() => caches.match(req))
    );
    return;
  }

  e.respondWith(caches.match(req).then((c) => c || fetch(req)));
});
