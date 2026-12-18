# XmasDobro — правила проекта

## Проект
Статический лендинг «Добро на Рождество» (Дела Церкви). Деплой: обычный FTP,
без сборки. ТОЛЬКО vanilla HTML/CSS/JS. Без фреймворков, npm-зависимостей, CDN-библиотек. Все ссылки кроме якорных открываются в новой вкладке.

## Файлы
index.html · css/styles.css · js/main.js (поведение) · js/snow.js (снег)
assets/bg/ — фоны секций · assets/img/ — фото · assets/svg/ — вектор
CONTENT.md — все тексты, брать дословно. links.md — URL кнопок (если ссылки нехватает то заглушка #).

## Пути и имена
Только относительные пути ("assets/...", "css/...") — сайт может лежать в подпапке.
Все имена файлов и папок — нижний регистр.

## Токены
:root {
  --blue:#243F65; --wine:#690319; --red:#C1402E;
  --cream:#F2E3CE; --cream-light:#F8EFE1;
  --font-head:'Manrope',sans-serif;  /* заголовки 700/800 */
  --font-body:'Inter',sans-serif;    /* текст 400/500/600 */
  --container:1200px; --radius-card:28px; --radius-btn:999px;
}
Шрифты: Google Fonts с кириллицей, display=swap, preconnect.
Заголовки на светлом — --wine; акценты и кнопки — --red; hero-заголовок — --cream.

## Адаптив (mobile-first)
375 база → 768 → 1024 → 1440 (дизайн-ширина). Контейнер 1200, паддинги 16/24.
Карточки помощи: 1 кол → 3 (≥1024). Храмы: 1 → 2 (≥768).

## Фоны секций
У каждой секции рисованный фон: assets/bg/bg-<section>-d.jpg (2880w) и -m.jpg (750w).
background: <цвет-подложка> url(...) center top / cover no-repeat;
Подложка = цвет края рисунка (hero/concert/footer: --blue; остальные: снежный светлый).
Мобильный фон через @media (max-width:767px). Контент ограничен контейнером,
фон тянется на всю ширину. Телефонный блок — сплошной --red, без картинки.

## Поведение
- Хедер: fixed, белая «пилюля». На мобилке при scroll>80 скрыть текстовую часть
  логотипа и меню, оставить эмблему + кнопку «Помочь», высоту уменьшить. Transition 0.3s.
- Reveal: IntersectionObserver, .reveal → .is-visible, fade-in-up 24px/0.6s, один раз.
- Якоря (#feast, #concert): плавный скролл, scroll-margin-top = высота хедера + 16px.
- Видео: контейнер 16:9 (.video) с постером assets/img/video-poster.jpg.
iframe Rutube (links.md: video_embed) вставляется ЛЕНИВО через IntersectionObserver
(rootMargin 300px) прямо в контейнер, без клика; постер виден до загрузки iframe,
кнопка play убирается при вставке. Автоплей не форсировать.
iframe: allow="clipboard-write; autoplay; encrypted-media; fullscreen; picture-in-picture",
allowfullscreen, frameborder=0, border:0, title. До подхода к блоку iframe в DOM нет.
Размеры iframe — 100% контейнера (класс .video__frame), width/height не задавать.
- Кнопки-ссылки: target="_blank" rel="noopener", href из links.md. Телефон: tel:88007070222.

## Снег (js/snow.js)
Canvas 2D, fixed, inset:0, pointer-events:none, z-index ниже хедера, выше контента.
~180 снежинок десктоп / 70 моб, 3 слоя глубины (размер/скорость/прозрачность),
ветер: sin(t) + плавные порывы (метель). DPR ≤ 2. Пауза при document.hidden.
prefers-reduced-motion: reduce — снег и reveal отключены полностью.

## Качество
Семантика (header/main/section/footer, один h1), alt у всех img, width/height у img,
loading="lazy" ниже первого экрана, preload hero-фона, aria-label у иконок-кнопок,
focus-visible стили. Никаких lorem ipsum — только CONTENT.md.

## Процесс
Одна задача = один коммит (feat/fix/chore). Не трогать файлы вне задачи.
Перед коммитом — страница без ошибок в консоли.
