const escapeHtml = (str) => str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

const span = (className, textValue, pos = -1, babalangName = "") => {
    const position = pos >= 0 ? ` data-pos="${pos}"` : "";
    const nameAttribute = babalangName ? ` data-babalang-name="${escapeHtml(babalangName)}"` : "";
    return `<span class="${className}"${position}${nameAttribute}>${escapeHtml(textValue)}</span>`;
};

const collectStoredVariables = (text) => {
    const storedVariables = new Set();
    let previousToken = "";

    for (const token of text.split(/\s+/)) {
        if (!token) continue;
        if (token.toLowerCase() === "is" && previousToken) {
            storedVariables.add(previousToken);
        }
        previousToken = token;
    }

    return storedVariables;
};

const keywords = [
    { className: "babalang-comment", regex: /\/\/.*/y },
    { className: "babalang-control", regex: /\b(is|has|make|fear|follow|eat|mimic)\b/iy },
    { className: "babalang-method", regex: /\b(you|win|defeat|move|fall|turn|more|right|up|left|down|chill|you2|group|shift|swap|text|word|done|tele|float|power)\b/iy },
    { className: "babalang-bincon", regex: /\b(on|near|facing|without)\b/iy },
    { className: "babalang-unacon", regex: /\b(lonely|idle|often|seldom)\b/iy },
    { className: "babalang-not", regex: /\bnot\b/iy },
    { className: "babalang-and", regex: /\band\b/iy },
    { className: "babalang-nil", regex: /\bempty\b/iy },
    { className: "babalang-variables", regex: /(?:\\.?|(?!\/\/)[^\s\\])+/y },
];

const buildBabalangTokens = (text, storedVariables = new Set()) => {
    const knownStoredVariables = new Set([...storedVariables, ...collectStoredVariables(text)]);
    const tokens = [];

    const appendText = (ch, className, pos) => {
        const last = tokens.at(-1);
        const resolvedClass = className || "";
        if (
            last &&
            last.type === "text" &&
            last.className === resolvedClass &&
            last.pos + last.text.length === pos
        )
            last.text += ch;
        else
            tokens.push({ type: "text", text: ch, className: resolvedClass, pos });
    };

    for (let i = 0; i < text.length; ) {
        let value = text[i];
        let className = "";

        for (const keyword of keywords) {
            keyword.regex.lastIndex = i;
            const match = keyword.regex.exec(text);

            if (match) {
                value = match[0];
                className = keyword.className;
                break;
            }
        }

        appendText(value, className, i);
        i += value.length;
    }

    return tokens;
};

const tokenHtml = (token) => {
    if (!token.className) return escapeHtml(token.text);
    return span(token.className, token.text, token.pos, token.className === "babalang-name" ? token.text : "");
};

export const babalangHighlighter = (text) => buildBabalangTokens(text).map(tokenHtml).join("");

export const getStoredVariables = (text) => [...collectStoredVariables(text)];

export const babalangHighlightSegments = (text) =>
    buildBabalangTokens(text).map((token) => ({
        start: token.pos,
        end: token.pos + token.text.length,
        html: tokenHtml(token),
    }));

export const updateHighlightState = (editorArea, start, end) => {
    editorArea
        .querySelectorAll(".selection")
        .forEach(el => el.classList.remove("selection"));

    const syntaxTokens = Array.from(editorArea.querySelectorAll(keywords.map(kw => kw.className).join(", ")));

    if (start !== end) {
        syntaxTokens.forEach(el => {
            const tokenStart = el.dataset.pos;
            if (tokenStart === undefined) return;

            const from = Number(tokenStart);
            const to = from + el.textContent.length;
            if (from < end && to > start) {
                el.classList.add("selection");
            }
        });
    }
};
