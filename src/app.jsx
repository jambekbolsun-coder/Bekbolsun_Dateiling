const { useEffect, useMemo, useRef, useState } = React;
const Icon = window.BekIcon;
const API = window.BekApi;
const CATEGORIES = window.BEK_CATEGORIES;
const SERVICES = window.BEK_SERVICES;
const FAQ = window.BEK_FAQ;

const fmt = (n) => new Intl.NumberFormat('ru-RU').format(n) + ' сом';
const cx = (...xs) => xs.filter(Boolean).join(' ');

function useLocalStorage(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : initial;
    } catch (_) { return initial; }
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
  }, [key, value]);
  return [value, setValue];
}

function getRoute() {
  const hash = window.location.hash || '#/';
  const path = hash.replace(/^#/, '') || '/';
  const parts = path.split('/').filter(Boolean);
  if (!parts.length) return { page: 'home' };
  if (parts[0] === 'catalog') return { page: 'catalog' };
  if (parts[0] === 'product') return { page: 'product', slug: decodeURIComponent(parts.slice(1).join('/')) };
  if (parts[0] === 'favorites') return { page: 'favorites' };
  if (parts[0] === 'cart') return { page: 'cart' };
  if (parts[0] === 'services') return { page: 'services' };
  if (parts[0] === 'about') return { page: 'about' };
  return { page: 'home' };
}

function go(path) {
  window.location.hash = path.startsWith('#') ? path : '#' + path;
}

function App() {
  const [route, setRoute] = useState(getRoute());
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useLocalStorage('bekbolsun-cart-v1', []);
  const [favorites, setFavorites] = useLocalStorage('bekbolsun-favorites-v1', []);
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    API.getProducts().then((data) => { setProducts(data); setLoading(false); });
  }, []);

  useEffect(() => {
    const onHash = () => {
      setRoute(getRoute());
      setCartOpen(false); setSearchOpen(false); setMobileOpen(false);
      window.scrollTo({ top: 0, behavior: 'instant' });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    document.body.classList.toggle('no-scroll', cartOpen || searchOpen || mobileOpen);
    return () => document.body.classList.remove('no-scroll');
  }, [cartOpen, searchOpen, mobileOpen]);

  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => e.isIntersecting && e.target.classList.add('is-visible'));
    }, { threshold: .1, rootMargin: '0px 0px -30px 0px' });
    const timer = setTimeout(() => document.querySelectorAll('.reveal:not(.is-visible)').forEach(el => io.observe(el)), 60);
    return () => { clearTimeout(timer); io.disconnect(); };
  }, [route.page, products.length]);

  const cartCount = cart.reduce((s, x) => s + x.qty, 0);
  const cartTotal = cart.reduce((sum, item) => {
    const p = products.find(x => x.id === item.id);
    return sum + (p ? p.price * item.qty : 0);
  }, 0);

  const toast = (message) => {
    const id = Date.now() + Math.random();
    setToasts(x => [...x, { id, message }]);
    setTimeout(() => setToasts(x => x.filter(t => t.id !== id)), 2500);
  };

  const addToCart = (product, qty = 1) => {
    setCart(items => {
      const existing = items.find(x => x.id === product.id);
      if (existing) return items.map(x => x.id === product.id ? { ...x, qty: Math.min(x.qty + qty, 99) } : x);
      return [...items, { id: product.id, qty }];
    });
    toast(`${product.name} — добавлено в корзину`);
  };

  const setQty = (id, qty) => {
    if (qty <= 0) setCart(items => items.filter(x => x.id !== id));
    else setCart(items => items.map(x => x.id === id ? { ...x, qty: Math.min(qty, 99) } : x));
  };

  const toggleFavorite = (product) => {
    const active = favorites.includes(product.id);
    setFavorites(ids => active ? ids.filter(id => id !== product.id) : [...ids, product.id]);
    toast(active ? 'Удалено из избранного' : 'Добавлено в избранное');
  };

  const pageProps = { products, loading, favorites, cart, addToCart, toggleFavorite, setQty, toast, setCartOpen };

  return <>
    <TopBar />
    <Header route={route} cartCount={cartCount} favoritesCount={favorites.length} onCart={() => setCartOpen(true)} onSearch={() => setSearchOpen(true)} onMenu={() => setMobileOpen(true)} />

    <main>
      {route.page === 'home' && <HomePage {...pageProps} />}
      {route.page === 'catalog' && <CatalogPage {...pageProps} />}
      {route.page === 'product' && <ProductPage {...pageProps} slug={route.slug} />}
      {route.page === 'favorites' && <FavoritesPage {...pageProps} />}
      {route.page === 'cart' && <CartPage {...pageProps} />}
      {route.page === 'services' && <ServicesPage {...pageProps} />}
      {route.page === 'about' && <AboutPage />}
    </main>

    <Footer />
    <FloatingAssistant chatOpen={chatOpen} setChatOpen={setChatOpen} />
    <MobileBottomNav route={route} cartCount={cartCount} favoritesCount={favorites.length} onCart={() => setCartOpen(true)} />

    {cartOpen && <CartDrawer products={products} cart={cart} total={cartTotal} setQty={setQty} close={() => setCartOpen(false)} />}
    {searchOpen && <SearchOverlay products={products} close={() => setSearchOpen(false)} />}
    {mobileOpen && <MobileMenu close={() => setMobileOpen(false)} />}
    <ToastStack toasts={toasts} />
  </>;
}

