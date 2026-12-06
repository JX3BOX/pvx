<template>
    <div
        class="m-ext-list-page"
        :class="appThemeClass"
        @touchstart.passive="startPull"
        @touchmove="movePull"
        @touchend="finishPull"
        @touchcancel="cancelPull"
    >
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

                <button type="button" class="u-ext-tool u-ext-back" :aria-label="$t('exteriorStudio.back')" @click="goAppBack">
                    <ArrowLeft aria-hidden="true" />
                </button>
                <button
                    type="button"
                    class="u-ext-filter"
                    :class="{ 'is-open': filterOpen && sheetMode === 'filter', 'has-filter': selectedRole !== defaultRole || Boolean(category) }"
                    :aria-label="$t('exterior.filter')"
                    aria-haspopup="dialog"
                    :aria-expanded="filterOpen && sheetMode === 'filter'"
                    @click="openAppFilter"
                >
                    <svg viewBox="0 0 24 24" aria-hidden="true" class="u-ext-app-filter-icon">
                        <path d="M4.5 5H19.5L13.75 12V18.25L10.25 20V12L4.5 5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
                    </svg>
                </button>

                <button
                    type="button"
                    class="u-ext-tool u-ext-more"
                    :class="{ 'is-open': filterOpen && sheetMode === 'more' }"
                    aria-haspopup="dialog"
                    :aria-label="$t('exterior.more')"
                    :aria-expanded="filterOpen && sheetMode === 'more'"
                    @click="openAppMore"
                >
                    <MoreFilled aria-hidden="true" />
                </button>
                <div class="m-ext-search-box">
                    <el-input
                        v-model="searchInput"
                        clearable
                        :aria-label="$t('exterior.searchPlaceholder')"
                        class="u-search-input"
                        :placeholder="$t('exterior.appSearchPlaceholder')"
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

        <div v-if="(pullDistance || refreshing || refreshError)" class="m-ext-scroll-status" role="status">
            <button v-if="refreshError && !pullDistance && !refreshing" type="button" @click="refreshCatalog">{{ refreshError }} · {{ $t("exterior.retry") }}</button>
            <span v-else>{{ $t(refreshing ? "exterior.refreshing" : pullDistance >= pullThreshold ? "exterior.releaseRefresh" : "exterior.pullRefresh") }}</span>
        </div>


        <PvxSurface padding="medium" class="m-ext-gallery-panel">
            <PvxSectionHeader :title="resultTitle">
                <template v-if="total != null" #action>
                    <span class="u-count-pill">
                        {{ $t("exterior.resultCount", { count: total.toLocaleString($i18n.locale) }) }}
                    </span>
                </template>
            </PvxSectionHeader>

            <div class="m-ext-gallery-body" :aria-busy="loading">
                <PvxEmptyState v-if="listError" :title="$t('exterior.loadError')" :description="listError" illustrated>
                    <template #action>
                        <el-button type="primary" @click="loadCatalog">{{ $t("exterior.retry") }}</el-button>
                    </template>
                </PvxEmptyState>

                <div v-else-if="loading && !items.length" class="m-ext-grid" aria-hidden="true">
                    <div v-for="n in 6" :key="n" class="m-ext-app-placeholder"><span /></div>
                </div>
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
                    <template v-if="keyword || domain" #action>
                        <el-button @click="resetFilters">{{ $t("exterior.viewAll") }}</el-button>
                    </template>
                </PvxEmptyState>

                <div v-if="items.length && !refreshing && !refreshError" class="m-ext-scroll-status" role="status">
                    <span v-if="loading">{{ $t("exterior.star.loading") }}</span>
                    <button v-else-if="appendError" type="button" @click="loadMore">{{ appendError }} · {{ $t("exterior.retry") }}</button>
                    <button v-else-if="nextCursor !== null" :ref="observeMore" type="button" @click="loadMore">{{ $t("exterior.loadMore") }}</button>
                    <span v-else>{{ $t("exterior.noMore") }}</span>
                </div>
            </div>
        </PvxSurface>

        <ExteriorAppSheet
            v-model="filterOpen"
            :class="appThemeClass"
            :role-options="bodyTypes"
            :draft-role="draftRole"
            :selected-role="selectedRole"
            :subcategories="subcategories"
            :draft-category="draftCategory"
            :selected-category="category"
            :hint="bodyTypeHint"
            :mode="sheetMode"
            :is-pro="isPro"
            @navigate="openSheetDestination"
            @select="draftRole = $event"
            @select-category="draftCategory = $event"
            @reset="resetFilterEdit"
            @confirm="applyFilterEdit(draftCategory)"
        />
        <ExteriorStarDrawer
            v-for="drawer in starDrawers"
            :key="drawer"
            :view="drawer"
            :class="appThemeClass"
            :model-value="activeDrawer === drawer"
            @update:model-value="closeStarDrawer(drawer, $event)"
        />
    </div>
