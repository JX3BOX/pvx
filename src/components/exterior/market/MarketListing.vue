<template>
    <article :id="'market-sale-' + row.id" class="listing">
        <div class="listing-main">
            <component
                :is="row.exteriorKey ? 'router-link' : 'div'"
                :to="row.exteriorKey ? detailRoute : undefined"
                :aria-label="row.name"
                class="portrait"
            >
                <ExteriorCover :src="row.image" :size="72" />
            </component>
            <div class="item">
                <div class="item-info">
                    <div v-if="row.verified" class="verified">已实名</div>
                    <h2>
                        <router-link v-if="row.exteriorKey" :to="detailRoute">{{ row.name }}</router-link>
                        <template v-else>{{ row.name }}</template>
                    </h2>
                    <div class="details">
                        <el-tag v-if="mine && status" class="status-tag" :type="status.type" size="small" effect="light">
                            {{ status.label }}
                        </el-tag>
                        <span class="server">{{ row.server || "不限区服" }}</span>
                        <span v-if="row.category">{{ row.category }}</span>
                        <span v-if="row.quantity">数量 <b>{{ row.quantity }}</b></span>
                    </div>
                </div>
                <strong class="price">
                    <template v-if="row.price != null && row.price !== ''">
                        <small>¥</small>{{ Number(row.price).toLocaleString("zh-CN", { maximumFractionDigits: 2 }) }}
                    </template>
                    <template v-else>面议</template>
                </strong>
            </div>
            <p v-if="row.note" class="note">{{ row.note }}</p>
            <div class="foot">
                <div class="seller">
                    <el-avatar :size="32" :src="row.avatar ? showAvatar(row.avatar) : ''">
                        {{ String(row.author || "卖家").slice(0, 1) }}
                    </el-avatar>
                    <div class="identity">
                        <b :title="row.author">{{ row.author || "卖家" }}</b>
                        <time v-if="updated">{{ updated }}</time>
                    </div>
                </div>
                <a
                    v-if="!mine && report"
                    class="report"
                    :href="report"
                    target="_blank"
                    rel="noopener noreferrer"
                    title="在反馈中心举报此卖单"
                >
                    <el-icon aria-hidden="true"><Warning /></el-icon>
                    <span>举报</span>
                </a>
                <div class="actions">
                    <el-button round v-if="!mine && (row.qq || row.wechat)" type="primary" @click="$emit('contact', row)">
                        <template #icon><ChatDotRound aria-hidden="true" /></template>
                        联系方式
                    </el-button>
                    <el-button round v-if="row.exteriorKey && !mine" @click="$emit('compare', row)">
                        <template #icon><Search aria-hidden="true" /></template>
                        查看同款
                    </el-button>
                    <template v-if="mine && row.status === 'active'">
                        <el-button round :disabled="busy" @click="$emit('edit', row)">
                            <template #icon><EditPen aria-hidden="true" /></template>
                            编辑
                        </el-button>
                        <el-button round :disabled="busy" @click="$emit('status', row, 'sold')">
                            <template #icon><CircleCheck aria-hidden="true" /></template>
                            标为已售
                        </el-button>
                        <el-button round :disabled="busy" @click="$emit('status', row, 'withdrawn')">
                            <template #icon><Remove aria-hidden="true" /></template>
                            撤下
                        </el-button>
                    </template>
                    <el-button round v-if="row.exteriorKey" class="compare-price" @click="$emit('compare-price', row)">
                        <template #icon><TrendCharts aria-hidden="true" /></template>
                        比价
                    </el-button>
                </div>
            </div>
        </div>
    </article>
</template>

<script>
import { ChatDotRound, CircleCheck, EditPen, Remove, Search, TrendCharts, Warning } from "@element-plus/icons-vue";
import { showAvatar } from "@jx3box/jx3box-common/js/utils";
import ExteriorCover from "@/components/exterior/ExteriorCover.vue";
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
    components: { ChatDotRound, CircleCheck, EditPen, ExteriorCover, Remove, Search, TrendCharts, Warning },
    props: { row: { type: Object, required: true }, marketReturn: { type: Object, required: true }, mine: Boolean, busy: Boolean },
    emits: ["contact", "compare", "compare-price", "edit", "status"],
    methods: { showAvatar },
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
    container-type: inline-size;
    min-width: 0;
    overflow: hidden;
    border: 1px solid @pvx-border;
    border-radius: @pvx-radius-card;
    background: @pvx-surface;
    box-shadow: @pvx-shadow-xs;
    transition: border-color @pvx-duration-normal, box-shadow @pvx-duration-normal;

    &:hover,
    &:focus-within {
        border-color: @pvx-border-focus;
        box-shadow: 0 4px 14px fade(@pvx-primary, 10%);
    }
}

.listing-main {
    --inset: 16px;
    display: grid;
    grid-template-columns: min(36%, 164px) minmax(0, 1fr);
    grid-template-rows: auto 1fr auto;
    height: 100%;
    overflow-wrap: anywhere;
}

