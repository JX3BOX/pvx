import { priceText } from "./comparison-sample";

const palette = {
    price: "#d99517",
    listings: "#5685ed",
    favorites: "#ae72ee",
    trades: "#20b9ad",
    above: "#12a87a",
    below: "#e44657",
    baseline: "#5785d9",
    lowest: "#a6afbf",
    text: "#475569",
    grid: "#e2e8f0",
};

const percentText = value => Number(value.toFixed(1)) + "%";

function detailTooltip(title, rows, text) {
    const details = rows.map(([label, value, color]) =>
        '<div style="display:flex;justify-content:space-between;gap:16px;margin-top:4px"><span>' +
        label + '</span><strong style="color:' + (color || text) + '">' + value + "</strong></div>"
    );
    return "<strong>" + title + "</strong>" + details.join("");
}

function chartStyle(appTheme) {
    const dark = appTheme === "dark";
    const text = dark ? "#cbd5e1" : palette.text;
    const grid = dark ? "#454a52" : palette.grid;
    const textStyle = { color: text, ...(appTheme && { fontSize: 11 }) };
    return {
        text,
        grid,
        base: {
            textStyle,
            legend: { top: 0, left: 8, itemWidth: 12, itemHeight: 9, textStyle },
        },
        axisLabel: { ...textStyle, hideOverlap: true },
        splitLine: { lineStyle: { color: grid, type: "dashed" } },
        tooltip: {
            trigger: "axis",
            confine: true,
            axisPointer: { type: "shadow" },
            ...(dark && { backgroundColor: "#222428", borderColor: grid, textStyle: { color: text } }),
        },
    };
}

export function trendChart(periods, appTheme) {
    const { base, axisLabel, splitLine, tooltip, text, grid } = chartStyle(appTheme);
    const category = {
        type: "category",
        data: periods.map(period => period.label),
        axisLabel,
        axisTick: { show: false },
        axisLine: { lineStyle: { color: grid } },
    };
    const axis = { type: "value", axisLabel, splitLine, minInterval: 1 };
    if (appTheme) axis.nameTextStyle = base.textStyle;
    const bar = (name, field, color, xAxisIndex, yAxisIndex) => ({
        type: "bar", name, xAxisIndex, yAxisIndex, barMaxWidth: 18,
        data: periods.map(period => period[field]),
        itemStyle: { color, opacity: 0.82, borderRadius: [3, 3, 0, 0] },
    });
    return {
        ...base,
        color: [palette.price, palette.listings, palette.favorites, palette.trades],
        grid: appTheme ? [
            { top: 76, left: 36, right: 50, height: "38%" },
            { top: "66%", bottom: 32, left: 36, right: 50 },
        ] : [
            { top: 58, left: 48, right: 64, height: "43%" },
            { top: "66%", bottom: 32, left: 48, right: 64 },
        ],
        axisPointer: { link: [{ xAxisIndex: "all" }] },
        tooltip: {
            ...tooltip,
            axisPointer: { type: "line", lineStyle: { color: "#94a3b8", type: "dashed" } },
            formatter(items) {
                if (!items.length) return "";
                const index = items[0].dataIndex;
                const current = periods[index];
                const previous = periods[index - 1];
                const change = previous ? (current.average / previous.average - 1) * 100 : null;
                return detailTooltip(current.start === current.end ? current.end : current.start + " 至 " + current.end, [
                    ["成交均价", priceText(current.average), palette.price],
                    ["均价环比", change === null ? "—" : (change > 0 ? "+" : "") + percentText(change)],
                    ["上架量", current.listed + " 单", palette.listings],
                    ["收藏数", current.favoriteCount, palette.favorites],
                    ["30 日交易热度", current.tradeHeat + " 笔", palette.trades],
                ], text);
            },
        },
        xAxis: [
            { ...category, axisLabel: { show: false } },
            { ...category, gridIndex: 1 },
        ],
        yAxis: [
            { ...axis, name: "上架量", position: "left" },
            { ...axis, name: "成交均价", position: "right", scale: true,
                axisLabel: { ...axisLabel, formatter: "¥{value}" }, splitLine: { show: false } },
            { ...axis, name: "收藏数", gridIndex: 1, position: "left" },
            { ...axis, name: "交易热度", gridIndex: 1, position: "right", splitLine: { show: false } },
        ],
        series: [
            {
                name: "成交均价", type: "line", yAxisIndex: 1, showSymbol: false, z: 3,
                data: periods.map(period => Number(period.average.toFixed(2))),
                lineStyle: { width: 2, color: palette.price },
            },
            bar("上架量", "listed", palette.listings, 0, 0),
            bar("收藏数", "favoriteCount", palette.favorites, 1, 2),
            bar("30 日交易热度", "tradeHeat", palette.trades, 1, 3),
        ],
    };
}

export function distributionChart(buckets, labels, { reference, appTheme } = {}) {
    const { base, axisLabel, splitLine, tooltip, text, grid } = chartStyle(appTheme);
    const markColor = appTheme === "dark" ? text : "#334155";
    const chips = reference !== undefined;
    const positionOf = bucket => {
        if (bucket.low > reference) return "高于基准";
        if (bucket.high <= reference) return "低于基准";
        return "包含基准";
    };
    const colors = { "高于基准": palette.above, "低于基准": palette.below, "包含基准": palette.baseline };
    const referenceBucket = chips && buckets.find(bucket => bucket.low <= reference && bucket.high > reference);
    return {
        ...base,
        color: [palette.baseline, chips ? palette.lowest : palette.trades],
        grid: { top: 42, bottom: 34, left: 12, right: 22, containLabel: true },
        xAxis: { type: "value", min: 0, axisLabel: { ...axisLabel, formatter: "{value}%" }, splitLine },
        yAxis: {
            type: "category",
            data: buckets.map(bucket => bucket.label),
            axisLabel: { ...axisLabel, formatter: chips ? label => label.split("–")[0] : undefined },
            axisTick: { show: false },
            axisLine: { lineStyle: { color: grid } },
        },
        tooltip: {
            ...tooltip,
            formatter(items) {
                if (!items.length) return "";
                const bucket = buckets[items[0].dataIndex];
                const rows = [
                    [labels[0], bucket.firstCount + (chips ? " 天" : " 件") + " · " + percentText(bucket.firstShare)],
                    [labels[1], bucket.secondCount + " 件 · " + percentText(bucket.secondShare)],
                ];
                if (chips) rows.splice(1, 0, ["价格位置", positionOf(bucket), colors[positionOf(bucket)]]);
                return detailTooltip(bucket.label, rows, text);
            },
        },
        series: [
            {
                type: "bar", name: labels[0], barMaxWidth: 14,
                data: buckets.map(bucket => ({
                    value: bucket.firstShare,
                    itemStyle: { color: chips ? colors[positionOf(bucket)] : palette.baseline },
                })),
                markLine: referenceBucket ? {
                    symbol: "none",
                    lineStyle: { type: "dashed", color: markColor },
                    label: { formatter: "基准 " + priceText(reference), position: "insideEndTop", color: markColor },
                    data: [{ yAxis: referenceBucket.label }],
                } : undefined,
            },
            { type: "bar", name: labels[1], data: buckets.map(bucket => bucket.secondShare), barMaxWidth: chips ? 6 : 14 },
        ],
    };
}