function TopBar() {
  return <div className="topbar">
    <div className="container topbar__inner">
      <div className="topbar__group">
        <span className="topbar__item"><span className="topbar__dot"></span><strong>Открыто сейчас</strong></span>
        <span className="topbar__item"><Icon name="clock" size={14}/> Ежедневно 10:00–23:00</span>
      </div>
      <div className="topbar__group topbar__group--secondary">
        <span className="topbar__item"><span className="jp-dot"></span> Оригинальные товары из Японии</span>
        <a className="topbar__item" href="tel:+996508148962"><Icon name="phone" size={14}/> +996 508 148 962</a>
      </div>
    </div>
  </div>;
}

function Header({ route, cartCount, favoritesCount, onCart, onSearch, onMenu }) {
  const is = (page) => route.page === page;
  return <header className="site-header">
    <div className="container header__inner">
      <a className="brand" href="#/" aria-label="Bekbolsun Deteiling"><img src="assets/icons/logo.svg" alt="Bekbolsun Deteiling"/></a>
      <nav className="main-nav" aria-label="Основная навигация">
        <a className={cx('nav-link',is('home')&&'is-active')} href="#/">Главная</a>
        <a className={cx('nav-link',is('catalog')&&'is-active')} href="#/catalog">Каталог</a>
        <a className={cx('nav-link',is('services')&&'is-active')} href="#/services">Услуги</a>
        <a className={cx('nav-link',is('about')&&'is-active')} href="#/about">О нас</a>
      </nav>
      <div className="header-actions">
        <button className="header-search-trigger" onClick={onSearch}><Icon name="search" size={18}/><span>Найти товар</span></button>
        <a className="icon-btn icon-btn--desktop" href="#/favorites" aria-label="Избранное"><Icon name="heart" size={20}/>{favoritesCount>0&&<span className="count-badge">{favoritesCount}</span>}</a>
        <button className="icon-btn" onClick={onCart} aria-label="Корзина"><Icon name="cart" size={20}/>{cartCount>0&&<span className="count-badge">{cartCount}</span>}</button>
        <button className="icon-btn mobile-menu-btn" onClick={onMenu} aria-label="Меню"><Icon name="menu" size={21}/></button>
      </div>
    </div>
  </header>;
}

function HomePage(props) {
  const featured = props.products.filter(x => x.featured).slice(0,8);
  return <>
    <Hero />
    <Metrics />
    <Categories products={props.products} />
    <section className="section">
      <div className="container">
        <SectionHead eyebrow="Выбор клиентов" title="Японский детейлинг, который хочется использовать" text="Оригинальные составы для мойки, полировки, защиты, стекла, дисков и салона. Подбор от простого домашнего ухода до PRO-уровня." action={<a className="btn btn--light" href="#/catalog">Весь каталог <Icon name="arrow" size={17}/></a>} />
        <ProductGrid {...props} products={featured} />
      </div>
    </section>
    <PromoStrip />
    <ServicesSection />
    <StorySection />
    <BranchesSection />
    <FAQSection />
  </>;
}

function Hero() {
  return <section className="hero">
    <div className="container hero__grid">
      <div className="hero__copy reveal">
        <span className="eyebrow">Bekbolsun Deteiling • Japan Original</span>
        <h1>Детейлинг <span>Кыргызстан</span></h1>
        <p className="hero__lead">Универсальный магазин и сеть детейлинга: оригинальная японская автокосметика, профессиональный подбор и услуги от безопасной мойки до керамической защиты.</p>
        <div className="hero__actions">
          <a className="btn btn--primary" href="#/catalog">Смотреть каталог <Icon name="arrow" size={18}/></a>
          <a className="btn btn--light" href="#/services">Наши услуги <Icon name="sparkles" size={18}/></a>
        </div>
        <div className="hero__trust">
          <div className="hero__trust-item"><span className="hero__trust-icon"><Icon name="shield" size={17}/></span><span>Оригинал<br/>из Японии</span></div>
          <div className="hero__trust-item"><span className="hero__trust-icon"><Icon name="map" size={17}/></span><span>Около 50<br/>точек по КР</span></div>
          <div className="hero__trust-item"><span className="hero__trust-icon"><Icon name="whatsapp" size={17}/></span><span>Заказ напрямую<br/>в WhatsApp</span></div>
        </div>
      </div>
      <div className="hero__visual reveal">
        <img className="hero__products" src="assets/images/ui/hero-products.png" alt="Японская автокосметика Bekbolsun Deteiling"/>
        <div className="hero__badge hero__badge--1"><span className="hero__badge-icon"><Icon name="package"/></span><span><strong>36+ позиций</strong>демо-каталог готов</span></div>
        <div className="hero__badge hero__badge--2"><span className="hero__badge-icon"><Icon name="shield"/></span><span><strong>Premium Care</strong>подбор под задачу</span></div>
      </div>
    </div>
  </section>;
}

function Metrics() {
  const items = [['≈50','филиалов и точек по Кыргызстану'],['Japan','оригинальная продукция'],['10–23','работаем ежедневно'],['СНГ','следующий этап развития']];
  return <div className="metrics"><div className="container"><div className="metrics__grid reveal">{items.map(([a,b])=><div className="metric" key={a}><strong>{a}</strong><span>{b}</span></div>)}</div></div></div>;
}

function SectionHead({ eyebrow, title, text, action }) {
  return <div className="section-head reveal"><div className="section-head__copy"><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{text&&<p>{text}</p>}</div>{action}</div>;
}

function Categories({ products }) {
  return <section className="section section--tight"><div className="container">
    <SectionHead eyebrow="Каталог" title="Всё для детейлинга — по задачам" text="Понятная структура помогает быстро найти нужный состав, инструмент или готовый набор." />
    <div className="categories-grid">
      {CATEGORIES.filter(x=>x.id!=='all').map((cat,i)=>{
        const count=products.filter(p=>p.category===cat.id).length;
        return <a key={cat.id} href="#/catalog" onClick={()=>sessionStorage.setItem('bek-category',cat.id)} className="category-card reveal" style={{transitionDelay:`${Math.min(i,5)*45}ms`}}>
          <span className="category-card__icon"><Icon name={cat.icon} size={25}/></span>
          <div><strong>{cat.name}</strong><br/><small>{count || 'Скоро'} товаров</small></div>
        </a>;
      })}
    </div>
  </div></section>;
}

