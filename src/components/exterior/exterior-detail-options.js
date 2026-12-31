import { ElMessage } from "element-plus";
import User from "@jx3box/jx3box-common/js/user";
import { iconLink } from "@jx3box/jx3box-common/js/utils";
import {
    BODY_TYPES,
    DOMAIN_META,
    MODEL_CAPABLE_DOMAINS,
    formatExteriorPrice,
    localizedExteriorLabel,
    parseExteriorDescription,
    resolveCanonicalShowcaseTarget,
    resolveExteriorAssetUrl,
} from "./meta";
import {
    addExteriorStar,
    getExteriorFavoriteCount,
    preloadExteriorRuntime,
    removeExteriorStar,
} from "@/service/exterior";

export default {
    props: {
        item: { type: Object, required: true },
        isPro: Boolean,
        previewMode: { type: String, required: true },
    },
    emits: ["update:previewMode"],
    data() {
        return {
            previewRole: null,
            selectedMediaId: "",
            featuredImages: [],
            graphNodes: [],
            graphEdges: [],
            starred: false,
            favoriteCount: 0,
            starBusy: false,
            starStatusError: false,
            prefetchTimer: null,
            retainedPreview: null,
            releasePreviewTimer: null,
        };
    },
    computed: {
        client() {
            return this.$store.state.client;
        },
        preferredRole() {
            return this.previewRole || this.$store.state.preferredRole || 2;
        },
        itemIconUrl() {
            return Number(this.item.icon_id) > 0 ? iconLink(this.item.icon_id, this.client) : "";
        },
        bodyLabels() {
            return Object.fromEntries(BODY_TYPES.map(({ id, key }) => [id, this.$t(`exterior.bodyTypes.${key}`)]));
        },
        showModel() {
            return this.canPreviewModel && this.previewMode === "model";
        },
        mountPreview() {
            if (this.showModel) return true;
            return Boolean(this.retainedPreview && this.canPreviewModel && !this.item.local_preview &&
                this.retainedPreview.key === this.item.key && this.retainedPreview.role === this.activeCoverRole);
        },
        canPreviewModel() {
            if (!this.isPro) return false;
            return (
                Boolean(this.item.local_preview) ||
                (MODEL_CAPABLE_DOMAINS.has(this.item.domain) &&
                    /^(bundle|outfit|part|hair|pendant|weapon|effect|posture)_\d+$/.test(this.item.key))
            );
        },
        bodyCovers() {
            const coverMap = this.item.images?.cover || {};
            const ordered = [];
            for (const { id } of BODY_TYPES) {
                const raw = coverMap[String(id)];
                if (raw) {
                    ordered.push({
                        id: `cover:${id}`,
                        kind: "cover",
                        role: id,
                        label: this.bodyLabels[id],
                        url: resolveExteriorAssetUrl(raw),
                    });
                }
            }
            if (coverMap.all) {
                ordered.push({
                    id: "cover:all",
                    kind: "cover",
                    role: null,
                    label: this.$t(this.item.domain === "weapon" ? "exterior.weaponOverview" : "exterior.preview"),
                    url: resolveExteriorAssetUrl(coverMap.all),
                });
            }
            return ordered;
        },
        groupPhotos() {
            const list = [];
            const seen = new Set();
            const domain = this.item.domain;
            const buildLabel = (kind, role, idx, total) => {
                const suffix = total > 1 ? ` ${idx + 1}` : "";
                if (domain === "weapon") {
                    if (kind === "detail") return total > 1 ? this.$t("exterior.weaponStage", { stage: idx + 1 }) : this.$t("exterior.weaponDetail");
                    return this.$t("exterior.weaponCloseup") + suffix;
                }
                const body = this.bodyLabels[role];
                if (body && domain !== "pendant" && domain !== "effect") {
                    return this.$t(kind === "portrait" ? "exterior.rolePortrait" : "exterior.roleDetail", { role: body }) + suffix;
                }
                const detailKey = domain === "pendant" || domain === "effect" ? "exterior.detailPhoto" : "exterior.groupDetail";
                return this.$t(kind === "portrait" ? "exterior.galleryPortrait" : detailKey) + suffix;
            };
            const pushGroup = (slots, kind) => {
                for (const [role, value] of Object.entries(slots || {})) {
                    const urls = [].concat(value || []);
                    urls.forEach((raw, idx) => {
                        const url = resolveExteriorAssetUrl(raw);
                        if (!url || seen.has(url)) return;
                        seen.add(url);
                        list.push({
                            id: `${kind}:${role}:${idx}`,
                            kind,
                            role: this.bodyLabels[role] ? Number(role) : null,
                            label: buildLabel(kind, role, idx, urls.length),
                            url,
                        });
                    });
                }
            };
            pushGroup(this.item.images?.detail, "detail");
            pushGroup(this.item.images?.portrait, "portrait");
            return list;
        },
        marketMedia() {
            const photos = [];
            const seen = new Set();
            const append = (urls, kind, label) => {
                for (const value of urls) {
                    const url = resolveExteriorAssetUrl(value);
                    if (!url || seen.has(url)) continue;
                    seen.add(url);
                    photos.push({ id: kind + ":" + photos.length, kind, label, url });
                }
            };
            append(this.item.images?.wanbaolou || [], "wanbaolou", "万宝楼");
            append(this.featuredImages, "showcase", "精选返图");
            return photos;
        },
        // 全家福细节与近景特写排在前方，随后展示四体型全身封面；武器等多阶段细节与 cover.all 重图时自动去重。
        stageMediaList() {
            const groupUrls = new Set(this.groupPhotos.map((entry) => entry.url));
            const filteredCovers = this.bodyCovers.filter(
                (entry) => entry.role != null || !groupUrls.has(entry.url)
            );
            const marketUrls = new Set(this.marketMedia.map(entry => entry.url));
            return [...this.marketMedia, ...[...this.groupPhotos, ...filteredCovers].filter(entry => !marketUrls.has(entry.url))];
        },
        allMediaUrls() {
            const seen = new Set();
            const urls = [];
            for (const entry of this.stageMediaList) {
                if (!entry.url || seen.has(entry.url)) continue;
                seen.add(entry.url);
                urls.push(entry.url);
            }
            return urls;
        },
        mediaIndexMap() {
            return new Map(this.allMediaUrls.map((url, idx) => [url, idx]));
        },
        defaultMedia() {
            const roleMatch = this.bodyCovers.find((entry) => entry.role === this.preferredRole);
            return this.marketMedia[0] || this.groupPhotos[0] || roleMatch || this.bodyCovers[0] || null;
        },
        activeMedia() {
            return this.stageMediaList.find((entry) => entry.id === this.selectedMediaId) || this.defaultMedia;
        },
        activeMediaIndex() {
            if (!this.activeMedia) return 0;
            return this.mediaIndexMap.get(this.activeMedia.url) ?? 0;
        },
        activeCoverRole() {
            // 图集和试穿都可以切换体型，以最近一次明确的选择为准。
            return this.previewRole || this.activeMedia?.role || this.preferredRole || 2;
        },
        showcaseTarget() {
            return resolveCanonicalShowcaseTarget(this.item, this.graphNodes, this.graphEdges);
        },
        formattedPrices() {
            const prices = (this.item.prices || []).map((price) => formatExteriorPrice(price, this.$t, this.$i18n.locale));
            return [...new Set(prices.filter(Boolean))];
        },
        useRewards() {
            const data = this.item?.use_rewards;
            return data && Array.isArray(data.items) && data.items.length ? data : null;
        },
        useRewardsSummary() {
            const data = this.useRewards;
            if (!data) return null;
            const locale = this.$i18n.locale;
            const fmt = (val) => Number(val).toLocaleString(locale);
            const items = data.items;
            if (data.is_choice) {
                const min = Number(data.min || 0);
                const max = Number(data.max || 0);
                const text =
                    min === max
                        ? this.$t("exterior.useRewardsChoiceSingle", { points: fmt(max) })
                        : this.$t("exterior.useRewardsChoiceRange", { min: fmt(min), max: fmt(max) });
                return {
                    text,
                    sub: this.$t("exterior.useRewardsChoiceCount", { count: items.length }),
                };
            }
            if (items.length === 1) {
                const only = items[0];
                const multiple = Number(only.multiple || 1);
                return {
                    text: this.$t("exterior.useRewardsPoints", { points: fmt(only.rewards) }),
                    sub:
                        multiple > 1
                            ? this.$t("exterior.useRewardsMultiplier", {
                                  base: fmt(only.base_rewards),
                                  multiple,
                              })
                            : "",
                };
            }
            return {
                text: this.$t("exterior.useRewardsTotalPoints", { points: fmt(data.total) }),
                sub: this.$t("exterior.useRewardsPartCount", { count: items.length }),
            };
        },
        useRewardParts() {
            const data = this.useRewards;
            if (!data) return [];
            if (this.item.domain !== "bundle" && data.items.length <= 1) return [];
            const locale = this.$i18n.locale;
            const fmt = (val) => Number(val).toLocaleString(locale);
            return data.items.map((part) => {
                const multiple = Number(part.multiple || 1);
                return {
                    key: part.item_key,
                    name: part.item_name || part.item_key,
                    targetKey: part.target_key && part.target_key !== this.item.key ? part.target_key : null,
                    pointsText: this.$t("exterior.useRewardsBadge", { points: fmt(part.rewards) }),
                    multipleText: multiple > 1 ? this.$t("exterior.useRewardsMultTag", { multiple }) : "",
                };
            });
        },
        useRewardsTotalText() {
            const data = this.useRewards;
            if (!data || data.is_choice || data.total == null) return "";
            return this.$t("exterior.useRewardsPoints", {
                points: Number(data.total).toLocaleString(this.$i18n.locale),
            });
        },
        obtainableText() {
            if (this.item.obtainable === true) return this.$t("exterior.obtainableYes");
            if (this.item.obtainable === false) return this.$t("exterior.obtainableNo");
            return this.$t("exterior.obtainableUnknown");
        },
        distinctAliases() {
            const name = (this.item.name || "").trim();
            const gameName = (this.item.game_name || "").trim();
            return [...new Set((this.item.aliases || []).map((s) => String(s || "").trim()))].filter(
                (s) => s && s !== name && s !== gameName
            );
        },
        description() {
            return parseExteriorDescription(this.item.description);
        },
        variantGroups() {
            const gameName = (this.item.game_name || "").trim();
            const groups = new Map();
            for (const row of this.item.variants || []) {
                const name = (row.name || "").trim() || gameName;
                if (!name) continue;
                if (!groups.has(name)) groups.set(name, new Set());
                groups.get(name).add(row.role_type);
            }
            if (groups.size < 2) return [];
            return Array.from(groups, ([name, roles]) => ({ name, roles: [...roles] }));
        },
        starLabel() {
            if (this.starred === null && this.starBusy) return "exterior.star.loading";
            if (this.starStatusError) return "exterior.star.retry";
            return this.starred ? "exterior.star.remove" : "exterior.star.add";
        },
        // next2 评论接口要求 article id 为整数，exterior_std_item.id 恰好为全局唯一的 64 位整数主键。
        commentTargetId() {
            const numeric = Number(this.item?.id);
            return Number.isSafeInteger(numeric) && numeric > 0 ? String(this.item.id) : "";
        },
        quickParentLinks() {
            const nodeMap = new Map(this.graphNodes.map((n) => [n.key, n]));
            const parentKeys = new Set();
            const ownedParts = new Set();
            const edges = this.graphEdges.length ? this.graphEdges : this.item.relations || [];
            for (const edge of edges) {
                if (edge.to_key === this.item.key && edge.from_key !== this.item.key) {
                    parentKeys.add(edge.from_key);
                }
                if (edge.from_key === this.item.key && edge.kind === "contains") {
                    ownedParts.add(edge.to_key);
                }
            }
            // 成衣与礼盒常通过共享核心散件关联，补充识别所属礼盒，方便玩家一眼看到非直购成衣的出处。
            if (ownedParts.size) {
                for (const edge of edges) {
                    if (ownedParts.has(edge.to_key) && edge.from_key !== this.item.key) {
                        const fromNode = nodeMap.get(edge.from_key);
                        const fromDomain = fromNode?.domain || String(edge.from_key).split("_")[0];
                        if (fromDomain === "bundle") parentKeys.add(edge.from_key);
                    }
                }
            }
            const links = [];
            for (const key of parentKeys) {
                const node = nodeMap.get(key);
                const domain = node?.domain || String(key).split("_")[0];
                if (!["family", "series", "bundle", "outfit"].includes(domain)) continue;
                const meta = DOMAIN_META[domain] || { label: domain, color: "#5b5cf5", bg: "#eef2ff", tier: 9 };
                links.push({
                    key,
                    name: node?.name || node?.game_name || key,
                    domainLabel: localizedExteriorLabel(this.$t, meta.label),
                    tier: meta.tier,
                    badgeStyle: { color: meta.color, backgroundColor: meta.bg },
                });
            }
            return links.sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name, this.$i18n.locale)).slice(0, 6);
        },
    },
    watch: {
        showModel(visible) {
            this.releaseHiddenPreview();
            // 只保留刚看过的同款同体型，切回图集时暂停绘制。自定义插槽仍由调用方管理。
            if (visible || !this.canPreviewModel || this.item.local_preview || this.$slots["preview-3d"]) return;
            this.retainedPreview = { key: this.item.key, role: this.activeCoverRole };
            this.releasePreviewTimer = setTimeout(() => this.releaseHiddenPreview(), 15000);
        },
        "item.key"() {
            this.releaseHiddenPreview();
        },
        activeCoverRole() {
            this.releaseHiddenPreview();
        },
        canPreviewModel: {
            immediate: true,
            handler() {
                if (!this.canPreviewModel) this.releaseHiddenPreview();
                this.scheduleRuntimePrefetch();
            },
        },
    },
    created() {
        this.$store.dispatch("initPreferredRole");
        if (!this.item.local_preview) this.loadStarStatus();
    },
    beforeUnmount() {
        this.releaseHiddenPreview();
        clearTimeout(this.prefetchTimer);
        this.prefetchTimer = null;
    },
    methods: {
        releaseHiddenPreview() {
            clearTimeout(this.releasePreviewTimer);
            this.releasePreviewTimer = null;
            this.retainedPreview = null;
        },
        scheduleRuntimePrefetch(delay = 520) {
            clearTimeout(this.prefetchTimer);
            if (this.item.local_preview || !this.canPreviewModel || !User.isLogin()) return;
            this.prefetchTimer = setTimeout(() => {
                this.prefetchTimer = null;
                // 仅预加载 3D 渲染运行时代码，避免在用户未点击试穿前发出模型路径或鉴权请求。
                preloadExteriorRuntime();
            }, delay);
        },
        selectStageMedia(media) {
            this.selectedMediaId = media.id;
            if (media.role) {
                this.previewRole = media.role;
            }
        },
        onGraphLoaded({ nodes = [], edges = [] } = {}) {
            this.graphNodes = nodes;
            this.graphEdges = edges;
        },
        onModelRoleChange(role) {
            if (role) {
                this.previewRole = role;
            }
        },
        addToWarehouse() {
            this.$refs.warehouseEntry.openAddDialog(this.item);
        },
        enterFittingRoom() {
            if (!this.canPreviewModel) return;
            this.$router.push({
                name: "exterior-studio",
                query: {
                    role: String(this.activeCoverRole || this.preferredRole || 2),
                    wear: this.item.key,
                },
                state: { preserveCatalogRole: true },
            });
        },
        async loadStarStatus() {
            this.starBusy = true;
            this.starStatusError = false;
            try {
                const res = await getExteriorFavoriteCount(this.item.key);
                this.starred = Boolean(res?.starred);
                this.favoriteCount = Number(res?.count) || 0;
            } catch (error) {
                this.starStatusError = true;
                if (User.isLogin()) this.showStarError(error);
            } finally {
                this.starBusy = false;
            }
        },
        async toggleStar() {
            if (this.starBusy) return;
            if (!User.isLogin()) {
                User.toLogin();
                return;
            }
            const nextStarred = !this.starred;
            this.starBusy = true;
            try {
                const res = await (nextStarred ? addExteriorStar(this.item.key, {}) : removeExteriorStar(this.item.key));
                this.starred = nextStarred;
                if (res && typeof res.count === "number") {
                    this.favoriteCount = res.count;
                } else {
                    this.favoriteCount = Math.max(0, this.favoriteCount + (nextStarred ? 1 : -1));
                }
                ElMessage.success(this.$t(nextStarred ? "exterior.star.added" : "exterior.star.removed"));
            } catch (error) {
                this.showStarError(error);
            } finally {
                this.starBusy = false;
            }
        },
        showStarError(error) {
            const data = error.response?.data || error.data;
            ElMessage.error(data?.msg || this.$t("exterior.requestError"));
        },
    },
};
