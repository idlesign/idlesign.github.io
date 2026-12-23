"use strict";

const categories = {
    cat: "layout-grid", personal: "heart", media: "headphones", web: "globe", dev: "code-xml",
    test: "flask-conical", ops: "server", data: "database", learn: "book-open", backups: "archive",
};
const types = ["types", "app", "webapp", "cli", "lib", "plugin"];
const orders = ["picked", "newest", "az", "stars"];
const projects = new Map(catalog.projects.map(project => [project.id, project]));
const select = selector => document.querySelector(selector);
const dialog = select("dialog");
const search = select(".search input");
const language = select("#language");
const sorting = select("#sort");
const localeCodes = Object.keys(languages);
const localeKey = "idle-projects-language";
let locale = chooseLocale();
let state;
let results = [];

function chooseLocale() {
    try {
        const saved = localStorage.getItem(localeKey);
        if (localeCodes.includes(saved)) return saved;
    } catch {
        // Storage may be disabled for local files.
    }
    for (const tag of navigator.languages || [navigator.language]) {
        const primary = tag.split("-")[0].toLowerCase();
        if (primary === "zh") return "zh-Hans";
        if (localeCodes.includes(primary)) return primary;
    }
    return "en";
}

function translate(key) {
    return labels[key][localeCodes.indexOf(locale)];
}

function readState() {
    const params = new URLSearchParams(location.hash.slice(1));
    function getChoice(name, options) {
        const value = params.get(name);
        return options.includes(value) ? value : options[0];
    }
    return {
        category: getChoice("category", Object.keys(categories)),
        type: getChoice("type", types),
        sort: getChoice("sort", orders),
        query: params.get("q") || "",
        project: projects.get(params.get("project")),
    };
}

function saveState() {
    const params = new URLSearchParams();
    if (state.category !== "cat") params.set("category", state.category);
    if (state.type !== "types") params.set("type", state.type);
    if (state.sort !== "picked") params.set("sort", state.sort);
    if (state.query) params.set("q", state.query);
    if (state.project) params.set("project", state.project.id);
    history.replaceState(null, "", params.size ? "#" + params : location.href.split("#")[0]);
}

function createElement(tag, className = "", text = "") {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = text;
    return node;
}

function createIcon(name, size = 18) {
    const namespace = "http://www.w3.org/2000/svg";
    const icon = document.createElementNS(namespace, "svg");
    const symbol = document.createElementNS(namespace, "use");
    symbol.setAttribute("href", "#i-" + name);
    icon.append(symbol);
    for (const [name, value] of Object.entries({
        width: size, height: size, fill: "none", stroke: "currentColor", "stroke-width": 1.75,
        "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": true,
    })) icon.setAttribute(name, value);
    return icon;
}

function createLink(url, text, className) {
    const link = createElement("a", className, text);
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.append(createIcon("arrow-up-right", 15));
    return link;
}

function createFilters(key, options, heading) {
    const group = createElement("div", "filters " + key);
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", translate(heading));
    const choices = createElement("div", "options");
    for (const value of options) {
        const choice = createElement("button");
        choice.dataset.filter = key;
        choice.value = value;
        if (key === "cat") choice.append(createIcon(categories[value], 24));
        choice.append(createElement("span", "", translate(value === key ? "all" : value)));
        choice.onclick = () => {
            const field = key === "cat" ? "category" : "type";
            state[field] = state[field] === value ? key : value;
            renderCards();
        };
        choices.append(choice);
    }
    group.append(createElement("span", "filter-label", translate(heading)), choices);
    return group;
}

function compareDates(first, second) {
    return (second.release?.published || "").localeCompare(first.release?.published || "");
}

function filterProjects() {
    const words = state.query.trim().toLowerCase().split(/\s+/);
    const selection = catalog.curated[state.category === "cat" ? "all" : state.category];
    const priority = new Map(selection.map((name, index) => [name, index]));
    const matching = catalog.projects.filter(project => {
        if (state.category !== "cat" && !project.categories.includes(state.category)) return false;
        if (state.type !== "types" && !project.types.includes(state.type)) return false;
        const text = [
            project.id, ...project.repositories, ...project.keywords, ...project.categories.map(translate),
            ...project.types.map(translate), ...localeCodes.flatMap(code => Object.values(project[code])),
        ].join(" ").toLowerCase();
        return words.every(word => text.includes(word));
    });
    const rank = item => priority.get(item.id) ?? selection.length;
    return matching.sort((first, second) => {
        const byName = first.id.localeCompare(second.id, "en");
        if (state.sort === "az") return byName;
        if (state.sort === "stars") return second.stars - first.stars || byName;
        const difference = state.sort === "picked" ? rank(first) - rank(second) : 0;
        return difference || compareDates(first, second) || byName;
    });
}

