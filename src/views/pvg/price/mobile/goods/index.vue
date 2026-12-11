<template>
    <div class="m-price-goods m-mobile-price-goods">
        <div class="m-search-box">
            <img class="m-search-icon" svg-inline src="@/assets/img/pvg/price/material-symbols_search.svg" />
            <input
                class="m-search-field"
                v-model="keywords"
                type="text"
                :placeholder="$t('pages.pvg.price.ui.searchPlaceholder')"
            />
            <button
                v-if="keywords"
                type="button"
                class="m-search-clear"
                aria-label="清空搜索"
                @click="keywords = ''"
            >
                ×
            </button>
        </div>

        <!-- 热门价格波动榜单暂注释，待后端过滤过期/低价物品后再启用
        <section class="m-mobile-fluctuation">
            ...
        </section>
        -->

        <!-- 分类前缀筛选 -->
        <section class="m-mobile-tradable-section">
            <div class="m-mobile-section-head">
                <div class="m-mobile-section-title">
                    <h3>全部可交易物品</h3>
                    <span v-if="total" class="u-count">{{ totalText }}</span>
                </div>
            </div>

            <div class="m-mobile-category-scroll" role="group" aria-label="按物品ID前缀筛选">
                <button
                    v-for="tab in tabTypeOptions"
                    :key="tab.value ?? 'all'"
                    type="button"
                    class="u-category-chip"
                    :class="{ 'is-active': selectedTabType === tab.value }"
                    @click="selectTabType(tab.value)"
                >
                    <span>{{ tab.label }}</span>
                    <code v-if="tab.prefix">{{ tab.prefix }}</code>
                </button>
            </div>

            <div v-if="listError" class="m-mobile-list-state is-error">
                <span>{{ listError }}</span>
                <button type="button" class="u-inline-btn" @click="loadGoods(true)">重新加载</button>
            </div>
            <div v-else-if="loading && !items.length" class="m-mobile-list-state">物品列表加载中…</div>
            <template v-else-if="items.length">
                <systemGoodList
                    :items="items"
                    :server="server"
                    :servers="comparisonServers"
                    :price-map="priceMap"
                    :price-loading="priceLoading"
                />
                <div class="m-mobile-list-footer">
                    <button
                        v-if="hasMore"
                        type="button"
                        class="u-load-more-btn"
                        :disabled="loading"
                        @click="loadMore"
                    >
                        {{ loading ? "加载中…" : "加载更多" }}
                    </button>
                    <span v-else class="u-no-more">已加载全部</span>
                </div>
            </template>
            <div v-else class="m-mobile-list-state">
                {{ keywords.trim() ? "未找到符合条件的可交易物品" : "暂无可交易物品数据" }}
            </div>
        </section>
    </div>
</template>

<script>
import { markRaw } from "vue";
import { iconLink } from "@jx3box/jx3box-common/js/utils";
import serverCn from "@jx3box/jx3box-data/data/server/server_cn.json";
import serverOrigin from "@jx3box/jx3box-data/data/server/server_origin.json";
// import GamePrice from "@jx3box/jx3box-ui/src/wiki/GamePrice.vue";
import {
    getDailyPriceTrend,
    getFluctuationLeaderboard,
    getServerPriceData,
    getTradableGoodsPage,
    searchTradableGoodsBatch,
} from "@/service/pvg/price.js";
import {
    createPriceTrendLoader,
    FLUCTUATION_TYPES,
    FLUCTUATION_WINDOWS,
    formatFluctuationRate,
    TRADABLE_ITEM_TAB_TYPES,
} from "@/utils/price-trend";
import systemGoodList from "./systemGoodList.vue";

