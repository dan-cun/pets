/* BayBridge offline shell: network-first navigation, cache-first hashed assets. */
const CACHE = 'bb-shell-v41-integrated-album-gait';
const SHELL_URL = new URL('./', self.location.href).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(async (cache) => {
        // 安装发生在入口脚本加载后：主动缓存入口，否则首次断网刷新只有 HTML。
        const response = await fetch(SHELL_URL);
        if (!response.ok) throw new Error('Shell unavailable');
        const html = await response.clone().text();
        await cache.put(SHELL_URL, response);
        const assets = [...html.matchAll(/(?:src|href)=["']([^"']+\.(?:js|css))["']/g)]
          .map((match) => new URL(match[1], SHELL_URL).href)
          .filter((url) => new URL(url).origin === self.location.origin);
        await cache.addAll([...new Set(assets)]);
        // 城市小屋与检查室随离线壳预缓存，原有场景保留以兼容已打开的页面。
        await cache.addAll(['room-hk.webp', 'room-macau.webp', 'room-macau-window-leaves.webp', 'room-macau-window-railing.webp', 'room-quarantine.webp', 'room-warm.webp', 'room-spring.webp', 'room-warm-floor.webp', 'room-spring-floor.webp', 'rug-warm.webp', 'rug-spring.webp', 'cat-black.webp', 'cat-calico.webp']
          .map((name) => new URL(`assets/rooms/${name}`, SHELL_URL).href));
        // 新阶段横竖版一起预取，避免首次切换屏宽或进入阶段时缺少背景。
        await cache.addAll(['procedures', 'exit', 'arrival'].flatMap((scene) =>
          ['wide', 'tall'].map((variant) => new URL(`assets/scenes/scene-${scene}-${variant}.webp`, SHELL_URL).href)));
        // 新版23张已审核插画；萨摩耶核对图仍有多肢问题，不发布也不缓存。
        const dogArt = {
          shiba: ['portrait', 'checking', 'pass', 'alert'],
          corgi: ['portrait', 'checking', 'pass', 'alert'],
          husky: ['portrait', 'checking', 'pass', 'alert'],
          samoyed: ['portrait', 'pass', 'alert'],
          poodle: ['portrait', 'checking', 'pass', 'alert'],
          dachshund: ['portrait', 'checking', 'pass', 'alert'],
        };
        await cache.addAll(Object.entries(dogArt).flatMap(([breed, poses]) =>
          poses.map((pose) => new URL(`assets/dog-breeds/${breed}/${pose}.webp`, SHELL_URL).href)));
        // 小体积外观图预缓存，Lottie 播放器与动作首次访问后缓存。
        await cache.addAll(['black', 'calico', 'tuxedo', 'fluffy', 'blue']
          .flatMap((skin) => ["portrait", "walk"].map(pose => new URL(`assets/cats/${skin}/${pose}.webp`, SHELL_URL).href)));
        await cache.addAll(['black', 'calico', 'tuxedo', 'fluffy', 'blue']
          .map((skin) => new URL(`assets/cats/${skin}/idle.json`, SHELL_URL).href));
        await cache.addAll(['cat-meow-gentle.wav', 'dog-bark-natural.wav', '音源说明.json']
          .map((file) => new URL(`assets/pet-audio/${file}`, SHELL_URL).href));
        await cache.addAll(['street-macau.webp', 'street-hk.webp', 'street-macau-loop.webp', 'street-hk-loop.webp', ...Object.keys(dogArt).map(breed => `${breed}-walk.webp`)]
          .map(file => new URL(`assets/walk/${file}`, SHELL_URL).href));
      })
      // 核心资源未全部缓存时安装失败，保留旧 worker，避免弱网更新丢失离线能力。
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key.startsWith('bb-shell-') && key !== CACHE).map((key) => caches.delete(key)));
      await self.clients.claim();
    })()
  );
});

async function networkFirst(request, shellFallback = true) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    return (await cache.match(request)) ?? (shellFallback ? await cache.match(SHELL_URL) : undefined) ?? Response.error();
  }
}

async function cacheFirst(request) {
  // 同源静态资源不随 Origin 改变；安装预取与 crossorigin 标签的 Origin
  // 请求头不同，服务端 Vary: Origin 不应导致已缓存的脚本离线失配。
  const cached = await caches.match(request, { ignoreVary: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE);
    cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/')) {
    // 只缓存只读的元数据接口，登录/测算/聊天等仍直连后端。
    if (/\/(api\/modules|api\/live-status)$/.test(url.pathname)) {
      event.respondWith(networkFirst(request, false));
    }
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }
  event.respondWith(cacheFirst(request));
});
