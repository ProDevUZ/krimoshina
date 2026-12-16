import { statuses, won, } from './model.js';
import { api, Empty, ErrorBox, Failed, I, Loading, Logo, message, mount, useData, } from './ui.js';
const { useState, useEffect } = React;
const loc = location.pathname.split('/'), section = loc[2] || 'orders', slug = loc[3];
const menus = [
    ['orders', '주문 관리', 'ListOrdered'],
    ['products', '상품 관리', 'Package'],
    ['categories', '카테고리', 'Tags'],
];
const date = (n) => new Intl.DateTimeFormat('ko-KR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Seoul',
    hourCycle: 'h23',
}).format(n);
function StatusTag({ value }) {
    return React.createElement("span", { className: 'status ' + value }, statuses[value]);
}
function Orders() {
    const { data, error, reload } = useData('admin/orders');
    const [query, search] = useState(''), [filter, select] = useState('all');
    const [problem, fail] = useState(''), [saving, set] = useState(false), [saved, done] = useState(false);
    if (error)
        return React.createElement(Failed, { message: error });
    if (!data)
        return React.createElement(Loading, null);
    const order = data.find((o) => o.ref === slug);
    async function update(e) {
        e.preventDefault();
        const status = new FormData(e.currentTarget).get('status');
        set(true);
        fail('');
        done(false);
        try {
            await api('admin/orders/' + slug, { status }, 'PUT');
            reload();
            done(true);
        }
        catch (err) {
            fail(message(err));
        }
        finally {
            set(false);
        }
    }
    if (slug)
        return (React.createElement(React.Fragment, null,
            React.createElement("a", { className: "back", href: "/admin" },
                React.createElement(I, { name: "ArrowLeft", size: 18 }),
                "\uC8FC\uBB38 \uBAA9\uB85D"),
            order ? (React.createElement(React.Fragment, null,
                React.createElement("div", { className: "row title" },
                    React.createElement("h1", null, order.ref),
                    React.createElement(StatusTag, { value: order.status })),
                React.createElement("div", { className: "adminCols" },
                    React.createElement("section", { className: "box" },
                        React.createElement("h2", null, "\uC8FC\uBB38 \uC0C1\uD488"),
                        order.items.map((l, i) => (React.createElement("div", { className: "line", key: i },
                            React.createElement("img", { src: l.image, alt: l.title }),
                            React.createElement("div", { className: "grow" },
                                React.createElement("small", null, l.artist),
                                React.createElement("b", null, l.title),
                                React.createElement("small", null,
                                    l.option,
                                    " ",
                                    l.option ? '· ' : '',
                                    won(l.price),
                                    " \u00D7 ",
                                    l.qty,
                                    "\uAC1C")),
                            React.createElement("b", null, won(l.price * l.qty))))),
                        React.createElement("div", { className: "row amount" },
                            "\uC0C1\uD488 \uD569\uACC4",
                            React.createElement("b", null, won(order.subtotal)))),
                    React.createElement("div", { className: "stack" },
                        React.createElement("form", { className: "box", onSubmit: update },
                            React.createElement("h2", null, "\uC8FC\uBB38 \uCC98\uB9AC"),
                            React.createElement("p", { className: "note" },
                                date(order.created),
                                " (\uD55C\uAD6D \uC2DC\uAC04)"),
                            React.createElement("div", { className: "row" },
                                React.createElement("select", { "aria-label": "\uC8FC\uBB38 \uC0C1\uD0DC", defaultValue: order.status, name: "status", onChange: () => {
                                        fail('');
                                        done(false);
                                    } }, Object.entries(statuses).map(([key, label]) => (React.createElement("option", { key: key, value: key }, label)))),
                                React.createElement("button", { disabled: saving, className: "btn" }, "\uC800\uC7A5")),
                            saved ? (React.createElement("div", { className: "good", role: "status" }, "\uC800\uC7A5\uB418\uC5C8\uC2B5\uB2C8\uB2E4.")) : (React.createElement(ErrorBox, { message: problem }))),
                        React.createElement("section", { className: "box" },
                            React.createElement("h2", null, "\uBC30\uC1A1 \uC815\uBCF4"),
                            React.createElement("dl", null,
                                React.createElement("dt", null, "\uBC1B\uB294 \uBD84"),
                                React.createElement("dd", null, order.name),
                                React.createElement("dt", null, "\uC5F0\uB77D\uCC98"),
                                React.createElement("dd", null, order.phone),
                                React.createElement("dt", null, "\uC8FC\uC18C"),
                                React.createElement("dd", null, order.address),
                                React.createElement("dt", null, "\uC694\uCCAD \uC0AC\uD56D"),
                                React.createElement("dd", null, order.comment || '없음'))))))) : (React.createElement(Empty, { icon: "ListOrdered", title: "\uC8FC\uBB38\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }))));
    const list = data.filter((o) => (filter === 'all' || o.status === filter) &&
        (o.ref + o.name + o.phone).toLowerCase().includes(query.trim().toLowerCase()));
    return (React.createElement(React.Fragment, null,
        React.createElement("div", { className: "row title" },
            React.createElement("h1", null, "\uC8FC\uBB38 \uAD00\uB9AC"),
            React.createElement("button", { className: "btn outline", onClick: reload },
                React.createElement(I, { name: "RefreshCw", size: 17 }),
                "\uC0C8\uB85C\uACE0\uCE68")),
        React.createElement("div", { className: "summaryRow" }, Object.entries(statuses).map(([k]) => (React.createElement("button", { key: k, className: 'box ' + (k === filter ? 'selected' : ''), onClick: () => select(filter === k ? 'all' : k) },
            React.createElement(StatusTag, { value: k }),
            React.createElement("strong", null, data.filter((o) => o.status === k).length))))),
        React.createElement("div", { className: "box table" },
            React.createElement("div", { className: "row tableTop" },
                React.createElement("h2", null,
                    filter === 'all' ? '전체 주문' : statuses[filter],
                    " (",
                    list.length,
                    ")"),
                React.createElement("input", { type: "search", placeholder: "\uC8FC\uBB38 \uBC88\uD638, \uC774\uB984, \uC5F0\uB77D\uCC98 \uAC80\uC0C9", "aria-label": "\uC8FC\uBB38 \uAC80\uC0C9", value: query, onChange: (e) => search(e.target.value) })),
            React.createElement("div", { className: "orderRow head" },
                React.createElement("span", null, "\uC8FC\uBB38 \uBC88\uD638 / \uC811\uC218 \uC77C\uC2DC (\uD55C\uAD6D \uC2DC\uAC04)"),
                React.createElement("span", null, "\uC8FC\uBB38\uC790 / \uC5F0\uB77D\uCC98"),
                React.createElement("span", null, "\uC0C1\uD488 \uD569\uACC4"),
                React.createElement("span", null, "\uCC98\uB9AC \uC0C1\uD0DC")),
            list.map((o) => (React.createElement("a", { href: '/admin/orders/' + o.ref, className: "orderRow", key: o.ref },
                React.createElement("div", null,
                    React.createElement("b", null, o.ref),
                    React.createElement("small", null, date(o.created))),
                React.createElement("div", null,
                    o.name,
                    React.createElement("small", null, o.phone)),
                React.createElement("b", null, won(o.subtotal)),
                React.createElement(StatusTag, { value: o.status }),
                React.createElement(I, { name: "ChevronRight", size: 17 })))),
            !list.length && (React.createElement(Empty, { icon: "ListOrdered", title: data.length ? '검색 결과가 없습니다.' : '접수된 주문이 없습니다.', desc: data.length
                    ? '검색어나 상태 필터를 확인해 주세요.'
                    : '새 주문을 접수하면 이곳에 표시됩니다.' })))));
}
async function toImage(file) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)
        throw new Error('5MB 이하의 JPG, PNG, WebP 이미지를 선택해 주세요.');
    let bmp;
    try {
        bmp = await createImageBitmap(file);
    }
    catch {
        throw new Error('이미지를 열 수 없습니다. 파일을 확인해 주세요.');
    }
    const scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bmp.width * scale));
    canvas.height = Math.max(1, Math.round(bmp.height * scale));
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob)
        throw new Error('이미지를 처리하지 못했습니다.');
    return (await api('admin/images', blob)).url;
}
function Editor({ item, categories }) {
    const [images, show] = useState(item?.images || []), [error, fail] = useState(''), [busy, loading] = useState(false);
    async function upload(input) {
        const files = Array.from(input.files || []);
        input.value = '';
        if (files.length + images.length > 6)
            return fail('이미지는 최대 6장까지 등록할 수 있어요.');
        loading(true);
        fail('');
        try {
            for (const file of files) {
                const url = await toImage(file);
                show((list) => [...list, url]);
            }
        }
        catch (e) {
            fail(message(e));
        }
        finally {
            loading(false);
        }
    }
    async function submit(e) {
        e.preventDefault();
        const form = Object.fromEntries(new FormData(e.currentTarget));
        const data = {
            ...form,
            price: Number(form.price),
            category: Number(form.category),
            options: String(form.options)
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            images,
            available: !!form.available,
            enabled: !!form.enabled,
        };
        loading(true);
        fail('');
        try {
            await api('admin/products' + (item ? '/' + item.id : ''), data, item ? 'PUT' : 'POST');
            location.assign('/admin/products');
        }
        catch (err) {
            fail(message(err));
            loading(false);
        }
    }
    return (React.createElement(React.Fragment, null,
        React.createElement("a", { href: "/admin/products", className: "back" },
            React.createElement(I, { name: "ArrowLeft", size: 18 }),
            "\uC0C1\uD488 \uBAA9\uB85D"),
        React.createElement("div", { className: "row title" },
            React.createElement("h1", null, item ? '상품 수정' : '상품 등록')),
        React.createElement("form", { onSubmit: submit },
            React.createElement("fieldset", { className: "adminCols", disabled: busy },
                React.createElement("div", { className: "box stack" },
                    React.createElement("label", null,
                        "\uC544\uD2F0\uC2A4\uD2B8 / \uBE0C\uB79C\uB4DC",
                        React.createElement("input", { name: "artist", defaultValue: item?.artist, maxLength: 60, required: true })),
                    React.createElement("label", null,
                        "\uC0C1\uD488\uBA85",
                        React.createElement("input", { name: "title", defaultValue: item?.title, maxLength: 130, required: true })),
                    React.createElement("div", { className: "two" },
                        React.createElement("label", null,
                            "\uCE74\uD14C\uACE0\uB9AC",
                            React.createElement("select", { name: "category", defaultValue: item?.category }, categories.map((c) => (React.createElement("option", { key: c.id, value: c.id }, c.name))))),
                        React.createElement("label", null,
                            "\uAC00\uACA9 (\uC6D0)",
                            React.createElement("input", { type: "number", min: 1, max: 100000000, step: 1, name: "price", defaultValue: item?.price, required: true }))),
                    React.createElement("label", null,
                        "\uC0C1\uD488 \uC124\uBA85",
                        React.createElement("textarea", { name: "description", defaultValue: item?.description, rows: 5, maxLength: 3500, required: true })),
                    React.createElement("label", null,
                        "\uC635\uC158 (\uC120\uD0DD)",
                        React.createElement("input", { name: "options", defaultValue: item?.options.join(', '), placeholder: "\uC27C\uD45C\uB85C \uAD6C\uBD84\uD574 \uC8FC\uC138\uC694" }))),
                React.createElement("div", { className: "stack" },
                    React.createElement("section", { className: "box stack" },
                        React.createElement("h2", null,
                            "\uC0C1\uD488 \uC774\uBBF8\uC9C0 (",
                            images.length,
                            "/6)"),
                        React.createElement("div", { className: "pics" }, images.map((s, i) => (React.createElement("div", { key: s },
                            React.createElement("button", { type: "button", "aria-label": '대표 이미지로 선택 ' + (i + 1), onClick: () => show([s, ...images.filter((x) => x !== s)]) },
                                React.createElement("img", { src: s, alt: '상품 이미지 ' + (i + 1) })),
                            React.createElement("button", { type: "button", "aria-label": '이미지 삭제 ' + (i + 1), onClick: () => show(images.filter((x) => x !== s)) },
                                React.createElement(I, { name: "X", size: 16 })))))),
                        images.length < 6 && (React.createElement("label", { className: "upload" },
                            React.createElement(I, { name: "ImagePlus" }),
                            "\uC774\uBBF8\uC9C0 \uCD94\uAC00",
                            React.createElement("input", { type: "file", multiple: true, accept: "image/png,image/jpeg,image/webp", onChange: (e) => upload(e.target) }))),
                        React.createElement("p", { className: "note" },
                            "\uC7A5\uB2F9 5MB \uC774\uD558\uC758 JPG, PNG, WebP \uD30C\uC77C",
                            React.createElement("br", null),
                            "\uC774\uBBF8\uC9C0\uB97C \uB204\uB974\uBA74 \uB300\uD45C \uC774\uBBF8\uC9C0\uB85C \uC124\uC815\uB429\uB2C8\uB2E4.")),
                    React.createElement("div", { className: "box stack" },
                        React.createElement("label", { className: "row" },
                            "\uC2A4\uD1A0\uC5B4\uC5D0 \uACF5\uAC1C",
                            React.createElement("input", { type: "checkbox", name: "enabled", defaultChecked: item?.enabled ?? true })),
                        React.createElement("label", { className: "row" },
                            "\uAD6C\uB9E4 \uAC00\uB2A5",
                            React.createElement("input", { type: "checkbox", name: "available", defaultChecked: item?.available ?? true }))),
                    React.createElement(ErrorBox, { message: error }),
                    React.createElement("button", { className: "btn wide" }, busy ? '처리 중…' : '상품 저장'))))));
}
function Categories({ data, reload }) {
    const [error, fail] = useState(''), [busy, set] = useState(false);
    async function save(e, c) {
        e.preventDefault();
        const el = e.currentTarget, form = new FormData(el);
        set(true);
        fail('');
        try {
            await api('admin/categories' + (c ? '/' + c.id : ''), { name: form.get('name'), position: Number(form.get('position')) }, c ? 'PUT' : 'POST');
            if (!c)
                el.reset();
            reload();
        }
        catch (err) {
            fail(message(err));
        }
        finally {
            set(false);
        }
    }
    return (React.createElement(React.Fragment, null,
        React.createElement("div", { className: "row title" },
            React.createElement("h1", null, "\uCE74\uD14C\uACE0\uB9AC")),
        React.createElement("div", { className: "box cats" },
            React.createElement("h2", null, "\uCE74\uD14C\uACE0\uB9AC \uCD94\uAC00"),
            React.createElement("form", { className: "row", onSubmit: (e) => save(e) },
                React.createElement("input", { "aria-label": "\uC0C8 \uCE74\uD14C\uACE0\uB9AC", name: "name", maxLength: 36, placeholder: "\uC0C8 \uCE74\uD14C\uACE0\uB9AC \uC774\uB984", required: true }),
                React.createElement("button", { disabled: busy, className: "btn" },
                    React.createElement(I, { name: "Plus", size: 18 }),
                    "\uCD94\uAC00")),
            React.createElement(ErrorBox, { message: error }),
            React.createElement("div", { className: "rule" }),
            React.createElement("h2", null, "\uB178\uCD9C \uC21C\uC11C \uBC0F \uC774\uB984"),
            data.categories.map((c) => (React.createElement("form", { key: [c.id, c.name, c.position].join('/'), className: "row", onSubmit: (e) => save(e, c) },
                React.createElement("select", { "aria-label": c.name + ' 순서', name: "position", defaultValue: c.position }, data.categories.map((k) => (React.createElement("option", { key: k.id }, k.position)))),
                React.createElement("input", { "aria-label": c.name + ' 이름', name: "name", maxLength: 36, defaultValue: c.name, required: true }),
                React.createElement("button", { className: "btn outline", disabled: busy }, "\uC800\uC7A5")))))));
}
function Products() {
    const { data, error, reload } = useData('admin/catalog');
    const [q, search] = useState('');
    if (error)
        return React.createElement(Failed, { message: error });
    if (!data)
        return React.createElement(Loading, null);
    if (section === 'categories')
        return React.createElement(Categories, { data: data, reload: reload });
    const { categories, products } = data;
    const item = products.find((p) => p.id === Number(slug));
    if (slug)
        return item || slug === 'new' ? (React.createElement(Editor, { item: item, categories: categories })) : (React.createElement(Empty, { icon: "Package", title: "\uC0C1\uD488\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." }));
    const list = products.filter((p) => (p.artist + ' ' + p.title).toLowerCase().includes(q.toLowerCase().trim()));
    return (React.createElement(React.Fragment, null,
        React.createElement("div", { className: "row title" },
            React.createElement("h1", null, "\uC0C1\uD488 \uAD00\uB9AC"),
            React.createElement("a", { href: "/admin/products/new", className: "btn" },
                React.createElement(I, { name: "Plus", size: 18 }),
                "\uC0C1\uD488 \uB4F1\uB85D")),
        React.createElement("div", { className: "box table" },
            React.createElement("div", { className: "row tableTop" },
                React.createElement("h2", null,
                    "\uC804\uCCB4 \uC0C1\uD488 (",
                    list.length,
                    ")"),
                React.createElement("input", { type: "search", "aria-label": "\uC0C1\uD488 \uAC80\uC0C9", placeholder: "\uC0C1\uD488\uBA85, \uC544\uD2F0\uC2A4\uD2B8 \uAC80\uC0C9", value: q, onChange: (e) => search(e.target.value) })),
            React.createElement("div", { className: "prodRow head" },
                React.createElement("span", null, "\uC0C1\uD488\uBA85"),
                React.createElement("span", null, "\uCE74\uD14C\uACE0\uB9AC"),
                React.createElement("span", null, "\uAC00\uACA9"),
                React.createElement("span", null, "\uD310\uB9E4 \uC0C1\uD0DC")),
            list.map((p) => (React.createElement("a", { className: "prodRow", key: p.id, href: '/admin/products/' + p.id },
                React.createElement("div", { className: "productName" },
                    React.createElement("img", { src: p.images[0], alt: "" }),
                    React.createElement("div", null,
                        React.createElement("small", null, p.artist),
                        React.createElement("b", null, p.title))),
                React.createElement("span", null, categories.find((c) => c.id === p.category)?.name),
                React.createElement("b", null, won(p.price)),
                React.createElement("span", { className: 'status ' + (!p.enabled ? 'cancelled' : p.available ? 'completed' : 'new') }, !p.enabled ? '비공개' : p.available ? '판매 중' : '품절'),
                React.createElement(I, { name: "ChevronRight", size: 17 })))),
            !list.length && React.createElement(Empty, { icon: "Package", title: "\uAC80\uC0C9 \uACB0\uACFC\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4." }))));
}
function Admin() {
    const [error, fail] = useState('');
    useEffect(() => {
        const check = (e) => {
            if (e.persisted)
                location.reload();
        };
        window.addEventListener('pageshow', check);
        return () => window.removeEventListener('pageshow', check);
    }, []);
    return (React.createElement("div", { className: "admin" },
        React.createElement("aside", { className: "sidebar" },
            React.createElement(Logo, null),
            React.createElement("nav", null, menus.map(([key, label, icon]) => (React.createElement("a", { className: section === key ? 'active' : '', key: key, href: '/admin/' + key },
                React.createElement(I, { name: icon, size: 20 }),
                label)))),
            React.createElement("div", { className: "bottom" },
                React.createElement("a", { href: "/" },
                    React.createElement(I, { name: "ArrowUpRight", size: 18 }),
                    "\uC2A4\uD1A0\uC5B4 \uBCF4\uAE30"),
                React.createElement("button", { "aria-label": "\uB85C\uADF8\uC544\uC6C3", onClick: async () => {
                        try {
                            await api('admin/logout', {});
                            location.replace('/login');
                        }
                        catch (e) {
                            fail(message(e));
                        }
                    } },
                    React.createElement(I, { name: "LogOut", size: 18 }),
                    React.createElement("span", null, "\uB85C\uADF8\uC544\uC6C3")))),
        React.createElement("main", null,
            React.createElement(ErrorBox, { message: error }),
            section === 'orders' ? React.createElement(Orders, null) : React.createElement(Products, null))));
}
mount(React.createElement(Admin, null));
