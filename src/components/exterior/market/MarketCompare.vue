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
        @opened="initChart"
        @close="$emit('close')"
    >
        <template #header="{ titleId, titleClass }">
            <div class="compare-heading">
                <span class="compare-heading-icon"><el-icon aria-hidden="true"><TrendCharts /></el-icon></span>
                <div class="compare-heading-copy">
                    <h2 :id="titleId" :class="[titleClass, 'compare-title']">
                        {{ initialItem.name || initialItem.exteriorKey }}
                    </h2>
                    <p class="compare-subtitle">外观比价</p>
                </div>
                <el-tag class="compare-demo" type="warning" effect="light" round>模拟数据</el-tag>
            </div>
        </template>

        <el-tabs v-model="tab" class="compare-tabs">
            <el-tab-pane label="魔盒行情" name="box" />
            <el-tab-pane label="对比万宝楼" name="wbl" />
            <el-tab-pane label="对比贴吧" name="tieba" />
        </el-tabs>

        <dl class="stats" :class="{ 'platform-stats': tab !== 'box' }">
            <div v-for="metric in metrics" :key="metric.label">
                <dt>
                    {{ metric.label }}<span v-if="metric.period" class="metric-period"> · {{ metric.period }}</span>
                </dt>
                <dd :class="{ 'price-value': metric.price }">{{ metric.value }}</dd>
                <dd v-if="metric.change !== undefined" class="metric-change" :class="changeTone(metric.change)">
                    <span aria-hidden="true">{{ metric.change > 0 ? "▲" : metric.change < 0 ? "▼" : "" }}</span>
                    {{ changeText(metric.change) }}
                </dd>
            </div>
        </dl>

        <section class="chart-panel" :aria-label="chartLabel">
            <div class="chart-header">
                <el-radio-group v-if="tab === 'box'" v-model="chartMode" aria-label="行情图表">
                    <el-radio-button value="trend">
                        <el-icon aria-hidden="true"><TrendCharts /></el-icon>价格趋势
                    </el-radio-button>
                    <el-radio-button value="chips">
                        <el-icon aria-hidden="true"><Histogram /></el-icon>成交筹码分布
                    </el-radio-button>
                </el-radio-group>
                <h3 v-else>在售价分布</h3>

                <div v-if="showTrend" class="period-select">
                    <span>周期</span>
                    <el-radio-group v-model="period" aria-label="趋势周期">
                        <el-radio-button value="day">日</el-radio-button>
                        <el-radio-button value="week">周</el-radio-button>
                        <el-radio-button value="month">月</el-radio-button>
                    </el-radio-group>
                </div>
            </div>

            <template v-if="showChips">
                <dl class="stats chips-stats">
                    <div v-for="metric in chipsMetrics" :key="metric.label">
                        <dt :title="metric.description">{{ metric.label }}</dt>
                        <dd :class="metric.tone">{{ metric.value }}</dd>
                    </div>
                </dl>
                <p class="compare-note">最低档挂牌 {{ chips.lowestCount }} 件 / 在售 {{ sample.box.length }} 件</p>
            </template>

            <div ref="chart" class="compare-chart" :class="{ 'trend-chart': showTrend }" role="img" :aria-label="chartLabel"></div>
            <p class="compare-note chart-note">{{ chartNote }}</p>
        </section>
    </el-dialog>
</template>