function ProductGrid(props) {
  const { products, loading } = props;
  if (loading) return <div className="products-grid">{Array.from({length:8}).map((_,i)=><div className="product-card skeleton" style={{height:420}} key={i}/>)}</div>;
  return <div className="products-grid">{products.map((p,i)=><ProductCard key={p.id} product={p} {...props} delay={i}/>)}</div>;
}

function ProductCard({ product, favorites, addToCart, toggleFavorite, delay=0 }) {
  const fav = favorites.includes(product.id);
  return <article className="product-card reveal" style={{transitionDelay:`${Math.min(delay,7)*35}ms`}}>
    <div className="product-card__media">
      {product.badge&&<span className="badge product-card__badge">{product.badge}</span>}
      <button className={cx('icon-btn','product-card__fav',fav&&'is-active')} onClick={()=>toggleFavorite(product)} aria-label="В избранное"><Icon name="heart" size={18} filled={fav}/></button>
      <a href={`#/product/${encodeURIComponent(product.slug)}`}><img src={product.images[0]} alt={product.name} loading="lazy"/></a>
    </div>
    <div className="product-card__body">
      <div className="product-card__meta"><span className="product-card__origin"><span className="jp-dot"></span><span>{product.origin}</span></span><span>{product.brand}</span></div>
      <a className="product-card__name" href={`#/product/${encodeURIComponent(product.slug)}`}>{product.name}</a>
      <p className="product-card__short">{product.short}</p>
      <div className="product-card__bottom">
        <div className="product-price"><strong>{fmt(product.price)}</strong>{product.oldPrice&&<s>{fmt(product.oldPrice)}</s>}</div>
        <button className="add-cart" onClick={()=>addToCart(product)} aria-label="Добавить в корзину"><Icon name="cart" size={19}/></button>
      </div>
    </div>
  </article>;
}

function PromoStrip() {
  const labels=['Оригинал из Японии','Мойка','Химчистка','Полировка','Керамика','Glaco','SOFT99','Диски и шины','Доставка по КР'];
  const repeated=[...labels,...labels];
  return <div className="promo-strip"><div className="promo-track">{repeated.map((x,i)=><span className="promo-item" key={i}>{x}</span>)}</div></div>;
}

function ServicesSection({ compact=false }) {
  return <section className="section"><div className="container"><div className="services-shell reveal">
    <SectionHead eyebrow="Услуги" title="Не только продаём. Делаем детейлинг." text="Подберём продукт или выполним работу профессионально — от мойки до защитных покрытий." action={!compact&&<a className="btn btn--light" href="#/services">Все услуги <Icon name="arrow" size={17}/></a>} />
    <div className="services-grid">{SERVICES.map((s,i)=><ServiceCard service={s} key={s.id} delay={i}/>)}</div>
  </div></div></section>;
}

function ServiceCard({ service, delay=0 }) {
  const href=API.whatsappUrl(`Здравствуйте! Хочу узнать подробнее об услуге «${service.title}» в Bekbolsun Deteiling.`);
  return <div className="service-card" style={{transitionDelay:`${Math.min(delay,7)*30}ms`}}>
    <span className="service-card__icon"><Icon name={service.icon} size={22}/></span>
    <h3>{service.title}</h3><p>{service.text}</p>
    <a className="service-card__link" href={href} target="_blank" rel="noreferrer">Записаться <Icon name="arrow" size={14}/></a>
  </div>;
}

function StorySection() {
  return <section className="section"><div className="container story-grid">
    <div className="story-visual reveal"><span className="story-visual__ring"></span><div className="story-visual__content"><span className="eyebrow" style={{color:'white'}}>BEKBOLSUN / JAPAN</span><strong>Детейлинг без компромиссов.</strong><p>Мы строим сеть, где качественный уход за автомобилем понятен и доступен в каждом регионе Кыргызстана.</p></div></div>
    <div className="reveal"><span className="eyebrow">Почему мы</span><h2>Товар, консультация и услуга — в одной системе</h2><p>Вместо случайного выбора по красивой упаковке — понятные категории, назначение каждого состава и возможность сразу уточнить вопрос у менеджера.</p>
      <div className="story-list">
        <StoryPoint icon="shield" title="Фокус на оригинальность" text="Каталог строится вокруг японских брендов и понятного указания происхождения."/>
        <StoryPoint icon="sparkles" title="Для новичка и PRO" text="Есть готовые наборы, домашний уход и профессиональные составы для детейлеров."/>
        <StoryPoint icon="map" title="Сеть по Кыргызстану" text="Около 50 филиалов и точек. Менеджер подскажет ближайшую по вашему городу."/>
      </div>
      <a className="btn btn--dark" href="#/about">Подробнее о Bekbolsun <Icon name="arrow" size={17}/></a>
    </div>
  </div></section>;
}
function StoryPoint({icon,title,text}) { return <div className="story-point"><span className="story-point__icon"><Icon name={icon}/></span><div><strong>{title}</strong><p>{text}</p></div></div>; }

