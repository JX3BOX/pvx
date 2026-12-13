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
                <template #action><el-button round @click="load">重新加载</el-button></template>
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
                @current-change="changePage"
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
import { defineAsyncComponent, markRaw } from "vue";
import User from "@jx3box/jx3box-common/js/user";
import serverNames from "@jx3box/jx3box-data/data/server/server_std.json";
import { Lock, Plus, Search, TrendCharts } from "@element-plus/icons-vue";
import { ElMessage, ElMessageBox } from "element-plus";
import PvxSurface from "@/components/design/PvxSurface.vue";
import PvxEmptyState from "@/components/design/PvxEmptyState.vue";
import PvxSectionHeader from "@/components/design/PvxSectionHeader.vue";
import MarketExteriorSelect from "@/components/exterior/market/MarketExteriorSelect.vue";
import MarketListing from "@/components/exterior/market/MarketListing.vue";
import MarketContact from "@/components/exterior/market/MarketContact.vue";
import MarketRisk from "@/components/exterior/market/MarketRisk.vue";
import MarketSaleForm from "@/components/exterior/market/MarketSaleForm.vue";
import publishAccess from "@/components/exterior/market/publish-access";
import { searchMarket, changeSaleStatus } from "@/service/exterior-market";

const MarketCompare = defineAsyncComponent(() => import("@/components/exterior/market/MarketCompare.vue"));

function message(error, fallback) {
    return error.response?.data?.msg || error.message || fallback;
}

