import User from "@jx3box/jx3box-common/js/user";
import { $cms } from "@jx3box/jx3box-common/js/api";
import { iconLink } from "@jx3box/jx3box-common/js/utils";
import { DOMAIN_META, pickExteriorCover } from "@/components/exterior/meta";
import { getCurrentAuthSessionKey, getExteriorsDetail, getExteriorsList, getExteriorStarRanking } from "./exterior";

const type = "exterior_sale";
const publishLevelStorageKey = "jx3box_exterior_market_publish_level";
const publishLevelTtl = 5 * 60 * 1000;

function unpack(body) {
    if (body.code !== 0) throw new Error(body.msg || "请求失败，请重试");
    return body.data;
}

function saleRow(post) {
    const meta = post.post_meta || {};
    return {
        id: post.ID, exteriorKey: post.meta_1, name: post.post_title,
        image: post.post_banner, updated: post.post_modified, author: post.author_info?.display_name || post.author,
        avatar: post.author_info?.user_avatar,
        category: meta.category, server: meta.server, quantity: meta.quantity, price: meta.price,
        qq: meta.qq, wechat: meta.wechat, note: meta.note, verified: false,
        status: String(post.visible) === "1" || post.post_status !== "publish" ? "hidden" : post.post_subtype,
    };
}

export async function searchMarket(params) {
    if (params.mine && !User.isLogin()) throw new Error("请先登录");
    const { data } = await $cms({ interceptor: false }).get(params.mine ? "/api/cms/posts/my" : "/api/cms/posts", {
        params: { type, subtype: params.mine ? undefined : "active", meta_1: params.exteriorKey || undefined,
            list: params.sale || undefined, search: params.keyword || undefined,
            server: params.server || undefined, page: params.page, per: params.limit },
    });
    const page = unpack(data);
    return { list: page.list.map(saleRow), total: page.total };
}

export async function getPublishLevel() {
    const sessionKey = getCurrentAuthSessionKey();
    if (sessionKey === null) return 0;
    if (sessionKey) {
        try {
            const cached = JSON.parse(localStorage.getItem(publishLevelStorageKey));
            if (cached?.sessionKey === sessionKey && cached.expiresAt > Date.now() && Number.isInteger(cached.level)) {
                return cached.level;
            }
        } catch {
            // 缓存损坏或无法读取时，照常查询账号等级。
        }
    }
    const asset = await User.getAsset();
    const level = User.getLevel(asset?.experience);
    if (!Number.isInteger(level)) throw new Error("未能读取账号等级，请重试");
    if (sessionKey && getCurrentAuthSessionKey() === sessionKey) {
        try {
            localStorage.setItem(publishLevelStorageKey, JSON.stringify({
                sessionKey,
                level,
                expiresAt: Date.now() + publishLevelTtl,
            }));
        } catch {
            // 本地存储不可写时，当前页面仍可使用本次查询结果。
        }
    }
    return level;
}

export async function saveSale(form, id) {
    const { exteriorKey, name, price, qq, wechat, note, server, category, quantity, image } = form;
    const fields = { price, qq, wechat, note, server, category, quantity };
    const payload = {
        post_type: type, meta_1: exteriorKey, post_title: name, post_excerpt: note || "",
        post_meta: { ...fields, exterior_name: name }, post_banner: image || "",
    };
    // 编辑只修改表单字段。状态和公开范围由对应动作维护。
    const response = id ? await $cms().put("/api/cms/post/" + id, payload)
        : await $cms().post("/api/cms/post", { ...payload, post_status: "publish", visible: "0", post_subtype: "active", post_mode: "tinymce", post_content: "", client: "std", lang: "cn", comment: 0 });
    return unpack(response.data);
}

export async function changeSaleStatus(row, status) {
    const { data } = await $cms().put("/api/cms/post/" + row.id, { post_subtype: status });
    return unpack(data);
}

export function exteriorOption(item) {
    return {
        exteriorKey: item.key,
        name: item.name,
        aliases: item.aliases || [],
        tradable: item.tradable_item === undefined ? undefined : Boolean(item.tradable_item),
        wblTradable: item.wbl_tradable === undefined ? undefined : Boolean(item.wbl_tradable),
        category: item.slot === "BackCloak" ? "披风" : DOMAIN_META[item.domain]?.label,
        image: pickExteriorCover(item.images) || (item.icon_id ? iconLink(item.icon_id, "std") : ""),
    };
}

