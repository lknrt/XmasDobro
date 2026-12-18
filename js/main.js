/* Поведение: компактный хедер, reveal, ленивая вставка VK-видео в контейнер. */
(() => {
  const header = document.getElementById('site-header');
  const mqMobile = matchMedia('(max-width: 767px)');
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      header.classList.toggle('is-compact', mqMobile.matches && scrollY > 80);
      ticking = false;
    });
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const targets = document.querySelectorAll(
    '.help-card, .church-card, .banner, .concert__content, .concert__media, .partners__item, .about__content, .video, .section__title, .section__lead'
  );
  if (!reduce && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
    targets.forEach((el, i) => {
      el.classList.add('reveal');
      el.style.setProperty('--reveal-delay', `${(i % 6) * 70}ms`);
      io.observe(el);
    });
  }

  const video = document.querySelector('.video[data-video-src]');
  if (video) {
    const insert = () => {
      if (video.dataset.loaded) return;
      video.dataset.loaded = '1';
      const f = document.createElement('iframe');
      f.className = 'video__frame';
      f.src = video.dataset.videoSrc;
      f.title = 'Как устроена помощь — видео о работе Синодального отдела';
      f.setAttribute('frameborder', '0');
      f.style.border = '0';
      f.setAttribute('allow', 'clipboard-write; autoplay; encrypted-media; fullscreen; picture-in-picture');
      f.setAttribute('allowfullscreen', '');
      f.addEventListener('load', () => video.classList.add('is-loaded'), { once: true });
      video.appendChild(f);
      video.querySelector('.video__play')?.remove();
    };
    if ('IntersectionObserver' in window) {
      const vio = new IntersectionObserver(es => {
        for (const e of es) if (e.isIntersecting) { insert(); vio.disconnect(); }
      }, { rootMargin: '300px' });
      vio.observe(video);
    } else insert();
  }
})();
