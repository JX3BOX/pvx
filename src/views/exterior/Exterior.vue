<template>
    <CommonHeader v-if="!isAppEmbedded" />
    <Nav v-if="!isAppEmbedded" @statusChange="navStatusClass = $event" />
    <Main
        class="c-pvx-exterior-main"
        :class="[navStatusClass, { 'is-app-embedded': isAppEmbedded }]"
        :without-right="true"
        :without-left="true"
        :without-bread="true"
    >
        <div class="m-main p-exterior" :class="{ 'is-studio': isStudio }">
            <PvxPageShell class="m-exterior-shell" :class="shellModifierClass" :full-height="!isStudio">
                <router-view v-slot="{ Component }">
                    <keep-alive :include="cachedViews">
                        <component
                            v-if="detailId || showId"
                            :is="detailView"
                            :key="showId"
                            :detail-id="detailId"
                            :show-id="showId"
                        />
                        <component v-else :is="appView || Component" :key="routeViewKey" />
                    </keep-alive>
                </router-view>
            </PvxPageShell>
        </div>
        <PvxBacktop class="u-exterior-backtop" color="#fff" bgColor="#5b5cf5" />
    </Main>
    <CommonFooter v-if="!isAppEmbedded" />
</template>

<script>
import { defineAsyncComponent } from "vue";
import Nav from "@/components/Nav_v5.vue";
import PvxBacktop from "@/components/PvxBacktop.vue";
import PvxPageShell from "@/components/design/PvxPageShell.vue";

const ExteriorSingle = defineAsyncComponent(() => import("./Single.vue"));
const ExteriorAppSingle = defineAsyncComponent(() => import("./AppSingle.vue"));
const appViews = {
    "exterior-list": defineAsyncComponent(() => import("./AppList.vue")),
    "exterior-market": defineAsyncComponent(() => import("./AppMarket.vue")),
    "exterior-studio": defineAsyncComponent(() => import("./AppStudio.vue")),
    "exterior-house": defineAsyncComponent(() => import("./AppHouse.vue")),
};

export default {
    name: "Exterior",
    components: {
        Nav,
        PvxBacktop,
        PvxPageShell,
    },
    data() {
        return { navStatusClass: "is-regular" };
    },
    computed: {
        isAppEmbedded() {
            return this.$route.query.__env === "app";
        },
        isStudio() {
            return this.$route.name === "exterior-studio";
        },
        detailId() {
            const { name, query } = this.$route;
            return name === "exterior-list" && typeof query.id === "string" ? query.id : "";
        },
        showId() {
            const { name, query } = this.$route;
            if (name !== "exterior-list" || this.detailId || typeof query.show !== "string") return "";
            return /^[1-9]\d*$/.test(query.show) ? query.show : "";
        },
        detailView() {
            return this.isAppEmbedded ? ExteriorAppSingle : ExteriorSingle;
        },
        appView() {
            return this.isAppEmbedded ? appViews[this.$route.name] : null;
        },
        cachedViews() {
            // 仅在黑市和卖单关联的外观详情之间保留已追加的列表。
            const { name, query } = this.$route;
            const keepMarket = name === "exterior-market" || (this.detailId && query.from === "market");
            return this.isAppEmbedded && keepMarket
                ? "ExteriorList,ExteriorAppList,ExteriorAppMarket"
                : "ExteriorList,ExteriorAppList";
        },
        routeViewKey() {
            return `${this.$route.name}:${this.isAppEmbedded ? "app" : "web"}`;
        },
        shellModifierClass() {
            if (this.isStudio) return "m-exterior-shell--studio";
            if (this.$route.name === "exterior-house") return "m-exterior-shell--house";
            return this.detailId || this.showId ? "m-exterior-shell--detail" : "m-exterior-shell--list";
        },
    },
};
</script>

<style lang="less">
@import "~@/assets/css/app.less";
@import "~@/assets/css/modules/exterior-app-theme.less";
@import (reference) "~@/assets/css/design-system/_tokens.less";

// 下拉选项挂载在 body 上，需要与页面内控件使用同一套主题色。
:root:has(.p-exterior) {
    --el-color-primary: @pvx-primary;
    --el-color-primary-dark-2: @pvx-primary-hover;
    each(3 5 7 8 9, {
        --el-color-primary-light-@{value}: mix(white, @pvx-primary, (@value * 10%));
    });
}

.c-main.c-pvx-exterior-main.is-app-embedded {
    margin-top: 0;
}

.c-pvx-exterior-main .m-main.p-exterior {
    padding: 0;
    background: #f6f8fa;

    &.is-studio {
        min-height: 0;
    }
}

.p-exterior .m-exterior-shell--list > div {
    max-width: none;
    padding: 26px 30px 44px;

    @media (max-width: @ipad) {
        padding: 20px 18px 36px;
    }

    @media (max-width: @phone) {
        padding: 14px 12px 28px;
    }
}

.is-app-embedded .p-exterior .m-exterior-shell--list > div,
.is-app-embedded .p-exterior .m-exterior-shell--detail > div,
.is-app-embedded .p-exterior .m-exterior-shell--studio > div,
.is-app-embedded .p-exterior .m-exterior-shell--house > div {
    padding: 0;
}

.p-exterior .m-exterior-shell--house > div,
.p-exterior .m-exterior-shell--detail > div {
    max-width: none;
}

.p-exterior .m-exterior-shell--studio > div {
    max-width: none;
    width: 100%;
    padding: 16px;

    @media (max-width: @ipad) {
        padding: @pvx-space-2;
    }

    @media (max-width: @phone) {
        padding: @pvx-space-1;
    }
}

.el-drawer__header.m-exterior-drawer-header {
    margin-bottom: 0;
    padding: @pvx-space-2 clamp(@pvx-space-2, 4vw, @pvx-space-4);
    border-bottom: 1px solid @pvx-border;
    background: @pvx-surface;

    .el-drawer__close-btn {
        display: grid;
        width: 32px;
        height: 32px;
        place-items: center;
        border-radius: @pvx-radius-small;
        color: @pvx-text-secondary;

        &:hover,
        &:focus-visible {
            color: @pvx-primary-hover;
            background: @pvx-primary-soft;
        }
    }
}

.el-drawer__body.m-exterior-drawer-body {
    padding: clamp(@pvx-space-2, 4vw, @pvx-space-4);
    background: @pvx-surface-muted;
}
</style>