function BranchesSection() {
  const pins=[['Бишкек','52%','48%'],['Ош','30%','72%'],['Жалал-Абад','24%','58%'],['Каракол','78%','43%'],['Нарын','61%','62%'],['Талас','30%','38%'],['Баткен','15%','74%']];
  const cities=['Бишкек','Ош','Жалал-Абад','Каракол','Нарын','Талас','Баткен','и другие города'];
  return <section className="section branches"><div className="container branches-layout">
    <div className="branch-map reveal"><span className="branch-map__shape"></span>{pins.map(([city,left,top],i)=><span key={city} className="map-pin" data-city={city} style={{left,top,animationDelay:`${i*.28}s`}}></span>)}</div>
    <div className="branch-copy reveal"><span className="eyebrow">География</span><h2>Рядом с автолюбителями по всему КР</h2><div className="branch-copy__number"><strong>≈50</strong><span>филиалов и точек по Кыргызстану</span></div><p>Напишите свой город в WhatsApp — менеджер подскажет ближайшую точку, наличие товара и вариант получения заказа.</p><div className="city-chips">{cities.map(c=><span className="city-chip" key={c}>{c}</span>)}</div><a className="btn btn--primary" href={API.whatsappUrl('Здравствуйте! Подскажите, пожалуйста, ближайший филиал Bekbolsun Deteiling. Мой город: ')} target="_blank" rel="noreferrer"><Icon name="whatsapp" size={18}/> Найти ближайший филиал</a></div>
  </div></section>;
}

function FAQSection() {
  const [open,setOpen]=useState(0);
  return <section className="section"><div className="container faq-layout"><div className="reveal"><span className="eyebrow">FAQ</span><h2>Ответы без ожидания</h2><p>Самые частые вопросы уже есть здесь. Если нужного ответа нет, робот справа поможет сориентироваться или переведёт вас в WhatsApp.</p><a className="btn btn--light" href={API.whatsappUrl('Здравствуйте! У меня вопрос по Bekbolsun Deteiling: ')} target="_blank" rel="noreferrer"><Icon name="whatsapp" size={18}/> Задать вопрос</a></div><div className="faq-list reveal">{FAQ.map((x,i)=><div className={cx('faq-item',open===i&&'is-open')} key={x.q}><button className="faq-question" onClick={()=>setOpen(open===i?-1:i)}><span>{x.q}</span><span className="faq-question__plus"><Icon name="plus" size={16}/></span></button><div className="faq-answer"><p>{x.a}</p></div></div>)}</div></div></section>;
}

function CatalogPage(props) {
  const initialCat = sessionStorage.getItem('bek-category') || 'all';
  useEffect(()=>()=>sessionStorage.removeItem('bek-category'),[]);
  const [category,setCategory]=useState(initialCat);
  const [brands,setBrands]=useState([]);
  const [min,setMin]=useState('');
  const [max,setMax]=useState('');
  const [sort,setSort]=useState('popular');
  const [filterOpen,setFilterOpen]=useState(false);
  const allBrands=useMemo(()=>[...new Set(props.products.map(p=>p.brand))].sort(),[props.products]);
  const filtered=useMemo(()=>{
    let data=[...props.products];
    if(category!=='all') data=data.filter(p=>p.category===category);
    if(brands.length) data=data.filter(p=>brands.includes(p.brand));
    if(min!=='') data=data.filter(p=>p.price>=Number(min));
    if(max!=='') data=data.filter(p=>p.price<=Number(max));
    if(sort==='price-asc') data.sort((a,b)=>a.price-b.price);
    else if(sort==='price-desc') data.sort((a,b)=>b.price-a.price);
    else if(sort==='name') data.sort((a,b)=>a.name.localeCompare(b.name));
    else if(sort==='new') data.sort((a,b)=>(b.newItem?1:0)-(a.newItem?1:0));
    else data.sort((a,b)=>b.popularity-a.popularity);
    return data;
  },[props.products,category,brands,min,max,sort]);
  const clear=()=>{setCategory('all');setBrands([]);setMin('');setMax('');};
  const filterProps={category,setCategory,brands,setBrands,min,setMin,max,setMax,allBrands,clear};
  return <>
    <PageHero title="Каталог" crumbs={[['Главная','#/'],['Каталог',null]]} />
    <section className="section section--tight"><div className="container catalog-shell">
      <aside className="filters"><Filters {...filterProps}/></aside>
      <div>
        <div className="catalog-toolbar">
          <div className="catalog-toolbar__left"><button className="btn btn--light btn--sm mobile-filter-trigger" onClick={()=>setFilterOpen(true)}><Icon name="filter" size={16}/> Фильтры</button><span className="muted">Найдено: <strong style={{color:'var(--ink)'}}>{filtered.length}</strong></span></div>
          <div className="catalog-toolbar__right"><Icon name="sort" size={17}/><select className="sort-select" value={sort} onChange={e=>setSort(e.target.value)}><option value="popular">По популярности</option><option value="price-asc">Сначала дешевле</option><option value="price-desc">Сначала дороже</option><option value="new">Сначала новинки</option><option value="name">По названию</option></select></div>
        </div>
        {filtered.length?<ProductGrid {...props} products={filtered}/>:<CatalogEmpty clear={clear}/>} 
      </div>
    </div></section>
    {filterOpen&&<><div className="drawer-backdrop" onClick={()=>setFilterOpen(false)}></div><div className="drawer"><div className="drawer__head"><h3>Фильтры</h3><button className="icon-btn" onClick={()=>setFilterOpen(false)}><Icon name="x"/></button></div><div className="drawer__body"><Filters {...filterProps}/></div><div className="drawer__footer"><button className="btn btn--primary btn--wide" onClick={()=>setFilterOpen(false)}>Показать {filtered.length} товаров</button></div></div></>}
  </>;
}

