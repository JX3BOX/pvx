<template>
    <div class="m-ext-detail">
        <PvxSurface tag="header" padding="medium" class="m-ext-header">
            <div class="m-ext-title-block">
                <img v-if="itemIconUrl" :src="itemIconUrl" :alt="item.name" class="u-title-icon" />
                <ExteriorDetailTitle :item="item" />
            </div>

            <!-- 操作按钮组（收藏 / 加入仓库 / 带入试衣间） -->
            <div class="m-ext-actions">
                <el-button
                    v-if="!item.local_preview"
                    :class="{ 'is-starred': starred }"
                    :aria-pressed="!!starred"
                    :plain="!starred"
                    :loading="starBusy"
                    @click="toggleStar"
                >
                    <template #icon>
                        <StarFilled v-if="starred" />
                        <Star v-else />
                    </template>
                    <span>{{ $t(starLabel) }}</span>
                    <span v-if="favoriteCount > 0" class="u-star-count">{{ favoriteCount }}</span>
                </el-button>

                <el-button v-if="!item.local_preview" plain aria-haspopup="dialog" @click="addToWarehouse">
                    <el-icon class="el-icon--left"><Box /></el-icon>
                    {{ $t("exterior.warehouse.add") }}
                </el-button>

                <el-button
                    v-if="!item.local_preview && canPreviewModel"
                    type="primary"
                    @click="enterFittingRoom"
                >
                    <el-icon class="el-icon--left"><View /></el-icon>
                    {{ $t("exterior.studio.enterDetail") }}
                </el-button>
            </div>
        </PvxSurface>


        <ExteriorWarehouseEntryDialog
            ref="warehouseEntry"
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
                                    :graph-nodes="graphNodes"
                                    :graph-edges="graphEdges"
                                    @back-to-image="$emit('update:previewMode', 'image')"
                                    @role-change="onModelRoleChange"
                                />
                            </slot>
                        </template>

                        <template v-if="!showModel">
                            <div
                                v-if="stageMediaList.length > 1"
                                class="m-ext-stage-pills"
                                role="group"
                                :aria-label="$t('exterior.preview')"
                            >
                                <button
                                    v-for="media in stageMediaList"
                                    :key="media.id"
                                    type="button"
                                    class="u-media-pill"
                                    :class="{ 'is-active': activeMedia?.id === media.id }"
                                    :aria-pressed="activeMedia?.id === media.id"
                                    @click="selectStageMedia(media)"
                                >
                                    {{ media.label }}
                                </button>
                            </div>
                            <div class="m-ext-gallery-viewport">
                                <div
                                    v-if="activeMedia"
                                    class="m-ext-gallery-track"
                                >
                                    <el-image
                                        v-for="media in [activeMedia]"
                                        :key="media.url"
                                        :src="media.url"
                                        :alt="item.name"
                                        :preview-src-list="allMediaUrls"
                                        :initial-index="activeMediaIndex"
                                        fit="contain"
                                        preview-teleported
                                        class="m-ext-stage-img"
                                    >
                                        <template #error>
                                            <ExteriorCover class="m-ext-stage-fallback" />
                                        </template>
                                    </el-image>
                                </div>
                                <ExteriorCover v-else class="m-ext-stage-fallback" />
                                <ExteriorStageHint v-if="activeMedia" overlay>{{ $t("exterior.galleryHelp") }}</ExteriorStageHint>
                            </div>
                        </template>
                    </div>
                </section>
            </div>

            <!-- 外观资料 -->
            <section class="m-ext-info-col">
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
                :item="item"
                :exterior-id="showcaseTarget.publishKey"
                :query-keys="showcaseTarget.queryKeys"
                :canonical-name="showcaseTarget.publishName"
                :is-canonical-redirect="showcaseTarget.isCanonicalRedirect"
                @featured-images="featuredImages = $event"
            />
        </slot>

        <ExteriorSales v-if="item.key && !item.local_preview" :item="item" class="m-ext-section" />

        <!-- 底部评论区 -->
        <ExteriorDiscussion
            v-if="!item.local_preview && commentTargetId"
            :key="commentTargetId"
            :comment-id="commentTargetId"
            class="m-ext-section"
        />
    </div>
</template>

<script>
import ExteriorCover from "@/components/exterior/ExteriorCover.vue";
import { Box, Picture, Star, StarFilled, View } from "@element-plus/icons-vue";
import ExteriorDetailTitle from "@/components/exterior/ExteriorDetailTitle.vue";
import ExteriorDiscussion from "@/components/exterior/ExteriorDiscussion.vue";
import ExteriorModelPreview from "@/components/exterior/ExteriorModelPreview.vue";
import ExteriorRelatedGraph from "@/components/exterior/ExteriorRelatedGraph.vue";
import ExteriorSales from "./ExteriorSales.vue";
import ExteriorShowcase from "@/components/exterior/ExteriorShowcase.vue";
import ExteriorStageHint from "@/components/exterior/ExteriorStageHint.vue";
import ExteriorWarehouseEntryDialog from "@/components/exterior/ExteriorWarehouseEntryDialog.vue";
import PvxSurface from "@/components/design/PvxSurface.vue";
import pageOptions from "./exterior-detail-options";

export default {
    name: "ExteriorDetail",
    components: { ExteriorCover, Box, ExteriorDetailTitle, ExteriorDiscussion, ExteriorModelPreview, ExteriorRelatedGraph, ExteriorSales, ExteriorShowcase, ExteriorStageHint, ExteriorWarehouseEntryDialog, Picture, PvxSurface, Star, StarFilled, View },
    mixins: [pageOptions],
};
</script>

<style scoped lang="less" src="./exterior-detail.less"></style>

<style scoped>
.m-ext-showcase :deep(.c-pvx-section-header__action .el-button),
.m-ext-sales :deep(.c-pvx-section-header__action .el-button) {
    height: 32px;
    padding: 0 16px;
    font-size: 13px;
}
</style>
