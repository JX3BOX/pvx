<template>
    <PvxSurface class="m-pvx-price__section m-market-fluctuation" padding="medium">
        <div class="m-fluctuation-header">
            <div class="m-fluctuation-heading">
                <h2 class="m-market-section-title">热门价格波动</h2>
                <span v-if="calcDate" class="m-fluctuation-date">截至 {{ calcDate }}</span>
            </div>
            <div class="m-fluctuation-controls">
                <div class="m-fluctuation-pills" role="tablist" aria-label="波动榜单类型">
                    <button
                        v-for="item in typeOptions"
                        :key="item.value"
                        type="button"
                        role="tab"
                        class="u-fluctuation-pill"
                        :class="[`is-type-${item.value}`, { 'is-active': activeType === item.value }]"
                        :aria-selected="activeType === item.value"
                        @click="setType(item.value)"
                    >
                        {{ item.label }}
                    </button>
                </div>
                <div class="m-fluctuation-pills" role="group" aria-label="统计周期">
                    <button
                        v-for="item in windowOptions"
                        :key="item.value"
                        type="button"
                        class="u-fluctuation-pill"
                        :class="{ 'is-active': activeWindow === item.value }"
                        :aria-pressed="activeWindow === item.value"
                        @click="setWindow(item.value)"
                    >
                        {{ item.label }}
                    </button>
                </div>
                <div v-if="server" class="m-fluctuation-pills" role="group" aria-label="统计范围">
                    <button
                        type="button"
                        class="u-fluctuation-pill"
                        :class="{ 'is-active': activeScope === 'all' }"
                        :aria-pressed="activeScope === 'all'"
                        @click="setScope('all')"
                    >
                        全服
                    </button>
                    <button
                        type="button"
                        class="u-fluctuation-pill"
                        :class="{ 'is-active': activeScope === 'server' }"
                        :aria-pressed="activeScope === 'server'"
                        @click="setScope('server')"
                    >
                        {{ server }}
                    </button>
                </div>
            </div>
        </div>

        <div v-if="loading && !items.length" class="m-fluctuation-grid" aria-hidden="true">
            <div v-for="n in 10" :key="n" class="m-fluctuation-card is-skeleton">
                <div class="m-fluctuation-card__head">
                    <span class="u-fluctuation-skel u-fluctuation-skel--icon"></span>
                    <span class="u-fluctuation-skel u-fluctuation-skel--name"></span>
                </div>
                <span class="u-fluctuation-skel u-fluctuation-skel--metric"></span>
                <span class="u-fluctuation-skel u-fluctuation-skel--price"></span>
            </div>
        </div>

        <el-alert v-else-if="error" :title="error" type="error" :closable="false" show-icon>
            <el-button size="small" @click="loadBoard(true)">重新加载</el-button>
        </el-alert>

        <div v-else-if="!items.length" class="m-fluctuation-empty">
            <span>{{ emptyText }}</span>
            <el-button v-if="activeScope === 'server'" type="primary" link @click="setScope('all')">
                切换查看全服榜单
            </el-button>
        </div>

        <div v-else class="m-fluctuation-grid" :class="{ 'is-refreshing': loading }">
            <a
                v-for="item in items"
                :key="`${activeWindow}-${activeType}-${activeScope}-${item.item_id}`"
                class="m-fluctuation-card"
                :href="`/item/view/${item.item_id}`"
                target="_blank"
                rel="noopener noreferrer"
                @click="rememberServer"
            >
                <div class="m-fluctuation-card__head">
                    <span class="u-fluctuation-rank" :class="{ 'is-top': item.rank <= 3 }">{{ item.rank }}</span>
                    <img v-if="item.icon" class="u-fluctuation-icon" :src="iconLink(item.icon)" alt="" loading="lazy" />
                    <span v-else class="u-fluctuation-icon u-market-icon-missing" aria-hidden="true">
                        <el-icon><Goods /></el-icon>
                    </span>
                    <span class="u-fluctuation-name" :title="item.label">{{ item.label }}</span>
                </div>

                <div class="m-fluctuation-card__metric">
                    <span class="u-fluctuation-badge" :class="metricClass(item)">
                        {{ metricText(item) }}
                    </span>
                    <span class="u-fluctuation-metric-label">{{ metricSubLabel(item) }}</span>
                </div>

                <div class="m-fluctuation-card__prices">
                    <div class="m-fluctuation-price-row">
                        <span class="u-fluctuation-price-label">现均价</span>
                        <GamePrice :price="item.cur_avg_price" />
                    </div>
                    <div class="m-fluctuation-price-row is-prev">
                        <span class="u-fluctuation-price-label">上期</span>
                        <GamePrice :price="item.prev_avg_price" />
                    </div>
                </div>
            </a>
        </div>
    </PvxSurface>
</template>

