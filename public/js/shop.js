import { Empty, Failed, I, Loading, Logo, mount, Spark, useData } from './ui.js';
import { brand, shipping, won } from './model.js';
import { Browse, Counter, Context, useShop, useStore } from './cart.js';
import { Checkout, Receipt } from './checkout.js';
const { useEffect, useState, useRef } = React;
const params = new URLSearchParams(location.search), path = location.pathname;
const cat = Number(params.get('category')) || 0, query = params.get('q') || '';
const href = (id) => '/product/' + id;
const catalog = (id = 0, q = '') => '/catalog' +
    (id || q
        ? '?' + new URLSearchParams({ ...(id ? { category: String(id) } : {}), ...(q ? { q } : {}) })
        : '');
function Header() {
    const { categories, count } = useStore();
    const [search, show] = useState(false);
    const [menu, open] = useState(false);
    const nav = (React.createElement(React.Fragment, null,
        React.createElement("a", { href: "/", className: path === '/' ? 'active' : '' }, "\uD648"),
        React.createElement("a", { href: "/catalog", className: path === '/catalog' && !cat ? 'active' : '' }, "\uC804\uCCB4 \uC0C1\uD488"),
        categories.map((c) => (React.createElement("a", { key: c.id, className: cat === c.id ? 'active' : '', href: catalog(c.id) }, c.name)))));
    const bag = (React.createElement("a", { href: "/cart", className: "icon bag", "aria-label": '장바구니 ' + count + '개' },
        React.createElement(I, { name: "ShoppingBag", size: 24 }),
        React.createElement("b", null, count)));
    const form = (React.createElement("form", { className: "search", action: "/catalog" },
        React.createElement("input", { name: "q", defaultValue: query, placeholder: "\uC544\uD2F0\uC2A4\uD2B8, \uC0C1\uD488 \uAC80\uC0C9", "aria-label": "\uAC80\uC0C9\uC5B4", maxLength: 80 }),
        React.createElement("button", { "aria-label": "\uAC80\uC0C9" },
            React.createElement(I, { name: "Search", size: 20 }))));
    return (React.createElement(React.Fragment, null,
        React.createElement("header", { onKeyDown: (e) => {
                if (e.key === 'Escape') {
                    show(false);
                    open(false);
                }
            } },
            React.createElement("div", { className: "wrap top" },
                React.createElement("button", { className: "icon mob", "aria-label": "\uBA54\uB274", "aria-expanded": menu, onClick: () => {
                        open(!menu);
                        show(false);
                    } },
                    React.createElement(I, { name: menu ? 'X' : 'Menu', size: 24 })),
                React.createElement(Logo, null),
                React.createElement("nav", null, nav),
                React.createElement("div", { className: "tools" },
                    form,
                    React.createElement("button", { className: "icon mob", "aria-label": "\uAC80\uC0C9 \uC5F4\uAE30", "aria-expanded": search, onClick: () => {
                            show(!search);
                            open(false);
                            setTimeout(() => document.querySelector('.searchMobile input')?.focus());
                        } },
                        React.createElement(I, { name: search ? 'X' : 'Search', size: 23 })),
                    React.createElement("a", { className: "icon wish", "aria-label": "\uCC1C\uD55C \uC0C1\uD488", href: "/wishlist" },
                        React.createElement(I, { name: "Heart", size: 24 })),
                    bag)),
            search && React.createElement("div", { className: "searchMobile" }, form),
            menu && React.createElement("div", { className: "menu" }, nav)),
        React.createElement("div", { className: "dock" },
            React.createElement("a", { className: path === '/' ? 'on' : '', href: "/" },
                React.createElement(I, { name: "House" }),
                "\uD648"),
            React.createElement("a", { className: path === '/catalog' ? 'on' : '', href: "/catalog" },
                React.createElement(I, { name: "LayoutGrid" }),
                "\uCE74\uD14C\uACE0\uB9AC"),
            React.createElement("a", { className: path === '/wishlist' ? 'on' : '', href: "/wishlist" },
                React.createElement(I, { name: "Heart" }),
                "\uCC1C"),
            React.createElement("a", { className: path === '/cart' ? 'on' : '', href: "/cart" },
                React.createElement(I, { name: "ShoppingBag" }),
                "\uC7A5\uBC14\uAD6C\uB2C8",
                count ? ' (' + count + ')' : ''))));
}
function Like({ p }) {
    const { likes, like, toast } = useStore(), on = likes.includes(p.id);
    return (React.createElement("button", { className: 'icon like' + (on ? ' on' : ''), "aria-pressed": on, "aria-label": p.title + (on ? ' 찜 해제' : ' 찜하기'), onClick: () => {
            like(on ? likes.filter((id) => id !== p.id) : [...likes, p.id]);
            toast(on ? '찜한 상품에서 삭제했어요.' : '찜한 상품에 추가했어요.');
        } },
        React.createElement(I, { name: "Heart", size: 20, filled: on })));
}
const campaigns = [
    { id: 1, title: 'Blue Hour', artist: 'LUNÉA', sub: '루네아 미니 3집 발매', art: 'sky' },
    { id: 2, title: 'VOLT', artist: 'AXIS', sub: '액시스 정규 2집 발매', art: 'volt' },
    { id: 6, title: 'Love Letter', artist: 'YUNA', sub: '유나 첫 번째 싱글 발매', art: 'love' },
];
function Hero() {
    const { products } = useStore();
    const list = campaigns.filter((c) => products.some((p) => p.id === c.id &&
        p.available &&
        p.title.includes(c.title) &&
        p.images.includes('/media/' + c.art + '.webp')));
    const [index, set] = useState(0), start = useRef(0);
    if (!list.length)
        return null;
    const pos = index % list.length, c = list[pos];
    const turn = (n) => set((pos + n + list.length) % list.length);
    return (React.createElement("section", { className: 'hero ' + c.art, "aria-label": "\uCD94\uCC9C \uC568\uBC94", onTouchStart: (e) => (start.current = e.touches[0].clientX), onTouchEnd: (e) => {
            const dx = e.changedTouches[0].clientX - start.current;
            if (Math.abs(dx) > 65)
                turn(dx < 0 ? 1 : -1);
        } },
        React.createElement("img", { className: "heroPhoto", key: c.art, src: '/media/' + c.art + '.webp', alt: c.sub }),
        React.createElement("div", { className: "wrap stage" },
            React.createElement("div", { key: c.title, className: "copy", "aria-live": "polite" },
                React.createElement("div", { className: "artistTitle" }, c.artist),
                React.createElement("h1", null,
                    c.title,
                    React.createElement("span", { className: "shine" },
                        React.createElement(Spark, { size: 42 }),
                        React.createElement(Spark, { size: 15 }))),
                React.createElement("p", null, c.sub),
                React.createElement("a", { className: "btn white", href: href(c.id) },
                    "\uC0C1\uD488 \uBCF4\uAE30 ",
                    React.createElement(I, { name: "ArrowUpRight", size: 18 }))),
            list.length > 1 && (React.createElement("div", { className: "pager" },
                React.createElement("strong", null,
                    "0",
                    pos + 1),
                React.createElement("div", { className: "meter" },
                    React.createElement("span", { style: { width: 100 / list.length + '%', left: (pos * 100) / list.length + '%' } })),
                "0",
                list.length,
                React.createElement("button", { "aria-label": "\uC774\uC804 \uBC30\uB108", onClick: () => turn(-1) },
                    React.createElement(I, { name: "ChevronLeft", size: 18 })),
                React.createElement("button", { "aria-label": "\uB2E4\uC74C \uBC30\uB108", onClick: () => turn(1) },
                    React.createElement(I, { name: "ChevronRight", size: 18 })))))));
}
function Grid({ items }) {
    return (React.createElement("div", { className: "grid" }, items.map((p, i) => (React.createElement("article", { className: "card", key: p.id },
        React.createElement("a", { href: href(p.id) },
            React.createElement("div", { className: "photo" },
                React.createElement("img", { loading: i < 4 ? 'eager' : 'lazy', src: p.images[0], alt: p.title }),
                !p.available && React.createElement("span", { className: "sold" }, "\uD488\uC808")),
            React.createElement("small", null, p.artist),
            React.createElement("h3", null, p.title),
            React.createElement("b", null, won(p.price))),
        React.createElement(Like, { p: p }))))));
}
function Home() {
    const { products } = useStore();
    return (React.createElement(React.Fragment, null,
        React.createElement(Hero, null),
        React.createElement("section", { className: "wrap fresh" },
            React.createElement("div", { className: "row heading" },
                React.createElement("h2", null,
                    "\uC2E0\uC0C1\uD488 ",
                    React.createElement(Spark, null)),
                React.createElement("a", { href: "/catalog" },
                    "\uC804\uCCB4 \uBCF4\uAE30 ",
                    React.createElement(I, { name: "ChevronRight", size: 16 }))),
            products.length ? (React.createElement(Grid, { items: products.slice(0, 8) })) : (React.createElement(Empty, { icon: "Package", title: "\uC0C8 \uC0C1\uD488\uC744 \uC900\uBE44\uD558\uACE0 \uC788\uC5B4\uC694." })))));
}
function Listing({ wishes = false }) {
    const { categories, products, likes } = useStore();
    const [order, sort] = useState('new');
    const list = products.filter((p) => wishes
        ? likes.includes(p.id)
        : (!cat || cat === p.category) &&
            (p.artist + ' ' + p.title + ' ' + p.description)
                .toLowerCase()
                .includes(query.trim().toLowerCase()));
    if (order !== 'new')
        list.sort((a, b) => (a.price - b.price) * (order === 'low' ? 1 : -1));
    return (React.createElement("section", { className: "wrap page" },
        React.createElement("h1", null, wishes ? '찜한 상품' : query ? '‘' + query + '’ 검색 결과' : '전체 상품'),
        !wishes && (React.createElement("div", { className: "filters" }, [{ id: 0, name: '전체' }, ...categories].map((c) => (React.createElement("a", { href: catalog(c.id, query), key: c.id, className: c.id === cat ? 'active' : '' }, c.name))))),
        React.createElement("div", { className: "row sorting" },
            React.createElement("b", null,
                "\uCD1D ",
                list.length,
                "\uAC1C"),
            React.createElement("select", { "aria-label": "\uC0C1\uD488 \uC815\uB82C", value: order, onChange: (e) => sort(e.target.value) },
                React.createElement("option", { value: "new" }, "\uC2E0\uC0C1\uD488\uC21C"),
                React.createElement("option", { value: "low" }, "\uB0AE\uC740 \uAC00\uACA9\uC21C"),
                React.createElement("option", { value: "high" }, "\uB192\uC740 \uAC00\uACA9\uC21C"))),
        list.length ? (React.createElement(Grid, { items: list })) : (React.createElement(Empty, { icon: wishes ? 'Heart' : 'Search', title: wishes ? '아직 찜한 상품이 없어요.' : '조건에 맞는 상품이 없습니다.', desc: wishes ? '마음에 드는 상품의 하트를 눌러 보세요.' : '검색어나 카테고리를 바꿔 보세요.' },
            React.createElement(Browse, null)))));
}
function Detail({ p }) {
    const { categories, products, cart, setCart, toast } = useStore();
    const [img, view] = useState(0), [qty, set] = useState(1), [option, choose] = useState(p.options[0] || '');
    const related = products
        .filter((x) => x.id !== p.id && (x.artist === p.artist || x.category === p.category))
        .slice(0, 4);
    function add() {
        const line = cart.find((l) => l.id === p.id && l.option === option);
        if ((line?.qty || 0) + qty > 99)
            return toast('같은 상품은 최대 99개까지 담을 수 있어요.');
        setCart(line
            ? cart.map((l) => (l === line ? { ...l, qty: l.qty + qty } : l))
            : [...cart, { id: p.id, qty, option }]);
        toast('장바구니에 담았어요.');
    }
    return (React.createElement("section", { className: "wrap detail" },
        React.createElement("a", { className: "back", href: catalog(p.category) },
            React.createElement(I, { name: "ChevronLeft", size: 16 }),
            categories.find((c) => c.id === p.category)?.name),
        React.createElement("div", { className: "split" },
            React.createElement("div", { className: "gallery" },
                React.createElement("div", { className: "photo" },
                    React.createElement("img", { className: p.images[img].includes('/media/') && !/\/[pd]\d/.test(p.images[img]) ? 'poster' : '', src: p.images[img], alt: p.title })),
                p.images.length > 1 && (React.createElement("div", { className: "thumbs" }, p.images.map((url, i) => (React.createElement("button", { className: img === i ? 'active' : '', "aria-label": '이미지 ' + (i + 1), onClick: () => view(i), key: url },
                    React.createElement("img", { alt: "", src: url }))))))),
            React.createElement("div", { className: "info" },
                React.createElement("div", { className: "row" },
                    React.createElement("b", { className: "artist" }, p.artist),
                    React.createElement(Like, { p: p })),
                React.createElement("h1", null, p.title),
                React.createElement("div", { className: "price" }, won(p.price)),
                React.createElement("p", { className: "prose" }, p.description),
                React.createElement("div", { className: "rule" }),
                React.createElement("div", { className: "row" },
                    React.createElement("span", null, "\uD310\uB9E4 \uC0C1\uD0DC"),
                    React.createElement("b", { className: p.available ? 'available' : 'muted' }, p.available ? '구매 가능' : '품절')),
                p.options.length > 0 && (React.createElement("label", { className: "row" },
                    "\uC635\uC158",
                    React.createElement("select", { "aria-label": "\uC635\uC158", value: option, onChange: (e) => choose(e.target.value) }, p.options.map((o) => (React.createElement("option", { key: o }, o)))))),
                p.available && (React.createElement("div", { className: "row" },
                    React.createElement("span", null, "\uC218\uB7C9"),
                    React.createElement(Counter, { qty: qty, set: set }))),
                React.createElement("div", { className: "rule" }),
                React.createElement("div", { className: "row amount" },
                    "\uCD1D \uC0C1\uD488 \uAE08\uC561 ",
                    React.createElement("b", null, won(p.price * qty))),
                React.createElement("button", { className: "btn wide", disabled: !p.available, onClick: add },
                    React.createElement(I, { name: "ShoppingBag" }),
                    p.available ? '장바구니 담기' : '품절'),
                React.createElement("p", { className: "note" }, shipping))),
        related.length > 0 && (React.createElement(React.Fragment, null,
            React.createElement("h2", { className: "more" }, "\uD568\uAED8 \uBCF4\uBA74 \uC88B\uC740 \uC0C1\uD488"),
            React.createElement(Grid, { items: related })))));
}
function Storefront({ data }) {
    const state = useShop(data);
    const product = data.products.find((p) => href(p.id) === path);
    const titles = {
        '/': '케이팝 스토어',
        '/catalog': '전체 상품',
        '/wishlist': '찜한 상품',
        '/cart': '장바구니',
        '/checkout': '주문서 작성',
        '/received': '주문 접수',
    };
    useEffect(() => {
        document.title = (product?.title || titles[path] || '상품 없음') + ' | ' + brand;
        const restore = (e) => {
            if (e.persisted)
                location.reload();
        };
        window.addEventListener('pageshow', restore);
        return () => window.removeEventListener('pageshow', restore);
    }, [product]);
    return (React.createElement(Context.Provider, { value: state },
        React.createElement(Header, null),
        React.createElement("main", null, path === '/' ? (React.createElement(Home, null)) : path === '/catalog' || path === '/wishlist' ? (React.createElement(Listing, { wishes: path === '/wishlist' })) : product ? (React.createElement(Detail, { p: product })) : path === '/cart' || path === '/checkout' ? (React.createElement(Checkout, { edit: path === '/cart' })) : path === '/received' ? (React.createElement(Receipt, null)) : (React.createElement(Empty, { icon: "Package", title: "\uC0C1\uD488\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC5B4\uC694." },
            React.createElement(Browse, null)))),
        React.createElement("footer", null,
            React.createElement("div", { className: "wrap" },
                React.createElement(Logo, null),
                React.createElement("div", null,
                    React.createElement("a", { href: "/catalog" }, "\uC804\uCCB4 \uC0C1\uD488"),
                    React.createElement("a", { href: "/wishlist" }, "\uCC1C\uD55C \uC0C1\uD488"),
                    React.createElement("a", { href: "/cart" }, "\uC7A5\uBC14\uAD6C\uB2C8")),
                React.createElement("p", null,
                    "\uC8FC\uBB38\uC740 \uB2F4\uB2F9\uC790\uAC00 \uD655\uC778 \uD6C4 \uC5F0\uB77D\uB4DC\uB9BD\uB2C8\uB2E4. ",
                    shipping))),
        state.notice && (React.createElement("div", { className: "toast", role: "status" },
            React.createElement(I, { name: "Check", size: 18 }),
            state.notice,
            React.createElement("a", { href: state.notice.startsWith('장바구니') ? '/cart' : '/wishlist' }, "\uBC14\uB85C\uAC00\uAE30")))));
}
function App() {
    const { data, error } = useData('catalog');
    return error ? React.createElement(Failed, { message: error }) : data ? React.createElement(Storefront, { data: data }) : React.createElement(Loading, null);
}
mount(React.createElement(App, null));
