<template>
    <div class="m-mobile-tradable-list">
        <article
            v-for="item in uniqueItems"
            :key="item.item_id"
            class="m-mobile-good-card"
            role="button"
            tabindex="0"
            @click="goItemPage(item.item_id)"
            @keydown.enter.prevent="goItemPage(item.item_id)"
        >
            <div class="m-mobile-good-card__top">
                <img v-if="item.icon" class="u-icon" :src="iconLink(item.icon)" alt="" loading="lazy" />
                <span v-else class="u-icon u-icon--empty" aria-hidden="true">
                    <el-icon><Goods /></el-icon>
                </span>
                <div class="m-mobile-good-card__info">
                    <div class="m-mobile-good-card__name">{{ item.label || item.item_id }}</div>
                    <div class="m-mobile-good-card__id">{{ item.item_id }}</div>
                </div>
                <div class="m-mobile-good-card__price">
                    <span class="u-price-server-tag">{{ server }}</span>
                    <span v-if="priceLoading && priceMap[item.item_id] === undefined" class="u-price-pending">
                        加载中…
                    </span>
                    <GamePrice
                        v-else-if="priceMap[item.item_id] !== null && priceMap[item.item_id] !== undefined"
                        :price="priceMap[item.item_id]"
                    />
                    <span v-else class="is-null">{{ $t("pages.pvg.price.ui.noPrice") }}</span>
                </div>
                <el-icon class="u-good-arrow"><ArrowRight /></el-icon>
            </div>

            <div class="m-mobile-good-card__trend" @click.stop>
                <PriceTrend
                    :item-id="item.item_id"
                    :label="item.label || item.item_id"
                    :servers="servers"
                    scope-label="跨服均价"
                />
            </div>
        </article>
    </div>
</template>

<script>
import { ArrowRight, Goods } from "@element-plus/icons-vue";
import { iconLink } from "@jx3box/jx3box-common/js/utils";
import GamePrice from "@jx3box/jx3box-ui/src/wiki/GamePrice.vue";
import PriceTrend from "../../goods/PriceTrend.vue";

export default {
    name: "MobileSystemGoodList",
    components: { ArrowRight, GamePrice, Goods, PriceTrend },
    props: {
        items: { type: Array, default: () => [] },
        server: { type: String, default: "" },
        servers: { type: Array, default: () => [] },
        priceMap: { type: Object, default: () => ({}) },
        priceLoading: { type: Boolean, default: false },
    },
    computed: {
        uniqueItems() {
            const seen = new Set();
            return (this.items ?? []).filter((item) => {
                if (!item?.item_id || seen.has(item.item_id)) return false;
                seen.add(item.item_id);
                return true;
            });
        },
    },
    methods: {
        iconLink,
        goItemPage(id) {
            if (this.server) {
                try {
                    sessionStorage.setItem("server_name", this.server);
                } catch (error) {
                    console.warn("[MobileSystemGoodList] failed to persist server_name", error);
                }
            }
            window.location.href = `${location.origin}/item/view/${id}`;
        },
    },
};
</script>

<style lang="less" scoped>
@card-bg: #fff;
@card-bg-dark: #282828;
@border-light: rgba(36, 41, 46, 0.08);
@border-dark: rgba(255, 255, 255, 0.08);
@text-primary: #1c1c1c;
@text-primary-dark: #f3f4f6;
@text-muted: rgba(28, 28, 28, 0.48);
@text-muted-dark: rgba(255, 255, 255, 0.5);

.m-mobile-tradable-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.m-mobile-good-card {
    background-color: @card-bg;
    border: 1px solid @border-light;
    border-radius: 12px;
    padding: 12px;
    cursor: pointer;
    box-sizing: border-box;
    -webkit-tap-highlight-color: transparent;
}

.m-mobile-good-card__top {
    display: flex;
    align-items: center;
    gap: 10px;
}

.u-icon {
    width: 38px;
    height: 38px;
    flex: none;
    border-radius: 8px;
    object-fit: cover;

    &--empty {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: rgba(28, 28, 28, 0.06);
        color: @text-muted;
    }
}

.m-mobile-good-card__info {
    flex: 1;
    min-width: 0;
}

.m-mobile-good-card__name {
    color: @text-primary;
    font-size: 14px;
    font-weight: 700;
    line-height: 1.35;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.m-mobile-good-card__id {
    margin-top: 2px;
    color: @text-muted;
    font-size: 11px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.m-mobile-good-card__price {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 2px;
    flex: none;
    font-size: 12px;
    color: @text-primary;

    .is-null,
    .u-price-pending {
        color: @text-muted;
        font-size: 12px;
    }
}

.u-price-server-tag {
    color: @text-muted;
    font-size: 10px;
}

.u-good-arrow {
    flex: none;
    color: @text-muted;
    font-size: 16px;
}

.m-mobile-good-card__trend {
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px dashed @border-light;

    :deep(.m-market-trend) {
        width: 100%;
        min-height: 44px;
        color: @text-muted;
        font-size: 11px;

        svg {
            display: block;
            width: 100%;
            height: 40px;
            color: #e5a93c;
        }
    }

    :deep(.u-market-trend-caption) {
        color: @text-muted;
        font-size: 11px;
    }

    :deep(.u-market-trend-retry) {
        border: 0;
        background: transparent;
        color: @text-muted;
        font-size: 11px;
        padding: 2px 0;
    }
}

@media (prefers-color-scheme: dark) {
    .m-mobile-good-card {
        background-color: @card-bg-dark;
        border-color: @border-dark;
    }

    .u-icon--empty {
        background: rgba(255, 255, 255, 0.08);
        color: @text-muted-dark;
    }

    .m-mobile-good-card__name,
    .m-mobile-good-card__price {
        color: @text-primary-dark;
    }

    .m-mobile-good-card__id,
    .u-price-server-tag,
    .u-good-arrow,
    .m-mobile-good-card__price .is-null,
    .m-mobile-good-card__price .u-price-pending {
        color: @text-muted-dark;
    }

    .m-mobile-good-card__trend {
        border-top-color: @border-dark;

        :deep(.m-market-trend),
        :deep(.u-market-trend-caption),
        :deep(.u-market-trend-retry) {
            color: @text-muted-dark;
        }
    }
}
</style>