<script>
import { Goods } from "@element-plus/icons-vue";
import { iconLink } from "@jx3box/jx3box-common/js/utils";
import GamePrice from "@jx3box/jx3box-ui/src/wiki/GamePrice.vue";
import PvxSurface from "@/components/design/PvxSurface.vue";
import { getFluctuationLeaderboard } from "@/service/pvg/price.js";
import { FLUCTUATION_TYPES, FLUCTUATION_WINDOWS, formatFluctuationRate } from "@/utils/price-trend";

const CACHE_TTL = 300000;

export default {
    name: "FluctuationBoard",
    components: { GamePrice, Goods, PvxSurface },
    props: {
        server: { type: String, default: "" },
        client: { type: String, default: "std" },
    },
    data() {
        return {
            typeOptions: FLUCTUATION_TYPES,
            windowOptions: FLUCTUATION_WINDOWS,
            activeType: "rise",
            activeWindow: "7d",
            activeScope: "all",
            items: [],
            calcDate: "",
            loading: false,
            error: "",
            requestVersion: 0,
        };
    },
    computed: {
        targetServer() {
            return this.activeScope === "server" ? this.server : "";
        },
        emptyText() {
            if (this.activeScope === "server" && this.server) {
                return `${this.server} 暂无符合入榜条件的波动数据`;
            }
            return "当前周期暂无波动榜单数据";
        },
    },
    watch: {
        server(value) {
            if (!value && this.activeScope === "server") {
                this.activeScope = "all";
            }
            if (this.activeScope === "server") {
                this.loadBoard();
            }
        },
        client() {
            this.boardCache?.clear();
            this.loadBoard();
        },
    },
    created() {
        this.boardCache = new Map();
        this.abortController = null;
    },
    mounted() {
        this.loadBoard();
    },
    beforeUnmount() {
        ++this.requestVersion;
        this.abortController?.abort();
        this.boardCache?.clear();
    },
    methods: {
        iconLink,
        setType(value) {
            if (this.activeType === value) return;
            this.activeType = value;
            this.loadBoard();
        },
        setWindow(value) {
            if (this.activeWindow === value) return;
            this.activeWindow = value;
            this.loadBoard();
        },
        setScope(value) {
            if (this.activeScope === value) return;
            this.activeScope = value;
            this.loadBoard();
        },
        metricText(item) {
            if (this.activeType === "volatile") {
                return formatFluctuationRate(item?.amplitude, { signed: false });
            }
            return formatFluctuationRate(item?.change_rate, { signed: true });
        },
        metricSubLabel(item) {
            if (this.activeType === "volatile") {
                return `振幅 · 涨跌 ${formatFluctuationRate(item?.change_rate, { signed: true })}`;
            }
            return `振幅 ${formatFluctuationRate(item?.amplitude, { signed: false })}`;
        },
        metricClass(item) {
            if (this.activeType === "volatile") return "is-volatile";
            const rate = Number(item?.change_rate ?? 0);
            if (rate > 0) return "is-rise";
            if (rate < 0) return "is-fall";
            return "is-flat";
        },
        rememberServer() {
            if (this.server) {
                try {
                    sessionStorage.setItem("server_name", this.server);
                } catch (error) {
                    console.warn("[FluctuationBoard] failed to persist server_name", error);
                }
            }
        },
        async loadBoard(force = false) {
            const version = ++this.requestVersion;
            this.abortController?.abort();
            const controller = new AbortController();
            this.abortController = controller;
            const cacheKey = `${this.client}:${this.activeScope}:${this.targetServer}:${this.activeWindow}:${this.activeType}`;
            const cached = !force ? this.boardCache?.get(cacheKey) : null;

            this.error = "";
            if (cached && Date.now() - cached.time < CACHE_TTL) {
                this.items = cached.items;
                this.calcDate = cached.calcDate;
                this.loading = false;
                return;
            }

            this.loading = true;
            try {
                const result = await getFluctuationLeaderboard({
                    window: this.activeWindow,
                    type: this.activeType,
                    server: this.targetServer,
                    client: this.client,
                    signal: controller.signal,
                });
                if (version !== this.requestVersion) return;
                this.items = result?.items ?? [];
                this.calcDate = result?.calcDate ?? "";
                this.boardCache?.delete(cacheKey);
                this.boardCache?.set(cacheKey, {
                    items: this.items,
                    calcDate: this.calcDate,
                    time: Date.now(),
                });
                if ((this.boardCache?.size ?? 0) > 20) {
                    this.boardCache.delete(this.boardCache.keys().next().value);
                }
            } catch (error) {
                if (version !== this.requestVersion || controller.signal.aborted) return;
                console.error("[FluctuationBoard] failed to load leaderboard", error);
                this.error = "热门波动榜单加载失败，请重试";
            } finally {
                if (version === this.requestVersion) {
                    this.loading = false;
                }
            }
        },
    },
};
</script>
