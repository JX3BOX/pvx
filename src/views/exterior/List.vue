<template>
    <div class="m-ext-list-page">
        <PvxSurface padding="none" radius="medium" class="m-ext-toolbar">
            <div class="m-ext-toolbar__top">
                <div class="m-ext-domains" role="tablist" :aria-label="$t('exterior.category')">
                    <button
                        v-for="tab in domainTabs"
                        :key="tab.domain || 'all'"
                        type="button"
                        role="tab"
                        class="u-domain-tab"
                        :class="{ 'is-active': domain === tab.domain }"
                        :aria-selected="domain === tab.domain"
                        @click="selectDomain(tab.domain)"
                    >
                        {{ tab.name }}
                    </button>
                </div>

                <el-popover
                    v-model:visible="filterOpen"
                    trigger="click"
                    placement="bottom"
                    width="min(480px, calc(100vw - 32px))"
                    popper-class="m-ext-filter-popover"
                    @before-enter="beginFilterEdit"
                >
                    <template #reference>
                        <button
                            type="button"
                            class="u-ext-filter"
                            :class="{ 'is-open': filterOpen, 'has-filter': selectedRole !== defaultRole || tradableOnly || wblTradableOnly }"
                            :aria-label="$t('exterior.filter')"
                            :title="$t('exterior.filter')"
                            :aria-expanded="filterOpen"
                        >
                            <img svg-inline src="@/assets/img/common/filter.svg" alt="" aria-hidden="true" />
                        </button>
                    </template>
                    <fieldset class="m-ext-filter-group">
                        <legend>
                            <span>{{ $t("exterior.bodyType") }}</span>
                            <el-tooltip
                                :content="bodyTypeHint"
                                :trigger="['hover', 'focus']"
                                placement="top"
                            >
                                <button
                                    type="button"
                                    class="u-role-hint"
                                    :aria-label="bodyTypeHint"
                                    @click="$event.currentTarget.focus()"
                                >
                                    <el-icon aria-hidden="true"><InfoFilled /></el-icon>
                                </button>
                            </el-tooltip>
                        </legend>
                        <el-radio-group v-model="draftRole" :aria-label="$t('exterior.bodyType')">
                            <el-radio-button v-for="body in bodyTypes" :key="body.id" :value="body.id">
                                {{ $t(`exterior.bodyTypes.${body.key}`) }}
                            </el-radio-button>
                        </el-radio-group>
                    </fieldset>
                    <fieldset class="m-ext-filter-group">
                        <legend>{{ $t("exterior.tradeStatus") }}</legend>
                        <div class="m-ext-filter-toggles">
                            <button
                                type="button"
                                class="u-ext-filter-toggle"
                                :aria-pressed="draftTradableOnly"
                                @click="draftTradableOnly = !draftTradableOnly"
                            >
                                {{ $t("exterior.tradableYes") }}
                            </button>
                            <button
                                type="button"
                                class="u-ext-filter-toggle"
                                :aria-pressed="draftWblTradableOnly"
                                @click="draftWblTradableOnly = !draftWblTradableOnly"
                            >
                                {{ $t("exterior.wblTradableYes") }}
                            </button>
                        </div>
                    </fieldset>
                    <div class="m-ext-filter-actions">
                        <el-button type="primary" @click="applyFilterEdit()">{{ $t("pages.pet.ui.search.close") }}</el-button>
                        <el-button @click="resetFilterEdit">{{ $t("pages.pet.ui.search.reset") }}</el-button>
                    </div>
                </el-popover>

                <div class="m-ext-search-box">
                    <el-input
                        v-model="searchInput"
                        clearable
                        :aria-label="$t('exterior.searchPlaceholder')"
                        class="u-search-input"
                        :placeholder="$t('exterior.searchPlaceholder')"
                        @input="onSearchInput"
                        @keyup.enter="applySearch"
                        @clear="applySearch"
                    >
                        <template #prefix>
                            <el-icon><Search /></el-icon>
                        </template>
                    </el-input>
                </div>
            </div>
        </PvxSurface>

        <PvxSurface
            v-if="subcategories.length > 1"
            class="m-ext-subcats"
            @wheel="scrollHorizontally"
            padding="small"
            role="group"
            :aria-label="$t('exterior.subcategory')"
        >
            <button
                type="button"
                class="u-subcat-pill"
                :class="{ 'is-active': !category }"
                :aria-pressed="!category"
                @click="category = ''"
            >
                {{ $t("exterior.allTypes") }}
            </button>
            <button
                v-for="option in subcategories"
                :key="option.key"
                type="button"
                class="u-subcat-pill"
                :class="{ 'is-active': category === option.key }"
                :aria-pressed="category === option.key"
                @click="category = option.key"
            >
                {{ option.name }}
            </button>
        </PvxSurface>

        <PvxSurface padding="medium" class="m-ext-ranking-panel">
            <PvxSectionHeader :title="$t('exterior.star.podium')">
                <template #action>
                    <button
                        type="button"
                        class="u-ext-view-more u-ext-view-more--heading"
                        :aria-label="$t('exterior.star.moreRanking')"
                        :title="$t('exterior.star.moreRanking')"
                        aria-haspopup="dialog"
                        @click="openStarDrawer('ranking')"
                    >
                        <MoreFilled aria-hidden="true" />
                    </button>
                    <div class="m-ext-action-buttons">
                        <el-button
                            class="!m-0"
                            plain
                            round
                            aria-haspopup="dialog"
                            @click="openStarDrawer('favorites')"
                        >
                            <template #icon>
                                <Star aria-hidden="true" />
                            </template>
                            {{ $t("exterior.star.favorites") }}
                        </el-button>
                        <router-link :to="{ name: 'exterior-house' }" custom v-slot="{ href, navigate }">
                            <el-button
                                tag="a"
                                class="!m-0"
                                plain
                                round
                                :href="href"
                                target="_blank"
                                rel="noopener"
                                @click="navigate"
                            >
                                <template #icon>
                                    <Box aria-hidden="true" />
                                </template>
                                {{ $t("exterior.warehouse.title") }}
                            </el-button>
                        </router-link>
                        <el-button
                            type="primary"
                            class="!m-0"
                            round
                            v-show="isPro"
                            @click="enterFittingRoom"
                        >
                            <template #icon>
                                <MagicStick aria-hidden="true" />
                            </template>
                            {{ $t("exterior.studio.title") }}
                        </el-button>
                    </div>
                </template>
            </PvxSectionHeader>
            <div class="m-ext-ranking-row-preview">
                <ExteriorStarList ref="podium" view="ranking" preview :visible="rankingPreviewVisible" />
                <button
                    type="button"
                    class="u-ext-view-more u-ext-view-more--row"
                    :aria-label="$t('exterior.star.moreRanking')"
                    :title="$t('exterior.star.moreRanking')"
                    aria-haspopup="dialog"
                    @click="openStarDrawer('ranking')"
                >
                    <MoreFilled aria-hidden="true" />
                </button>
            </div>
        </PvxSurface>

        <PvxSurface padding="medium" class="m-ext-gallery-panel">
            <PvxSectionHeader :title="resultTitle">
                <template v-if="total != null" #action>
                    <span class="u-count-pill">
                        {{ $t("exterior.resultCount", { count: total.toLocaleString($i18n.locale) }) }}
                    </span>
                </template>
            </PvxSectionHeader>

            <div v-loading="loading" class="m-ext-gallery-body" :aria-busy="loading">
                <PvxEmptyState v-if="listError" :title="$t('exterior.loadError')" :description="listError" illustrated>
                    <template #action>
                        <el-button type="primary" @click="loadCatalog">{{ $t("exterior.retry") }}</el-button>
                    </template>
                </PvxEmptyState>

                <div v-else-if="items.length" class="m-ext-grid">
                    <ExteriorCard
                        v-for="item in items"
                        :key="item.key"
                        :item="item"
                        :role="selectedRole"
                        :show-domain-badge="!domain || Boolean(keyword)"
                    />
                </div>

                <PvxEmptyState v-else-if="!loading" :title="$t('exterior.empty')" illustrated>
                    <template v-if="keyword || domain || tradableOnly || wblTradableOnly" #action>
                        <el-button @click="resetFilters">{{ $t("exterior.viewAll") }}</el-button>
                    </template>
                </PvxEmptyState>

                <div v-if="!listError && items.length && (page > 1 || nextCursor !== null)" class="m-ext-footer">
                    <nav class="m-ext-cursor-pager" :aria-label="$t('exterior.pagination')">
                        <el-button v-if="page > 2" round :disabled="loading" @click="goFirstPage">{{ $t("exterior.firstPage") }}</el-button>
                        <el-button round :disabled="page <= 1 || loading" @click="goPrevPage">{{ $t("exterior.previousPage") }}</el-button>
                        <span class="u-pager-status">
                            {{ $t("exterior.pageNumber", { page: pageCount ? `${page} / ${pageCount}` : page }) }}
                        </span>
                        <el-button
                            type="primary"
                            plain
                            round
                            :disabled="nextCursor === null || loading"
                            @click="goNextPage"
                        >
                            {{ $t("exterior.nextPage") }}
                        </el-button>
                    </nav>
                </div>
            </div>
        </PvxSurface>

        <ExteriorStarDrawer
            v-for="drawer in starDrawers"
            :key="drawer"
            :view="drawer"
            :model-value="activeDrawer === drawer"
            @update:model-value="closeStarDrawer(drawer, $event)"
            @ranking-loaded="$refs.podium?.updatePreview($event)"
        />
    </div>
</template>

<script>
import { Box, InfoFilled, MagicStick, MoreFilled, Search, Star } from "@element-plus/icons-vue";
import ExteriorCard from "@/components/exterior/ExteriorCard.vue";
import ExteriorStarDrawer from "@/components/exterior/ExteriorStarDrawer.vue";
import ExteriorStarList from "@/components/exterior/ExteriorStarList.vue";
import PvxEmptyState from "@/components/design/PvxEmptyState.vue";
import PvxSectionHeader from "@/components/design/PvxSectionHeader.vue";
import PvxSurface from "@/components/design/PvxSurface.vue";
import pageOptions from "./shared/list-options";

export default {
    name: "ExteriorList",
    components: { Box, ExteriorCard, ExteriorStarDrawer, ExteriorStarList, InfoFilled, MagicStick, MoreFilled, PvxEmptyState, PvxSectionHeader, PvxSurface, Search, Star },
    mixins: [pageOptions],
};
</script>

<style lang="less" src="./shared/list.less"></style>
