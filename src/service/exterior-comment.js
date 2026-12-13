import { $next } from "@jx3box/jx3box-common/js/api";
import { tGlobal as t } from "@jx3box/jx3box-ui/i18n";

export { getOrderMode, setOrderMode } from "@jx3box/jx3box-ui/service/comment";

// 公共 PC 请求层在右下角弹出错误，会挡住 App 的输入栏。沿用 mobile 的请求格式，交给调用组件展示错误。
const submissions = new Map();

export async function requestComment(url, { method = "GET", params, data } = {}) {
    if (method === "POST") {
        // 与 mobile、公共评论组件一致，按评论或回复地址限制连续提交。
        const now = Date.now();
        for (const [key, record] of submissions) {
            if (now - record.start >= 60000) submissions.delete(key);
        }
        const record = submissions.get(url) || { start: now, count: 0 };
        if (record.count >= 7) throw new Error(t("exteriorPreview.rateTitle"));
        record.count++;
        submissions.set(url, record);
    }
    const response = await $next({ interceptor: false, mute: true }).request({ url, method, params, data });
    return response.data;
}
