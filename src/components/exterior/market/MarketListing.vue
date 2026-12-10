<template>
    <article :id="'market-sale-' + row.id" class="listing">
        <div class="listing-main">
            <div class="portrait">
                <img v-if="row.image" :src="row.image" alt="" loading="lazy" />
                <el-icon v-else><Goods /></el-icon>
            </div>
            <div class="item">
                <div v-if="row.verified" class="verified">已实名</div>
                <h3>
                    <router-link v-if="row.exteriorKey" :to="detailRoute">
                        {{ row.name }}
                    </router-link>
                    <template v-else>{{ row.name }}</template>
                </h3>
                <div class="details">
                    <el-tag v-if="mine && status" class="status-tag" :type="status.type" size="small" effect="light">
                        {{ status.label }}
                    </el-tag>
                    <span>{{
                        [row.server || "不限区服", row.category, row.quantity ? "数量 " + row.quantity : ""]
                            .filter(Boolean)
                            .join(" · ")
                    }}</span>
                </div>
            </div>
            <strong class="price"
                ><template v-if="row.price != null && row.price !== ''"
                    ><small>¥</small
                    >{{ Number(row.price).toLocaleString("zh-CN", { maximumFractionDigits: 2 }) }}</template
                ><template v-else>面议</template></strong
            >
        </div>
        <p v-if="row.note" class="note">{{ row.note }}</p>
        <div class="foot">
            <span
                >{{ row.author || "卖家" }}<time v-if="updated"> · {{ updated }}</time></span
            >
            <a
                v-if="!mine && report"
                :href="report"
                target="_blank"
                rel="noopener noreferrer"
                title="在反馈中心举报此卖单"
            >
                <el-icon aria-hidden="true"><Warning /></el-icon>
                <span>举报</span>
            </a>
        </div>
        <div class="actions">
            <button v-if="!mine && (row.qq || row.wechat)" type="button" class="primary" @click="$emit('contact', row)">
                <el-icon aria-hidden="true"><ChatDotRound /></el-icon>
                <span>联系方式</span>
            </button>
            <button v-if="row.exteriorKey && !mine" type="button" @click="$emit('compare', row)">
                <el-icon aria-hidden="true"><Search /></el-icon>
                <span>查看同款</span>
            </button>
            <template v-if="mine && row.status === 'active'">
                <button type="button" :disabled="busy" @click="$emit('edit', row)">
                    <el-icon aria-hidden="true"><EditPen /></el-icon>
                    <span>编辑</span>
                </button>
                <button type="button" :disabled="busy" @click="$emit('status', row, 'sold')">
                    <el-icon aria-hidden="true"><CircleCheck /></el-icon>
                    <span>标为已售</span>
                </button>
                <button type="button" :disabled="busy" @click="$emit('status', row, 'withdrawn')">
                    <el-icon aria-hidden="true"><Remove /></el-icon>
                    <span>撤下</span>
                </button>
            </template>
            <button v-if="row.exteriorKey" type="button" class="compare-price" @click="$emit('compare-price', row)">
                <el-icon aria-hidden="true"><TrendCharts /></el-icon>
                <span>比价</span>
            </button>
        </div>
    </article>
</template>

<script>
import { ChatDotRound, CircleCheck, EditPen, Goods, Remove, Search, TrendCharts, Warning } from "@element-plus/icons-vue";
import dayjs from "dayjs";
import { reportUrl } from "@/service/exterior-market";

const statuses = {
    active: { label: "在售", type: "success" },
    sold: { label: "已售", type: "primary" },
    withdrawn: { label: "已撤下", type: "warning" },
    hidden: { label: "已隐藏", type: "info" },
};
export default {
    name: "MarketListing",
    components: { ChatDotRound, CircleCheck, EditPen, Goods, Remove, Search, TrendCharts, Warning },
    props: { row: { type: Object, required: true }, marketReturn: { type: Object, required: true }, mine: Boolean, busy: Boolean },
    emits: ["contact", "compare", "compare-price", "edit", "status"],
    computed: {
        detailRoute() {
            return {
                name: "exterior-list",
                query: { id: this.row.exteriorKey, from: "market", __env: this.$route.query.__env, __theme: this.$route.query.__theme },
                state: { exteriorMarketReturn: { ...this.marketReturn, saleId: this.row.id } },
            };
        },
        status() {
            return statuses[this.row.status];
        },
        report() {
            return reportUrl(this.row);
        },
        updated() {
            if (!this.row.updated) return "";
            const date = dayjs(this.row.updated);
            return date.isValid() ? date.format("YYYY-MM-DD HH:mm") : "";
        },
    },
};
</script>

<style lang="less" scoped>
@import (reference) "~@/assets/css/design-system/_tokens.less";
.listing {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 14px;
    background: white;
    border: 1px solid @pvx-border;
    border-radius: @pvx-radius-control;
    padding: 18px;
    box-shadow: @pvx-shadow-xs;
}
.listing-main {
    display: flex;
    gap: 12px;
    align-items: center;
}
.portrait {
    flex: none;
    width: 66px;
    height: 66px;
    display: grid;
    place-items: center;
    border-radius: 10px;
    background: @pvx-primary-soft;
    overflow: hidden;
    color: @pvx-primary;
    font-size: 24px;
}
.portrait img {
    width: 100%;
    height: 100%;
    object-fit: contain;
}
.item {
    min-width: 0;
    flex: 1;
}
h3 {
    margin: 5px 0 3px;
    color: @pvx-text-primary;
    font-size: 17px;
    overflow-wrap: anywhere;
}
h3 a {
    color: inherit;

    &:hover,
    &:focus-visible {
        color: @pvx-primary;
        text-decoration: underline;
    }
}
.details,
.actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
}
.status-tag {
    height: 16px;
    padding-inline: 5px;
    font-size: 11px;
}
.verified {
    color: #137763;
    font-size: 11px;
}
.price {
    flex: none;
    font-size: clamp(16px, 1.6vw, 22px);
    color: #9d471c;
}
.price small {
    font-size: 0.62em;
    margin-right: 2px;
}
.details,
.foot {
    color: @pvx-text-secondary;
    font-size: 12px;
}
.note {
    overflow-wrap: anywhere;
    white-space: pre-line;
    font-size: 13px;
    line-height: 1.6;
    margin: 0;
    color: @pvx-text-regular;
}
.foot {
    display: flex;
    align-items: center;
    gap: 8px;
    justify-content: space-between;
    margin-top: auto;
}
.foot a {
    flex: none;
    color: @pvx-text-secondary;
}
.foot a,
.actions button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    white-space: nowrap;

    .el-icon {
        flex: none;
        font-size: 14px;
    }
}
.actions {
    padding-top: 12px;
    border-top: 1px solid @pvx-border-light;
}
.compare-price {
    margin-inline-start: auto;
}
.actions button {
    min-height: 30px;
    padding: 4px 9px;
    border: 0;
    border-radius: 6px;
    cursor: pointer;
    font: inherit;
    font-size: 13px;
    line-height: 18px;
    color: @pvx-text-regular;
    background: @pvx-surface-muted;
}
.actions button:enabled:hover,
.actions .primary {
    color: @pvx-primary-hover;
    background: @pvx-primary-soft;
}
.actions button:disabled {
    opacity: 0.55;
    cursor: not-allowed;
}
</style>
