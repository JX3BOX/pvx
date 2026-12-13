<template>
    <PvxSurface tag="nav" padding="small" radius="medium" class="m-ext-single-nav">
        <router-link v-slot="{ href, navigate }" :to="to" custom>
            <PvxActionButton class="m-ext-single-nav__back" variant="light" :href="href" @click="navigate">
                <ArrowLeft class="size-4" />{{ backLabel || $t("exterior.back") }}
            </PvxActionButton>
        </router-link>
        <div v-if="showFavorites || showWarehouse" class="m-ext-single-nav__actions">
            <PvxActionButton v-if="showFavorites" variant="light" aria-haspopup="dialog" @click="$emit('open-favorites')">
                <Star class="size-4" aria-hidden="true" />{{ $t("exterior.star.favorites") }}
            </PvxActionButton>
            <PvxActionButton v-if="showWarehouse" variant="light" aria-haspopup="dialog" @click="$emit('open-warehouse')">
                <Box class="size-4" aria-hidden="true" />{{ $t("exterior.warehouse.title") }}
            </PvxActionButton>
        </div>
    </PvxSurface>
</template>

<script>
import { ArrowLeft, Box, Star } from "@element-plus/icons-vue";
import PvxActionButton from "@/components/design/PvxActionButton.vue";
import PvxSurface from "@/components/design/PvxSurface.vue";

export default {
    components: { ArrowLeft, Box, Star, PvxActionButton, PvxSurface },
    emits: ["open-favorites", "open-warehouse"],
    props: {
        to: { type: Object, required: true },
        backLabel: { type: String, default: "" },
        showFavorites: Boolean,
        showWarehouse: Boolean,
    },
};
</script>

<style lang="less" scoped>
@import (reference) "~@/assets/css/design-system/_tokens.less";

.m-ext-single-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: @pvx-space-3;
    min-height: 64px;
    padding: @pvx-space-3 @pvx-space-4;
    border-color: fade(@pvx-border, 80%);
    box-shadow: @pvx-shadow-xs;

    @media (max-width: @phone) {
        min-height: 56px;
        padding: @pvx-space-2;
    }

    &__actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: @pvx-space-2;
        margin-inline-start: auto;
    }

    &__back {
        min-width: 96px;
        min-height: 40px;
        padding: 0 @pvx-space-3;
        border-radius: @pvx-radius-control;
        color: @pvx-text-regular;

        @media (max-width: @phone) {
            min-width: 0;
            padding: 0 @pvx-space-2;
            font-size: 13px;
        }
    }

    &__actions > a, &__actions > button {
        min-width: 96px;
        padding-inline: @pvx-space-3;
        color: @pvx-primary;
        border-color: @pvx-border-focus;
        background: @pvx-primary-soft;
        &:hover, &:focus-visible {
            color: @pvx-text-inverse;
            border-color: @pvx-primary;
            background: @pvx-primary;
        }
        border-radius: @pvx-radius-control;
    }
}
</style>
