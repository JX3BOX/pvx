<template>
    <div class="m-ext-single-page">
        <ExteriorBackNav
            show-favorites
            show-warehouse
            :back-label="backLabel"
            :to="listRoute"
            @open-favorites="favoritesVisible = true"
            @open-warehouse="warehouseVisible = true"
        />
        <ExteriorStarDrawer v-model="favoritesVisible" view="favorites" @select="favoritesVisible = false" />

        <el-drawer
            v-model="warehouseVisible"
            :title="$t('exterior.warehouse.title')"
            header-class="m-exterior-drawer-header"
            body-class="m-exterior-drawer-body"
            size="min(100%, 1040px)"
            direction="rtl"
            append-to-body
            destroy-on-close
        >
            <template #header="{ titleId }">
                <div class="flex min-w-0 items-center gap-2.5">
                    <span class="grid size-8 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                        <Box class="size-4" aria-hidden="true" />
                    </span>
                    <h2 :id="titleId" class="m-0 text-base font-semibold text-slate-800">{{ $t("exterior.warehouse.title") }}</h2>
                </div>
            </template>
            <ExteriorHouse embedded @select="warehouseVisible = false" />
        </el-drawer>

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
            :is-pro="isPro"
            :preview-mode="previewMode"
            @update:preview-mode="setPreviewMode"
        />
    </div>
</template>

<script>
import { defineAsyncComponent } from "vue";
import { Box } from "@element-plus/icons-vue";
import ExteriorBackNav from "@/components/exterior/ExteriorBackNav.vue";
import ExteriorDetail from "@/components/exterior/ExteriorDetail.vue";
import ExteriorStarDrawer from "@/components/exterior/ExteriorStarDrawer.vue";
import PvxEmptyState from "@/components/design/PvxEmptyState.vue";
import PvxSurface from "@/components/design/PvxSurface.vue";
import pageOptions from "./shared/single-options";

export default {
    name: "ExteriorSingle",
    data() {
        return { warehouseVisible: false };
    },
    components: { Box, ExteriorHouse: defineAsyncComponent(() => import("./House.vue")), ExteriorBackNav, ExteriorDetail, ExteriorStarDrawer, PvxEmptyState, PvxSurface },
    mixins: [pageOptions],
};
</script>

<style scoped lang="less" src="./shared/single.less"></style>