</template>

<script>
import appThemeOptions from "./shared/app-theme-options";
import { ArrowLeft, MoreFilled, Search } from "@element-plus/icons-vue";
import ExteriorAppSheet from "@/components/exterior/ExteriorAppSheet.vue";
import ExteriorCard from "@/components/exterior/ExteriorCard.vue";
import ExteriorStarDrawer from "@/components/exterior/ExteriorStarDrawer.vue";
import PvxEmptyState from "@/components/design/PvxEmptyState.vue";
import PvxSectionHeader from "@/components/design/PvxSectionHeader.vue";
import PvxSurface from "@/components/design/PvxSurface.vue";
import pageOptions from "./shared/list-options";

export default {
    name: "ExteriorAppList",
    components: { ArrowLeft, ExteriorAppSheet, ExteriorCard, ExteriorStarDrawer, MoreFilled, PvxEmptyState, PvxSectionHeader, PvxSurface, Search },
    mixins: [pageOptions, appThemeOptions],
    data() {
        return { sheetMode: "filter", pullOrigin: null, pullDistance: 0, pullThreshold: 64 };
    },
    watch: {
        filters() {
            window.scrollTo(0, 0);
        },
    },
    activated() {
        if (this.moreButton) this.observeMore(this.moreButton);
    },
    deactivated() {
        this.cancelPull();
        this.moreObserver?.disconnect();
    },
    beforeUnmount() {
        this.moreObserver?.disconnect();
    },
    methods: {
        openSheetDestination(destination) {
            if (destination === "house") return this.$router.push({ name: "exterior-house" });
            if (destination === "studio") return this.enterFittingRoom();
            this.openStarDrawer(destination);
        },
        goAppBack() {
            if (window.parent !== window) {
                window.parent.postMessage({ type: "jx3box:webview-close" }, "*");
            } else if (window.history.length > 1) {
                this.$router.back();
            } else {
                window.location.assign("/pvx/");
            }
        },
        openAppMore() {
            this.sheetMode = "more";
            this.filterOpen = true;
        },
        openAppFilter() {
            this.sheetMode = "filter";
            this.beginFilterEdit();
            this.filterOpen = true;
        },
        startPull(event) {
            if (window.scrollY > 0 || this.filterOpen || this.activeDrawer || this.refreshing || event.touches.length !== 1) return;
            const { clientX, clientY } = event.touches[0];
            this.pullOrigin = { x: clientX, y: clientY };
        },
        movePull(event) {
            if (!this.pullOrigin) return;
            const { clientX, clientY } = event.touches[0];
            const dy = clientY - this.pullOrigin.y;
            if (event.touches.length !== 1 || dy < 0 || Math.abs(clientX - this.pullOrigin.x) > dy || window.scrollY > 0) {
                this.cancelPull();
                return;
            }
            if (dy && event.cancelable) event.preventDefault();
            this.pullDistance = Math.min(100, dy);
        },
        finishPull() {
            const shouldRefresh = this.pullDistance >= this.pullThreshold;
            this.cancelPull();
            if (shouldRefresh) this.refreshCatalog();
        },
        cancelPull() {
            this.pullOrigin = null;
            this.pullDistance = 0;
        },
        refreshCatalog() {
            if (this.refreshing) return;
            if (!this.categories.length) this.loadCategories();
            this.loadTotal();
            return this.loadList(1, "refresh");
        },
        observeMore(button) {
            this.moreButton = button;
            if (!button) {
                this.moreObserver?.disconnect();
                return;
            }
            if (!this.moreObserver && typeof IntersectionObserver !== "undefined") {
                this.moreObserver = new IntersectionObserver(([entry]) => {
                    if (entry.isIntersecting && entry.target === this.moreButton && entry.target.isConnected) this.loadMore();
                }, { rootMargin: "0px 0px 120px" });
            }
            this.moreObserver?.observe(button);
        },
        loadMore() {
            if (this.loading || this.nextCursor === null) return;
            return this.loadList(this.page + 1, "append");
        },
    },
};
</script>

<style lang="less" src="./shared/list.less"></style>

<style lang="less" src="@/assets/css/modules/exterior-app-list.less"></style>
