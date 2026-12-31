<template>
    <div class="m-ext-detail">

        <ExteriorAppSheet
            :model-value="moreVisible"
            class="m-ext-detail-actions-sheet"
            :class="appThemeClass"
            :show-ranking="false"
            mode="more"
            @update:model-value="$emit('update:moreVisible', $event)"
            @navigate="openSheetDestination"
        >
            <template v-if="!item.local_preview" #actions="{ choose }">
                <button type="button" :disabled="starBusy" @click="choose('toggle-star')">
                    <StarFilled v-if="starred" aria-hidden="true" />
                    <Star v-else aria-hidden="true" />
                    <span>
                        {{ $t(starLabel) }}
                        <span v-if="favoriteCount > 0"> · {{ favoriteCount }}</span>
                    </span>
                </button>
                <button type="button" aria-haspopup="dialog" @click="choose('add-to-warehouse')">
                    <Box aria-hidden="true" />{{ $t("exterior.warehouse.add") }}
                </button>
                <button v-if="canPreviewModel" type="button" @click="choose('try-on')">
                    <View aria-hidden="true" />{{ $t("exterior.studio.enterDetail") }}
                </button>
            </template>
        </ExteriorAppSheet>

        <ExteriorWarehouseEntryDialog
            ref="warehouseEntry"
            :app-theme-class="appThemeClass"
            :preferred-role="preferredRole"
            fixed-exterior
        />

        <!-- 主舞台 + 核心资料区 -->
        <PvxSurface padding="medium" class="m-ext-hero">
            <div class="m-ext-preview-panel">
                <div class="m-ext-stage-bar">
                    <div class="m-mode-switch" role="tablist" :aria-label="$t('exterior.preview')">
                        <button
                            type="button"
                            role="tab"
                            class="u-mode-btn"
                            :class="{ 'is-active': !showModel }"
                            :aria-selected="!showModel"
                            @click="$emit('update:previewMode', 'image')"
                        >
                            <el-icon><Picture /></el-icon>
                            <span>{{ $t("exterior.staticPreview") }}</span>
                        </button>
                        <button
                            v-if="canPreviewModel"
                            type="button"
                            role="tab"
                            class="u-mode-btn"
                            :class="{ 'is-active': showModel }"
                            :aria-selected="showModel"
                            @click="$emit('update:previewMode', 'model')"
                        >
                            <el-icon><View /></el-icon>
                            <span>{{ $t("exterior.modelPreview") }}</span>
                        </button>
                    </div>
                </div>

                <!-- 左侧：视觉展示舞台（高清图集 / 3D 试穿无缝切换） -->
                <section class="m-ext-stage-col">
                    <div class="m-ext-stage-frame" :class="{ 'is-3d': showModel }">
                        <template v-if="mountPreview">
                            <slot name="preview-3d" :item="item" :body-type="activeCoverRole">
                                <ExteriorModelPreview
                                    v-if="!item.local_preview"
                                    v-show="showModel"
                                    :active="showModel"
                                    :item="item"
                                    :initial-role="activeCoverRole"
                                    app-embedded
                                    :graph-nodes="graphNodes"
                                    :graph-edges="graphEdges"
                                    @back-to-image="$emit('update:previewMode', 'image')"
                                    @role-change="onModelRoleChange"
                                />
                            </slot>
                        </template>

                        <template v-if="!showModel">
                            <div class="m-ext-gallery-viewport">
                                <div
                                    v-if="activeMedia"
                                    ref="stageGallery"
                                    class="m-ext-gallery-track"
                                    :class="{ 'is-swipeable': hasSwipeGallery }"
                                    @scroll.passive="onStageGalleryScroll"
                                >
                                    <el-image
                                        v-for="media in hasSwipeGallery ? stageMediaList : [activeMedia]"
                                        :key="hasSwipeGallery ? media.id : media.url"
                                        :src="media.url"
                                        :alt="hasSwipeGallery ? media.label : item.name"
                                        :loading="hasSwipeGallery && media.id !== activeMedia.id ? 'lazy' : undefined"
                                        role="button"
                                        :tabindex="media.id === activeMedia.id ? 0 : undefined"
                                        :aria-hidden="hasSwipeGallery && media.id !== activeMedia.id ? true : undefined"
                                        fit="contain"
                                        preview-teleported
                                        class="m-ext-stage-img"
                                        @click="openAppPreview(media)"
                                        @keydown.enter.prevent="openAppPreview(media)"
                                        @keydown.space.prevent="openAppPreview(media)"
                                    >
                                        <template #error>
                                            <ExteriorCover class="m-ext-stage-fallback" />
                                        </template>
                                    </el-image>
                                </div>
                                <ExteriorCover v-else class="m-ext-stage-fallback" />
                                <template v-if="hasSwipeGallery">
                                    <button
                                        type="button"
                                        class="u-stage-arrow is-prev"
                                        :aria-label="$t('exterior.previousPage')"
                                        @click="stepStageMedia(-1)"
                                    >
                                        <ArrowLeft aria-hidden="true" />
                                    </button>
                                    <button
                                        type="button"
                                        class="u-stage-arrow is-next"
                                        :aria-label="$t('exterior.nextPage')"
                                        @click="stepStageMedia(1)"
                                    >
                                        <ArrowRight aria-hidden="true" />
                                    </button>
                                </template>
                                <div class="m-ext-gallery-overlay">
                                    <ExteriorDetailTitle :item="item" app-embedded>
                                        <template v-if="activeMedia" #tags>
                                            <span class="u-stage-media-tag">{{ activeMedia.label }}</span>
                                        </template>
                                    </ExteriorDetailTitle>
                                    <div v-if="hasSwipeGallery && stageMediaList.length <= 8" class="m-ext-stage-dots" aria-hidden="true">
                                        <span v-for="media in stageMediaList" :key="media.id" :class="{ 'is-active': media.id === activeMedia.id }" />
                                    </div>
                                    <span v-else-if="hasSwipeGallery" class="u-stage-counter" aria-hidden="true">
                                        {{ activeStageIndex + 1 }} / {{ stageMediaList.length }}
                                    </span>
                                </div>
                            </div>
                            <div v-if="activeMedia" ref="appPreviewSources" hidden>
                                <img
                                    v-for="media in stageMediaList"
                                    :key="media.id"
                                    :data-preview-src="media.url"
                                    :alt="media.label"
                                />
                            </div>
                        </template>
                    </div>
                </section>
            </div>

            <!-- 外观资料 -->
            <section class="m-ext-info-col">
                <PvxSectionHeader :title="$t('exterior.details')" />
                <!-- 核心状态三格卡片 -->
                <div class="m-ext-facts">
                    <div class="u-fact-card">
                        <span class="u-fact-label">{{ $t("exterior.price") }}</span>
                        <div v-if="formattedPrices.length" class="u-fact-prices">
                            <span v-for="price in formattedPrices" :key="price" class="u-price-val">
                                {{ price }}
                            </span>
                        </div>
                        <span v-else class="u-fact-val is-muted">{{ $t("exterior.noDirectPrice") }}</span>
                    </div>

                    <div class="u-fact-card">
                        <span class="u-fact-label">{{ $t("exterior.obtainable") }}</span>
                        <span
                            class="u-fact-val"
                            :class="item.obtainable === true ? 'is-good' : item.obtainable === false ? 'is-muted' : ''"
                        >
                            {{ obtainableText }}
                        </span>
                    </div>

                    <div class="u-fact-card">
                        <span class="u-fact-label">{{ $t("exterior.tradable") }}</span>
                        <div class="u-fact-trade-tags">
                            <span class="u-fact-val" :class="item.tradable_item ? 'is-good' : 'is-muted'">
                                {{ item.tradable_item ? $t("exterior.tradableYes") : $t("exterior.tradableNo") }}
                            </span>
                            <span
                                v-if="item.wbl_tradable !== undefined"
                                class="u-fact-val"
                                :class="item.wbl_tradable ? 'is-wbl' : 'is-muted'"
                            >
                                {{ item.wbl_tradable ? $t("exterior.wblTradableYes") : $t("exterior.wblTradableNo") }}
                            </span>
                        </div>
                    </div>

                    <div v-if="useRewardsSummary" class="u-fact-card">
                        <span class="u-fact-label">{{ $t("exterior.useRewards") }}</span>
                        <div class="u-fact-reward-wrap">
                            <span class="u-fact-val is-reward">{{ useRewardsSummary.text }}</span>
                            <span v-if="useRewardsSummary.sub" class="u-fact-sub">{{ useRewardsSummary.sub }}</span>
                        </div>
                    </div>
                </div>

                <!-- 礼盒部位实穿积分明细 -->
                <div v-if="useRewardParts.length" class="m-ext-section-box m-ext-rewards-box">
                    <div class="u-box-label">{{ $t("exterior.useRewardsBreakdown") }}</div>
                    <ul class="m-reward-list">
                        <li v-for="part in useRewardParts" :key="part.key" class="u-reward-row">
                            <router-link
                                v-if="part.targetKey"
                                :to="{ name: 'exterior-list', query: { id: part.targetKey, view: $route.query.view } }"
                                class="u-reward-name is-link"
                            >
                                {{ part.name }}
                            </router-link>
                            <span v-else class="u-reward-name">{{ part.name }}</span>
                            <span class="u-reward-val">
                                <span v-if="part.multipleText" class="u-reward-mult">{{ part.multipleText }}</span>
                                <span class="u-reward-pts">{{ part.pointsText }}</span>
                            </span>
                        </li>
                    </ul>
                    <div v-if="useRewardsTotalText" class="u-reward-total">
                        <span>{{ $t("exterior.useRewardsTotal") }}</span>
                        <strong>{{ useRewardsTotalText }}</strong>
                    </div>
                    <p v-else-if="useRewards?.is_choice" class="u-reward-hint">{{ $t("exterior.useRewardsChoiceHint") }}</p>
                </div>

                <!-- 所属系列与关联礼盒（帮助玩家一眼看懂非商城直购外观的出处） -->
                <div v-if="quickParentLinks.length" class="m-ext-section-box">
                    <div class="u-box-label">{{ $t("exterior.seriesBundles") }}</div>
                    <div class="m-quick-links">
                        <router-link
                            v-for="link in quickParentLinks"
                            :key="link.key"
                            :to="{ name: 'exterior-list', query: { id: link.key, view: $route.query.view } }"
                            class="u-quick-link"
                        >
                            <span class="u-quick-badge" :style="link.badgeStyle">{{ link.domainLabel }}</span>
                            <span class="u-quick-name">{{ link.name }}</span>
                        </router-link>
                    </div>
                </div>

                <!-- 常用俗称 -->
                <div v-if="distinctAliases.length" class="m-ext-section-box">
                    <div class="u-box-label">{{ $t("exterior.aliases") }}</div>
                    <div class="m-alias-list">
                        <span v-for="alias in distinctAliases" :key="alias" class="u-alias-chip">
                            {{ alias }}
                        </span>
                    </div>
                </div>

                <!-- 游戏说明 -->
                <div v-if="description" class="m-ext-section-box m-ext-desc-box">
                    <div class="u-box-label">{{ $t("exterior.description") }}</div>
                    <p class="u-desc-text">{{ description }}</p>
                </div>

                <div v-if="variantGroups?.length" class="m-ext-section-box">
                    <div class="u-box-label">{{ $t("exterior.variants") }}</div>
                    <dl class="m-variant-list">
                        <div v-for="group in variantGroups" :key="group.name" class="u-variant-item">
                            <dt class="u-variant-name">{{ group.name }}</dt>
                            <dd class="u-variant-roles">
                                <span v-for="role in group.roles" :key="role" class="u-variant-role">
                                    {{ bodyLabels[role] || role }}
                                </span>
                            </dd>
                        </div>
                    </dl>
                </div>
            </section>
        </PvxSurface>

        <!-- 关联外观与图谱（默认卡片，可切交互图谱） -->
        <ExteriorRelatedGraph
            class="m-ext-section"
            :exterior-key="item.key"
            :fallback-relations="item.relations || []"
            :current-item="item"
            @graph-loaded="onGraphLoaded"
        />

        <!-- 玩家晒外观 / 返图区（礼盒与 1:1 散件自动聚合至主成衣返图墙） -->
        <slot name="showcase" :exterior-id="showcaseTarget.publishKey" :item="item">
            <ExteriorShowcase
                class="m-ext-section"
                :app-theme-class="appThemeClass"
                :item="item"
                :exterior-id="showcaseTarget.publishKey"
                :query-keys="showcaseTarget.queryKeys"
                :canonical-name="showcaseTarget.publishName"
                :is-canonical-redirect="showcaseTarget.isCanonicalRedirect"
            >
                <template #comments="{ post }">
                    <CustomComment :key="post.ID" :id="String(post.ID)" category="post" :author-id="post.post_author" />
                </template>
            </ExteriorShowcase>
        </slot>

        <ExteriorSales v-if="item.key && !item.local_preview" :item="item" class="m-ext-section" />

        <!-- 底部评论区 -->
        <CustomComment
            v-if="!item.local_preview && commentTargetId"
            :key="commentTargetId"
            :id="commentTargetId"
            category="exterior"
        />
    </div>
