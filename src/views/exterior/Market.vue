<template>
    <div class="m-ext-list-page market-page">
        <PvxSurface class="m-ext-toolbar market-toolbar" padding="none" radius="medium">
            <nav class="m-ext-domains" aria-label="出售范围">
                <button
                    v-for="tab in tabs"
                    :key="tab.label"
                    type="button"
                    class="u-domain-tab"
                    :class="{ 'is-active': mine === tab.mine }"
                    :aria-pressed="mine === tab.mine"
                    @click="switchScope(tab.mine)"
                >
                    {{ tab.label }}
                </button>
            </nav>
            <el-select
                v-model="server"
                class="market-select"
                :placeholder="$t('pages.pvg.price.ui.server')"
                aria-label="筛选服务器"
                clearable
                filterable
                @change="firstPage"
            >
                <el-option v-for="name in servers" :key="name" :label="name" :value="name" />
            </el-select>
            <div class="market-exterior-filter">
                <MarketExteriorSelect
                    :model-value="selectedExterior"
                    class="market-select"
                    aria-label="选择外观"
                    show-ranking
                    allow-wbl
                    clearable
                    remote-show-suffix
                    :popper-style="{ width: 'min(480px, calc(100vw - 32px))' }"
                    @update:model-value="selectExterior"
                />
                <el-button
                    class="market-exterior-append"
                    :icon="TrendCharts"
                    :disabled="!selectedExterior"
                    @click="openComparison()"
                >
                    比价
                </el-button>
            </div>
            <div class="m-ext-search-box" role="search">
                <el-input
                    v-model.trim="draftKeyword"
                    clearable
                    placeholder="搜索卖单名称、卖家或备注"
                    aria-label="搜索出售列表"
                    maxlength="80"
                    @input="scheduleSearch"
                    @clear="applyFilters"
                >
                    <template #prefix><el-icon><Search /></el-icon></template>
                </el-input>
            </div>
        </PvxSurface>

        <PvxSurface class="m-ext-gallery-panel market-results" padding="medium" aria-label="出售列表" :aria-busy="loading">
            <div class="results-head">
                <PvxSectionHeader level="h1" :title="mine ? '我的发布' : $t('pages.index.ui.menus.market')">
                    <template v-if="!loading && !error" #action>
                        <span class="u-count-pill">共 {{ total.toLocaleString($i18n.locale) }} 条</span>
                    </template>
                </PvxSectionHeader>
                <el-tag v-if="saleId" class="sale-filter" round closable @close="clearSale">指定发布 #{{ saleId }}</el-tag>
                <div class="m-ext-action-buttons">
                    <el-button plain round :icon="Lock" @click="openRisk()">交易避雷</el-button>
                    <el-button :loading="checking" type="primary" round :icon="Plus" @click="openForm()">
                        发布出售
                    </el-button>
                </div>
            </div>
            <PvxEmptyState v-if="loading" title="正在查询出售信息…" role="status" />
            <PvxEmptyState v-else-if="error" :title="error" role="alert" illustrated>
                <template #action><el-button round @click="load()">重新加载</el-button></template>
            </PvxEmptyState>
            <PvxEmptyState
                v-else-if="!rows.length"
                :title="mine ? '暂无符合条件的发布' : '暂无符合条件的出售信息'"
                illustrated
            />
            <div v-else class="cards">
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
            <el-pagination
                v-if="!loading && !error && total > limit"
                :current-page="page"
                :page-size="limit"
                :total="total"
                :pager-count="5"
                layout="prev, pager, next"
                @current-change="load"
            />
        </PvxSurface>

        <MarketContact v-if="contact" :key="contact.id" :contact="contact" @close="contact = null" />
        <MarketCompare
            v-if="comparisonItem"
            :initial-item="comparisonItem"
            @close="comparisonItem = null"
        />
        <MarketRisk v-if="risk" :initial-type="risk.type" :initial-account="risk.account" @close="risk = null" />
        <MarketSaleForm
            v-if="showForm"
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
import { markRaw } from "vue";
import { Lock, Plus, Search, TrendCharts } from "@element-plus/icons-vue";
import marketOptions from "./shared/market-options";

export default {
    name: "ExteriorMarket",
    components: { Search },
    mixins: [marketOptions],
    data() {
        return {
            TrendCharts: markRaw(TrendCharts),
            Lock: markRaw(Lock),
            Plus: markRaw(Plus),
        };
    },
    beforeRouteLeave(to) {
        if (to.name === "exterior-list" && to.query.from === "market") {
            this.$router.options.history.replace(this.$route.fullPath, { exteriorMarketView: this.marketView });
        }
    },
};
</script>

<style lang="less" src="./shared/list.less"></style>
<style lang="less" scoped>
@import (reference) "~@/assets/css/design-system/_tokens.less";

.market-toolbar {
    display: grid;
    grid-template-columns: auto clamp(156px, 14vw, 224px) clamp(280px, 23vw, 384px) minmax(0, 1fr);
    align-items: center;
    gap: @pvx-space-2;

    @media (max-width: @ipad-y) {
        grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);

        .u-domain-tab {
            flex: 1;
        }
    }

    @media (max-width: @phone) {
        grid-template-columns: minmax(134px, 1fr) minmax(0, 1fr);
        padding-block: @pvx-space-2;
        gap: @pvx-space-1;

        .m-ext-domains {
            gap: 6px;
        }

        .u-domain-tab {
            min-width: 0;
            padding: 0;
            font-size: 13px;
        }

        .market-exterior-filter,
        .m-ext-search-box {
            grid-column: 1 / -1;
        }
    }
}

.market-select {
    min-width: 0;

    :deep(.el-select__wrapper) {
        min-height: 40px;
        border-radius: @pvx-space-2;
        background: @pvx-surface-muted;
        box-shadow: 0 0 0 1px @pvx-border inset;
    }

    :deep(.el-select__wrapper.is-hovering),
    :deep(.el-select__wrapper.is-focused) {
        box-shadow: 0 0 0 1px @pvx-border-focus inset;
    }
}

.market-exterior-filter {
    display: flex;
    min-width: 0;

    :deep(.el-select__wrapper) {
        border-start-end-radius: 0;
        border-end-end-radius: 0;
    }
}

.market-exterior-append {
    height: 40px;
    border-color: @pvx-border;
    border-inline-start: 0;
    border-radius: 0 @pvx-space-2 @pvx-space-2 0;

    &:enabled {
        color: @pvx-primary;
    }
}

.market-results {
    min-height: 0;
}

.results-head {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: @pvx-space-2;

    .m-ext-action-buttons {
        margin-inline-start: auto;

        .el-button {
            margin: 0;
        }
    }

    @media (max-width: 500px) {
        gap: @pvx-space-1;

        .sale-filter {
            order: 1;
        }

        .el-button {
            padding-inline: @pvx-space-1;
            font-size: 13px;
        }
    }
}

.cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 400px), 1fr));
    gap: @pvx-space-3;
}

.el-pagination {
    justify-content: center;
    padding-top: @pvx-space-4;
    border-top: 1px solid @pvx-border-light;
}
</style>