.portrait {
    position: relative;
    display: grid;
    place-items: center;
    min-height: 144px;
    background: url("~@/assets/img/exterior/card-bg.webp") center / cover;
    overflow: hidden;
    text-decoration: none;

    :deep(> img) {
        position: absolute;
        width: 100%;
        height: 100%;
        object-fit: contain;
    }

    // 没有外观大图时，卖单封面可能是游戏物品的小图标。
    :deep(> img[src*="/icon/"]) {
        width: min(60%, 72px);
        height: auto;
        border-radius: @pvx-radius-control;
        box-shadow: 0 0 0 3px fade(@pvx-surface, 85%), 0 6px 16px fade(@pvx-text-primary, 18%);
    }

    @media (hover: hover) and (prefers-reduced-motion: no-preference) {
        :deep(> img) {
            transition: transform 0.3s @pvx-ease-standard;
        }

        &:any-link:hover :deep(> img) {
            transform: scale(1.04);
        }
    }
}

.item {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: @pvx-space-1;
    padding: var(--inset);
    background: @pvx-surface-muted;
}

h2 {
    margin: 0 0 @pvx-space-1;
    color: @pvx-text-primary;
    font-size: 18px;
    font-weight: 600;
    line-height: 1.4;
}

h2 a {
    color: inherit;
    text-decoration: none;

    &:hover,
    &:focus-visible {
        color: @pvx-primary-hover;
    }
}

.details,
.seller,
.actions {
    display: flex;
    align-items: center;
    gap: @pvx-space-1;
    font-size: 13px;
    color: @pvx-text-secondary;
}

.details,
.actions {
    flex-wrap: wrap;
}

.details {
    row-gap: 4px;

    .server {
        padding: 2px 7px;
        border-radius: 6px;
        background: @pvx-primary-soft;
        color: @pvx-primary-hover;
    }

    b {
        color: @pvx-text-regular;
    }
}

.verified {
    color: #137763;
    font-size: 11px;
}

.price {
    color: @pvx-primary;
    font-size: clamp(18px, 7cqi, 24px);
    font-weight: 700;
    line-height: 1.3;
    font-variant-numeric: tabular-nums;

    small {
        margin-right: 2px;
        font-size: 0.65em;
    }
}

.note,
.foot {
    grid-column: 1 / -1;
    margin: 0 var(--inset);
}

.note {
    grid-row: 2;
    padding-top: var(--inset);
    white-space: pre-line;
    font-size: 14px;
    line-height: 1.7;
    color: @pvx-text-regular;
}

.foot {
    display: flex;
    grid-row: 3;
    align-items: center;
    flex-wrap: wrap;
    gap: @pvx-space-2;
    padding-block: var(--inset);
}

.seller {
    flex: 1;
    min-width: 0;

    .el-avatar {
        flex: none;
        color: @pvx-primary;
        background: @pvx-primary-soft;
    }

    .identity {
        min-width: 0;
    }

    b {
        display: block;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        color: @pvx-text-primary;
        font-size: 14px;
    }

    time {
        font-size: 12px;
    }
}

.report {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-height: 36px;
    color: @pvx-text-secondary;
    font-size: 13px;
    text-decoration: none;
    transition: color @pvx-duration-fast;

    &:hover,
    &:focus-visible {
        color: @pvx-danger;
    }
}

.actions {
    flex-basis: 100%;
    padding-top: @pvx-space-2;
    border-top: 1px solid @pvx-border-light;

    .el-button {
        flex: 1 0 auto;
        height: 36px;
        margin: 0;
        padding-inline: @pvx-space-2;
        font-size: 13px;
    }

    &:empty {
        display: none;
    }
}

@container (max-width: 380px) {
    .listing-main {
        --inset: 12px;
    }

    .actions {
        gap: 4px;

        .el-button {
            padding-inline: 4px;
            font-size: 12px;
        }

        :deep(.el-icon + span) {
            margin-inline-start: 3px;
        }
    }
}

@container (min-width: 560px) {
    .listing-main {
        --inset: 20px;
        grid-template-columns: 26% minmax(0, 1fr);
        background: @pvx-surface-muted;
    }

    .portrait {
        grid-row: 1 / 3;
        min-height: 160px;
    }

    .item {
        flex-direction: row;
        justify-content: space-between;
        align-items: flex-start;
        padding-bottom: 0;
    }

    h2 {
        font-size: 20px;
    }

    .price {
        flex: none;
        max-width: 55%;
        font-size: 26px;
    }

    .note {
        grid-column: 2;
        padding-block: @pvx-space-3;
    }

    .foot {
        flex-wrap: nowrap;
        margin: 0;
        padding: @pvx-space-3 var(--inset);
        background: @pvx-surface;
        border-top: 1px solid @pvx-border;
    }

    .report + .actions::before {
        content: "";
        height: 14px;
        margin-inline-end: 4px;
        border-inline-start: 1px solid @pvx-border;
    }

    .actions {
        flex-basis: auto;
        padding: 0;
        border: 0;
    }
}

@container (min-width: 760px) {
    .listing-main {
        --inset: 24px;
        grid-template-columns: clamp(176px, 23%, 340px) minmax(0, 1fr);
    }

    .portrait {
        grid-row: 1 / -1;
        min-height: 220px;
    }

    h2 {
        font-size: 22px;
    }

    .price {
        font-size: 28px;
    }

    .foot {
        grid-column: 2;
    }

    .actions .el-button {
        padding-inline: @pvx-space-3;
        font-size: 14px;
    }
}
</style>
