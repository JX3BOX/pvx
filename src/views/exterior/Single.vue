<template>
    <div class="m-ext-single-page">
        <ExteriorBackNav
            show-favorites
            show-warehouse
            :back-label="$t('exterior.backToList')"
            :to="listRoute"
            @open-favorites="favoritesVisible = true"
        />
        <ExteriorStarDrawer v-model="favoritesVisible" view="favorites" @select="favoritesVisible = false" />

        <PvxSurface v-if="detailLoading || detailError" v-loading="detailLoading" padding="medium" class="m-ext-detail-state min-h-64">
            <PvxEmptyState v-if="detailError" :title="$t('exterior.loadError')" :description="detailError" illustrated>
                <template #action>
                    <el-button type="primary" @click="loadDetail(detailId)">{{ $t("exterior.retry") }}</el-button>
                </template>
            </PvxEmptyState>
        </PvxSurface>

        <ExteriorDetail
            v-else-if="detail"
            :key="detail.key"
            :item="detail"
            :preview-mode="previewMode"
            @update:preview-mode="setPreviewMode"
        />
    </div>
</template>

<script>
import ExteriorBackNav from "@/components/exterior/ExteriorBackNav.vue";
import ExteriorDetail from "@/components/exterior/ExteriorDetail.vue";
import ExteriorStarDrawer from "@/components/exterior/ExteriorStarDrawer.vue";
import PvxEmptyState from "@/components/design/PvxEmptyState.vue";
import PvxSurface from "@/components/design/PvxSurface.vue";
import pageOptions from "./shared/single-options";

export default {
    name: "ExteriorSingle",
    components: { ExteriorBackNav, ExteriorDetail, ExteriorStarDrawer, PvxEmptyState, PvxSurface },
    mixins: [pageOptions],
};
</script>

<style scoped lang="less" src="./shared/single.less"></style>