const palettes = [
    ["#b2d8d1", "#106661"], ["#f5d399", "#ad4a21"], ["#cfcaea", "#534385"],
    ["#c5d5a5", "#3a694f"], ["#f6c2ab", "#9c3d32"], ["#bccfed", "#35578e"],
];

const paletteOverrides = new Map([
    ["ubcast", 0], ["deneg", 1], ["idleboxed", 2],
    ["makeapp", 1], ["upmyapp", 2], ["srptools", 4], ["torrentool", 1],
]);

function createPlate(container, project) {
    // Keep colours stable when the visitor filters or sorts the collection.
    const seed = [...project.id].reduce((total, char) => total + char.charCodeAt(0), 0);
    const index = paletteOverrides.get(project.id) ?? seed % palettes.length;
    const [pale, deep] = palettes[index];
    container.style.setProperty("--pale", pale);
    container.style.setProperty("--deep", deep);
    const plate = createElement("span", "plate");
    const curves = [
        "M-4 86Q92 20 169 91T410 68", "M-4 148Q92 -2 185 84T410 2", "M-5 80Q130 156 185 83T410 85",
    ];
    const waves = Array.from({length: 14}, (_, line) =>
        `<path d="${curves[index % 3]}" transform="translate(0 ${line * 5 - 18})"/>`).join("");
    const artwork = document.getElementById("art-" + project.id)
        ? `<use href="#art-${project.id}" width="400" height="166"/>`
        : `<use href="#art-generic" width="400" height="166"/>
        <use href="#i-${project.icon}" width="56" height="56" x="169" y="48"
            transform="rotate(7 200 85)" stroke="${deep}" stroke-width="1.55" stroke-linecap="round"
            stroke-linejoin="round" fill="none"/>`;
    plate.innerHTML = `<svg aria-hidden="true" viewBox="0 0 400 166" preserveAspectRatio="xMidYMid slice">
        <rect width="400" height="166" fill="${pale}"/>
        <g fill="none" stroke="${deep}" opacity=".22" stroke-width=".85">${waves}</g>
        <path fill="${deep}" d="M92 38l2 7 6 2-6 2-2 7-2-7-6-2 6-2z M304 101l2 6 5 2-5 2-2 6-2-6-5-2 5-2z"/>
        <path fill="#fff7e2" d="M285 33l2 6 5 2-5 2-2 6-2-6-5-2 5-2z M64 81l2 7 6 2-6 2-2 7-2-7-6-2 6-2z"/>
        <ellipse cx="204" cy="137" rx="74" ry="5" fill="${deep}" opacity=".19"/>
        ${artwork}
    </svg>`;
    return plate;
}

function createCard(project) {
    const card = createElement("button", "item");
    card.dataset.project = project.id;
    card.onclick = () => openProject(project);
    const info = createElement("span", "info");
    const heading = createElement("span", "cardtitle");
    heading.append(createElement("strong", "", project.id), createIcon("arrow-up-right", 21));
    const base = createElement("span", "base", project.types.map(translate).join(" · "));
    base.prepend(createIcon(project.icon, 16));
    info.append(createElement("span", "meta", project.categories.map(translate).join(" · ")),
        heading, createElement("span", "desc", project[locale].summary), base);
    card.append(createPlate(card, project), info);
    return card;
}

function renderCards() {
    results = filterProjects();
    select(".cards").replaceChildren(...results.map(createCard));
    if (!results.length) select(".cards").append(createElement("p", "empty", translate("none")));
    select("#result").textContent = translate("found") + ": " + results.length + " / " + projects.size;
    select(".reset").hidden = !state.query && state.category === "cat" && state.type === "types";
    select(".search").classList.toggle("filled", Boolean(state.query));
    select(".control span").textContent = translate(state.sort);
    for (const button of document.querySelectorAll("[data-filter]")) {
        const selected = button.dataset.filter === "cat" ? state.category : state.type;
        button.setAttribute("aria-pressed", String(button.value === selected));
    }
    saveState();
}