function Filters({category,setCategory,brands,setBrands,min,setMin,max,setMax,allBrands,clear}) {
  const toggleBrand=(brand)=>setBrands(xs=>xs.includes(brand)?xs.filter(x=>x!==brand):[...xs,brand]);
  return <>
    <div className="filter-title"><span>Фильтры</span><button style={{background:'none',color:'var(--red)',fontSize:11,fontWeight:800}} onClick={clear}>Сбросить</button></div>
    <div className="filter-group"><div className="filter-title">Категория</div><div className="filter-options">{CATEGORIES.map(cat=><label className="check-row" key={cat.id}><input type="radio" name="category" checked={category===cat.id} onChange={()=>setCategory(cat.id)}/><span>{cat.name}</span></label>)}</div></div>
    <div className="filter-group"><div className="filter-title">Бренд</div><div className="filter-options">{allBrands.map(b=><label className="check-row" key={b}><input type="checkbox" checked={brands.includes(b)} onChange={()=>toggleBrand(b)}/><span>{b}</span></label>)}</div></div>
    <div className="filter-group"><div className="filter-title">Цена, сом</div><div className="price-inputs"><input type="number" placeholder="от 0" value={min} onChange={e=>setMin(e.target.value)}/><input type="number" placeholder="до 20 000" value={max} onChange={e=>setMax(e.target.value)}/></div></div>
    <div className="filter-group"><div className="filter-title">Гарантия подлинности</div><p style={{fontSize:12,margin:0}}>Каталог помечает страну происхождения и бренд каждого товара.</p></div>
  </>;
}
function CatalogEmpty({clear}) { return <div className="catalog-empty"><div><span className="catalog-empty__icon"><Icon name="search" size={30}/></span><h3>Под эти фильтры ничего не найдено</h3><p>Сбросьте часть параметров — каталог снова покажет доступные позиции.</p><button className="btn btn--primary" onClick={clear}>Сбросить фильтры</button></div></div>; }

function ProductPage(props) {
  const product=props.products.find(p=>p.slug===props.slug);
  const [image,setImage]=useState(0);
  const [qty,setQtyState]=useState(1);
  const [openTab,setOpenTab]=useState('desc');
  useEffect(()=>{setImage(0);setQtyState(1);},[props.slug]);
  if(props.loading) return <div className="container section"><div className="skeleton" style={{height:600,borderRadius:28}}/></div>;
  if(!product) return <NotFound />;
  const fav=props.favorites.includes(product.id);
  const related=props.products.filter(p=>p.id!==product.id && p.category===product.category).slice(0,4);
  return <>
    <PageHero title={product.name} crumbs={[['Главная','#/'],['Каталог','#/catalog'],[product.name,null]]} compact />
    <section className="product-detail"><div className="container product-detail__grid">
      <div className="product-gallery">
        <div className="gallery-thumbs">{product.images.map((src,i)=><button key={src} className={cx('gallery-thumb',image===i&&'is-active')} onClick={()=>setImage(i)}><img src={src} alt={`${product.name} ${i+1}`}/></button>)}</div>
        <div className="gallery-main"><img src={product.images[image]} alt={product.name}/></div>
      </div>
      <div className="product-info">
        <div className="product-info__meta"><span className="badge badge--dark">{product.brand}</span><span className="badge"><span className="jp-dot"></span> {product.origin}</span>{product.badge&&<span className="badge">{product.badge}</span>}</div>
        <h1>{product.name}</h1>
        <div className="rating-row"><span className="rating-stars">{[1,2,3,4,5].map(x=><Icon name="star" filled size={15} key={x}/>)}</span><strong>{product.rating}</strong><span className="muted">{product.reviews} отзывов</span><span className="muted">Артикул: {product.code}</span></div>
        <p className="product-short">{product.short}</p>
        <div className="product-detail-price"><strong>{fmt(product.price)}</strong>{product.oldPrice&&<s>{fmt(product.oldPrice)}</s>}</div>
        <span className="stock">В наличии: {product.stock} шт.</span>
        <div className="qty-actions"><QtyStepper qty={qty} setQty={setQtyState}/><button className="btn btn--primary" onClick={()=>props.addToCart(product,qty)}><Icon name="cart" size={19}/> В корзину</button><button className={cx('icon-btn',fav&&'product-card__fav is-active')} onClick={()=>props.toggleFavorite(product)} aria-label="Избранное"><Icon name="heart" size={20} filled={fav}/></button></div>
        <a className="btn btn--light btn--wide" href={API.whatsappUrl(`Здравствуйте! Интересует товар: ${product.name} (${product.code}), ${fmt(product.price)}. Подскажите по наличию и получению.`)} target="_blank" rel="noreferrer"><Icon name="whatsapp" size={19}/> Спросить менеджера в WhatsApp</a>
        <div className="product-benefits"><Benefit icon="shield" title="Japan Original" text="японский ассортимент"/><Benefit icon="truck" title="По Кыргызстану" text="получение по регионам"/><Benefit icon="clock" title="10:00–23:00" text="менеджер на связи"/></div>
        <div className="detail-tabs">
          <DetailTab id="desc" label="Описание и назначение" open={openTab} setOpen={setOpenTab}><p>{product.description}</p><p><strong>Для чего нужен:</strong> {product.forWhat}</p></DetailTab>
          <DetailTab id="how" label="Как использовать" open={openTab} setOpen={setOpenTab}><ol className="how-list">{product.howTo.map(x=><li key={x}>{x}</li>)}</ol></DetailTab>
          <DetailTab id="spec" label="Характеристики" open={openTab} setOpen={setOpenTab}><div className="spec-table"><div className="spec-row"><span>Бренд</span><span>{product.brand}</span></div><div className="spec-row"><span>Происхождение</span><span>{product.origin}</span></div>{product.volume&&<div className="spec-row"><span>Объём / размер</span><span>{product.volume}</span></div>}{Object.entries(product.specs).map(([k,v])=><div className="spec-row" key={k}><span>{k}</span><span>{v}</span></div>)}</div></DetailTab>
        </div>
      </div>
    </div></section>
    {related.length>0&&<section className="section section--tight"><div className="container"><SectionHead eyebrow="Вам может подойти" title="Ещё в этой категории" action={<a className="btn btn--light" href="#/catalog">Каталог <Icon name="arrow" size={16}/></a>}/><ProductGrid {...props} products={related}/></div></section>}
  </>;
}
function QtyStepper({qty,setQty}) { return <div className="qty-stepper"><button onClick={()=>setQty(Math.max(1,qty-1))}><Icon name="minus" size={15}/></button><span>{qty}</span><button onClick={()=>setQty(qty+1)}><Icon name="plus" size={15}/></button></div>; }
function Benefit({icon,title,text}) { return <div className="product-benefit"><Icon name={icon} size={19} style={{color:'var(--red)'}}/><strong>{title}</strong><span>{text}</span></div>; }
function DetailTab({id,label,open,setOpen,children}) { const active=open===id; return <div className={cx('detail-tab',active&&'is-open')}><button className="detail-tab__button" onClick={()=>setOpen(active?'':id)}><span>{label}</span><Icon name="down" size={16}/></button><div className="detail-tab__content">{children}</div></div>; }