export default {
    name: "MobilePriceGoods",
    components: { systemGoodList },
    props: {
        server: { type: String, default: "" },
    },
    data() {
        return {
            trendLoader: markRaw(createPriceTrendLoader(getDailyPriceTrend)),
            keywords: "",
            tabTypeOptions: TRADABLE_ITEM_TAB_TYPES,
            selectedTabType: null,
            items: [],
            page: 1,
            pageSize: 20,
            total: 0,
            loading: false,
            listError: "",
            priceMap: {},
            priceLoading: false,
            listVersion: 0,
            priceVersion: 0,

            fluctuationTypes: FLUCTUATION_TYPES,
            fluctuationWindows: FLUCTUATION_WINDOWS,
            fluctuationType: "rise",
            fluctuationWindow: "7d",
            fluctuationScope: "all",
            fluctuationItems: [],
            fluctuationCalcDate: "",
            fluctuationLoading: false,
            fluctuationError: "",
            fluctuationVersion: 0,
        };
    },
    provide() {
        return { priceTrendLoader: this.trendLoader };
    },
    computed: {
        client() {
            return this.$store.state.client;
        },
        comparisonServers() {
            const list = this.client === "std" ? serverCn : serverOrigin;
            if (!this.server) return list;
            return [...new Set([this.server, ...list])];
        },
        hasMore() {
            if (this.keywords.trim()) {
                return this.page * this.pageSize < this.total;
            }
            return this.items.length < this.total;
        },
        totalText() {
            if (this.keywords.trim()) {
                return `已筛出 ${this.items.length} 件`;
            }
            return `共 ${this.total} 件`;
        },
    },
    watch: {
        keywords() {
            clearTimeout(this.searchTimer);
            this.searchTimer = setTimeout(() => {
                this.loadGoods(true);
            }, 350);
        },
        server(value) {
            if (value) {
                this.loadPricesForItems(this.items, true);
            }
            // 波动榜单暂注释，暂不触发刷新
            // if (!value && this.fluctuationScope === "server") {
            //     this.fluctuationScope = "all";
            // }
            // if (this.fluctuationScope === "server") {
            //     this.loadFluctuation();
            // }
        },
        client() {
            this.trendLoader.clear();
            this.membershipCache?.clear();
            this.fluctuationCache?.clear();
            // this.loadFluctuation(true);
            this.loadGoods(true);
        },
    },
    created() {
        this.membershipCache = new Map();
        this.fluctuationCache = new Map();
        this.searchTimer = null;
        this.listAbort = null;
        this.priceAbort = null;
        this.fluctuationAbort = null;
    },
    mounted() {
        // 波动榜单暂注释，待后端过滤过期物品后再恢复
        // this.loadFluctuation();
        this.loadGoods(true);
    },
    beforeUnmount() {
        clearTimeout(this.searchTimer);
        ++this.listVersion;
        ++this.priceVersion;
        ++this.fluctuationVersion;
        this.listAbort?.abort();
        this.priceAbort?.abort();
        this.fluctuationAbort?.abort();
        this.membershipCache?.clear();
        this.fluctuationCache?.clear();
        this.trendLoader.clear();
    },
    methods: {
        iconLink,
        rememberServer() {
            if (this.server) {
                try {
                    sessionStorage.setItem("server_name", this.server);
                } catch (error) {
                    console.warn("[MobilePriceGoods] failed to persist server_name", error);
                }
            }
        },
        setFluctuationType(value) {
            if (this.fluctuationType === value) return;
            this.fluctuationType = value;
            this.loadFluctuation();
        },
        setFluctuationWindow(value) {
            if (this.fluctuationWindow === value) return;
            this.fluctuationWindow = value;
            this.loadFluctuation();
        },
        setFluctuationScope(value) {
            if (this.fluctuationScope === value) return;
            this.fluctuationScope = value;
            this.loadFluctuation();
        },
        fluctuationMetricText(item) {
            if (this.fluctuationType === "volatile") {
                return `振幅 ${formatFluctuationRate(item?.amplitude, { signed: false })}`;
            }
            return formatFluctuationRate(item?.change_rate, { signed: true });
        },
        fluctuationMetricClass(item) {
            if (this.fluctuationType === "volatile") return "is-volatile";
            const rate = Number(item?.change_rate ?? 0);
            if (rate > 0) return "is-rise";
            if (rate < 0) return "is-fall";
            return "is-flat";
        },
        async loadFluctuation(force = false) {
            const version = ++this.fluctuationVersion;
            this.fluctuationAbort?.abort();
            const controller = new AbortController();
            this.fluctuationAbort = controller;
            const targetServer = this.fluctuationScope === "server" ? this.server : "";
            const cacheKey = `${this.client}:${this.fluctuationScope}:${targetServer}:${this.fluctuationWindow}:${this.fluctuationType}`;
            const cached = !force ? this.fluctuationCache?.get(cacheKey) : null;

            this.fluctuationError = "";
            if (cached && Date.now() - cached.time < 300000) {
                this.fluctuationItems = cached.items;
                this.fluctuationCalcDate = cached.calcDate;
                this.fluctuationLoading = false;
                return;
            }

            this.fluctuationLoading = true;
            try {
                const result = await getFluctuationLeaderboard({
                    window: this.fluctuationWindow,
                    type: this.fluctuationType,
                    server: targetServer,
                    client: this.client,
                    signal: controller.signal,
                });
                if (version !== this.fluctuationVersion) return;
                this.fluctuationItems = result?.items ?? [];
                this.fluctuationCalcDate = result?.calcDate ?? "";
                this.fluctuationCache?.delete(cacheKey);
                this.fluctuationCache?.set(cacheKey, {
                    items: this.fluctuationItems,
                    calcDate: this.fluctuationCalcDate,
                    time: Date.now(),
                });
            } catch (error) {
                if (version !== this.fluctuationVersion || controller.signal.aborted) return;
                console.error("[MobilePriceGoods] failed to load fluctuation board", error);
                this.fluctuationError = "波动榜单加载失败";
            } finally {
                if (version === this.fluctuationVersion) {
                    this.fluctuationLoading = false;
                }
            }
        },
        selectTabType(value) {
            if (this.selectedTabType === value) return;
            this.selectedTabType = value;
            this.loadGoods(true);
        },
        loadMore() {
            if (this.loading || !this.hasMore) return;
            this.page += 1;
            this.loadGoods(false);
        },
        async loadGoods(reset = false) {
            const version = ++this.listVersion;
            this.listAbort?.abort();
            const controller = new AbortController();
            this.listAbort = controller;

            if (reset) {
                this.page = 1;
                this.total = 0;
                this.items = [];
                this.priceMap = {};
            }

            this.listError = "";
            this.loading = true;
            const keyword = this.keywords.trim();

            try {
                let batchItems = [];
                if (keyword) {
                    const result = await searchTradableGoodsBatch({
                        keyword,
                        dwTabType: this.selectedTabType,
                        client: this.client,
                        index: this.page,
                        signal: controller.signal,
                        membershipCache: this.membershipCache,
                    });
                    if (version !== this.listVersion) return;
                    batchItems = result?.items ?? [];
                    this.total = Number(result?.total ?? 0);
                } else {
                    const result = await getTradableGoodsPage({
                        index: this.page,
                        pageSize: this.pageSize,
                        dwTabType: this.selectedTabType,
                        client: this.client,
                        signal: controller.signal,
                    });
                    if (version !== this.listVersion) return;
                    batchItems = result?.items ?? [];
                    this.total = Number(result?.page?.total ?? 0);
                }

                if (reset) {
                    this.items = batchItems;
                } else {
                    const existing = new Set(this.items.map((item) => item.item_id));
                    const next = batchItems.filter((item) => !existing.has(item.item_id));
                    this.items = [...this.items, ...next];
                }
                this.loadPricesForItems(batchItems, reset);
            } catch (error) {
                if (version !== this.listVersion || controller.signal.aborted) return;
                console.error("[MobilePriceGoods] failed to load tradable goods", error);
                if (!reset && this.page > 1) {
                    this.page -= 1;
                }
                this.listError = "物品列表加载失败";
            } finally {
                if (version === this.listVersion) {
                    this.loading = false;
                }
            }
        },
        async loadPricesForItems(targetItems, resetMap = false) {
            const ids = [...new Set((targetItems ?? []).map((item) => item?.item_id).filter(Boolean))];
            if (!ids.length || !this.server) return;

            const version = ++this.priceVersion;
            if (resetMap) {
                this.priceAbort?.abort();
                this.priceMap = {};
            }
            const controller = new AbortController();
            this.priceAbort = controller;
            this.priceLoading = true;

            try {
                const res = await getServerPriceData(
                    {
                        item_ids: ids,
                        server: this.server,
                        aggregate_type: "hourly",
                    },
                    { signal: controller.signal }
                );
                if (version !== this.priceVersion) return;
                const nextMap = resetMap ? {} : { ...this.priceMap };
                ids.forEach((id) => {
                    if (nextMap[id] === undefined) nextMap[id] = null;
                });
                (Array.isArray(res?.data) ? res.data : []).forEach((entry) => {
                    const numeric = Number(entry?.price);
                    if (entry?.item_id && Number.isFinite(numeric) && numeric >= 0) {
                        nextMap[entry.item_id] = numeric;
                    }
                });
                this.priceMap = nextMap;
            } catch (error) {
                if (version !== this.priceVersion || controller.signal.aborted) return;
                console.warn("[MobilePriceGoods] failed to load server prices", error);
            } finally {
                if (version === this.priceVersion) {
                    this.priceLoading = false;
                }
            }
        },
    },
};
</script>

