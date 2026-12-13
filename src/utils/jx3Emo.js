// 与 mobile 共用表情目录格式，外观详情的输入栏和评论正文复用同一份数据。
import jx3boxData from "@jx3box/jx3box-common/data/jx3box.json";
import { resolveImagePath } from "@jx3box/jx3box-common/js/utils";
import escapeRegExp from "lodash/escapeRegExp";

const DATA_BASE = jx3boxData?.__dataPath || "https://data.jx3box.com/";
const IMG_BASE = jx3boxData?.__imgPath || "https://img.jx3box.com/";

let catalogRequest;
let emotionMapPromise;

export function loadEmotionCatalog() {
    if (!catalogRequest) {
        catalogRequest = fetch(`${DATA_BASE}emotion/output/catalog.json`)
            .then((response) => response.json())
            .then((list) => (Array.isArray(list) ? list : []))
            .catch((error) => {
                catalogRequest = null;
                throw error;
            });
    }
    return catalogRequest;
}

export function resolveEmotionImageUrl(filename = "") {
    const source = String(filename || "").trim();
    if (!source) {
        return "";
    }
    if (/^https?:\/\//i.test(source) || source.startsWith("//")) {
        return source;
    }
    const normalized = source.replace(/^\/+/, "");
    return `${IMG_BASE}emotion/output/${normalized}`;
}

export function normalizeEmotionCatalogGroups(catalog = []) {
    return (Array.isArray(catalog) ? catalog : [])
        .map((group) => ({
            ...group,
            items: (Array.isArray(group?.items) ? group.items : []).map((item) => ({
                ...item,
                formatUrl: resolveEmotionImageUrl(item.filename),
            })),
        }))
        .filter((group) => group.items.length);
}

export function buildDecorationEmotionGroups(catalog = [], activeKeys = [], options = {}) {
    const { includeDefault = true, maxGroups = 0, fallbackFirst = false } = options;
    const groups = normalizeEmotionCatalogGroups(catalog);
    const keys = (Array.isArray(activeKeys) ? activeKeys : []).map((key) => String(key || "").trim()).filter(Boolean);
    const selected = [];
    const used = new Set();
    const appendGroup = (group) => {
        if (!group) return;
        const identity = String(group.group_name || group.group_id || selected.length);
        if (used.has(identity)) return;
        used.add(identity);
        selected.push(group);
    };

    if (includeDefault) {
        groups.filter((group) => Number(group.group_id) === 0).forEach(appendGroup);
    }
    keys.forEach((key) => {
        appendGroup(groups.find((group) => String(group.group_name || "").trim() === key));
    });

    if (!selected.length && fallbackFirst) {
        appendGroup(groups[0]);
    }

    return maxGroups > 0 ? selected.slice(0, maxGroups) : selected;
}

function loadEmotionMap() {
    if (!emotionMapPromise) {
        emotionMapPromise = loadEmotionCatalog()
            .then((list) => {
                const map = new Map();
                for (const group of normalizeEmotionCatalogGroups(list)) {
                    for (const { key, formatUrl } of group.items) {
                        if (key && formatUrl) map.set(key.startsWith("#") ? key : `#${key}`, formatUrl);
                    }
                }
                const keys = [...map.keys()].sort((a, b) => b.length - a.length);
                return { map, pattern: keys.length ? new RegExp(keys.map(escapeRegExp).join("|"), "g") : null };
            })
            .catch(() => {
                emotionMapPromise = null;
                return {};
            });
    }
    return emotionMapPromise;
}

function safeUrl(value) {
    if (!value) return "";
    try {
        const url = new URL(value, location.href);
        return ["https:", "http:"].includes(url.protocol) ? url.href : "";
    } catch {
        return "";
    }
}

function createImage(url, alt, emotion = false) {
    const image = document.createElement("img");
    image.src = resolveImagePath(url);
    image.alt = alt || "";
    image.loading = "lazy";
    if (emotion) image.className = "u-jx3-emo";
    return image;
}

// 只重建评论允许的文字、链接与图片，避免把原始 HTML 或用户样式直接交给 v-html。
export async function renderEmotionHTML(content = "") {
    const source = document.createElement("template");
    source.innerHTML = content;
    const { map, pattern } = content.includes("#") || /<img\b/i.test(content) ? await loadEmotionMap() : {};
    const result = document.createElement("div");
    function append(parent, node) {
        if (node.nodeType === Node.TEXT_NODE) {
            const text = node.textContent;
            let offset = 0;
            if (pattern && text.includes("#")) {
                text.replace(pattern, (key, index) => {
                    parent.append(text.slice(offset, index), createImage(map.get(key), key, true));
                    offset = index + key.length;
                    return key;
                });
            }
            parent.append(text.slice(offset));
            return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        const tag = node.tagName;
        if (tag === "IMG") {
            const alt = node.getAttribute("data-emo-key") || node.alt || node.title || "";
            const emotion = map?.get(alt) || map?.get(`#${alt}`);
            const url = safeUrl(emotion || node.getAttribute("src"));
            if (url) parent.append(createImage(url, alt, !!emotion));
            return;
        }
        let target = parent;
        if (tag === "A" && safeUrl(node.getAttribute("href"))) {
            target = document.createElement("a");
            target.href = safeUrl(node.getAttribute("href"));
            parent.append(target);
        } else if (["BR", "DIV", "P", "STRONG", "B", "EM", "I", "U"].includes(tag)) {
            target = document.createElement(tag);
            parent.append(target);
        } else if (["SCRIPT", "STYLE", "IFRAME", "OBJECT", "SVG"].includes(tag)) {
            return;
        }
        node.childNodes.forEach((child) => append(target, child));
    }
    source.content.childNodes.forEach((node) => append(result, node));
    return result.innerHTML;
}
