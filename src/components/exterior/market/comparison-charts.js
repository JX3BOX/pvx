// 外观行情与比价 ECharts 配置构建：支持官方成交走势自适应单/双画布、平台在售价分布及 App 暗色/亮色主题。
import { priceText } from "./comparison-utils";

const palette = {
    price: "#d99517",
    listings: "#5685ed",
    newListed: "#ae72ee",
    trades: "#20b9ad",
    above: "#12a87a",
    below: "#e44657",
    baseline: "#5785d9",
    lowest: "#a6afbf",
    text: "#475569",
    grid: "#e2e8f0",
};

const percentText = (value) => Number(Number(value || 0).toFixed(1)) + "%";

function detailTooltip(title, rows, text) {
    const details = rows.map(
        ([label, value, color]) =>
            '<div style="display:flex;justify-content:space-between;gap:16px;margin-top:4px"><span>' +
            label +
            '</span><strong style="color:' +
            (color || text) +
            '">' +
            value +
            "</strong></div>"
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

function countPresent(periods, field) {
    return periods.filter((p) => p[field] !== null && p[field] !== undefined && Number.isFinite(p[field])).length;
}

export function trendChart(periods, appTheme) {
    const { base, axisLabel, splitLine, tooltip, text, grid } = chartStyle(appTheme);
    const hasListingCount = countPresent(periods, "listingCount") >= 2;
    const hasNewListed = countPresent(periods, "newListed") >= 2;
    const hasSellCnt30 = countPresent(periods, "sellCnt30") >= 2;
    const hasDualPanel = hasNewListed || hasSellCnt30;

    const category = {
        type: "category",
        data: periods.map((period) => period.label),
        axisLabel,
        axisTick: { show: false },
        axisLine: { lineStyle: { color: grid } },
    };
    const axis = { type: "value", axisLabel, splitLine, minInterval: 1 };
    if (appTheme) axis.nameTextStyle = base.textStyle;

    const buildTooltip = (items) => {
        if (!items.length) return "";
        const index = items[0].dataIndex;
        const current = periods[index];
        if (!current) return "";
        let prevAvg = null;
        for (let i = index - 1; i >= 0; i--) {
            if (periods[i]?.average > 0) {
                prevAvg = periods[i].average;
                break;
            }
        }
        const change =
            current.average > 0 && prevAvg > 0 ? ((current.average - prevAvg) / prevAvg) * 100 : null;
        const rows = [
            ["官方成交均价", current.average != null ? priceText(current.average) : "无成交", palette.price],
            ["均价环比", change === null ? "—" : (change > 0 ? "+" : "") + percentText(change)],
        ];
        if (current.listingCount !== null) {
            rows.push(["万宝楼在售量", current.listingCount + " 笔", palette.listings]);
        }
        if (current.listingMedian !== null) {
            rows.push(["在售中位价", priceText(current.listingMedian), palette.listings]);
        }
        if (current.newListed !== null) {
            rows.push(["新增挂单", current.newListed + " 笔", palette.newListed]);
        }
        if (current.sellCnt30 !== null) {
            rows.push(["近 30 日成交", current.sellCnt30 + " 笔", palette.trades]);
        }
        if (current.followHeat30 !== null) {
            rows.push(["关注热度", String(current.followHeat30), palette.trades]);
        }
        return detailTooltip(
            current.start === current.end ? current.end : current.start + " 至 " + current.end,
            rows,
            text
        );
    };

    const priceLine = {
        name: "官方成交均价",
        type: "line",
        yAxisIndex: hasListingCount ? 1 : 0,
        showSymbol: periods.length <= 35,
        symbolSize: 5,
        connectNulls: true,
        smooth: 0.15,
        z: 3,
        data: periods.map((period) => (period.average != null ? Number(period.average.toFixed(2)) : null)),
        lineStyle: { width: 2.2, color: palette.price },
        itemStyle: { color: palette.price },
        areaStyle: hasDualPanel
            ? undefined
            : {
                  color: {
                      type: "linear",
                      x: 0,
                      y: 0,
                      x2: 0,
                      y2: 1,
                      colorStops: [
                          { offset: 0, color: "rgba(217, 149, 23, 0.22)" },
                          { offset: 1, color: "rgba(217, 149, 23, 0.02)" },
                      ],
                  },
              },
    };

    if (!hasDualPanel) {
        const yAxis = hasListingCount
            ? [
                  { ...axis, name: "在售量", position: "left" },
                  {
                      ...axis,
                      name: "成交均价",
                      position: "right",
                      scale: true,
                      axisLabel: { ...axisLabel, formatter: "¥{value}" },
                      splitLine: { show: false },
                  },
              ]
            : [
                  {
                      ...axis,
                      name: "成交均价",
                      position: "left",
                      scale: true,
                      axisLabel: { ...axisLabel, formatter: "¥{value}" },
                  },
              ];
        const series = [priceLine];
        if (hasListingCount) {
            series.push({
                type: "bar",
                name: "万宝楼在售量",
                yAxisIndex: 0,
                barMaxWidth: 18,
                data: periods.map((period) => period.listingCount),
                itemStyle: { color: palette.listings, opacity: 0.78, borderRadius: [3, 3, 0, 0] },
            });
        }
        return {
            ...base,
            color: [palette.price, palette.listings],
            grid: appTheme
                ? { top: 56, bottom: 32, left: 48, right: hasListingCount ? 50 : 18 }
                : { top: 48, bottom: 32, left: 62, right: hasListingCount ? 64 : 24 },
            tooltip: {
                ...tooltip,
                axisPointer: { type: "line", lineStyle: { color: "#94a3b8", type: "dashed" } },
                formatter: buildTooltip,
            },
            xAxis: [category],
            yAxis,
            series,
        };
    }

    const bar = (name, field, color, xAxisIndex, yAxisIndex) => ({
        type: "bar",
        name,
        xAxisIndex,
        yAxisIndex,
        barMaxWidth: 18,
        data: periods.map((period) => period[field]),
        itemStyle: { color, opacity: 0.82, borderRadius: [3, 3, 0, 0] },
    });

    const topYAxis = hasListingCount
        ? [
              { ...axis, name: "在售量", position: "left" },
              {
                  ...axis,
                  name: "成交均价",
                  position: "right",
                  scale: true,
                  axisLabel: { ...axisLabel, formatter: "¥{value}" },
                  splitLine: { show: false },
              },
          ]
        : [
              {
                  ...axis,
                  name: "成交均价",
                  position: "left",
                  scale: true,
                  axisLabel: { ...axisLabel, formatter: "¥{value}" },
              },
          ];

    const bottomLeftIndex = topYAxis.length;
    const bottomRightIndex = topYAxis.length + 1;
    const yAxis = [
        ...topYAxis,
        { ...axis, name: "新增挂单", gridIndex: 1, position: "left" },
        { ...axis, name: "30日成交", gridIndex: 1, position: "right", splitLine: { show: false } },
    ];
    const series = [priceLine];
    if (hasListingCount) {
        series.push(bar("万宝楼在售量", "listingCount", palette.listings, 0, 0));
    }
    if (hasNewListed) {
        series.push(bar("新增挂单", "newListed", palette.newListed, 1, bottomLeftIndex));
    }
    if (hasSellCnt30) {
        series.push(bar("近 30 日成交", "sellCnt30", palette.trades, 1, bottomRightIndex));
    }

    return {
        ...base,
        color: [palette.price, palette.listings, palette.newListed, palette.trades],
        grid: appTheme
            ? [
                  { top: 76, left: 36, right: 50, height: "38%" },
                  { top: "66%", bottom: 32, left: 36, right: 50 },
              ]
            : [
                  { top: 54, left: 56, right: 64, height: "43%" },
                  { top: "66%", bottom: 32, left: 56, right: 64 },
              ],
        axisPointer: { link: [{ xAxisIndex: "all" }] },
        tooltip: {
            ...tooltip,
            axisPointer: { type: "line", lineStyle: { color: "#94a3b8", type: "dashed" } },
            formatter: buildTooltip,
        },
        xAxis: [
            { ...category, axisLabel: { show: false } },
            { ...category, gridIndex: 1 },
        ],
        yAxis,
        series,
    };
}

export function distributionChart(buckets, labels, { reference, appTheme } = {}) {
    const { base, axisLabel, splitLine, tooltip, text, grid } = chartStyle(appTheme);
    const markColor = appTheme === "dark" ? text : "#334155";
    const chips = reference !== undefined && reference !== null && Number.isFinite(reference);
    const positionOf = (bucket) => {
        if (bucket.low > reference) return "高于基准";
        if (bucket.high <= reference) return "低于基准";
        return "包含基准";
    };
    const colors = { 高于基准: palette.above, 低于基准: palette.below, 包含基准: palette.baseline };
    const referenceBucket = chips && buckets.find((bucket) => bucket.low <= reference && bucket.high > reference);
    return {
        ...base,
        color: [palette.baseline, chips ? palette.lowest : palette.trades],
        grid: { top: 42, bottom: 34, left: 12, right: 22, containLabel: true },
        xAxis: { type: "value", min: 0, axisLabel: { ...axisLabel, formatter: "{value}%" }, splitLine },
        yAxis: {
            type: "category",
            data: buckets.map((bucket) => bucket.label),
            axisLabel: { ...axisLabel, formatter: chips ? (label) => label.split("–")[0] : undefined },
            axisTick: { show: false },
            axisLine: { lineStyle: { color: grid } },
        },
        tooltip: {
            ...tooltip,
            formatter(items) {
                if (!items.length) return "";
                const bucket = buckets[items[0].dataIndex];
                if (!bucket) return "";
                const rows = [
                    [labels[0], bucket.firstCount + (chips ? " 天" : " 笔") + " · " + percentText(bucket.firstShare)],
                    [labels[1], bucket.secondCount + " 笔 · " + percentText(bucket.secondShare)],
                ];
                if (chips) rows.splice(1, 0, ["价格位置", positionOf(bucket), colors[positionOf(bucket)]]);
                return detailTooltip(bucket.label, rows, text);
            },
        },
        series: [
            {
                type: "bar",
                name: labels[0],
                barMaxWidth: 14,
                data: buckets.map((bucket) => ({
                    value: Number(bucket.firstShare.toFixed(1)),
                    itemStyle: { color: chips ? colors[positionOf(bucket)] : palette.baseline },
                })),
                markLine: referenceBucket
                    ? {
                          symbol: "none",
                          lineStyle: { type: "dashed", color: markColor },
                          label: {
                              formatter: "基准 " + priceText(reference),
                              position: "insideEndTop",
                              color: markColor,
                          },
                          data: [{ yAxis: referenceBucket.label }],
                      }
                    : undefined,
            },
            {
                type: "bar",
                name: labels[1],
                data: buckets.map((bucket) => Number(bucket.secondShare.toFixed(1))),
                barMaxWidth: chips ? 6 : 14,
            },
        ],
    };
}
