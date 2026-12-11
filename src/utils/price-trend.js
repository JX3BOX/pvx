export const TRADABLE_ITEM_TAB_TYPES = [
    { value: null, label: "全部", prefix: "" },
    { value: 5, label: "道具杂物", prefix: "5_" },
    { value: 6, label: "武器", prefix: "6_" },
    { value: 7, label: "防具", prefix: "7_" },
    { value: 8, label: "首饰坐骑", prefix: "8_" },
    { value: 10, label: "家具", prefix: "10_" },
];

export const FLUCTUATION_TYPES = [
    { value: "rise", label: "涨幅榜" },
    { value: "fall", label: "跌幅榜" },
    { value: "volatile", label: "振幅榜" },
];

export const FLUCTUATION_WINDOWS = [
    { value: "24h", label: "24小时" },
    { value: "7d", label: "近7日" },
    { value: "30d", label: "近30日" },
];

export function matchesTradableTabType(itemId, dwTabType) {
    if (dwTabType === null || dwTabType === undefined || dwTabType === "") return true;
    return String(itemId ?? "").startsWith(`${dwTabType}_`);
}

export function formatFluctuationRate(rate, { signed = true } = {}) {
    const numeric = Number(rate);
    if (!Number.isFinite(numeric)) return "--";
    const pct = numeric * 100;
    const absPct = Math.abs(pct);
    const digits = absPct >= 1000 ? 0 : 1;
    const sign = signed ? (pct > 0 ? "+" : pct < 0 ? "-" : "") : "";
    return `${sign}${absPct.toFixed(digits)}%`;
}

// 每次日线请求覆盖所有服务器；多个图表复用同一物品的请求与结果。
export function createPriceTrendLoader(fetchDaily) {
    const cache = new Map();
    const jobs = new Map();
    const queue = [];
    let active = 0;
    function pump() {
        while (active < 2 && queue.length) {
            const job = queue.shift();
            if (!job.listeners.size) continue;
            active++;
            job.started = true;
            Promise.resolve()
                .then(() => fetchDaily(job.id, job.controller.signal))
                .then((rows) => {
                    if (job.controller.signal.aborted || !job.listeners.size) return;
                    if (!Array.isArray(rows)) throw new Error("Invalid daily price response");
                    cache.delete(job.id);
                    cache.set(job.id, { rows, time: Date.now() });
                    if (cache.size > 60) cache.delete(cache.keys().next().value);
                    job.listeners.forEach((listener) => listener.success(rows));
                })
                .catch((error) => {
                    if (!job.controller.signal.aborted) job.listeners.forEach((listener) => listener.failure(error));
                })
                .finally(() => {
                    if (jobs.get(job.id) === job) jobs.delete(job.id);
                    active--;
                    pump();
                });
        }
    }
    return {
        load(id, success, failure) {
            const cached = cache.get(id);
            if (cached && Date.now() - cached.time < 300000) {
                success(cached.rows);
                return () => {};
            }
            let job = jobs.get(id);
            if (!job) {
                job = { id, controller: new AbortController(), listeners: new Set(), started: false };
                jobs.set(id, job);
                queue.push(job);
            }
            const listener = { success, failure };
            job.listeners.add(listener);
            pump();
            return () => {
                job.listeners.delete(listener);
                if (!job.listeners.size) {
                    job.controller.abort();
                    if (jobs.get(id) === job) jobs.delete(id);
                    const index = queue.indexOf(job);
                    if (index !== -1) queue.splice(index, 1);
                }
            };
        },
        clear() {
            cache.clear();
            jobs.forEach((job) => {
                job.listeners.clear();
                job.controller.abort();
            });
            jobs.clear();
            queue.length = 0;
        },
    };
}

// 以中国时区的自然日聚合，每天每服只计一次；缺失日期保留空点。
export function aggregateDailyTrend(rows, servers, now = Date.now()) {
    const day = 86400000;
    const today = Math.floor((now + 8 * 3600000) / day) * day - 8 * 3600000;
    const start = today - 7 * day;
    const allowed = new Set(servers);
    const days = new Map();
    rows.forEach((row) => {
        const price = Number(row.price);
        const timestamp = Number(row.timestamp) * 1000;
        if (
            !allowed.has(row.server) ||
            row.price == null ||
            !Number.isFinite(price) ||
            price < 0 ||
            !Number.isFinite(timestamp)
        )
            return;
        const date = Math.floor((timestamp + 8 * 3600000) / day) * day - 8 * 3600000;
        if (date < start || date >= today) return;
        if (!days.has(date)) days.set(date, new Map());
        const serversAtDate = days.get(date);
        const previous = serversAtDate.get(row.server);
        if (!previous || timestamp >= previous.timestamp) serversAtDate.set(row.server, { price, timestamp });
    });
    return Array.from({ length: 7 }, (_, index) => {
        const timestamp = start + index * day;
        const values = [...(days.get(timestamp)?.values() || [])];
        return {
            timestamp,
            price: values.length ? values.reduce((sum, value) => sum + value.price, 0) / values.length : null,
            count: values.length,
        };
    });
}

export function trendGeometry(points) {
    const values = points.filter((point) => point.price != null).map((point) => point.price);
    if (!values.length) return { path: "", area: "", dots: [] };
    const min = Math.min(...values);
    const max = Math.max(...values);
    const dots = [];
    const segments = [];
    let segment = [];
    points.forEach((point, index) => {
        if (point.price == null) {
            segment = [];
            return;
        }
        if (!segment.length) segments.push(segment);

        const x = 5 + (index * 150) / Math.max(1, points.length - 1);
        const y = max === min ? 28 : 48 - ((point.price - min) / (max - min)) * 40;
        const dot = { x, y, index };
        dots.push(dot);
        segment.push(dot);
    });
    const line = (segment) =>
        segment.map(({ x, y }, index) => `${index ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
    return {
        path: segments.map(line).join(" "),
        area: segments
            .filter((segment) => segment.length > 1)
            .map((segment) => `${line(segment)} V54 H${segment[0].x.toFixed(2)} Z`)
            .join(" "),
        dots,
    };
}