function FavoritesPage(props) {
  const items=props.products.filter(p=>props.favorites.includes(p.id));
  return <><PageHero title="Избранное" crumbs={[['Главная','#/'],['Избранное',null]]}/><section className="section section--tight"><div className="container">{items.length?<ProductGrid {...props} products={items}/>:<EmptyState icon="heart" title="Пока ничего не выбрано" text="Нажимайте на сердечко в каталоге — товары сохранятся здесь." action="Перейти в каталог" href="#/catalog"/>}</div></section></>;
}

function CartPage(props) {
  const items=props.cart.map(item=>({ ...item, product:props.products.find(p=>p.id===item.id) })).filter(x=>x.product);
  const total=items.reduce((s,x)=>s+x.product.price*x.qty,0);
  const [form,setForm]=useState({name:'',phone:'',city:'',comment:''});
  const submit=(e)=>{e.preventDefault(); if(!items.length)return; const list=items.map((x,i)=>`${i+1}. ${x.product.name} × ${x.qty} — ${fmt(x.product.price*x.qty)}`).join('\n'); const msg=`Здравствуйте! Хочу оформить заказ в Bekbolsun Deteiling.\n\n${list}\n\nИтого: ${fmt(total)}\n\nИмя: ${form.name||'-'}\nТелефон: ${form.phone||'-'}\nГород: ${form.city||'-'}\nКомментарий: ${form.comment||'-'}`; window.open(API.whatsappUrl(msg),'_blank');};
  return <><PageHero title="Корзина" crumbs={[['Главная','#/'],['Корзина',null]]}/><section className="section section--tight"><div className="container">{items.length?<div className="cart-page-grid">
    <div className="cart-table">{items.map(({product,qty})=><div className="cart-row" key={product.id}><img src={product.images[0]} alt={product.name}/><div className="cart-row__name"><strong>{product.name}</strong><small>{product.brand} · {product.origin}</small></div><QtyStepper qty={qty} setQty={n=>props.setQty(product.id,n)}/><strong className="cart-row__total">{fmt(product.price*qty)}</strong><button className="icon-btn" onClick={()=>props.setQty(product.id,0)}><Icon name="trash" size={17}/></button></div>)}</div>
    <form className="checkout-card" onSubmit={submit}><h3>Оформление в WhatsApp</h3><div className="field"><label>Ваше имя</label><input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Например, Азамат"/></div><div className="field"><label>Телефон</label><input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} placeholder="+996 ..."/></div><div className="field"><label>Город</label><input value={form.city} onChange={e=>setForm({...form,city:e.target.value})} placeholder="Бишкек / Ош / ..."/></div><div className="field"><label>Комментарий</label><textarea value={form.comment} onChange={e=>setForm({...form,comment:e.target.value})} placeholder="Доставка, филиал, вопрос по товару..."/></div><div className="checkout-line"><span>Товаров</span><strong>{items.reduce((s,x)=>s+x.qty,0)}</strong></div><div className="checkout-line checkout-line--total"><span>Итого</span><strong>{fmt(total)}</strong></div><button className="btn btn--primary btn--wide" type="submit"><Icon name="whatsapp" size={19}/> Отправить заказ</button><p style={{fontSize:10,margin:'12px 0 0'}}>После нажатия откроется WhatsApp менеджера с готовым составом заказа.</p></form>
  </div>:<EmptyState icon="cart" title="Корзина пока пустая" text="Добавьте товары из каталога — здесь можно менять количество и отправить весь заказ менеджеру одним сообщением." action="Перейти в каталог" href="#/catalog"/>}</div></section></>;
}

function ServicesPage() {
  return <><PageHero title="Услуги детейлинга" crumbs={[['Главная','#/'],['Услуги',null]]}/><section className="section section--tight"><div className="container"><div className="services-shell" style={{borderRadius:30}}><SectionHead eyebrow="Bekbolsun Service" title="От безопасной мойки до керамики" text="Выберите услугу и отправьте заявку менеджеру. Точный состав работ и стоимость зависят от автомобиля и состояния поверхности."/><div className="services-grid">{SERVICES.map(s=><ServiceCard key={s.id} service={s}/>)}</div></div></div></section><BranchesSection/><FAQSection/></>;
}

