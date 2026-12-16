import { api, ErrorBox, I, Logo, message, mount } from './ui.js';
function Login() {
    const [busy, pending] = React.useState(false), [error, fail] = React.useState('');
    async function submit(e) {
        e.preventDefault();
        pending(true);
        fail('');
        try {
            await api('login', Object.fromEntries(new FormData(e.currentTarget)));
            location.replace('/admin');
        }
        catch (err) {
            fail(message(err));
            pending(false);
        }
    }
    return (React.createElement("main", { className: "login" },
        React.createElement("section", null,
            React.createElement(Logo, null),
            React.createElement("h1", null, "\uAD00\uB9AC\uC790 \uB85C\uADF8\uC778"),
            React.createElement("form", { onSubmit: submit },
                React.createElement("fieldset", { disabled: busy },
                    React.createElement("label", null,
                        "\uC544\uC774\uB514",
                        React.createElement("input", { required: true, name: "username", autoComplete: "username" })),
                    React.createElement("label", null,
                        "\uBE44\uBC00\uBC88\uD638",
                        React.createElement("input", { type: "password", required: true, name: "password", autoComplete: "current-password" }))),
                React.createElement(ErrorBox, { message: error }),
                React.createElement("button", { disabled: busy, className: "btn wide" },
                    React.createElement(I, { name: "LockKeyhole", size: 18 }),
                    busy ? '로그인 중…' : '로그인')),
            React.createElement("a", { href: "/", className: "back" },
                React.createElement(I, { name: "ArrowLeft", size: 16 }),
                "\uC2A4\uD1A0\uC5B4\uB85C \uB3CC\uC544\uAC00\uAE30"))));
}
mount(React.createElement(Login, null));
