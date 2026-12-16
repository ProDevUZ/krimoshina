import { icons } from './icons.js';
import { brand } from './model.js';
export function I({ name, size = 21, filled = false, }) {
    return (React.createElement("svg", { "aria-hidden": "true", width: size, height: size, viewBox: "0 0 24 24", fill: filled ? 'currentColor' : 'none', stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round" }, icons[name].map(([tag, attr], i) => React.createElement(tag, { ...attr, key: i }))));
}
export function Spark({ size = 28 }) {
    return (React.createElement("svg", { "aria-hidden": "true", width: size, height: size, viewBox: "0 0 40 40", fill: "currentColor" },
        React.createElement("path", { d: "M20 0C22.6 15 25 17.4 40 20 25 22.6 22.6 25 20 40 17.4 25 15 22.6 0 20 15 17.4 17.4 15 20 0Z" })));
}
export function Logo() {
    return (React.createElement("a", { className: "logo", href: "/", "aria-label": brand + ' 홈' },
        brand,
        React.createElement(Spark, { size: 23 })));
}
export function Empty({ icon, title, desc, children, }) {
    return (React.createElement("section", { className: "empty" },
        React.createElement(I, { name: icon, size: 36 }),
        React.createElement("h2", null, title),
        desc && React.createElement("p", null, desc),
        children));
}
export function Loading() {
    return (React.createElement("div", { className: "empty", role: "status" },
        React.createElement("span", { className: "loader" }),
        React.createElement("p", null, "\uBD88\uB7EC\uC624\uB294 \uC911\uC785\uB2C8\uB2E4.")));
}
export function ErrorBox({ message }) {
    return message ? (React.createElement("div", { className: "error", role: "alert" },
        React.createElement(I, { name: "OctagonAlert", size: 18 }),
        message)) : null;
}
export function Failed({ message }) {
    return (React.createElement(Empty, { icon: "RefreshCw", title: message },
        React.createElement("button", { className: "btn", onClick: () => location.reload() }, "\uB2E4\uC2DC \uC2DC\uB3C4")));
}
export async function api(url, data, method = data === undefined ? 'GET' : 'POST') {
    try {
        const result = await fetch('/api/' + url, {
            method,
            headers: { 'Content-Type': data instanceof Blob ? 'image/png' : 'application/json' },
            body: data instanceof Blob ? data : JSON.stringify(data),
            signal: AbortSignal.timeout(20000),
        });
        if (result.status === 401 && location.pathname.startsWith('/admin'))
            location.replace('/login');
        const json = await result.json();
        if (!result.ok)
            throw new Error(json.error || '처리 중 오류가 발생했습니다.');
        return json;
    }
    catch (e) {
        if (e instanceof TypeError || e instanceof DOMException || e instanceof SyntaxError)
            throw new Error('서버에 연결할 수 없습니다. 연결을 확인하고 다시 시도해 주세요.');
        throw e;
    }
}
export const message = (e) => (e instanceof Error ? e.message : '잠시 후 다시 시도해 주세요.');
export function useData(url) {
    const [data, set] = React.useState();
    const [error, fail] = React.useState('');
    const reload = React.useCallback(() => {
        api(url)
            .then((v) => {
            set(v);
            fail('');
        })
            .catch((e) => fail(message(e)));
    }, [url]);
    React.useEffect(reload, [reload]);
    return { data, error, reload, set };
}
export function mount(content) {
    const { createRoot } = ReactDOM;
    createRoot(document.getElementById('app')).render(content);
}
