import { brand } from './model.js';
import { I } from './ui.js';
const { useState, useRef } = React;
function useSaved(key, initial) {
    const [data, set] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem(brand + key) ?? 'null') ?? initial;
        }
        catch {
            return initial;
        }
    });
    return [
        data,
        (v) => {
            set(v);
            localStorage.setItem(brand + key, JSON.stringify(v));
        },
    ];
}
function useShop(catalog) {
    const [cart, write] = useSaved('cart', []);
    const [likes, like] = useSaved('likes', []);
    const [notice, say] = useState('');
    const toastTimer = useRef(0);
    function toast(s) {
        say(s);
        clearTimeout(toastTimer.current);
        toastTimer.current = window.setTimeout(() => say(''), 3200);
    }
    const setCart = (v) => {
        write(v);
        localStorage.removeItem(brand + 'attempt');
    };
    const count = cart.reduce((n, l) => n + l.qty, 0);
    const lines = cart.map((l) => ({ ...l, p: catalog.products.find((p) => p.id === l.id) }));
    const total = lines.reduce((n, l) => n + (l.p?.price || 0) * l.qty, 0);
    const invalid = (l) => !l.p?.available || !(l.p.options.length ? l.p.options.includes(l.option) : l.option === '');
    return { ...catalog, cart, setCart, count, lines, total, likes, like, notice, toast, invalid };
}
const Context = React.createContext(null);
const useStore = () => React.useContext(Context);
function Browse() {
    return (React.createElement("a", { href: "/catalog", className: "btn" },
        "\uC1FC\uD551 \uACC4\uC18D\uD558\uAE30 ",
        React.createElement(I, { name: "ArrowRight", size: 17 })));
}
function Counter({ qty, set }) {
    return (React.createElement("div", { className: "counter" },
        React.createElement("button", { "aria-label": "\uC218\uB7C9 \uC904\uC774\uAE30", disabled: qty <= 1, onClick: () => set(qty - 1) },
            React.createElement(I, { name: "Minus", size: 16 })),
        React.createElement("b", null, qty),
        React.createElement("button", { "aria-label": "\uC218\uB7C9 \uB298\uB9AC\uAE30", disabled: qty >= 99, onClick: () => set(qty + 1) },
            React.createElement(I, { name: "Plus", size: 16 }))));
}
export { Browse, Counter, Context, useShop, useStore };