export default {
    name: "ExteriorMarket",
    mixins: [publishAccess],
    components: {
        MarketContact, Search, PvxEmptyState, PvxSurface, PvxSectionHeader,
        MarketExteriorSelect, MarketListing, MarketRisk, MarketSaleForm, MarketCompare,
    },
    data() {
        const {
            exteriorMarketView: view,
            exteriorMarketReturnSale: returnSaleId,
            exteriorPublishItem: item,
        } = this.$router.options.history.state;
        const prefilled = item?.exteriorKey === this.$route.query.item && item?.tradable === true;
        return {
            TrendCharts: markRaw(TrendCharts),
            comparisonItem: null,
            Lock: markRaw(Lock),
            Plus: markRaw(Plus),
            servers: [...new Set(serverNames)],
            server: view?.server || "",
            tabs: [
                { label: "全部出售", mine: false },
                { label: "我的发布", mine: true },
            ],
            mine: Boolean(view?.mine && User.isLogin()),
            draftKeyword: view?.keyword || "",
            keyword: view?.keyword || "",
            searchTimer: null,
            limit: 18,
            page: view?.page || 1,
            returnSaleId,
            rows: [],
            total: 0,
            loading: true,
            request: 0,
            error: "",
            risk: null,
            contact: null,
            showForm: false,
            editing: null,
            formExteriorKey: "",
            preparedExterior: prefilled ? item : null,
            checking: false,
            changing: "",
        };
    },
    computed: {
        marketView() {
            const { mine, server, keyword, page } = this;
            return { mine, server, keyword, page };
        },
        marketReturn() {
            const query = { ...this.$route.query };
            delete query.publish;
            return { query, view: this.marketView };
        },
        initialItem() {
            const item = this.preparedExterior;
            return item?.exteriorKey === this.formExteriorKey ? item : null;
        },
        itemKey() {
            return String(this.$route.query.item || "");
        },
        itemName() {
            return String(this.$route.query.itemName || "");
        },
        selectedExterior() {
            return this.itemKey ? { exteriorKey: this.itemKey, name: this.itemName || this.itemKey } : null;
        },
        saleId() {
            return String(this.$route.query.sale || "");
        },
    },
    watch: {
        "$route.query": {
            immediate: true,
            handler(query, previous) {
                if (!previous) this.load();
                else if (query.item !== previous.item || query.sale !== previous.sale) this.firstPage();
                if (query.publish === "1" && previous?.publish !== "1") this.openRouteForm();
            },
        },
    },
    beforeUnmount() {
        clearTimeout(this.searchTimer);
    },
    beforeRouteLeave(to) {
        if (to.name === "exterior-list" && to.query.from === "market") {
            this.$router.options.history.replace(this.$route.fullPath, { exteriorMarketView: this.marketView });
        }
    },
    methods: {
        async load() {
            const request = ++this.request;
            this.loading = true;
            this.error = "";
            try {
                const result = await searchMarket({
                    keyword: this.keyword,
                    server: this.server,
                    exteriorKey: this.itemKey,
                    sale: this.saleId,
                    mine: this.mine,
                    page: this.page,
                    limit: this.limit,
                });
                if (request !== this.request) return;
                this.rows = result.list;
                this.total = result.total;
            } catch (error) {
                if (request === this.request) this.error = message(error, "出售信息加载失败");
            } finally {
                if (request === this.request) this.loading = false;
            }
            if (request === this.request && !this.error && this.returnSaleId != null) {
                await this.$nextTick();
                if (request !== this.request) return;
                document.getElementById("market-sale-" + this.returnSaleId)?.scrollIntoView({ block: "center" });
                this.returnSaleId = null;
            }
        },
        firstPage() {
            this.changePage(1);
        },
        changePage(page) {
            this.page = page;
            this.load();
        },
        scheduleSearch() {
            clearTimeout(this.searchTimer);
            if (this.draftKeyword === this.keyword) return;
            this.searchTimer = setTimeout(() => this.applyFilters(), 350);
        },
        applyFilters() {
            clearTimeout(this.searchTimer);
            if (this.draftKeyword === this.keyword && this.page === 1 && !this.error) return;
            this.keyword = this.draftKeyword;
            this.firstPage();
        },
        switchScope(mine) {
            if (mine && !User.isLogin()) return User.toLogin();
            if (this.mine === mine) return;
            this.mine = mine;
            this.resetFilters();
        },
        resetFilters() {
            clearTimeout(this.searchTimer);
            this.draftKeyword = "";
            this.keyword = "";
            this.server = "";
            if (this.itemKey || this.saleId) this.clearItem();
            else this.firstPage();
        },
        clearItem() {
            const query = { ...this.$route.query };
            delete query.item;
            delete query.itemName;
            delete query.sale;
            this.$router.replace({ query });
        },
        clearSale() {
            const query = { ...this.$route.query };
            delete query.sale;
            this.$router.replace({ query });
        },
        selectExterior(item) {
            if (!item) return this.clearItem();
            if (item.tradable !== true) return;
            this.preparedExterior = item;
            const query = { ...this.$route.query, item: item.exteriorKey, itemName: item.name };
            delete query.sale;
            this.$router.replace({ query });
        },
        compare(row) {
            clearTimeout(this.searchTimer);
            this.draftKeyword = "";
            this.keyword = "";
            const query = { ...this.$route.query, item: row.exteriorKey, itemName: row.name };
            delete query.sale;
            if (row.exteriorKey === this.itemKey && !this.saleId) this.firstPage();
            else this.$router.push({ query });
        },
        openComparison(item = this.selectedExterior) {
            if (item?.exteriorKey) this.comparisonItem = item;
        },
        openRisk(type = "qq", account = "") {
            this.contact = null;
            this.risk = { type, account: String(account) };
        },
        async openForm(row = null) {
            if (this.checking) return;
            this.checking = true;
            try {
                if (!(await this.checkPublishAccess())) return;
                this.editing = row;
                this.formExteriorKey = row ? "" : this.itemKey;
                this.showForm = true;
            } catch (error) {
                ElMessage.error(message(error, "无法打开发布表单，请重试"));
            } finally {
                this.checking = false;
            }
        },
        async openRouteForm() {
            const route = this.$route;
            await this.openForm();
            if (this.$route !== route) return;
            const query = { ...route.query };
            delete query.publish;
            await this.$router.replace({ query, state: { exteriorPublishItem: null } });
        },
        afterSave() {
            this.showForm = false;
            this.mine = true;
            this.resetFilters();
        },
        async changeStatus(row, status) {
            if (this.changing) return;
            const action = status === "sold" ? "标为已售" : "撤下";
            this.changing = row.id;
            try {
                await ElMessageBox.confirm("确定将「" + row.name + "」" + action + "？", action, {
                    confirmButtonText: "确认",
                    cancelButtonText: "取消",
                });
                await changeSaleStatus(row, status);
                ElMessage.success("出售状态已更新");
                await this.load();
            } catch (error) {
                if (error !== "cancel" && error !== "close") ElMessage.error(message(error, "更新失败"));
            } finally {
                this.changing = "";
            }
        },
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