function renderNews() {
    const news = select(".news");
    const latest = catalog.projects.filter(project => project.release).sort(compareDates).slice(0, 4);
    news.hidden = !latest.length;
    const title = createElement("strong", "", translate("new"));
    title.prepend(createIcon("radio"));
    news.replaceChildren(title);
    for (const project of latest) {
        const button = createElement("button", "", project.id);
        const release = project.release;
        button.append(createElement("span", "", release.tag));
        button.title = release.repository + " · " + release.published.slice(0, 10);
        button.onclick = () => openProject(project);
        news.append(button);
    }
}

function renderPage() {
    document.documentElement.lang = locale;
    for (const node of document.querySelectorAll("[data-label]")) node.textContent = translate(node.dataset.label);
    const buildTime = select("footer time");
    buildTime.dateTime = catalog.builtAt;
    buildTime.textContent = new Date(catalog.builtAt).toLocaleString(locale, {dateStyle: "medium", timeStyle: "short"});
    language.setAttribute("aria-label", translate("lang"));
    for (const radio of language.querySelectorAll("input")) radio.checked = radio.value === locale;
    sorting.replaceChildren(...orders.map(key => new Option(translate(key), key)));
    sorting.setAttribute("aria-label", translate("sort"));
    sorting.value = state.sort;
    search.value = state.query;
    search.placeholder = translate("search") + "…";
    search.setAttribute("aria-label", translate("search"));
    select(".filter-area").replaceChildren(createFilters("cat", Object.keys(categories), "categories"),
        createFilters("types", types, "type"));
    renderNews();
    renderCards();
}

function createRelease(release) {
    const section = createElement("section", "release");
    const heading = createElement("div", "kicker", translate("last") + " · " + release.repository);
    const row = createElement("div", "relrow");
    const date = new Date(release.published).toLocaleDateString(locale, {dateStyle: "medium", timeZone: "UTC"});
    row.append(createLink(release.url, release.tag), createElement("time", "", date));
    section.append(heading, row);
    // Treat release notes as untrusted text; support lists, inline code and GitHub comparisons only.
    const list = createElement("ul");
    for (const line of release.notes.split(/\r?\n/).filter(Boolean)) {
        const comparison = line.match(/^\*\*Full Changelog\*\*: (https:\/\/github\.com\/\S+)$/);
        if (comparison) {
            section.append(createLink(comparison[1], translate("log"), "changelog"));
            continue;
        }
        const item = createElement("li");
        const clean = line.replace(/^[-*] (?:[+!*\-]{1,2} )?/, "");
        clean.split("`").forEach((part, index) => item.append(index % 2 ? createElement("code", "", part) : part));
        list.append(item);
    }
    if (list.childElementCount) section.append(list);
    return section;
}

async function addBadge(owner, url) {
    const name = encodeURIComponent(new URL(url).pathname.split("/")[2].toLowerCase());
    let data;
    try {
        const response = await fetch("https://img.shields.io/pypi/dm/" + name + ".json", {
            referrerPolicy: "no-referrer",
        });
        if (!response.ok) return;
        data = await response.json();
    } catch {
        // Download counts are optional when Shields is unavailable or the page is offline.
        return;
    }
    // Shields can return a successful HTTP response with an error message instead of a count.
    const count = /^([0-9]+(?:[.,][0-9]+)?[kMGT]?)\/month$/i.exec(data?.message)?.[1];
    if (!count) return;
    const link = createElement("a", "badge", "PyPI");
    link.href = "https://pypistats.org/packages/" + name;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.title = translate("downloads") + " · PyPI Stats";
    link.setAttribute("aria-label", link.title + ": " + count);
    link.append(createElement("span", "", count + translate("monthly")));
    owner.append(link);
}

function addLinks(details, project) {
    const links = {...project.links, github: "https://github.com/" + project.repositories[0]};
    const actions = createElement("div", "actions");
    for (const key of ["site", "database", "docs", "github", "pypi", "client"]) {
        if (links[key]) actions.append(createLink(links[key], translate(key)));
    }
    details.append(actions);
    if (project.repositories.length > 1) {
        const components = createElement("details", "components");
        components.append(createElement("summary", "", translate("components")));
        for (const name of project.repositories) components.append(createLink("https://github.com/" + name, name));
        details.append(components);
    }
}