function AboutPage() {
  return <><PageHero title="О Bekbolsun Deteiling" crumbs={[['Главная','#/'],['О нас',null]]}/><section className="section"><div className="container story-grid"><div className="story-visual reveal"><span className="story-visual__ring"></span><div className="story-visual__content"><span className="eyebrow" style={{color:'white'}}>Кыргызстан → СНГ</span><strong>Строим сильную детейлинг-сеть.</strong><p>Магазин, профессиональные услуги, обучение клиента правильному уходу и понятный сервис — в одном бренде.</p></div></div><div className="reveal"><span className="eyebrow">BEKBOLSUN DETEILING</span><h2>Японская культура ухода — ближе к каждому водителю</h2><p>Концепция сайта объединяет интернет-магазин оригинальной японской автокосметики и услуги сети детейлинга. Покупатель может изучить назначение продукта, собрать корзину, сохранить понравившееся и сразу оформить запрос через WhatsApp.</p><div className="story-list"><StoryPoint icon="package" title="Широкий ассортимент" text="Мойка, салон, полировка, защита, стекло, колёса, аксессуары и наборы."/><StoryPoint icon="map" title="Около 50 точек по КР" text="Сеть растёт по регионам Кыргызстана и ориентируется на дальнейший выход в СНГ."/><StoryPoint icon="clock" title="Ежедневно 10:00–23:00" text="Менеджер принимает вопросы и заявки через WhatsApp."/></div><a className="btn btn--primary" href={API.whatsappUrl('Здравствуйте! Хочу узнать больше о Bekbolsun Deteiling.')} target="_blank" rel="noreferrer"><Icon name="whatsapp" size={18}/> Связаться с менеджером</a></div></div></section><PromoStrip/><FAQSection/></>;
}

function PageHero({ title, crumbs, compact=false }) {
  return <section className="page-hero" style={compact?{paddingBottom:22}:null}><div className="container"><div className="breadcrumbs">{crumbs.map(([label,href],i)=><React.Fragment key={label}>{href?<a href={href}>{label}</a>:<span>{label}</span>}{i<crumbs.length-1&&<Icon name="chevron" size={12}/>}</React.Fragment>)}</div>{!compact&&<h1>{title}</h1>}</div></section>;
}

function EmptyState({icon,title,text,action,href}) { return <div className="empty-state"><div><span className="empty-state__icon"><Icon name={icon} size={32}/></span><h2 style={{fontSize:38}}>{title}</h2><p>{text}</p><a className="btn btn--primary" href={href}>{action} <Icon name="arrow" size={16}/></a></div></div>; }
function NotFound(){ return <div className="container section"><EmptyState icon="info" title="Товар не найден" text="Возможно, ссылка устарела или товар временно скрыт." action="Вернуться в каталог" href="#/catalog"/></div>; }

function CartDrawer({products,cart,total,setQty,close}) {
  const items=cart.map(i=>({...i,product:products.find(p=>p.id===i.id)})).filter(x=>x.product);
  return <><div className="drawer-backdrop" onClick={close}></div><aside className="drawer" aria-label="Корзина"><div className="drawer__head"><h3>Корзина <span className="muted">({cart.reduce((s,x)=>s+x.qty,0)})</span></h3><button className="icon-btn" onClick={close}><Icon name="x"/></button></div><div className="drawer__body">{items.length?items.map(({product,qty})=><div className="cart-line" key={product.id}><img src={product.images[0]} alt={product.name}/><div><strong>{product.name}</strong><div className="cart-line__qty"><button onClick={()=>setQty(product.id,qty-1)}><Icon name="minus" size={12}/></button><span>{qty}</span><button onClick={()=>setQty(product.id,qty+1)}><Icon name="plus" size={12}/></button></div><div className="cart-line__price">{fmt(product.price)} × {qty}</div></div><button style={{background:'none',color:'var(--muted)'}} onClick={()=>setQty(product.id,0)}><Icon name="trash" size={16}/></button></div>):<EmptyState icon="cart" title="Пусто" text="Добавьте товары из каталога." action="В каталог" href="#/catalog"/>}</div>{items.length>0&&<div className="drawer__footer"><div className="cart-summary"><span className="muted">Итого</span><strong>{fmt(total)}</strong></div><a className="btn btn--primary btn--wide" href="#/cart" onClick={close}>Оформить заказ <Icon name="arrow" size={17}/></a></div>}</aside></>;
}

function SearchOverlay({products,close}) {
  const [q,setQ]=useState('');
  const input=useRef(null);
  useEffect(()=>{setTimeout(()=>input.current&&input.current.focus(),50); const esc=e=>e.key==='Escape'&&close(); window.addEventListener('keydown',esc); return()=>window.removeEventListener('keydown',esc)},[]);
  const results=q.trim().length<2?[]:products.filter(p=>(p.name+' '+p.brand+' '+p.short).toLowerCase().includes(q.toLowerCase())).slice(0,9);
  return <div className="search-overlay" onMouseDown={e=>e.target===e.currentTarget&&close()}><div className="search-panel"><div className="search-panel__top"><div className="search-input-wrap"><Icon name="search"/><input ref={input} value={q} onChange={e=>setQ(e.target.value)} placeholder="Например: Glaco, шампунь, керамика..."/></div><button className="icon-btn" onClick={close}><Icon name="x"/></button></div><div className="search-results">{q.trim().length<2?<div className="search-empty">Введите хотя бы 2 символа. Можно искать по названию, бренду или назначению.</div>:results.length?results.map(p=><a className="search-result" key={p.id} href={`#/product/${encodeURIComponent(p.slug)}`} onClick={close}><img src={p.images[0]} alt=""/><div><strong>{p.name}</strong><small>{p.brand} · {p.origin}</small></div><b>{fmt(p.price)}</b></a>):<div className="search-empty">Ничего не найдено. Попробуйте другое слово.</div>}</div></div></div>;
}

