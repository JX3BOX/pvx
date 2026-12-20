<template>
    <div class="m-title-texts">
        <div v-if="domainInfo || playerTags.length || $slots.tags" class="m-title-badges">
            <span v-if="domainInfo" class="u-domain-tag" :style="appEmbedded ? undefined : domainTagStyle">
                {{ $t(`exterior.domains.${item.domain}`) }}
                <template v-if="slotLabel"> · {{ slotLabel }}</template>
            </span>
            <span
                v-for="badge in playerTags"
                :key="badge.key"
                class="u-player-tag"
                :class="`is-${badge.tone}`"
            >
                {{ badge.label }}
            </span>
            <slot name="tags" />
        </div>
        <h1 class="u-ext-name">{{ item.name || item.game_name || item.key }}</h1>
        <p v-if="item.game_name && item.game_name !== item.name" class="u-game-origin">
            {{ $t("exterior.originalName", { name: item.game_name }) }}
        </p>
    </div>
</template>

<script>
import { DOMAIN_META, SLOT_LABELS, getPlayerTags, localizedExteriorLabel } from "./meta";

export default {
    name: "ExteriorDetailTitle",
    props: {
        item: { type: Object, required: true },
        appEmbedded: Boolean,
    },
    computed: {
        domainInfo() {
            return DOMAIN_META[this.item.domain] || null;
        },
        domainTagStyle() {
            if (!this.domainInfo) return {};
            return {
                color: this.domainInfo.color,
                backgroundColor: this.domainInfo.bg,
            };
        },
        slotLabel() {
            return localizedExteriorLabel(this.$t, SLOT_LABELS[this.item.slot]) || "";
        },
        playerTags() {
            return getPlayerTags(this.item).map((tag) =>
                tag.key.startsWith("game:") ? { ...tag, label: localizedExteriorLabel(this.$t, tag.label) } : tag
            );
        },
    },
};
</script>

<style lang="less" scoped>
@import (reference) "~@/assets/css/design-system/_tokens.less";

.m-title-texts {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.m-title-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.u-domain-tag,
.u-player-tag {
    display: inline-flex;
    align-items: center;
    padding: 2px 9px;
    border-radius: @pvx-radius-pill;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.4;
}

.u-player-tag {
    &.is-rose {
        color: #be123c;
        background: #fff1f2;
    }

    &.is-amber {
        color: #b45309;
        background: #fffbeb;
    }

    &.is-emerald {
        color: #047857;
        background: #ecfdf5;
    }

    &.is-teal {
        color: #0f766e;
        background: #f0fdfa;
    }

    &.is-indigo {
        color: #4338ca;
        background: #eef2ff;
    }

    &.is-sky {
        color: #0369a1;
        background: #f0f9ff;
    }

    &.is-violet {
        color: #6d28d9;
        background: #f5f3ff;
    }

    &.is-slate {
        color: #475569;
        background: #f1f5f9;
    }
}

.u-ext-name {
    margin: 0;
    font-size: 32px;
    font-weight: 750;
    line-height: 1.3;
    color: @pvx-text-primary;
    word-break: break-word;

    @media (max-width: @phone) {
        font-size: 22px;
    }
}

.u-game-origin {
    margin: 0;
    font-size: 13px;
    color: @pvx-text-secondary;
}
</style>
