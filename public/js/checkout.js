import { api, ErrorBox, I, message } from './ui.js';
import { brand, customerErrors, customerFields, shipping, won } from './model.js';
import { useStore, Counter, Browse } from './cart.js';
const { useState, useRef } = React;
function Items({ edit }) {
    const { lines, cart, setCart, invalid } = useStore();
    return (React.createElement("div", null, lines.map((l, i) => (React.createElement("div", { className: "line", key: i },
        l.p && (React.createElement("a", { href: '/product/' + l.id },
            React.createElement("img", { src: l.p.images[0], alt: l.p.title }))),
        React.createElement("div", { className: "grow" },
            React.createElement("b", null, l.p?.title || '판매 종료 상품'),
            React.createElement("small", null,
                l.option,
                l.option && ' · ',
                l.p ? won(l.p.price) : '',
                !edit && ' × ' + l.qty + '개'),
            invalid(l) && React.createElement("small", { className: "danger" }, "\uD604\uC7AC \uAD6C\uB9E4\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uC0AD\uC81C\uD574 \uC8FC\uC138\uC694."),
            edit && (React.createElement(Counter, { qty: l.qty, set: (qty) => setCart(cart.map((c, j) => (i === j ? { ...c, qty } : c))) }))),
        React.createElement("div", { className: "end" },
            edit && (React.createElement("button", { className: "icon", "aria-label": "\uC0C1\uD488 \uC0AD\uC81C", onClick: () => setCart(cart.filter((_, j) => j !== i)) },
                React.createElement(I, { name: "X", size: 18 }))),
            React.createElement("b", null, won((l.p?.price || 0) * l.qty))))))));
}
const blank = { name: '', phone: '', address: '', comment: '' };
const placeholders = {
    name: '이름을 입력해 주세요',
    phone: '010-0000-0000',
    address: '도로명 주소와 상세 주소를 입력해 주세요',
    comment: '요청 사항이 있으면 적어 주세요',
};
export function Checkout({ edit }) {
    const { count, total, lines, cart, setCart, invalid } = useStore();
    const [customer, change] = useState(blank), [errors, report] = useState({});
    const [issue, fail] = useState(''), [busy, pending] = useState(false);
    const lock = useRef(false);
    const blocked = lines.some(invalid);
    async function send(e) {
        e.preventDefault();
        if (lock.current || blocked || !count || edit)
            return;
        const issues = customerErrors(customer);
        report(issues);
        if (Object.keys(issues).length) {
            document.getElementById(Object.keys(issues)[0])?.focus();
            return;
        }
        lock.current = true;
        pending(true);
        fail('');
        try {
            const key = brand + 'attempt';
            const token = localStorage.getItem(key) || crypto.randomUUID();
            localStorage.setItem(key, token);
            const items = cart.map((l, i) => ({ ...l, expectedPrice: lines[i].p?.price }));
            const result = await api('orders', { ...customer, items, token });
            if (!result.ref)
                throw new Error('접수 결과를 확인하지 못했습니다. 다시 시도해 주세요.');
            sessionStorage.setItem(brand + 'receipt', result.ref);
            setCart([]);
            location.replace('/received');
        }
        catch (err) {
            fail(message(err));
            pending(false);
            lock.current = false;
        }
    }
    if (!count)
        return (React.createElement("div", { className: "empty" },
            React.createElement(I, { name: "ShoppingBag", size: 38 }),
            React.createElement("h2", null, "\uC7A5\uBC14\uAD6C\uB2C8\uAC00 \uBE44\uC5B4 \uC788\uC5B4\uC694."),
            React.createElement(Browse, null)));
    return (React.createElement("form", { onSubmit: send, className: "wrap page purchase", noValidate: true },
        React.createElement("h1", null, edit ? '장바구니' : '주문서 작성'),
        React.createElement("div", { className: "columns" },
            React.createElement("div", { className: "bodyPanel" }, edit ? (React.createElement(React.Fragment, null,
                React.createElement("h2", null,
                    "\uC120\uD0DD \uC0C1\uD488 (",
                    count,
                    "\uAC1C)"),
                React.createElement(Items, { edit: true }))) : (React.createElement(React.Fragment, null,
                React.createElement("h2", null, "\uBC30\uC1A1 \uC815\uBCF4"),
                React.createElement("fieldset", { disabled: busy }, Object.keys(blank).map((k) => {
                    const props = {
                        id: k,
                        required: k !== 'comment',
                        value: customer[k],
                        placeholder: placeholders[k],
                        name: k,
                        'aria-invalid': !!errors[k],
                        onChange: (e) => {
                            change({ ...customer, [k]: e.target.value });
                            report({ ...errors, [k]: '' });
                        },
                    };
                    return (React.createElement("label", { key: k, htmlFor: k },
                        customerFields[k],
                        k === 'comment' ? React.createElement("span", { className: "muted" }, " (\uC120\uD0DD)") : React.createElement("em", null, " *"),
                        k === 'address' || k === 'comment' ? (React.createElement("textarea", { ...props, autoComplete: k === 'address' ? 'street-address' : 'off', maxLength: k === 'address' ? 300 : 500, rows: 3 })) : (React.createElement("input", { ...props, type: k === 'phone' ? 'tel' : 'text', autoComplete: k === 'name' ? 'name' : 'tel', maxLength: k === 'name' ? 60 : 24 })),
                        errors[k] && React.createElement("span", { className: "fieldError" }, errors[k])));
                }))))),
            React.createElement("aside", { className: "summary" },
                React.createElement("h2", null, edit ? '주문 요약' : '주문 상품 (' + count + '개)'),
                !edit && React.createElement(Items, { edit: false }),
                React.createElement("div", { className: "row amount" },
                    "\uC0C1\uD488 \uD569\uACC4 ",
                    React.createElement("b", null, won(total))),
                React.createElement("p", { className: "note" }, shipping),
                blocked && React.createElement(ErrorBox, { message: "\uAD6C\uB9E4\uD560 \uC218 \uC5C6\uB294 \uC0C1\uD488\uC744 \uC7A5\uBC14\uAD6C\uB2C8\uC5D0\uC11C \uC0AD\uC81C\uD574 \uC8FC\uC138\uC694." }),
                React.createElement(ErrorBox, { message: issue }),
                edit && !blocked ? (React.createElement("a", { className: "btn wide", href: "/checkout" },
                    "\uC8FC\uBB38\uC11C \uC791\uC131 ",
                    React.createElement(I, { name: "ArrowRight", size: 18 }))) : (React.createElement("button", { className: "btn wide", type: "submit", disabled: busy || blocked }, busy ? '접수 중…' : issue ? '다시 주문 접수하기' : '주문 접수하기')),
                React.createElement("a", { href: edit ? '/catalog' : '/cart', className: "under" }, edit ? '쇼핑 계속하기' : '장바구니로 돌아가기')))));
}
export function Receipt() {
    const ref = sessionStorage.getItem(brand + 'receipt');
    return (React.createElement("div", { className: "empty receipt" },
        ref && (React.createElement(React.Fragment, null,
            React.createElement(I, { name: "CircleCheck", size: 56 }),
            React.createElement("h1", null, "\uC8FC\uBB38\uC774 \uC811\uC218\uB418\uC5C8\uC2B5\uB2C8\uB2E4."),
            React.createElement("p", null, "\uB2F4\uB2F9\uC790\uAC00 \uC8FC\uBB38 \uB0B4\uC6A9\uC744 \uD655\uC778\uD55C \uD6C4 \uC5F0\uB77D\uB4DC\uB9B4 \uC608\uC815\uC785\uB2C8\uB2E4."),
            React.createElement("div", { className: "ticket" },
                "\uC8FC\uBB38 \uBC88\uD638 ",
                React.createElement("b", null, ref)),
            React.createElement("p", null, shipping))),
        React.createElement(Browse, null)));
}
