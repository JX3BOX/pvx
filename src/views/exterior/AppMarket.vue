<template>
    <div
        class="m-ext-list-page m-ext-app-market m-market-app-ui"
        :class="[appThemeClass, { 'has-app-header': hasAppHeader }]"
        @touchstart.passive="startPull"
        @touchmove="movePull"
        @touchend="finishPull"
        @touchcancel="cancelPull"
    >
        <PvxSurface class="m-ext-toolbar" padding="none">
            <div class="m-ext-toolbar__top">
                <button v-if="!hasAppHeader" type="button" class="u-ext-tool u-ext-back" :aria-label="$t('exteriorStudio.back')" @click="goAppBack">
                    <ArrowLeft aria-hidden="true" />
                </button>
                <div class="m-ext-search-box" role="search">
                    <el-input
                        v-model.trim="draftKeyword"
                        clearable
                        maxlength="80"
                        enterkeyhint="search"
                        :placeholder="$t('exterior.market.search')"
                        :aria-label="$t('exterior.market.search')"
                        @input="scheduleSearch"
                        @keyup.enter="applyFilters"
                        @clear="applyFilters"
                    >
                        <template #prefix><el-icon><Search /></el-icon></template>
                    </el-input>
                </div>
                <button
                    type="button"
                    class="u-ext-filter"
                    :class="{ 'is-open': filterOpen, 'has-filter': server || itemKey }"
                    :aria-label="$t('exterior.filter')"
                    aria-haspopup="dialog"
                    :aria-expanded="filterOpen"
                    @click="openFilter"
                >
                    <svg viewBox="0 0 24 24" aria-hidden="true" class="u-ext-app-filter-icon">
                        <path d="M4.5 5H19.5L13.75 12V18.25L10.25 20V12L4.5 5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
                    </svg>
                </button>
                <button class="market-publish" type="button" :disabled="checking" :aria-busy="checking" @click="openForm()">
                    <Plus aria-hidden="true" />{{ $t("exterior.market.publish") }}
                </button>
                <nav class="m-ext-domains" :aria-label="$t('pages.index.ui.menus.market')">
                    <button
                        v-for="tab in tabs"
                        :key="String(tab.mine)"
                        type="button"
                        class="u-domain-tab"
                        :class="{ 'is-active': mine === tab.mine }"
                        :aria-pressed="mine === tab.mine"
                        @click="switchScope(tab.mine)"
                    >{{ tab.label }}</button>
                    <button type="button" class="market-risk" @click="openRisk()">
                        <Lock aria-hidden="true" />{{ $t("exterior.market.risk") }}
                    </button>
                </nav>
            </div>
        </PvxSurface>

        <div v-if="pullDistance || refreshing || refreshError" class="m-ext-scroll-status" role="status">
            <button v-if="refreshError && !pullDistance" type="button" @click="refreshCatalog">{{ refreshError }} · {{ $t("exterior.retry") }}</button>
            <span v-else>{{ $t(refreshing ? "exterior.refreshing" : pullDistance >= pullThreshold ? "exterior.releaseRefresh" : "exterior.pullRefresh") }}</span>
        </div>

        <PvxSurface class="m-ext-gallery-panel" padding="none">
            <div v-if="hasFilters" class="market-filters">
                <button v-if="server" type="button" :aria-label="$t('exterior.market.removeFilter', { name: server })" @click="clearServer">
                    <span>{{ server }}</span><Close aria-hidden="true" />
                </button>
                <button
                    v-if="selectedExterior"
                    type="button"
                    :aria-label="$t('exterior.market.removeFilter', { name: selectedExterior.name })"
                    @click="clearItem"
                >
                    <span>{{ selectedExterior.name }}</span><Close aria-hidden="true" />
                </button>
                <button v-if="saleId" type="button" :aria-label="$t('exterior.market.removeFilter', { name: saleId })" @click="clearSale">
                    <span>{{ $t("exterior.market.sale", { id: saleId }) }}</span><Close aria-hidden="true" />
                </button>
                <button v-if="selectedExterior" type="button" class="compare" @click="openComparison()">
                    <TrendCharts aria-hidden="true" />{{ $t("exterior.market.compare") }}
                </button>
            </div>
            <PvxSectionHeader level="h1" :title="mine ? $t('exterior.market.mine') : $t('pages.index.ui.menus.market')">
                <template v-if="!error && (!loading || rows.length)" #action>
                    <span class="u-count-pill">{{ $t("exterior.market.count", { count: total.toLocaleString($i18n.locale) }) }}</span>
                </template>
            </PvxSectionHeader>
            <div class="m-ext-grid" :aria-busy="loading">
                <PvxEmptyState v-if="error" :title="error" illustrated role="alert">
                    <template #action><el-button @click="load()">{{ $t("exterior.retry") }}</el-button></template>
                </PvxEmptyState>
                <template v-else-if="loading && !rows.length">
                    <div v-for="n in 4" :key="n" class="m-ext-app-placeholder" aria-hidden="true"><span /></div>
                </template>
                <PvxEmptyState v-else-if="!rows.length" :title="$t(mine ? 'exterior.market.emptyMine' : 'exterior.market.empty')" illustrated>
                    <template v-if="keyword || hasFilters" #action>
                        <el-button @click="resetFilters">{{ $t("pages.pet.ui.search.reset") }}</el-button>
                    </template>
                </PvxEmptyState>
                <MarketListing
                    v-for="row in rows"
                    :key="row.id"
                    :row="row"
                    :market-return="marketReturn"
                    :mine="mine"
                    :busy="!!changing"
                    @contact="contact = $event"
                    @compare="compare"
                    @compare-price="openComparison"
                    @edit="openForm"
                    @status="changeStatus"
                />
            </div>
            <div v-if="rows.length && !refreshing" class="m-ext-scroll-status" role="status">
                <span v-if="loading">{{ $t("exterior.appComment.loading") }}</span>
                <button v-else-if="appendError" type="button" @click="loadMore">{{ appendError }} · {{ $t("exterior.retry") }}</button>
                <button v-else-if="hasMore" :ref="observeMore" type="button" @click="loadMore">{{ $t("exterior.loadMore") }}</button>
                <span v-else>{{ $t("exterior.market.end") }}</span>
            </div>
        </PvxSurface>

        <ExteriorAppBottomSheet v-model="filterOpen" :class="appUiClass" :title="$t('exterior.filter')">
            <div class="market-filter-fields">
                <label>
                    {{ $t("pages.pvg.price.ui.server") }}
                    <el-select
                        v-model="draftServer"
                        clearable
                        filterable
                        fit-input-width
                        size="large"
                        :popper-class="appUiClass"
                        :placeholder="$t('exterior.market.anyServer')"
                        :aria-label="$t('pages.pvg.price.ui.server')"
                    >
                        <el-option v-for="name in servers" :key="name" :label="name" :value="name" />
                    </el-select>
                </label>
                <label>
                    {{ $t("pages.index.ui.menus.exterior") }}
                    <MarketExteriorSelect
                        v-model="draftExterior"
                        show-ranking
                        allow-wbl
                        fit-input-width
                        clearable
                        remote-show-suffix
                        size="large"
                        :popper-class="appUiClass"
                        :placeholder="$t('exterior.appSearchPlaceholder')"
                        :aria-label="$t('pages.index.ui.menus.exterior')"
                    />
                </label>
            </div>
            <template #footer>
                <el-button @click="resetDraft">{{ $t("pages.pet.ui.search.reset") }}</el-button>
                <el-button type="primary" @click="confirmFilter">{{ $t("pages.pet.ui.search.close") }}</el-button>
            </template>
        </ExteriorAppBottomSheet>

        <MarketContact v-if="contact" :key="contact.id" :contact="contact" @close="contact = null" />
        <MarketCompare v-if="comparisonItem" :initial-item="comparisonItem" @close="comparisonItem = null" />
        <MarketRisk v-if="risk" :initial-type="risk.type" :initial-account="risk.account" @close="risk = null" />
        <MarketSaleForm
            v-if="showForm"
            :app-theme-class="appThemeClass"
            :row="editing"
            :exterior-key="formExteriorKey"
            :initial-item="initialItem"
            :check-publish-access="checkPublishAccess"
            @close="showForm = false"
            @saved="afterSave"
        />
    </div>
