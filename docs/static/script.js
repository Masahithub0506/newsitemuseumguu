// Весь интерфейс работает без сервера и внешних зависимостей.
(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const body = document.body;
  const mast = $('.mast');
  const menu = $('.nav-toggle');
  const finder = $('.finder');
  const viewer = $('.viewer');
  const mobile = matchMedia('(max-width: 1000px)');
  body.classList.add('ready');

  function setMenu(open) {
    mast.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  }
  menu.addEventListener('click', () => {
    const open = !mast.classList.contains('open');
    setMenu(open);
    if (open) $('#main-nav a').focus({preventScroll:true});
  });
  mobile.addEventListener('change', () => setMenu(false));
  document.addEventListener('click', event => {
    if (!mast.contains(event.target) || event.target.closest('a')) setMenu(false);
  });
  mast.addEventListener('focusout', e => {
    if (e.relatedTarget && !mast.contains(e.relatedTarget)) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && mast.classList.contains('open')) {
      setMenu(false);
      menu.focus();
    }
    if (!finder.open && !viewer.open && event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !event.target.closest('input,textarea,select')) {
      event.preventDefault();
      openFinder();
    }
  });

  // Не сбрасываем активную экспозицию или фильтр при прокрутке наверх.
  $('.foot-row .circle').addEventListener('click', e => {
    e.preventDefault();
    window.scrollTo({top:0});
    $('.mast .brand').focus({preventScroll:true});
  });
  const onHome = body.classList.contains('home');
  // Разделы и главы теперь открываются по якорям на самой главной странице.
  const sections = $$('main > section[id],footer[id]');
  const chapters = $$('.articles > article');
  const jump = $('.jump select');
  const side = $('.chapters');
  let currentSection, currentChapter;
  function handleScroll() {
    mast.classList.toggle('scrolled', window.scrollY > 12);
    if (!onHome) return;
    const top = mast.offsetHeight;
    const last = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 3;
    const visible = sections.filter(s => s.getBoundingClientRect().top <= top + 90).pop();
    const section = last ? 'contacts' : (visible?.id || 'home');
    if (section !== currentSection) {
      currentSection = section;
      $$('#main-nav [data-page]').forEach(a => {
        if (a.dataset.page === section) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
    }
    if (!jump || section !== 'history') return;
    const chapter = chapters.filter(c => c.getBoundingClientRect().top <= top + 140).pop() || chapters[0];
    if (chapter.id === currentChapter) return;
    currentChapter = chapter.id;
    $('[aria-current]',side)?.removeAttribute('aria-current');
    const ref = $('[href="#' + currentChapter + '"]',side);
    ref.setAttribute('aria-current','location');
    if (ref.offsetParent && (ref.offsetTop < side.scrollTop || ref.offsetTop + ref.offsetHeight > side.scrollTop + side.clientHeight)) {
      side.scrollTop = Math.max(0,ref.offsetTop - 32);
    }
    jump.value = currentChapter;
  }
  window.addEventListener('scroll',handleScroll,{passive:true});
  window.addEventListener('resize',handleScroll);
  window.addEventListener('load',handleScroll);
  jump?.addEventListener('change', () => {
    if (location.hash === '#' + jump.value) document.getElementById(jump.value).scrollIntoView();
    else location.hash = jump.value;
  });
  handleScroll();

  function swipe(element, move, enabled = () => true) {
    let start;
    element.addEventListener('touchstart', e => {
      start = enabled() && e.touches.length === 1 ? e.touches[0] : null;
    }, {passive:true});
    element.addEventListener('touchend', e => {
      if (!start || !enabled()) return;
      const dx = start.clientX - e.changedTouches[0].clientX;
      const dy = start.clientY - e.changedTouches[0].clientY;
      if (Math.abs(dx) > 55 && Math.abs(dx) > 1.6 * Math.abs(dy)) move(Math.sign(dx));
      start = null;
    }, {passive:true});
  }
  function slideKeys(e, move) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      move(e.key === 'ArrowLeft' ? -1 : 1);
    }
  }
  // Главная обложка меняется только по запросу посетителя.
  if (onHome) {
    const hero = $('.hero');
    const scenes = $$('.scene');
    const notes = [
      ['Главный корпус ГУУ','#contacts','Адрес и контакты университета'],
      ['Групповой портрет учащихся','exhibits.html#photo-portrait','Открыть архивную фотографию'],
      ['Исторический зал музея','exhibits.html#rooms','Открыть фотографии залов']
    ];
    let position = 0;
    const loadScene = scene => {
      const img = $('[data-src]',scene);
      if (img) {img.src = img.dataset.src; img.removeAttribute('data-src');}
    };
    function move(delta) {
      position = (position + delta + scenes.length) % scenes.length;
      loadScene(scenes[position]);
      scenes.forEach((scene,i) => scene.classList.toggle('selected',i === position));
      $('.position b').textContent = String(position + 1).padStart(2,'0');
      $('.track').style.setProperty('--slide', 100 * position + '%');
      const [caption,href,title] = notes[position];
      $('.annotation a').setAttribute('href',href);
      $('.annotation a').title = title;
      $('.annotation span').textContent = caption;
    }
    $('.hero .prev').addEventListener('click', () => move(-1));
    $('.hero .next').addEventListener('click', () => move(1));
    $('.annotation a').title = notes[0][2];
    $('.hero-bottom').addEventListener('keydown', e => slideKeys(e, move));
    $('.slider-controls').addEventListener('pointerenter', () => scenes.forEach(loadScene), {once:true});
    swipe(hero,move);
  }

  // Семь независимых галерей. Без JavaScript доступны все ссылки на фотографии.
  const carousels = new Map();
  for (const box of $$('[data-carousel]')) {
    const photos = $$('[data-gallery]',box);
    const frames = $('.frames',box);
    let active = 0;
    const tabs = photos.map((photo,i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('aria-label','Фото ' + (i+1) + '. ' + photo.dataset.caption);
      btn.addEventListener('click',() => choose(i));
      frames.append(btn);
      return btn;
    });
    frames.removeAttribute('aria-hidden');
    function choose(index) {
      active = (index + photos.length) % photos.length;
      photos.forEach((photo,i) => {
        photo.classList.toggle('selected',i === active);
        if (i === active) tabs[i].setAttribute('aria-current','true');
        else tabs[i].removeAttribute('aria-current');
      });
    }
    const step = delta => choose(active + delta);
    $('.prev',box).addEventListener('click', () => step(-1));
    $('.next',box).addEventListener('click', () => step(1));
    box.addEventListener('keydown', e => {
      const onPhoto = e.target.closest('[data-gallery]');
      slideKeys(e, step);
      if (onPhoto && onPhoto !== photos[active]) photos[active].focus({preventScroll:true});
    });
    swipe(box,step);
    carousels.set(box,choose);
    choose(0);
  }

  // Поиск по оригинальным описаниям, спискам экспонатов и истории.
  const normalize = value => value.toLocaleLowerCase('ru').replaceAll('ё','е').replace(/[^a-zа-я0-9]+/gu,' ').trim();
  const index = typeof museumIndex === 'undefined' ? [] : museumIndex.map(([name,href,kind,content]) => {
    const years = kind.match(/(\d{4})–(\d{4})/);
    let dates = '';
    if (years) for (let y = +years[1]; y <= +years[2]; y++) dates += ' ' + y;
    return {name,href,kind,title:normalize(name),text:normalize(name+' '+kind+' '+content+dates)};
  });
  const field = $('#museum-search');
  const results = $('.results');
  function updateResults() {
    const query = normalize(field.value);
    const words = query.split(' ').filter(Boolean);
    const matches = words.length
      ? index.filter(item => words.every(word => item.text.includes(word)))
          .sort((a,b) => Number(b.title.includes(query)) - Number(a.title.includes(query)))
      : index.slice(0,5);
    $('.search-count').textContent = !words.length ? 'Разделы сайта' :
      matches.length ? 'Найдено материалов — ' + matches.length : 'Ничего не нашли. Попробуйте другое слово или год.';
    results.replaceChildren();
    for (const item of matches) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      const kind = document.createElement('small');
      a.href = item.href;
      kind.textContent = item.kind;
      a.append(kind,item.name);
      li.append(a);
      results.append(li);
    }
    results.scrollTop = 0;
  }
  function openFinder() {
    setMenu(false);
    field.value = '';
    updateResults();
    finder.showModal();
    field.focus();
  }
  $('.search-trigger').addEventListener('click',openFinder);
  field.addEventListener('input',updateResults);
  field.addEventListener('keydown', e => {
    if (e.key === 'Enter' && normalize(field.value)) {
      e.preventDefault();
      $('a',results)?.click();
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      $('a',results)?.focus();
    }
  });
  results.addEventListener('click', e => {
    const a = e.target.closest('a');
    if (!a) return;
    finder.close();
    if (a.href === location.href && a.hash) {
      e.preventDefault();
      handleHash();
      const target = document.getElementById(a.hash.slice(1));
      if (target && !viewer.open) target.scrollIntoView();
    }
  });
  finder.addEventListener('click', e => {
    if (e.target !== finder) return;
    const r = finder.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) finder.close();
  });

  // По ссылке на отдельный снимок открываем просмотр нужной группы.
  const filterBar = $('.filterbar');
  const tiles = $$('.gallery-grid .photo');
  function filterGallery(filter) {
    const filters = $$('[data-filter]');
    if (!filters.some(a => a.dataset.filter === filter)) filter = 'all';
    filters.forEach(a => {
      if (a.dataset.filter === filter) a.setAttribute('aria-current','true');
      else a.removeAttribute('aria-current');
    });
    tiles.forEach(a => {a.hidden = filter !== 'all' && a.dataset.set !== filter;});
    const n = tiles.filter(a => !a.hidden).length;
    const label = n % 10 === 1 && n % 100 !== 11 ? 'фотография' :
      [2,3,4].includes(n % 10) && ![12,13,14].includes(n % 100) ? 'фотографии' : 'фотографий';
    $('.total').textContent = n + ' ' + label;
  }
  const skip = $('.skip');
  skip.addEventListener('click', e => {
    e.preventDefault();
    const content = $('#main');
    content.tabIndex = -1;
    content.focus({preventScroll:true});
    content.scrollIntoView({block:'start'});
  });
  function handleHash() {
    const key = location.hash.slice(1);
    if (filterBar) {
      const photo = tiles.find(a => a.id === key);
      filterGallery(photo?.dataset.set || key);
      if (photo && !viewer.open) {
        photo.focus({preventScroll:true});
        photo.scrollIntoView({block:'center',behavior:'instant'});
        openPhoto(photo);
      }
    }
  }
  // Просмотр снимков с клавиатуры, сенсорного экрана и мышью.
  const pane = $('.zoom-pane');
  const zoomButton = $('.zoom-trigger');
  let album = [], cursor = 0;
  function setZoom(big) {
    viewer.classList.toggle('big',big);
    zoomButton.setAttribute('aria-pressed',String(big));
    zoomButton.setAttribute('aria-label',big ? 'Уменьшить фото' : 'Увеличить фото');
    pane.scrollLeft = (pane.scrollWidth - pane.clientWidth) / 2;
    pane.scrollTop = (pane.scrollHeight - pane.clientHeight) / 2;
  }
  function showPhoto(delta) {
    cursor = (cursor + delta + album.length) % album.length;
    const img = $('img',pane);
    const currentPhoto = album[cursor];
    setZoom(false);
    img.src = currentPhoto.href;
    img.alt = currentPhoto.dataset.caption;
    $('.viewer-cap').textContent = img.alt;
    $('.viewer-count').textContent = (cursor+1)+' / '+album.length;
    $$('.circle',viewer).forEach(b => {b.hidden = album.length < 2;});
  }
  function openPhoto(photo) {
    const seen = new Set();
    album = $$('[data-gallery]').filter(a => {
      if (a.hidden || a.dataset.gallery !== photo.dataset.gallery || seen.has(a.href)) return false;
      seen.add(a.href);
      return true;
    });
    cursor = album.findIndex(a => a.href === photo.href);
    viewer.showModal();
    showPhoto(0);
  }
  $$('[data-gallery]').forEach(a => a.addEventListener('click',e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    openPhoto(a);
  }));
  $('.viewer .prev').addEventListener('click',() => showPhoto(-1));
  $('.viewer .next').addEventListener('click',() => showPhoto(1));
  $('.close-viewer').addEventListener('click',() => viewer.close());
  viewer.addEventListener('close', () => {
    setZoom(false);
    const photo = album[cursor];
    const box = photo?.closest('[data-carousel]');
    if (box) {
      carousels.get(box)(cursor);
      photo.focus({preventScroll:true});
    }
    if (location.hash.startsWith('#photo-') && album[cursor]?.dataset.set) {
      history.replaceState(null, '', '#'+album[cursor].dataset.set);
    }
  });
  viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });
  viewer.addEventListener('keydown', e => {
    if (!viewer.classList.contains('big')) slideKeys(e,showPhoto);
  });
  for (const el of [zoomButton,pane]) el.addEventListener('click', () => setZoom(!viewer.classList.contains('big')));
  swipe(pane,showPhoto,() => !viewer.classList.contains('big') && album.length > 1);
  window.addEventListener('hashchange',handleHash);
  handleHash();
})();