<style lang="less">
@brand2: #24292e;
@brand2-dark: #fedaa3;
@brand3: #fedaa3;
@brand3-dark: #24292e;
@brand4: #fff;
@brand4-dark: #282828;

.m-mobile-price-goods {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 0 12px;
    box-sizing: border-box;

    .m-search-box {
        position: relative;
        .m-search-icon {
            position: absolute;
            top: 50%;
            transform: translateY(-50%);
            left: 12px;
            width: 20px;
            fill: #1c1c1c;
        }
        .m-search-field {
            padding: 10px 36px 10px 42px;
            width: 100%;
            display: block;
            box-sizing: border-box;
            .fz(14px, 20px);
            border-radius: 10px;
            background-color: @brand4;
            border: 1px solid rgba(40, 40, 40, 0.08);
            color: #1c1c1c;
        }
        .m-search-clear {
            position: absolute;
            right: 8px;
            top: 50%;
            transform: translateY(-50%);
            width: 24px;
            height: 24px;
            border: 0;
            border-radius: 50%;
            background: rgba(28, 28, 28, 0.08);
            color: #1c1c1c;
            font-size: 15px;
            line-height: 1;
            cursor: pointer;
        }
    }

    .m-mobile-section-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 10px;
    }

    .m-mobile-section-title {
        display: flex;
        align-items: baseline;
        gap: 6px;

        h3 {
            margin: 0;
            font-size: 15px;
            font-weight: 700;
            color: #1c1c1c;
        }

        .u-date,
        .u-count {
            font-size: 11px;
            color: rgba(28, 28, 28, 0.45);
        }
    }

    .m-mobile-fluctuation-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 10px;
    }

    .m-mobile-pills {
        display: inline-flex;
        align-items: center;
        padding: 2px;
        border-radius: 999px;
        background: rgba(28, 28, 28, 0.06);
        gap: 2px;

        .u-pill {
            border: 0;
            background: transparent;
            color: rgba(28, 28, 28, 0.65);
            font-size: 12px;
            font-weight: 600;
            padding: 4px 10px;
            border-radius: 999px;
            cursor: pointer;

            &.is-active {
                background: @brand4;
                color: #1c1c1c;
                box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
            }

            &.is-type-rise.is-active {
                color: #dc2626;
            }
            &.is-type-fall.is-active {
                color: #059669;
            }
            &.is-type-volatile.is-active {
                color: #4f46e5;
            }
        }

        &--mini .u-pill {
            padding: 3px 8px;
            font-size: 11px;
        }
    }

    .m-mobile-fluctuation-scroll {
        display: flex;
        gap: 10px;
        overflow-x: auto;
        padding-bottom: 4px;
        -webkit-overflow-scrolling: touch;

        &::-webkit-scrollbar {
            display: none;
        }
    }

    .m-mobile-fluctuation-card {
        flex: none;
        width: 168px;
        padding: 10px;
        border-radius: 12px;
        background: @brand4;
        border: 1px solid rgba(36, 41, 46, 0.08);
        color: inherit;
        text-decoration: none;
        display: flex;
        flex-direction: column;
        gap: 6px;
        box-sizing: border-box;
    }

    .m-mobile-fluctuation-card__head {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;

        .u-rank {
            width: 18px;
            height: 18px;
            flex: none;
            border-radius: 5px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            background: rgba(28, 28, 28, 0.08);
            color: rgba(28, 28, 28, 0.65);
            font-size: 11px;
            font-weight: 700;

            &.is-top {
                background: rgba(245, 158, 11, 0.18);
                color: #b45309;
            }
        }

        .u-icon {
            width: 24px;
            height: 24px;
            flex: none;
            border-radius: 5px;
        }

        .u-name {
            flex: 1;
            min-width: 0;
            font-size: 12px;
            font-weight: 700;
            color: #1c1c1c;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
    }

    .m-mobile-fluctuation-card__metric {
        .u-badge {
            display: inline-block;
            padding: 2px 7px;
            border-radius: 6px;
            font-size: 13px;
            font-weight: 800;

            &.is-rise {
                background: rgba(220, 38, 38, 0.1);
                color: #dc2626;
            }
            &.is-fall {
                background: rgba(5, 150, 105, 0.1);
                color: #059669;
            }
            &.is-volatile {
                background: rgba(79, 70, 229, 0.1);
                color: #4f46e5;
            }
            &.is-flat {
                background: rgba(100, 116, 139, 0.1);
                color: #64748b;
            }
        }
    }

    .m-mobile-fluctuation-card__price {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 4px;
        font-size: 11px;
        color: #1c1c1c;

        .u-label {
            color: rgba(28, 28, 28, 0.45);
        }

        &.is-prev {
            color: rgba(28, 28, 28, 0.5);
        }
    }

    .m-mobile-category-scroll {
        display: flex;
        gap: 8px;
        overflow-x: auto;
        padding-bottom: 4px;
        margin-bottom: 10px;
        -webkit-overflow-scrolling: touch;

        &::-webkit-scrollbar {
            display: none;
        }
    }

    .u-category-chip {
        flex: none;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 6px 12px;
        border-radius: 999px;
        border: 1px solid rgba(36, 41, 46, 0.08);
        background: @brand4;
        color: rgba(28, 28, 28, 0.72);
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;

        code {
            font-size: 10px;
            opacity: 0.7;
        }

        &.is-active {
            background: @brand2;
            border-color: @brand2;
            color: @brand3;

            code {
                opacity: 0.9;
            }
        }
    }

    .m-mobile-fluctuation-status,
    .m-mobile-list-state {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 18px 12px;
        border-radius: 12px;
        background: @brand4;
        color: rgba(28, 28, 28, 0.5);
        font-size: 13px;

        &.is-error {
            color: #dc2626;
        }
    }

    .u-inline-btn {
        border: 0;
        border-radius: 999px;
        padding: 4px 10px;
        background: @brand2;
        color: @brand3;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
    }

    .m-mobile-list-footer {
        display: flex;
        justify-content: center;
        padding: 14px 0 6px;
    }

    .u-load-more-btn {
        border: 1px solid rgba(36, 41, 46, 0.12);
        border-radius: 999px;
        padding: 8px 24px;
        background: @brand4;
        color: #1c1c1c;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;

        &:disabled {
            opacity: 0.6;
        }
    }

    .u-no-more {
        font-size: 12px;
        color: rgba(28, 28, 28, 0.45);
    }
}