</template>

<script>
import ExteriorCover from "@/components/exterior/ExteriorCover.vue";
import Viewer from "viewerjs";
import "viewerjs/dist/viewer.css";
import { bindAppPreviewDismiss } from "./app-preview-gesture";
import { ArrowLeft, ArrowRight, Box, Picture, Star, StarFilled, View } from "@element-plus/icons-vue";
import ExteriorDetailTitle from "@/components/exterior/ExteriorDetailTitle.vue";
import CustomComment from "./comment/CustomComment.vue";
import ExteriorModelPreview from "@/components/exterior/ExteriorModelPreview.vue";
import ExteriorRelatedGraph from "@/components/exterior/ExteriorRelatedGraph.vue";
import ExteriorSales from "./ExteriorSales.vue";
import ExteriorAppSheet from "@/components/exterior/ExteriorAppSheet.vue";
import ExteriorShowcase from "@/components/exterior/ExteriorShowcase.vue";
import ExteriorWarehouseEntryDialog from "@/components/exterior/ExteriorWarehouseEntryDialog.vue";
import PvxSectionHeader from "@/components/design/PvxSectionHeader.vue";
import PvxSurface from "@/components/design/PvxSurface.vue";
import pageOptions from "./exterior-detail-options";

export default {
    name: "ExteriorAppDetail",
    components: { ExteriorCover, ArrowLeft, ArrowRight, Box, ExteriorAppSheet, ExteriorDetailTitle, CustomComment, ExteriorModelPreview, ExteriorRelatedGraph, ExteriorSales, ExteriorShowcase, ExteriorWarehouseEntryDialog, Picture, PvxSectionHeader, PvxSurface, Star, StarFilled, View },
    mixins: [pageOptions],
    props: {
        appThemeClass: { type: String, required: true },
        moreVisible: Boolean,
    },
    emits: ["update:moreVisible", "navigate"],
    computed: {
        hasSwipeGallery() {
            return !this.showModel && this.stageMediaList.length > 1;
        },
        activeStageIndex() {
            return this.stageMediaList.findIndex((entry) => entry.id === this.activeMedia?.id);
        },
    },
    watch: {
        hasSwipeGallery: { flush: "post", handler: "syncStageGallery" },
        activeStageIndex: {
            flush: "post",
            handler() {
                if (!this.selectedMediaId) this.syncStageGallery();
            },
        },
    },
    created() {
        this.appPreviewViewer = null;
        this.unbindAppPreviewDismiss = null;
    },
    mounted() {
        this.syncStageGallery();
    },
    beforeUnmount() {
        this.destroyAppPreview();
    },
    methods: {
        openSheetDestination(destination) {
            if (destination === "toggle-star") return this.toggleStar();
            if (destination === "add-to-warehouse") return this.addToWarehouse();
            if (destination === "try-on") return this.enterFittingRoom();
            this.$emit("navigate", destination);
        },
        stepStageMedia(step) {
            const length = this.stageMediaList.length;
            const index = (this.activeStageIndex + step + length) % length;
            this.selectStageMedia(this.stageMediaList[index]);
            this.syncStageGallery();
        },
        syncStageGallery() {
            if (!this.hasSwipeGallery || !this.$refs.stageGallery) return;
            const gallery = this.$refs.stageGallery;
            gallery.scrollLeft = this.activeStageIndex * gallery.clientWidth;
        },
        onStageGalleryScroll(event) {
            if (!this.hasSwipeGallery) return;
            const { scrollLeft, clientWidth } = event.currentTarget;
            const media = this.stageMediaList[Math.round(scrollLeft / clientWidth)];
            if (media && media.id !== this.activeMedia.id) this.selectStageMedia(media);
        },
        openAppPreview(media) {
            if (this.appPreviewViewer) return;
            const mediaList = this.stageMediaList;
            const sources = this.$refs.appPreviewSources;
            let index = mediaList.findIndex((entry) => entry.id === media.id);
            const viewer = new Viewer(sources, {
                className: "m-ext-app-image-viewer",
                url: "data-preview-src",
                initialViewIndex: index,
                slideOnTouch: true,
                navbar: false,
                toolbar: false,
                focus: false,
                title: [true, () => `${mediaList[index].label} · ${index + 1} / ${mediaList.length}`],
                shown: () => {
                    viewer.viewer.focus();
                    this.unbindAppPreviewDismiss = bindAppPreviewDismiss(viewer);
                },
                view: (event) => { index = event.detail.index; },
                hidden: () => {
                    this.destroyAppPreview();
                    this.selectStageMedia(mediaList[index]);
                    this.syncStageGallery();
                    this.$nextTick(() => {
                        this.$refs.stageGallery?.querySelector('img[tabindex="0"]')?.focus({ preventScroll: true });
                    });
                },
            });
            this.appPreviewViewer = viewer;
            viewer.show();
        },
        destroyAppPreview() {
            this.unbindAppPreviewDismiss?.();
            this.unbindAppPreviewDismiss = null;
            this.appPreviewViewer?.destroy();
            this.appPreviewViewer = null;
        },
    },
};
</script>

<style scoped lang="less" src="./exterior-detail.less"></style>
