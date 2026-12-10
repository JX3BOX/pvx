// 行情与样本量均为演示。售价样本是挂牌报价，成交样本单独生成。
const dayMs = 86400000;

export function priceText(price) {
    return "¥" + price.toLocaleString("zh-CN", { maximumFractionDigits: 2 });
}

export function makeComparisonSample(exteriorKey, now = new Date()) {
    let seed = 0;
    for (const char of exteriorKey) seed = (Math.imul(seed, 31) + char.charCodeAt(0)) >>> 0;
    const random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    };
    const step = exteriorKey === "bundle_90561" ? 50 : 10 * (2 + (seed % 9));
    const base = step * (10 + (seed % 6));
    const round = value => Math.round(value * 100) / 100;
    const prices = (count, center, spread) =>
        Array.from({ length: count }, () => round(center + (random() + random() - 1) * spread));
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const trend = Array.from({ length: 180 }, (_, index) => {
        const trades = prices(2 + Math.floor(random() * 11), base + Math.sin(index / 9) * step * 1.4, step * 2.8);
        return {
            date: new Date(today - (180 - index) * dayMs).toISOString().slice(0, 10),
            trades,
            average: mean(trades),
            listings: 65 + Math.round(random() * 24 + Math.sin(index / 12) * 18),
            listed: 14 + Math.round(random() * 26 + Math.sin(index / 10) * 9),
            favoriteCount: 690 + Math.round(random() * 45 + Math.sin(index / 17) * 54),
        };
    });
    let tradeHeat = 0;
    trend.forEach((day, index) => {
        tradeHeat += day.trades.length;
        if (index >= 30) tradeHeat -= trend[index - 30].trades.length;
        day.tradeHeat = tradeHeat;
    });
    return {
        step,
        trend,
        box: prices(trend.at(-1).listings, base * 1.03, step * 3),
        wbl: prices(112, base * 1.10, step * 4.2),
        tieba: prices(73, base * 0.97, step * 3.6),
    };
}

export function trendPeriods(trend, period) {
    const days = trend.slice(period === "day" ? -60 : period === "week" ? -112 : -180);
    const groups = new Map();
    for (const day of days) {
        let key = day.date;
        if (period === "week") {
            const date = new Date(day.date);
            date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
            key = date.toISOString().slice(0, 10);
        } else if (period === "month") {
            key = day.date.slice(0, 7);
        }
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(day);
    }
    return [...groups].map(([key, days]) => {
        const latest = days.at(-1);
        return {
            label: key.slice(5),
            start: days[0].date,
            end: latest.date,
            average: mean(days.flatMap(day => day.trades)),
            listed: days.reduce((total, day) => total + day.listed, 0),
            favoriteCount: latest.favoriteCount,
            tradeHeat: latest.tradeHeat,
        };
    });
}

export function mean(values) {
    return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function percentile(values, fraction) {
    const sorted = [...values].sort((a, b) => a - b);
    const position = (sorted.length - 1) * fraction;
    const lower = Math.floor(position);
    return sorted[lower] + (sorted[Math.ceil(position)] - sorted[lower]) * (position - lower);
}

export function priceDistribution(first, second, step) {
    const prices = [...first, ...second];
    const start = Math.floor(Math.min(...prices) / step);
    const end = Math.floor(Math.max(...prices) / step);
    const counts = values => {
        const result = Array(end - start + 1).fill(0);
        for (const price of values) result[Math.floor(price / step) - start]++;
        return result;
    };
    const firstCounts = counts(first);
    const secondCounts = counts(second);
    return Array.from({ length: end - start + 1 }, (_, index) => {
        const low = (start + index) * step;
        return {
            low,
            high: low + step,
            label: priceText(low) + "–" + priceText(low + step),
            firstCount: firstCounts[index],
            secondCount: secondCounts[index],
            firstShare: 100 * firstCounts[index] / first.length,
            secondShare: 100 * secondCounts[index] / second.length,
        };
    });
}
