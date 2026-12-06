<template>
    <div class="m-ext-single-page" :class="appThemeClass">
        <nav class="m-ext-app-page-nav">
            <router-link class="u-ext-app-page-nav-button" :to="listRoute" :aria-label="$t('exterior.backToList')">
                <ArrowLeft aria-hidden="true" />
            </router-link>
            <component :is="showModelTitle ? 'h1' : 'span'" class="u-ext-app-page-nav-title">{{ navTitle }}</component>
            <button
                type="button"
                class="u-ext-app-page-nav-button is-more"
                :class="{ 'is-open': moreVisible }"
                :aria-label="$t('exterior.more')"
                :aria-expanded="moreVisible"
                :disabled="!detail"
                aria-haspopup="dialog"
                @click="moreVisible = true"
            >
                <MoreFilled aria-hidden="true" />
            </button>
        </nav>
        <ExteriorStarDrawer v-model="favoritesVisible" :class="appThemeClass" view="favorites" @select="favoritesVisible = false" />

        <div v-if="detailLoading" class="m-ext-app-detail-skeleton" :aria-label="$t('exterior.star.loading')" role="status">
            <div></div>
            <div></div>
        </div>
        <PvxSurface v-else-if="detailLoading || detailError" v-loading="detailLoading" padding="medium" class="m-ext-detail-state min-h-64">
            <PvxEmptyState v-if="detailError" :title="$t('exterior.loadError')" :description="detailError" illustrated>
                <template #action>
                    <el-button type="primary" @click="loadDetail(detailId)">{{ $t("exterior.retry") }}</el-button>
                </template>
            </PvxEmptyState>
        </PvxSurface>

        <ExteriorAppDetail
            v-else-if="detail"
            :key="detail.key"
            v-model:more-visible="moreVisible"
            :item="detail"
            :preview-mode="previewMode"
            :app-theme-class="appThemeClass"
            @update:preview-mode="setPreviewMode"
            @navigate="openSheetDestination"
        />
    </div>
</template>

<script>
import appThemeOptions from "./shared/app-theme-options";
import { ArrowLeft, MoreFilled } from "@element-plus/icons-vue";
import ExteriorAppDetail from "@/components/exterior/ExteriorAppDetail.vue";
import ExteriorStarDrawer from "@/components/exterior/ExteriorStarDrawer.vue";
import PvxEmptyState from "@/components/design/PvxEmptyState.vue";
import PvxSurface from "@/components/design/PvxSurface.vue";
import pageOptions from "./shared/single-options";

export default {
    name: "ExteriorAppSingle",
    components: { ArrowLeft, ExteriorAppDetail, ExteriorStarDrawer, MoreFilled, PvxEmptyState, PvxSurface },
    mixins: [pageOptions, appThemeOptions],
    computed: {
        showModelTitle() {
            return this.previewMode === "model" && Boolean(this.detail);
        },
        navTitle() {
            if (!this.showModelTitle) return this.$t("exterior.detailTitle");
            return this.detail.name || this.detail.game_name || this.detail.key;
        },
    },
    methods: {
        openSheetDestination(destination) {
            if (destination === "house") this.$router.push({ name: "exterior-house" });
            if (destination === "favorites") this.favoritesVisible = true;
        },
    },
};
</script>

<style scoped lang="less" src="./shared/single.less"></style>

<style lang="less" src="@/assets/css/modules/exterior-app-detail.less"></style>