function MobileMenu({close}) { return <div className="mobile-menu"><div className="mobile-menu__head"><img src="assets/icons/logo.svg" alt="Bekbolsun Deteiling"/><button className="icon-btn" onClick={close}><Icon name="x"/></button></div><div className="mobile-menu__links"><a href="#/" onClick={close}>Главная</a><a href="#/catalog" onClick={close}>Каталог</a><a href="#/services" onClick={close}>Услуги</a><a href="#/favorites" onClick={close}>Избранное</a><a href="#/about" onClick={close}>О нас</a></div><div className="mobile-menu__meta"><span>Ежедневно 10:00–23:00</span><a href="tel:+996508148962">+996 508 148 962</a><a href={API.instagramUrl} target="_blank" rel="noreferrer">@bekbolsun.pro</a></div></div>; }

function FloatingAssistant({chatOpen,setChatOpen}) {
  return <div className="float-stack">{chatOpen&&<ChatCard close={()=>setChatOpen(false)}/>}<button className="float-btn float-btn--bot" onClick={()=>setChatOpen(v=>!v)} aria-label="FAQ помощник"><Icon name="bot" size={25}/></button><a className="float-btn float-btn--wa" href={API.whatsappUrl('Здравствуйте! Пишу с сайта Bekbolsun Deteiling.')} target="_blank" rel="noreferrer" aria-label="WhatsApp"><Icon name="whatsapp" size={27}/></a></div>;
}

function ChatCard({close}) {
  const [messages,setMessages]=useState([{from:'bot',text:'Салам! Я помощник Bekbolsun Deteiling. Могу быстро ответить про оригинальность, доставку, филиалы, услуги и график.'}]);
  const [text,setText]=useState('');
  const body=useRef(null);
  useEffect(()=>{if(body.current)body.current.scrollTop=body.current.scrollHeight},[messages]);
  const findAnswer=(input)=>{ const q=input.toLowerCase(); if(q.includes('ориг')||q.includes('япон'))return FAQ[0].a; if(q.includes('заказ')||q.includes('куп'))return FAQ[1].a; if(q.includes('достав'))return FAQ[2].a; if(q.includes('филиал')||q.includes('адрес')||q.includes('где'))return FAQ[3].a; if(q.includes('услуг')||q.includes('полиров')||q.includes('химч')||q.includes('керами'))return FAQ[4].a; if(q.includes('время')||q.includes('работ')||q.includes('граф'))return FAQ[5].a; if(q.includes('цена')||q.includes('стоим'))return 'Цены на товары указаны в каталоге. По услугам стоимость зависит от автомобиля и задачи — менеджер быстро рассчитает её в WhatsApp.'; return 'Точного ответа в моей базе нет. Могу открыть WhatsApp менеджера — он ответит по вашему вопросу.'; };
  const send=(value=text)=>{const clean=value.trim();if(!clean)return;setMessages(m=>[...m,{from:'user',text:clean},{from:'bot',text:findAnswer(clean)}]);setText('');};
  const chips=['Оригинал?','Есть доставка?','Где филиал?','Какие услуги?'];
  return <div className="chat-card"><div className="chat-head"><span className="chat-avatar"><Icon name="bot"/></span><div className="chat-head__text"><strong>Bek Assistant</strong><small>FAQ • отвечает сразу</small></div><button className="chat-close" onClick={close}><Icon name="x" size={18}/></button></div><div className="chat-body" ref={body}>{messages.map((m,i)=><div className={cx('chat-message',m.from==='bot'?'chat-message--bot':'chat-message--user')} key={i}>{m.text}</div>)}<div className="chat-chips">{chips.map(c=><button className="chat-chip" key={c} onClick={()=>send(c)}>{c}</button>)}</div></div><form className="chat-form" onSubmit={e=>{e.preventDefault();send();}}><input value={text} onChange={e=>setText(e.target.value)} placeholder="Напишите вопрос..."/><button type="submit"><Icon name="arrow" size={17}/></button></form></div>;
}

function MobileBottomNav({route,cartCount,favoritesCount,onCart}) {
  return <nav className="mobile-bottom-nav"><a className={route.page==='home'?'is-active':''} href="#/"><Icon name="home" size={19}/><span>Главная</span></a><a className={route.page==='catalog'?'is-active':''} href="#/catalog"><Icon name="grid" size={19}/><span>Каталог</span></a><a className={route.page==='favorites'?'is-active':''} href="#/favorites"><Icon name="heart" size={19}/>{favoritesCount>0&&<span className="count-badge">{favoritesCount}</span>}<span>Избранное</span></a><button className={route.page==='cart'?'is-active':''} onClick={onCart}><Icon name="cart" size={19}/>{cartCount>0&&<span className="count-badge">{cartCount}</span>}<span>Корзина</span></button></nav>;
}

function ToastStack({toasts}) { return <div className="toast-stack">{toasts.map(t=><div className="toast" key={t.id}><Icon name="check" size={17}/><span>{t.message}</span></div>)}</div>; }

function Footer() {
  return <footer className="footer"><div className="container footer__inner"><a className="footer__brand" href="#/"><img src="assets/icons/logo.svg" alt="Bekbolsun Deteiling"/></a><div className="footer__links"><a href="#/catalog">Каталог</a><a href="#/services">Услуги</a><a href="#/about">О нас</a><a href="tel:+996508148962">+996 508 148 962</a><span>10:00–23:00</span></div><div className="footer__social"><a className="icon-btn" href={API.instagramUrl} target="_blank" rel="noreferrer"><Icon name="instagram" size={18}/></a><a className="icon-btn" href={API.whatsappUrl('Здравствуйте! Пишу с сайта Bekbolsun Deteiling.')} target="_blank" rel="noreferrer"><Icon name="whatsapp" size={18}/></a></div></div><div className="footer-bottom"><div className="container"><span>© 2026 Bekbolsun Deteiling</span><span>Демо-магазин • цены можно заменить в одном файле каталога</span></div></div></footer>;
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