@media (prefers-color-scheme: dark) {
    .m-mobile-price-goods {
        .m-search-box {
            .m-search-icon {
                fill: #ffffff;
            }
            .m-search-field {
                background-color: @brand4-dark;
                border-color: rgba(255, 255, 255, 0.08);
                color: #ffffff;
            }
            .m-search-clear {
                background: rgba(255, 255, 255, 0.12);
                color: #ffffff;
            }
        }

        .m-mobile-section-title {
            h3 {
                color: #f3f4f6;
            }
            .u-date,
            .u-count {
                color: rgba(255, 255, 255, 0.48);
            }
        }

        .m-mobile-pills {
            background: rgba(255, 255, 255, 0.08);

            .u-pill {
                color: rgba(255, 255, 255, 0.65);

                &.is-active {
                    background: @brand4-dark;
                    color: #ffffff;
                }
            }
        }

        .m-mobile-fluctuation-card,
        .m-mobile-fluctuation-status,
        .m-mobile-list-state,
        .u-load-more-btn {
            background: @brand4-dark;
            border-color: rgba(255, 255, 255, 0.08);
            color: #f3f4f6;
        }

        .m-mobile-fluctuation-card__head {
            .u-rank {
                background: rgba(255, 255, 255, 0.1);
                color: rgba(255, 255, 255, 0.7);
            }
            .u-name {
                color: #f3f4f6;
            }
        }

        .m-mobile-fluctuation-card__price {
            color: #f3f4f6;

            .u-label,
            &.is-prev {
                color: rgba(255, 255, 255, 0.5);
            }
        }

        .u-category-chip {
            background: @brand4-dark;
            border-color: rgba(255, 255, 255, 0.08);
            color: rgba(255, 255, 255, 0.72);

            &.is-active {
                background: @brand2-dark;
                border-color: @brand2-dark;
                color: @brand3-dark;
            }
        }

        .u-inline-btn {
            background: @brand2-dark;
            color: @brand3-dark;
        }

        .u-no-more {
            color: rgba(255, 255, 255, 0.45);
        }
    }
}
</style>