</template>

<script>
import { ArrowLeft, Close, Lock, Plus, Search, TrendCharts } from "@element-plus/icons-vue";
import appScrollOptions from "./shared/app-scroll-options";
import marketOptions from "./shared/market-options";
import ExteriorAppBottomSheet from "@/components/exterior/ExteriorAppBottomSheet.vue";

export default {
    name: "ExteriorAppMarket",
    components: { ArrowLeft, Close, ExteriorAppBottomSheet, Lock, Plus, Search, TrendCharts },
    mixins: [marketOptions, appScrollOptions],
    data() {
        return {
            // mobile 的通用 iframe 容器已提供导航栏和返回按钮。
            hasAppHeader: window.parent !== window,
            filterOpen: false,
            draftServer: "",
            draftExterior: null,
        };
    },
    computed: {
        appUiClass() {
            return "m-market-app-ui " + this.appThemeClass;
        },
        hasFilters() {
            return Boolean(this.server || this.itemKey || this.saleId);
        },
        hasMore() {
            return this.page * this.limit < this.total;
        },
        pullBlocked() {
            return this.loading || this.filterOpen || this.showForm || this.risk || this.contact || this.comparisonItem;
        },
    },
    deactivated() {
        clearTimeout(this.searchTimer);
        this.draftKeyword = this.keyword;
        this.filterOpen = false;
    },
    methods: {
        openFilter() {
            this.draftServer = this.server;
            this.draftExterior = this.selectedExterior;
            this.filterOpen = true;
        },
        resetDraft() {
            this.draftServer = "";
            this.draftExterior = null;
        },
        confirmFilter() {
            this.filterOpen = false;
            const server = this.draftServer || "";
            const changed = this.server !== server;
            this.server = server;
            // 外观变化由路由监听统一刷新，两个条件一起修改也只查询一次。
            if ((this.draftExterior?.exteriorKey || "") !== this.itemKey) this.selectExterior(this.draftExterior);
            else if (changed) this.firstPage();
        },
        clearServer() {
            this.server = "";
            this.firstPage();
        },
        refreshCatalog() {
            if (!this.loading) return this.load(1, "refresh");
        },
        loadMore() {
            if (!this.loading && this.hasMore) return this.load(this.page + 1, "append");
        },
    },
};
</script>

<style lang="less" src="./shared/list.less"></style>
<style lang="less" src="@/assets/css/modules/exterior-app-list.less"></style>
<style lang="less" src="@/assets/css/modules/exterior-app-market.less"></style>
