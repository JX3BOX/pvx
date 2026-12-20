// 外观黑市与万宝楼比价统计工具：格式化价格、计算分位数、自适应价格分桶与多周期行情聚合。

const MAX_BUCKET_COUNT = 24;

export function priceText(price) {
    if (price === null || price === undefined || price === "") return "—";
    const num = Number(price);
    if (!Number.isFinite(num)) return "—";
    return "¥" + num.toLocaleString("zh-CN", { maximumFractionDigits: 2 });
}

export function mean(values) {
    const valid = (values || []).filter((v) => Number.isFinite(v));
    if (!valid.length) return null;
    return valid.reduce((sum, value) => sum + value, 0) / valid.length;
}

export function percentile(values, fraction) {
    const valid = (values || []).filter((v) => Number.isFinite(v));
    if (!valid.length) return null;
    const sorted = [...valid].sort((a, b) => a - b);
    const position = (sorted.length - 1) * fraction;
    const lower = Math.floor(position);
    return sorted[lower] + (sorted[Math.ceil(position)] - sorted[lower]) * (position - lower);
}

/** 根据价格跨度生成易读分桶步长（1/2/2.5/5 × 10^n），避免桶数过多或为 0。 */
export function computeBucketStep(prices, targetBuckets = 10) {
    const valid = (prices || []).filter((v) => Number.isFinite(v) && v > 0);
    if (!valid.length) return 10;
    const min = Math.min(...valid);
    const max = Math.max(...valid);
    const span = max - min;
    const rawStep = span > 0 ? span / Math.max(4, targetBuckets) : Math.max(1, max * 0.05);
    const magnitude = Math.pow(10, Math.floor(Math.log10(Math.max(1, rawStep))));
    const normalized = rawStep / magnitude;
    let nice = 1;
    if (normalized <= 1) nice = 1;
    else if (normalized <= 2) nice = 2;
    else if (normalized <= 2.5) nice = 2.5;
    else if (normalized <= 5) nice = 5;
    else nice = 10;
    let step = Math.max(1, Math.round(nice * magnitude));
    while (span > 0 && Math.floor(max / step) - Math.floor(min / step) + 1 > MAX_BUCKET_COUNT) {
        step *= 2;
    }
    return step;
}

export function priceDistribution(first, second, step) {
    const validFirst = (first || []).filter((v) => Number.isFinite(v) && v > 0);
    const validSecond = (second || []).filter((v) => Number.isFinite(v) && v > 0);
    const prices = [...validFirst, ...validSecond];
    if (!prices.length) return [];

    let safeStep = Number.isFinite(step) && step > 0 ? step : computeBucketStep(prices);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    while (Math.floor(maxPrice / safeStep) - Math.floor(minPrice / safeStep) + 1 > MAX_BUCKET_COUNT) {
        safeStep *= 2;
    }

    const start = Math.floor(minPrice / safeStep);
    const end = Math.floor(maxPrice / safeStep);
    const bucketCount = Math.max(1, end - start + 1);
    const counts = (values) => {
        const result = Array(bucketCount).fill(0);
        for (const price of values) {
            const idx = Math.min(bucketCount - 1, Math.max(0, Math.floor(price / safeStep) - start));
            result[idx]++;
        }
        return result;
    };
    const firstCounts = counts(validFirst);
    const secondCounts = counts(validSecond);
    return Array.from({ length: bucketCount }, (_, index) => {
        const low = (start + index) * safeStep;
        return {
            low,
            high: low + safeStep,
            label: priceText(low) + "–" + priceText(low + safeStep),
            firstCount: firstCounts[index],
            secondCount: secondCounts[index],
            firstShare: validFirst.length ? (100 * firstCounts[index]) / validFirst.length : 0,
            secondShare: validSecond.length ? (100 * secondCounts[index]) / validSecond.length : 0,
        };
    });
}

function sumNullable(values) {
    const valid = values.filter((v) => v !== null && v !== undefined && Number.isFinite(Number(v)));
    if (!valid.length) return null;
    return valid.reduce((acc, v) => acc + Number(v), 0);
}

function latestNullable(values) {
    for (let i = values.length - 1; i >= 0; i--) {
        const v = values[i];
        if (v !== null && v !== undefined && Number.isFinite(Number(v))) return Number(v);
    }
    return null;
}

/** 将后端日级 wbl_daily_stat 序列按日 / 周 / 月聚合，保留缺失日为 null 不伪造 0。 */
export function aggregateTrendPeriods(trend, period = "day") {
    if (!Array.isArray(trend) || !trend.length) return [];
    const windowSize = period === "day" ? 60 : period === "week" ? 112 : 180;
    const days = trend.slice(-windowSize);
    const groups = new Map();
    for (const day of days) {
        if (!day?.date) continue;
        let key = day.date;
        if (period === "week") {
            const date = new Date(`${day.date}T00:00:00Z`);
            if (!Number.isNaN(date.getTime())) {
                date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
                key = date.toISOString().slice(0, 10);
            }
        } else if (period === "month") {
            key = day.date.slice(0, 7);
        }
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(day);
    }
    return [...groups].map(([key, bucket]) => {
        const latest = bucket.at(-1);
        const avgPrices = bucket.map((d) => d.trade_avg_price).filter((v) => v !== null && v !== undefined && v > 0);
        const medians = bucket.map((d) => d.listing_median_price).filter((v) => v !== null && v !== undefined && v > 0);
        return {
            label: period === "month" ? key : key.slice(5),
            start: bucket[0].date,
            end: latest.date,
            average: mean(avgPrices),
            listingMedian: mean(medians),
            listingCount: latestNullable(bucket.map((d) => d.listing_count)),
            newListed: sumNullable(bucket.map((d) => d.new_listed_cnt)),
            soldCount: sumNullable(bucket.map((d) => d.sold_cnt)),
            sellCnt30: latestNullable(bucket.map((d) => d.trade_sell_cnt_30)),
            followHeat30: latestNullable(bucket.map((d) => d.trade_follow_heat_30)),
        };
    });
}

export function formatRemainingTime(seconds) {
    const sec = Number(seconds);
    if (!Number.isFinite(sec) || sec <= 0) return "—";
    const totalMinutes = Math.floor(sec / 60);
    const days = Math.floor(totalMinutes / 1440);
    const hours = Math.floor((totalMinutes % 1440) / 60);
    const mins = totalMinutes % 60;
    if (days > 0) return `${days}天${hours > 0 ? ` ${hours}小时` : ""}`;
    if (hours > 0) return `${hours}小时${mins > 0 ? ` ${mins}分` : ""}`;
    return `${Math.max(1, mins)}分钟`;
}
