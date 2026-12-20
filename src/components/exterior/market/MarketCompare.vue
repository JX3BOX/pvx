<!-- 外观行情与万宝楼比价弹窗：对接 CMS 真实聚合数据，展示官方成交趋势、筹码分布、魔盒/万宝楼在售价对比，并兼容 App 亮/暗主题。 -->
<template>
    <el-dialog
        :model-value="true"
        title="外观比价"
        class="m-market-compare-dialog"
        :class="isApp ? ['m-market-app-ui', appThemeClass] : ''"
        :align-center="isApp"
        width="min(960px, calc(100vw - 24px))"
        top="3vh"
        append-to-body
        @opened="onDialogOpened"
        @close="$emit('close')"
    >
        <template #header="{ titleId, titleClass }">
            <div class="compare-heading">
                <span class="compare-heading-icon"><el-icon aria-hidden="true"><TrendCharts /></el-icon></span>
                <div class="compare-heading-copy">
                    <h2 :id="titleId" :class="[titleClass, 'compare-title']">
                        {{ displayTitle }}
                    </h2>
                    <p class="compare-subtitle">
                        外观行情与万宝楼比价
                        <span v-if="updatedLabel" class="compare-updated">· 更新于 {{ updatedLabel }}</span>
                    </p>
                </div>
            </div>
        </template>

        <div v-if="needLogin" class="compare-state">
            <el-empty description="登录后即可查看魔盒与万宝楼实时行情比价">
                <el-button type="primary" round @click="goLogin">去登录</el-button>
            </el-empty>
        </div>

        <div v-else-if="error && !compareData" class="compare-state">
            <el-empty :description="error">
                <el-button type="primary" plain round @click="loadData">重新加载</el-button>
            </el-empty>
        </div>

        <div v-else v-loading="loading" class="compare-body">
            <el-alert
                v-if="compareData && !compareData.summary?.wbl_synced"
                class="compare-sync-alert"
                type="info"
                show-icon
                :closable="false"
                title="万宝楼行情数据正在初始化同步中，当前仅展示魔盒站内数据。"
            />

            <el-tabs v-model="tab" class="compare-tabs">
                <el-tab-pane label="行情走势" name="market" />
                <el-tab-pane label="对比万宝楼" name="wbl" />
            </el-tabs>

            <dl class="stats" :class="{ 'platform-stats': tab !== 'market' }">
                <div v-for="metric in metrics" :key="metric.label">
                    <dt>
                        {{ metric.label }}<span v-if="metric.period" class="metric-period"> · {{ metric.period }}</span>
                    </dt>
                    <dd :class="{ 'price-value': metric.price }">{{ metric.value }}</dd>
                    <dd v-if="metric.change !== undefined && metric.change !== null" class="metric-change" :class="changeTone(metric.change)">
                        <span aria-hidden="true">{{ metric.change > 0 ? "▲" : metric.change < 0 ? "▼" : "" }}</span>
                        {{ changeText(metric.change) }}
                    </dd>
                    <dd v-else-if="metric.sub" class="metric-change">{{ metric.sub }}</dd>
                </div>
            </dl>

            <section class="chart-panel" :aria-label="chartLabel">
                <div class="chart-header">
                    <el-radio-group v-if="tab === 'market'" v-model="chartMode" aria-label="行情图表">
                        <el-radio-button value="trend">
                            <el-icon aria-hidden="true"><TrendCharts /></el-icon>价格趋势
                        </el-radio-button>
                        <el-radio-button value="chips">
                            <el-icon aria-hidden="true"><Histogram /></el-icon>成交筹码分布
                        </el-radio-button>
                    </el-radio-group>
                    <h3 v-else>在售价分布对比（魔盒 / 万宝楼）</h3>

                    <div v-if="showTrend" class="period-select">
                        <span>周期</span>
                        <el-radio-group v-model="period" aria-label="趋势周期">
                            <el-radio-button value="day">日</el-radio-button>
                            <el-radio-button value="week">周</el-radio-button>
                            <el-radio-button value="month">月</el-radio-button>
                        </el-radio-group>
                    </div>
                </div>

                <template v-if="showChips && chips">
                    <dl class="stats chips-stats">
                        <div v-for="metric in chipsMetrics" :key="metric.label">
                            <dt :title="metric.description">{{ metric.label }}</dt>
                            <dd :class="metric.tone">{{ metric.value }}</dd>
                        </div>
                    </dl>
                    <p class="compare-note">
                        万宝楼最低档挂牌 {{ chips.lowestCount }} 笔 / 在售共 {{ compareData?.wbl?.on_sale_count ?? 0 }} 笔
                    </p>
                </template>

                <div
                    v-show="hasChartData"
                    ref="chart"
                    class="compare-chart"
                    :class="{ 'trend-chart': showTrend && hasDualTrendPanel }"
                    role="img"
                    :aria-label="chartLabel"
                />
                <el-empty v-if="!loading && !hasChartData" :description="emptyChartText" :image-size="72" />
                <p v-if="hasChartData && chartNote" class="compare-note chart-note">{{ chartNote }}</p>
            </section>

            <section v-if="tab === 'wbl' && lowestListings.length" class="lowest-panel" aria-label="万宝楼当前最低挂牌参考">
                <div class="lowest-head">
                    <h3>万宝楼当前最低挂牌参考</h3>
                    <span class="compare-note">展示价格最低的前 {{ lowestListings.length }} 笔（含公示期）</span>
                </div>
                <el-table :data="lowestListings" size="small" border class="lowest-table">
                    <el-table-column label="价格" width="110">
                        <template #default="{ row }">
                            <strong class="lowest-price">{{ formatPrice(row.price) }}</strong>
                        </template>
                    </el-table-column>
                    <el-table-column label="状态" width="84" align="center">
                        <template #default="{ row }">
                            <el-tag :type="row.state === 5 ? 'success' : 'warning'" size="small" effect="light">
                                {{ row.state === 5 ? "在售" : "公示" }}
                            </el-tag>
                        </template>
                    </el-table-column>
                    <el-table-column label="物品名" min-width="150" show-overflow-tooltip prop="item_name" />
                    <el-table-column label="区服" min-width="130" show-overflow-tooltip>
                        <template #default="{ row }">
                            {{ [row.zone_name, row.server_name].filter(Boolean).join(" · ") || "—" }}
                        </template>
                    </el-table-column>
                    <el-table-column label="关注" width="76" align="right">
                        <template #default="{ row }">{{ row.followed_num ?? 0 }}</template>
                    </el-table-column>
                    <el-table-column label="剩余时间" width="110" align="right">
                        <template #default="{ row }">{{ formatRemaining(row.remaining_time) }}</template>
                    </el-table-column>
                </el-table>
            </section>
        </div>
    </el-dialog>