<script>
import { markRaw } from "vue";
import { Histogram, TrendCharts } from "@element-plus/icons-vue";
import { init, use } from "echarts/core";
import { BarChart, LineChart } from "echarts/charts";
import { AxisPointerComponent, GridComponent, LegendComponent, MarkLineComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import appThemeOptions from "@/views/exterior/shared/app-theme-options";
import { distributionChart, trendChart } from "./comparison-charts";
import { makeComparisonSample, mean, percentile, priceDistribution, priceText, trendPeriods } from "./comparison-sample";

use([BarChart, LineChart, AxisPointerComponent, GridComponent, LegendComponent, MarkLineComponent, TooltipComponent, CanvasRenderer]);

const platforms = { wbl: "万宝楼", tieba: "贴吧" };
const tradeCount = days => days.reduce((total, day) => total + day.trades.length, 0);
const percentChange = (current, previous) => (current / previous - 1) * 100;

export default {
    name: "MarketCompare",
    mixins: [appThemeOptions],
    components: { Histogram, TrendCharts },
    props: { initialItem: { type: Object, required: true } },
    emits: ["close"],
    data() {
        return { tab: "box", chartMode: "trend", period: "day", chart: null, resize: null };
    },
    computed: {
        sample() {
            return makeComparisonSample(this.initialItem.exteriorKey);
        },
        showTrend() {
            return this.tab === "box" && this.chartMode === "trend";
        },
        showChips() {
            return this.tab === "box" && this.chartMode === "chips";
        },
        periods() {
            return trendPeriods(this.sample.trend, this.period);
        },
        recentTradeCount() {
            return tradeCount(this.sample.trend.slice(-30));
        },
        metrics() {
            const { box, trend } = this.sample;
            if (this.tab === "box") {
                const latest = trend.at(-1);
                const previous = trend.at(-2);
                return [
                    { label: "成交均价", value: priceText(latest.average), change: percentChange(latest.average, previous.average), price: true },
                    { label: "成交笔数", period: "30 日", value: this.recentTradeCount, change: percentChange(this.recentTradeCount, tradeCount(trend.slice(-60, -30))) },
                    { label: "收藏数", value: latest.favoriteCount, change: percentChange(latest.favoriteCount, previous.favoriteCount) },
                    { label: "在售挂单", value: box.length, change: percentChange(box.length, previous.listings) },
                ];
            }
            const other = this.sample[this.tab];
            return [
                { label: "魔盒在售价中位数", value: priceText(percentile(box, 0.5)), price: true },
                { label: platforms[this.tab] + "在售价中位数", value: priceText(percentile(other, 0.5)) },
                { label: "挂牌样本数（魔盒 / " + platforms[this.tab] + "）", value: box.length + " / " + other.length },
            ];
        },
        chips() {
            const days = this.sample.trend.slice(-60);
            const trades = days.flatMap(day => day.trades);
            const lowest = [...this.sample.box].sort((a, b) => a - b).slice(0, 40);
            const buckets = priceDistribution(days.map(day => day.average), lowest, Math.max(1, Math.round(this.sample.step / 4)));
            return {
                days,
                reference: days.at(-1).average,
                average: mean(trades),
                lower: percentile(trades, 0.05),
                upper: percentile(trades, 0.95),
                concentration: Math.max(...buckets.map(bucket => bucket.firstShare)),
                lowestCount: lowest.length,
                buckets,
            };
        },
        chipsMetrics() {
            const { reference, average, lower, upper, concentration } = this.chips;
            return [
                { label: "基准价（最新成交均价）", value: priceText(reference), tone: "price-value" },
                { label: "区间平均成交价", value: priceText(average), tone: "price-value" },
                { label: "90% 成交区间", value: priceText(lower) + " ~ " + priceText(upper) },
                { label: "集中度", value: concentration.toFixed(1) + "%", description: "成交均价最集中的价格档占统计天数的比例", tone: "concentration" },
            ];
        },
        chartLabel() {
            if (this.showTrend) return "成交均价、上架量、收藏数和交易热度趋势";
            if (this.showChips) return "成交筹码与最低档挂牌的价格分布";
            return "魔盒与" + platforms[this.tab] + "的在售价分布";
        },
        chartNote() {
            if (this.showTrend) {
                return "统计区间 " + this.periods[0].start + " ~ " + this.periods.at(-1).end +
                    " · 成交均价与上架量在上图，各期末收藏数和 30 日交易热度在下图。";
            }
            if (this.showChips) {
                const { days } = this.chips;
                return "统计区间 " + days[0].date + " ~ " + days.at(-1).date + "（" + days.length +
                    " 个交易日） · 近 30 日成交 " + this.recentTradeCount + " 笔。成交筹码按每日成交均价分档。";
            }
            return "按相同价格区间比较两个平台在售挂牌的样本占比。";
        },
        chartOption() {
            const appTheme = this.isApp ? this.appTheme : null;
            if (this.showTrend) return trendChart(this.periods, appTheme);
            if (this.showChips) return distributionChart(this.chips.buckets, ["成交筹码", "最低档挂牌"], { reference: this.chips.reference, appTheme });
            const { box, step } = this.sample;
            const buckets = priceDistribution(box, this.sample[this.tab], step);
            return distributionChart(buckets, ["魔盒挂牌", platforms[this.tab] + "挂牌"], { appTheme });
        },
    },
    watch: {
        chartOption() {
            this.draw();
        },
    },
    beforeUnmount() {
        this.resize?.disconnect();
        this.chart?.dispose();
    },
    methods: {
        changeTone(change) {
            return change > 0 ? "change-up" : change < 0 ? "change-down" : "";
        },
        changeText(change) {
            return (change > 0 ? "+" : "") + change.toFixed(2) + "%";
        },
        initChart() {
            this.chart = markRaw(init(this.$refs.chart));
            this.resize = new ResizeObserver(() => this.chart.resize());
            this.resize.observe(this.$refs.chart);
            this.draw();
        },
        draw() {
            this.chart?.setOption(this.chartOption, { notMerge: true });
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
.period-select {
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
.compare-demo {
    flex: none;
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
.chart-panel {
    min-width: 0;
    padding: @pvx-space-2;
    border: 1px solid var(--ext-line, @pvx-border);
    border-radius: @pvx-radius-control;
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
    height: clamp(340px, 52vh, 530px);
    margin-top: @pvx-space-2;
}
.compare-chart.trend-chart {
    height: clamp(420px, 57vh, 600px);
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
        .compare-demo {
            --el-tag-bg-color: var(--ext-tint);
            --el-tag-text-color: var(--ext-accent);
            --el-tag-border-color: var(--ext-selected-border);
        }
        .stats .price-value { color: #67d5ed; }
        .stats .concentration { color: var(--ext-accent); }
        .stats .change-up { color: #ff928b; }
        .stats .change-down { color: #63d8b2; }
    }
}
</style>