function showNeighbor(offset) {
    const position = results.indexOf(state.project);
    if (position >= 0 && results.length > 1) openProject(results[(position + offset + results.length) % results.length]);
}

function openProject(project) {
    state.project = project;
    saveState();
    const body = createElement("div", "dialogBody");
    const header = createElement("div", "dhead");
    const close = createElement("button", "close");
    close.setAttribute("aria-label", translate("close"));
    close.append(createIcon("x", 21));
    close.onclick = () => dialog.close();
    header.append(close);
    const details = createElement("div", "details");
    const title = createElement("h2", "", project.id);
    title.id = "dtitle";
    const owner = createElement("div", "owner", project.repositories[0]);
    const stars = createElement("span", "", String(project.stars));
    stars.title = translate("star");
    stars.prepend(createIcon("star", 15));
    owner.append(stars);
    if (project.links?.pypi) addBadge(owner, project.links.pypi);
    details.append(createElement("div", "meta", project.categories.map(translate).join(" · ")),
        title, owner, createElement("p", "", project[locale].description));
    addLinks(details, project);
    if (project.release) details.append(createRelease(project.release));
    if (results.length > 1 && results.includes(project)) {
        const navigation = createElement("div", "pn");
        const previous = createElement("button", "", translate("back"));
        previous.prepend(createIcon("arrow-left", 17));
        previous.onclick = () => showNeighbor(-1);
        const next = createElement("button", "", translate("next"));
        next.append(createIcon("arrow-right", 17));
        next.onclick = () => showNeighbor(1);
        navigation.append(previous, next);
        details.append(navigation);
    }
    body.append(header, createPlate(body, project), details);
    dialog.replaceChildren(body);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    close.focus({preventScroll: true});
}

function restorePage() {
    state = readState();
    if (!state.project && dialog.open) dialog.close();
    renderPage();
    if (state.project) openProject(state.project);
}

function initializePage() {
    select("nav a").prepend(createIcon("presentation"));
    select("nav a:nth-child(2)").prepend(createIcon("github"));
    for (const [code, name] of Object.entries(languages)) {
        const label = createElement("label");
        label.lang = code;
        label.title = name;
        const radio = createElement("input");
        radio.type = "radio";
        radio.name = "language";
        radio.value = code;
        radio.setAttribute("aria-label", name);
        label.append(radio, createIcon("flag-" + code, 24));
        language.append(label);
    }
    select(".control").prepend(createIcon("arrow-down-wide-narrow"));
    select(".control").append(createIcon("chevron-down", 14));
    select(".search").prepend(createIcon("search", 20));
    select(".reset").prepend(createIcon("x", 15));
    select("#top").append(createIcon("arrow-up", 16));
    select("#top").onclick = () => window.scrollTo(0, 0);
    select("#home").onclick = () => {
        state = {category: "cat", type: "types", sort: "picked", query: ""};
        renderPage();
        window.scrollTo(0, 0);
    };
    select(".reset").onclick = () => {
        Object.assign(state, {category: "cat", type: "types", query: ""});
        search.value = "";
        renderCards();
    };
    language.onchange = event => {
        locale = event.target.value;
        try {
            localStorage.setItem(localeKey, locale);
        } catch {
            // The chosen language still works for the current page.
        }
        renderPage();
    };
    sorting.onchange = () => {
        state.sort = sorting.value;
        renderCards();
    };
    search.oninput = () => {
        state.query = search.value;
        renderCards();
    };
    dialog.onclose = () => {
        if (dialog.open) return;
        state.project = undefined;
        saveState();
    };
    dialog.onclick = event => {
        if (event.target === dialog) dialog.close();
    };
    document.addEventListener("keydown", event => {
        if (event.target.matches("input,select") || event.altKey || event.metaKey || event.ctrlKey) return;
        if (event.key === "/" && !dialog.open) {
            event.preventDefault();
            search.focus();
        }
        if (dialog.open && event.key === "ArrowRight") showNeighbor(1);
        if (dialog.open && event.key === "ArrowLeft") showNeighbor(-1);
    });
    window.addEventListener("hashchange", restorePage);
    restorePage();
}

initializePage();