</template>

<script>
import { markRaw } from "vue";
import dayjs from "dayjs";
import User from "@jx3box/jx3box-common/js/user";
import { Histogram, TrendCharts } from "@element-plus/icons-vue";
import { init, use } from "echarts/core";
import { BarChart, LineChart } from "echarts/charts";
import {
    AxisPointerComponent,
    GridComponent,
    LegendComponent,
    MarkLineComponent,
    TooltipComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import appThemeOptions from "@/views/exterior/shared/app-theme-options";
import { getExteriorMarketCompare } from "@/service/exterior-market";
import { distributionChart, trendChart } from "./comparison-charts";
import {
    aggregateTrendPeriods,
    computeBucketStep,
    formatRemainingTime,
    mean,
    percentile,
    priceDistribution,
    priceText,
} from "./comparison-utils";

use([
    BarChart,
    LineChart,
    AxisPointerComponent,
    GridComponent,
    LegendComponent,
    MarkLineComponent,
    TooltipComponent,
    CanvasRenderer,
]);

const percentChange = (current, previous) => {
    if (!Number.isFinite(current) || !Number.isFinite(previous) || previous <= 0) return null;
    return ((current - previous) / previous) * 100;
};

export default {
    name: "MarketCompare",
    mixins: [appThemeOptions],
    components: { Histogram, TrendCharts },
    props: { initialItem: { type: Object, required: true } },
    emits: ["close"],
    data() {
        return {
            tab: "market",
            chartMode: "trend",
            period: "day",
            loading: false,
            error: "",
            needLogin: false,
            compareData: null,
            dialogOpened: false,
            chart: null,
            resize: null,
            abortController: null,
            requestSeq: 0,
        };
    },
    computed: {
        exteriorKey() {
            return this.initialItem?.exteriorKey || this.initialItem?.key || "";
        },
        displayTitle() {
            return this.compareData?.exterior?.name || this.initialItem?.name || this.exteriorKey;
        },
        updatedLabel() {
            const raw = this.compareData?.wbl?.updated_at || this.compareData?.box?.updated_at;
            if (!raw) return "";
            const d = dayjs(raw);
            return d.isValid() ? d.format("MM-DD HH:mm") : "";
        },
        showTrend() {
            return this.tab === "market" && this.chartMode === "trend";
        },
        showChips() {
            return this.tab === "market" && this.chartMode === "chips";
        },
        periods() {
            return aggregateTrendPeriods(this.compareData?.trend || [], this.period);
        },
        hasTrendPoints() {
            return this.periods.some((p) => p.average !== null || p.listingCount !== null);
        },
        hasDualTrendPanel() {
            const newListedCnt = this.periods.filter((p) => p.newListed !== null).length;
            const sellCnt = this.periods.filter((p) => p.sellCnt30 !== null).length;
            return newListedCnt >= 2 || sellCnt >= 2;
        },
        metrics() {
            const summary = this.compareData?.summary;
            if (!summary) {
                return this.tab === "market"
                    ? [
                          { label: "官方成交均价", value: "—", price: true },
                          { label: "成交笔数", period: "30 日", value: "—" },
                          { label: "魔盒收藏", value: "—" },
                          { label: "在售挂单", value: "—" },
                      ]
                    : [
                          { label: "魔盒在售价中位数", value: "—", price: true },
                          { label: "万宝楼在售价中位数", value: "—" },
                          { label: "在售样本（魔盒 / 万宝楼）", value: "— / —" },
                      ];
            }
            if (this.tab === "market") {
                const tradeAvg = summary.latest_trade_avg_price ?? summary.trade_avg_price_30;
                const tradeChange =
                    summary.latest_trade_avg_price != null && summary.prev_trade_avg_price != null
                        ? percentChange(summary.latest_trade_avg_price, summary.prev_trade_avg_price)
                        : null;
                const tradeSub =
                    tradeChange === null && summary.trade_avg_price_30 != null
                        ? `30 日均价 ${priceText(summary.trade_avg_price_30)}`
                        : "";
                const heatSub =
                    summary.trade_follow_heat_30 != null ? `关注热度 ${summary.trade_follow_heat_30}` : "";
                const wblSub =
                    summary.wbl_min_price != null
                        ? `万宝楼最低 ${priceText(summary.wbl_min_price)}`
                        : summary.wbl_publicity_count > 0
                          ? `万宝楼公示 ${summary.wbl_publicity_count} 笔`
                          : "";
                return [
                    {
                        label: "官方成交均价",
                        period: summary.latest_trade_avg_price != null ? "最新" : "30 日",
                        value: priceText(tradeAvg),
                        change: tradeChange,
                        sub: tradeSub,
                        price: true,
                    },
                    {
                        label: "成交笔数",
                        period: "30 日",
                        value: summary.trade_sell_cnt_30 != null ? summary.trade_sell_cnt_30 : "—",
                        sub: heatSub,
                    },
                    {
                        label: "魔盒收藏",
                        value: summary.favorite_count ?? 0,
                    },
                    {
                        label: "在售（魔盒 / 万宝楼）",
                        value: `${summary.box_listing_count ?? 0} / ${summary.wbl_listing_count ?? 0}`,
                        sub: wblSub,
                    },
                ];
            }
            const box = this.compareData?.box || {};
            const wbl = this.compareData?.wbl || {};
            return [
                {
                    label: "魔盒在售价中位数",
                    value: priceText(box.median),
                    sub: box.count ? `最低 ${priceText(box.min)}` : "暂无魔盒有效报价",
                    price: true,
                },
                {
                    label: "万宝楼在售价中位数",
                    value: priceText(wbl.median),
                    sub: wbl.count ? `最低 ${priceText(wbl.min)}` : "暂无万宝楼在售",
                },
                {
                    label: "在售样本（魔盒 / 万宝楼）",
                    value: `${box.count ?? 0} / ${wbl.count ?? 0}`,
                    sub: wbl.publicity_count > 0 ? `万宝楼另有公示 ${wbl.publicity_count} 笔` : "",
                },
            ];
        },
        chips() {
            const trend = this.compareData?.trend || [];
            const tradeDays = trend.slice(-60).filter((d) => d.trade_avg_price !== null && d.trade_avg_price > 0);
            if (!tradeDays.length) return null;
            const tradePrices = tradeDays.map((d) => d.trade_avg_price);
            const wblPrices = this.compareData?.wbl?.prices || [];
            const lowest = [...wblPrices].sort((a, b) => a - b).slice(0, 40);
            const step = computeBucketStep([...tradePrices, ...lowest], 10);
            const buckets = priceDistribution(tradePrices, lowest, step);
            if (!buckets.length) return null;
            return {
                days: tradeDays,
                reference: tradeDays.at(-1).trade_avg_price,
                average: mean(tradePrices),
                lower: percentile(tradePrices, 0.05),
                upper: percentile(tradePrices, 0.95),
                concentration: Math.max(...buckets.map((bucket) => bucket.firstShare)),
                lowestCount: lowest.length,
                buckets,
            };
        },
        chipsMetrics() {
            if (!this.chips) return [];
            const { reference, average, lower, upper, concentration } = this.chips;
            return [
                { label: "基准价（最新成交均价）", value: priceText(reference), tone: "price-value" },
                { label: "区间平均成交价", value: priceText(average), tone: "price-value" },
                { label: "90% 成交区间", value: priceText(lower) + " ~ " + priceText(upper) },
                {
                    label: "集中度",
                    value: concentration.toFixed(1) + "%",
                    description: "成交均价最集中的价格档占统计天数的比例",
                    tone: "concentration",
                },
            ];
        },
        platformBuckets() {
            const boxPrices = this.compareData?.box?.prices || [];
            const wblPrices = this.compareData?.wbl?.prices || [];
            if (!boxPrices.length && !wblPrices.length) return [];
            return priceDistribution(boxPrices, wblPrices);
        },
        lowestListings() {
            return (this.compareData?.wbl?.lowest_listings || []).slice(0, 10);
        },
        hasChartData() {
            if (!this.compareData) return false;
            if (this.showTrend) return this.hasTrendPoints;
            if (this.showChips) return Boolean(this.chips?.buckets?.length);
            return this.platformBuckets.length > 0;
        },
        emptyChartText() {
            if (this.showTrend) return "该外观暂未同步到万宝楼官方成交走势数据";
            if (this.showChips) return "暂无足够官方成交记录生成筹码分布";
            return "暂无魔盒黑市或万宝楼在售挂牌数据";
        },
        chartLabel() {
            if (this.showTrend) return "官方成交均价与挂单量走势";
            if (this.showChips) return "成交筹码与万宝楼最低档挂牌价格分布";
            return "魔盒与万宝楼在售价分布对比";
        },
        chartNote() {
            if (this.showTrend && this.periods.length) {
                return (
                    "统计区间 " +
                    this.periods[0].start +
                    " ~ " +
                    this.periods.at(-1).end +
                    " · 成交均价来自万宝楼官方历史成交，异常高价占位单已自动剔除。"
                );
            }
            if (this.showChips && this.chips) {
                const { days } = this.chips;
                const sellCnt = this.compareData?.summary?.trade_sell_cnt_30;
                const sellText = sellCnt != null ? ` · 近 30 日成交 ${sellCnt} 笔` : "";
                return `统计区间 ${days[0].date} ~ ${days.at(-1).date}（${days.length} 个有成交日）${sellText}。成交筹码按每日官方成交均价分档。`;
            }
            return "按相同价格区间比较魔盒黑市与万宝楼在售挂牌的样本占比（已过滤高于中位数 5 倍的防拍占位价）。";
        },
        chartOption() {
            if (!this.hasChartData) return null;
            const appTheme = this.isApp ? this.appTheme : null;
            if (this.showTrend) return trendChart(this.periods, appTheme);
            if (this.showChips) {
                return distributionChart(this.chips.buckets, ["成交筹码", "万宝楼最低档挂牌"], {
                    reference: this.chips.reference,
                    appTheme,
                });
            }
            return distributionChart(this.platformBuckets, ["魔盒挂牌", "万宝楼挂牌"], { appTheme });
        },
    },
    watch: {
        exteriorKey: {
            immediate: true,
            handler() {
                this.loadData();
            },
        },
        chartOption() {
            this.$nextTick(() => this.draw());
        },
    },
    beforeUnmount() {
        this.abortController?.abort();
        this.resize?.disconnect();
        this.chart?.dispose();
    },
    methods: {
        formatPrice: priceText,
        formatRemaining: formatRemainingTime,
        goLogin() {
            User.toLogin();
        },
        changeTone(change) {
            return change > 0 ? "change-up" : change < 0 ? "change-down" : "";
        },
        changeText(change) {
            return (change > 0 ? "+" : "") + change.toFixed(2) + "%";
        },
        async loadData() {
            const key = this.exteriorKey;
            if (!key) return;
            const seq = ++this.requestSeq;
            this.abortController?.abort();
            const controller = (this.abortController = new AbortController());
            this.loading = true;
            this.error = "";
            this.needLogin = false;
            try {
                const data = await getExteriorMarketCompare(key, { days: 180 }, controller.signal);
                if (seq !== this.requestSeq || controller.signal.aborted) return;
                this.compareData = data;
                this.$nextTick(() => this.draw());
            } catch (err) {
                if (seq !== this.requestSeq || controller.signal.aborted) return;
                if (err?.needLogin) {
                    this.needLogin = true;
                } else {
                    this.error = err?.message || "获取比价数据失败，请稍后重试";
                }
            } finally {
                if (seq === this.requestSeq) this.loading = false;
            }
        },
        onDialogOpened() {
            this.dialogOpened = true;
            this.$nextTick(() => this.draw());
        },
        ensureChart() {
            const el = this.$refs.chart;
            if (!el || !this.dialogOpened || !this.hasChartData) return null;
            if (!this.chart) {
                this.chart = markRaw(init(el));
                this.resize = new ResizeObserver(() => this.chart?.resize());
                this.resize.observe(el);
            }
            return this.chart;
        },
        draw() {
            if (!this.chartOption) {
                this.chart?.clear();
                return;
            }
            const instance = this.ensureChart();
            if (!instance) return;
            instance.setOption(this.chartOption, { notMerge: true });
            instance.resize();
        },
    },
};
</script>

<style scoped lang="less">
@import (reference) "~@/assets/css/design-system/_tokens.less";

:global(.m-market-compare-dialog.el-dialog) {
    --el-dialog-border-radius: @pvx-radius-card;
    --el-dialog-padding-primary: @pvx-space-4;
    display: flex;
    flex-direction: column;
    max-height: 94vh;
}
:global(.m-market-compare-dialog .el-dialog__body) {
    min-height: 0;
    overflow: auto;
}
:global(.m-market-compare-dialog .el-dialog__header) {
    padding: 0;
    margin: 0 0 12px;
}
:global(.m-market-compare-dialog .el-dialog__headerbtn) {
    top: @pvx-space-4;
    right: @pvx-space-4;
    width: 32px;
    height: 32px;
    border-radius: @pvx-radius-small;
}
:global(.m-market-compare-dialog .el-dialog__headerbtn:hover) {
    background: var(--ext-muted, @pvx-surface-muted);
}
.compare-heading,
.chart-header,
.period-select,
.lowest-head {
    display: flex;
    align-items: center;
    gap: @pvx-space-2;
}
.compare-heading {
    min-height: 48px;
    padding-inline-end: 44px;
}
.compare-heading-icon {
    display: grid;
    flex: none;
    place-items: center;
    width: 42px;
    height: 42px;
    border-radius: @pvx-radius-small;
    background: var(--ext-tint, @pvx-primary-soft);
    color: var(--ext-accent, @pvx-primary);
    font-size: 20px;
}
.compare-heading-copy {
    flex: 1;
    min-width: 0;
}
.compare-title {
    margin: 0;
    color: var(--ext-ink, @pvx-text-primary);
    font-size: 18px;
    line-height: 1.35;
    font-weight: 700;
    overflow-wrap: anywhere;
}
.compare-subtitle {
    margin: 3px 0 0;
    color: var(--ext-secondary, @pvx-text-secondary);
    font-size: 13px;
    line-height: 1.45;
}
.compare-updated {
    color: var(--ext-secondary, @pvx-text-muted);
}
.compare-state {
    padding: @pvx-space-5 0;
}
.compare-body {
    min-height: 220px;
}
.compare-sync-alert {
    margin-bottom: @pvx-space-3;
}
.compare-tabs :deep(.el-tabs__header) {
    margin: 0 0 @pvx-space-3;
    padding: 6px @pvx-space-1;
    border: 1px solid var(--ext-line, @pvx-border-light);
    border-radius: @pvx-radius-small;
    background: var(--ext-muted, @pvx-surface-muted);
}
.compare-tabs :deep(.el-tabs__nav-wrap::after),
.compare-tabs :deep(.el-tabs__active-bar) {
    display: none;
}
.compare-tabs :deep(.el-tabs__nav) {
    gap: @pvx-space-1;
}
.compare-tabs :deep(.el-tabs__header .el-tabs__nav .el-tabs__item) {
    height: 34px;
    padding-inline: @pvx-space-3;
    border-radius: calc(@pvx-radius-small - 4px);
    color: var(--ext-secondary, @pvx-text-secondary);
    font-weight: 600;
}
.compare-tabs :deep(.el-tabs__nav-wrap .el-tabs__item.is-active) {
    background: var(--ext-surface, @pvx-surface);
    color: var(--ext-accent, @pvx-primary-hover);
    box-shadow: @pvx-shadow-xs;
}
.stats {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 1px;
    overflow: hidden;
    margin: 0 0 @pvx-space-3;
    border: 1px solid var(--ext-line, @pvx-border);
    border-radius: @pvx-radius-small;
    background: var(--ext-line, @pvx-border);
}
.platform-stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
}
.stats > div {
    min-width: 0;
    padding: @pvx-space-2 @pvx-space-3;
    background: var(--ext-muted, @pvx-surface-muted);
}
.stats dt,
.compare-note,
.period-select {
    color: var(--ext-secondary, @pvx-text-secondary);
    font-size: 13px;
}
.metric-period {
    color: var(--ext-secondary, @pvx-text-muted);
}
.stats dd {
    margin: 3px 0 0;
    color: var(--ext-ink, @pvx-text-primary);
    font-size: clamp(17px, 2.1vw, 23px);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
}
.stats .price-value {
    color: #087e99;
}
.stats .concentration {
    color: #a95b06;
}
.stats .metric-change {
    font-size: 12px;
    font-weight: 500;
    color: var(--ext-secondary, @pvx-text-secondary);
}
.stats .change-up {
    color: #c73846;
}
.stats .change-down {
    color: #087956;
}
.chart-panel,
.lowest-panel {
    min-width: 0;
    padding: @pvx-space-2;
    border: 1px solid var(--ext-line, @pvx-border);
    border-radius: @pvx-radius-control;
}
.lowest-panel {
    margin-top: @pvx-space-3;
}
.lowest-head {
    justify-content: space-between;
    flex-wrap: wrap;
    margin-bottom: @pvx-space-2;

    h3 {
        margin: 0;
        color: var(--ext-ink, @pvx-text-primary);
        font-size: 14px;
    }
}
.lowest-price {
    color: #087e99;
    font-variant-numeric: tabular-nums;
}
.chart-header {
    flex-wrap: wrap;
    justify-content: space-between;
    gap: @pvx-space-1;
    padding-bottom: @pvx-space-2;
    border-bottom: 1px solid var(--ext-line, @pvx-border-light);
}
.chart-header h3 {
    margin: 0;
    color: var(--ext-ink, @pvx-text-primary);
    font-size: 15px;
}
.chart-header :deep(.el-radio-button__inner) {
    display: inline-flex;
    align-items: center;
    gap: 5px;
}
.chips-stats {
    margin: @pvx-space-2 0 @pvx-space-1;
}
.chips-stats > div {
    background: var(--ext-surface, @pvx-surface);
}
.compare-chart {
    width: 100%;
    height: clamp(320px, 48vh, 480px);
    margin-top: @pvx-space-2;
}
.compare-chart.trend-chart {
    height: clamp(420px, 57vh, 580px);
}
.compare-note {
    margin: 0;
    line-height: 1.55;
}
.chart-note {
    margin-top: @pvx-space-1;
}
@media (max-width: 680px) {
    .compare-heading,
    .compare-title {
        gap: @pvx-space-1;
    }
    .stats {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .platform-stats > :last-child {
        grid-column: 1 / -1;
    }
    .stats > div {
        padding: @pvx-space-1;
    }
}
</style>

<style lang="less">
.el-dialog.m-market-compare-dialog.m-market-app-ui {
    @unit: var(--ext-unit);
    @text: clamp(12px, calc(@unit * .8125), 14px);
    --el-dialog-padding-primary: @unit;
    --el-dialog-border-radius: calc(@unit * 1.2);
    max-height: 94dvh;

    .el-dialog__body { overscroll-behavior: contain; }
    .el-dialog__header.show-close { padding-right: 0; }
    .el-dialog__headerbtn { top: @unit; right: 8px; width: 44px; height: 44px; }
    .compare-heading { min-height: 44px; gap: 8px; padding-inline-end: 40px; }
    .compare-heading-icon { width: 32px; height: 32px; font-size: 16px; }
    .compare-title {
        display: -webkit-box;
        overflow: hidden;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        font-size: clamp(15px, calc(@unit * 1.06), 18px);
    }
    .compare-tabs .el-tabs__header { margin-bottom: 12px; padding: 4px; }
    .compare-tabs .el-tabs__nav { width: 100%; gap: 2px; }
    .compare-tabs .el-tabs__header .el-tabs__nav .el-tabs__item {
        flex: 1;
        height: 38px;
        padding-inline: 0;
        font-size: @text;
    }
    .chart-panel { padding: 0; border: 0; }
    .chart-header .el-radio-button__inner {
        min-width: 40px;
        min-height: 40px;
        justify-content: center;
        padding-inline: 10px;
        font-size: @text;
    }
    .stats dt, .compare-subtitle, .compare-note, .period-select { font-size: @text; }
    .stats dd:not(.metric-change) { font-size: clamp(15px, calc(@unit * 1.06), 19px); }
    &.m-ext-app-dark {
        .stats .price-value, .lowest-price { color: #67d5ed; }
        .stats .concentration { color: var(--ext-accent); }
        .stats .change-up { color: #ff928b; }
        .stats .change-down { color: #63d8b2; }
    }
}
</style>