/** 读取魔盒黑市与万宝楼真实行情比价数据（单位：人民币元，需登录）。 */
export async function getExteriorMarketCompare(key, { days = 180 } = {}, signal) {
    const cleanKey = String(key ?? "").trim();
    if (!cleanKey) throw new Error("缺少外观标识");
    if (!User.isLogin()) {
        const err = new Error("请先登录后查看外观比价");
        err.needLogin = true;
        err.status = 401;
        throw err;
    }
    try {
        const { data } = await $cms({ mute: true }).get(
            `/api/cms/pvx/exterior/${encodeURIComponent(cleanKey)}/market/compare`,
            { params: { days }, signal }
        );
        return unpack(data);
    } catch (err) {
        if (err?.name === "CanceledError" || err?.name === "AbortError" || err?.code === "ERR_CANCELED") {
            throw err;
        }
        const status = err?.response?.status ?? err?.status;
        if (status === 401) {
            const authErr = new Error("登录状态已失效，请重新登录后查看外观比价");
            authErr.needLogin = true;
            authErr.status = 401;
            throw authErr;
        }
        const msg = err?.response?.data?.msg ?? err?.data?.msg ?? err?.message;
        const wrapped = new Error(msg || "获取外观比价数据失败，请稍后重试");
        wrapped.status = status;
        throw wrapped;
    }
}

export async function getTradableItem(key, signal) {
    const item = await getExteriorsDetail(key, signal);
    return item?.tradable_item ? exteriorOption(item) : null;
}

export async function searchSaleExteriors(keyword) {
    const { list } = await getExteriorsList({ keyword, limit: 30 });
    return list.map(exteriorOption);
}

export async function getMarketExteriorRanking() {
    const entries = await getExteriorStarRanking({ limit: 30 });
    return entries.filter(({ exterior }) => exterior?.name).map(({ exterior }) => exteriorOption(exterior));
}

const RISK_PLATFORMS = new Set(["qq", "wechat"]);
const RISK_REASON_LABELS = {
    scam: "诈骗跑路",
    chargeback: "恶意找回 / 退款",
    impersonate: "冒充担保 / 中介",
    fake_trade: "虚假交易 / 诱导私下",
    other: "其他违规",
};

export async function lookupRisk(type, account) {
    const key = String(account ?? "").trim();
    if (!key) return null;
    const platform = type === "wx" ? "wechat" : String(type ?? "").trim().toLowerCase();
    if (!RISK_PLATFORMS.has(platform)) {
        throw new Error("目前仅支持查询 QQ 和微信号");
    }
    let data;
    try {
        const res = await $cms({ mute: true }).get("/api/cms/pvx/exterior/blacklist/check", {
            params: { platform, account: key },
        });
        data = res?.data;
    } catch (err) {
        if (err?.response?.status === 429) {
            throw new Error("查询过于频繁，请稍后再试");
        }
        const msg = err?.response?.data?.msg ?? err?.data?.msg ?? err?.message;
        throw new Error(msg ?? "防骗查询失败，请稍后重试");
    }
    const result = unpack(data);
    if (!result || typeof result.hit !== "boolean") {
        throw new Error("防骗查询暂不可用，请稍后再查");
    }
    if (!result.hit || !Array.isArray(result.matches) || !result.matches.length) {
        return null;
    }
    const match = result.matches[0];
    return {
        id: match?.id,
        platform: match?.platform ?? platform,
        account: match?.account ?? key,
        reasonType: match?.reason_type ?? "",
        reasonLabel: RISK_REASON_LABELS[match?.reason_type] ?? "",
        summary: match?.summary ?? "",
        nickname: match?.nickname ?? "",
        server: match?.server ?? "",
        updatedAt: match?.updated_at ?? "",
    };
}

export async function getMarketDisclaimer() {
    const { data } = await $cms({ mute: true }).get("/api/cms/breadcrumb/exterior_market_tip");
    return unpack(data)?.html?.trim() || "";
}

export function reportUrl(row) {
    const refer = new URL("/exterior/market", window.location.origin);
    refer.searchParams.set("item", row.exteriorKey);
    refer.searchParams.set("sale", row.id);
    const params = new URLSearchParams({ tab: "submit", type: "1", subtype: "3", refer: refer.href });
    return "https://www.jx3box.com/dashboard/feedback?" + params;
}
