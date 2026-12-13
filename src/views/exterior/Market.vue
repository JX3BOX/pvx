<template>
    <div class="market-page">
        <PvxSurface class="market-head" padding="medium">
            <PvxSectionHeader
                class="market-heading"
                title="外观黑市"
                level="h1"
                description="查找魔盒玩家发布的外观卖单，查看同款报价。"
            >
                <template #icon><Goods /></template>
                <template #action>
                    <el-select
                        v-model="server"
                        class="market-server market-select"
                        :placeholder="$t('pages.pvg.price.ui.serverPlaceholder')"
                        aria-label="筛选服务器"
                        clearable
                        filterable
                        @change="firstPage"
                    >
                        <el-option v-for="name in servers" :key="name" :label="name" :value="name" />
                    </el-select>
                </template>
            </PvxSectionHeader>
        </PvxSurface>

        <PvxToolbar class="market-toolbar">
            <nav class="tabs" aria-label="出售范围">
                <button
                    v-for="tab in tabs"
                    :key="tab.label"
                    type="button"
                    :class="{ selected: mine === tab.mine }"
                    :aria-pressed="mine === tab.mine"
                    @click="switchScope(tab.mine)"
                >
                    {{ tab.label }}
                </button>
            </nav>
            <div class="market-filters">
                <div class="market-exterior-filter">
                    <MarketExteriorSelect
                        :model-value="selectedExterior"
                        class="market-exterior-select market-select"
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
                <div class="query" role="search">
                    <el-input
                        v-model.trim="draftKeyword"
                        clearable
                        placeholder="搜索卖单名称、卖家或备注"
                        aria-label="搜索出售列表"
                        maxlength="80"
                        @input="scheduleSearch"
                        @clear="applyFilters"
                    >
                        <template #prefix><el-icon class="el-input__icon" aria-hidden="true"><Search /></el-icon></template>
                    </el-input>
                </div>
            </div>
        </PvxToolbar>

        <PvxSurface class="market-results" padding="medium" aria-label="出售列表" :aria-busy="loading">
            <div class="results-head">
                <h2>
                    {{ mine ? "我的发布" : "出售列表" }} <small v-if="!loading && !error">{{ total }} 条</small>
                </h2>
                <el-tag v-if="saleId" closable @close="clearSale">指定发布 #{{ saleId }}</el-tag>
                <div class="results-actions">
                    <el-button :icon="Lock" @click="openRisk()">交易避雷</el-button>
                    <el-button v-if="canPublish" type="primary" :icon="Plus" @click="openForm()">
                        发布出售
                    </el-button>
                </div>
            </div>
            <div v-if="loading" class="state" role="status">正在查询出售信息…</div>
            <div v-else-if="error" class="state" role="alert">
                {{ error }} <el-button @click="load">重新加载</el-button>
            </div>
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

        <PvxSurface padding="small" radius="medium" class="disclaimer">
            <h2>免责声明</h2>
            <div v-if="disclaimer" class="disclaimer-content" v-html="disclaimer"></div>
            <p v-else class="disclaimer-content" role="status">
                {{ disclaimer === null ? "正在加载免责声明…" : "免责声明暂不可用" }}
            </p>
        </PvxSurface>

        <el-dialog
            v-if="contact"
            :model-value="true"
            title="联系卖家"
            class="m-market-contact-dialog"
            width="min(480px, calc(100vw - 32px))"
            append-to-body
            @close="contact = null"
        >
            <template #header="{ titleId, titleClass }">
                <h2 :id="titleId" :class="[titleClass, 'contact-title']">
                    <span class="contact-title-icon"><el-icon aria-hidden="true"><ChatDotRound /></el-icon></span>
                    联系卖家
                </h2>
            </template>
            <div class="contact-item">
                <img v-if="contact.image" :src="contact.image" alt="" />
                <div>
                    <p class="contact-name">{{ contact.name }}</p>
                    <p class="contact-author">卖家 · {{ contact.author || "匿名" }}</p>
                </div>
            </div>
            <div v-for="entry in contactEntries" :key="entry.type" class="contact-row">
                <div class="contact-info">
                    <span class="contact-label">{{ entry.label }}</span>
                    <strong class="contact-account">{{ entry.account }}</strong>
                </div>
                <div class="contact-actions">
                    <el-button :icon="CopyDocument" @click="copy(entry.account)">复制</el-button>
                    <el-button type="primary" plain :icon="Lock" @click="openRisk(entry.type, entry.account)">查风险</el-button>
                </div>
            </div>
        </el-dialog>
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
            :check-level="checkLevel"
            @close="showForm = false"
            @saved="afterSave"
        />
    </div>
</template>

<script>
import { defineAsyncComponent, markRaw } from "vue";
import User from "@jx3box/jx3box-common/js/user";
import serverNames from "@jx3box/jx3box-data/data/server/server_std.json";
import { ChatDotRound, CopyDocument, Goods, Lock, Plus, Search, TrendCharts } from "@element-plus/icons-vue";
import { ElMessage, ElMessageBox } from "element-plus";
import PvxSurface from "@/components/design/PvxSurface.vue";
import PvxEmptyState from "@/components/design/PvxEmptyState.vue";
import PvxSectionHeader from "@/components/design/PvxSectionHeader.vue";
import PvxToolbar from "@/components/design/PvxToolbar.vue";
import MarketExteriorSelect from "@/components/exterior/market/MarketExteriorSelect.vue";
import MarketListing from "@/components/exterior/market/MarketListing.vue";
import MarketRisk from "@/components/exterior/market/MarketRisk.vue";
import MarketSaleForm from "@/components/exterior/market/MarketSaleForm.vue";
import { sanitizeBasicHtml } from "@/utils/sanitize-html";
import { getCurrentAuthSessionKey } from "@/service/exterior";
import {
    searchMarket,
    getPublishLevel,
    changeSaleStatus,
    getMarketDisclaimer,
} from "@/service/exterior-market";

const MarketCompare = defineAsyncComponent(() => import("@/components/exterior/market/MarketCompare.vue"));

function message(error, fallback) {
    return error.response?.data?.msg || error.message || fallback;
}

export default {
    name: "ExteriorMarket",
    components: {
        ChatDotRound, Goods, Search, PvxEmptyState, PvxSurface, PvxSectionHeader, PvxToolbar,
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
            CopyDocument,
            Lock,
            Plus,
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
            publishLevel: 0,
            publishSession: null,
            publishLevelRequest: null,
            publishLevelError: null,
            checking: false,
            changing: "",
            disclaimer: null,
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
        canPublish() {
            return this.publishLevel >= 4;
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
        contactEntries() {
            return [
                { type: "qq", label: "QQ", account: this.contact?.qq },
                { type: "wechat", label: "微信", account: this.contact?.wechat },
            ].filter((entry) => entry.account);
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
    async created() {
        this.loadPublishLevel();
        this.disclaimer = await getMarketDisclaimer()
            .then(sanitizeBasicHtml)
            .catch(() => "");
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
        async copy(account) {
            try {
                await navigator.clipboard.writeText(String(account));
                ElMessage.success("联系方式已复制");
            } catch {
                ElMessage.warning("请选中账号并手动复制");
            }
        },
        loadPublishLevel() {
            if (!this.publishLevelRequest) {
                this.publishSession = getCurrentAuthSessionKey();
                this.publishLevelRequest = getPublishLevel()
                    .then((level) => {
                        if (getCurrentAuthSessionKey() === this.publishSession) this.publishLevel = level;
                    })
                    .catch((error) => {
                        this.publishLevelError = error;
                    });
            }
            return this.publishLevelRequest;
        },
        async checkLevel() {
            const session = getCurrentAuthSessionKey();
            if (session === null) {
                User.toLogin();
                return false;
            }
            await this.loadPublishLevel();
            if (this.publishLevelError) throw this.publishLevelError;
            if (this.canPublish && getCurrentAuthSessionKey() === this.publishSession) return true;
            ElMessage.warning("发布出售需要魔盒账号达到 Lv.4");
            return false;
        },
        async openForm(row = null) {
            if (this.checking) return;
            this.checking = true;
            try {
                if (!(await this.checkLevel())) return;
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

<style lang="less" scoped>
@import (reference) "~@/assets/css/design-system/_mixins.less";
@import (reference) "~@jx3box/jx3box-common/css/var.less";
.market-page {
    display: grid;
    gap: @pvx-space-4;
    max-width: @pvx-content-max-width;
    margin: 0 auto;
    color: @pvx-text-regular;
    min-width: 0;
}
.market-head {
    overflow: hidden;
    background: radial-gradient(circle at 92% 8%, fade(@pvx-primary, 10%), transparent 26%), @pvx-surface;
}
.market-heading :deep(.c-pvx-section-header__icon) {
    width: 44px;
    height: 44px;
    border: 1px solid fade(@pvx-accent-yellow, 30%);
    border-radius: 14px;
    background: linear-gradient(145deg, @pvx-surface-dark, #1e293b);

    svg {
        width: 24px;
        height: 24px;
    }
}
.market-server {
    width: 220px;
}

.market-select {
    :deep(.el-select__wrapper) {
        min-height: 42px;
        border: 1px solid @pvx-border;
        border-radius: @pvx-space-2;
        background: @pvx-surface-muted;
        box-shadow: none;
    }

    :deep(.el-select__wrapper.is-focused) {
        border-color: @pvx-border-focus;
        box-shadow: @pvx-shadow-focus;
    }

    :deep(.el-select__selected-item) {
        color: @pvx-text-regular;
        font-size: 14px;
        font-weight: 600;
    }
}
.market-toolbar {
    box-sizing: border-box;
    min-height: 68px;
    padding: @pvx-space-2 @pvx-space-3;
    border-color: @pvx-border;
    border-radius: @pvx-radius-control;
    box-shadow: @pvx-shadow-sm;
}
.tabs {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    gap: @pvx-space-1;
}
.tabs button {
    display: inline-flex;
    min-width: 92px;
    height: 40px;
    align-items: center;
    justify-content: center;
    padding: 0 @pvx-space-3;
    border: 1px solid transparent;
    border-radius: @pvx-radius-pill;
    color: @pvx-text-secondary;
    background: @pvx-surface-muted;
    font-size: 14px;
    font-weight: 600;
    line-height: 1;
    cursor: pointer;
    transition:
        color @pvx-duration-fast @pvx-ease-standard,
        background-color @pvx-duration-fast @pvx-ease-standard,
        box-shadow @pvx-duration-fast @pvx-ease-standard;

    .pvx-focus-ring();
}
@media (hover: hover) and (pointer: fine) {
    .tabs button:not(.selected):hover {
        color: @pvx-primary;
    }
}
.tabs .selected {
    color: @pvx-surface;
    background: @pvx-primary;
    box-shadow: 0 6px 16px fade(@pvx-primary, 20%);

    .pvx-focus-ring();
}
.market-filters {
    display: grid;
    grid-template-columns: minmax(0, 236px) minmax(0, 1fr);
    flex: 1 1 480px;
    gap: @pvx-space-2;
    min-width: 0;
}
.market-exterior-filter {
    display: flex;
    min-width: 0;
}
.market-exterior-select {
    flex: 1;
    min-width: 0;

    :deep(.el-select__wrapper) {
        border-start-end-radius: 0;
        border-end-end-radius: 0;
    }
}
.query {
    min-width: 0;
}
.market-exterior-append {
    flex: none;
    height: 42px;
    padding-inline: @pvx-space-3;
    border-color: @pvx-border;
    border-inline-start: 0;
    border-radius: 0;
    border-start-end-radius: @pvx-space-2;
    border-end-end-radius: @pvx-space-2;
    font-weight: 600;

    &:not(:disabled) {
        color: @pvx-primary;

        &:hover {
            background: @pvx-primary-soft;
        }
    }
}
.query > .el-input {
    --el-input-height: 40px;
    --el-input-border-radius: @pvx-space-2;
    --el-input-bg-color: @pvx-surface-muted;
    --el-input-border-color: @pvx-border-light;
    --el-input-focus-border-color: @pvx-border-focus;
}
.query :deep(.el-input__icon) {
    display: inline-flex;
    align-items: center;
    color: @pvx-text-muted;
}
@media (max-width: @ipad-y) {
    .tabs {
        width: 100%;
    }
    .tabs button {
        flex: 1;
        min-width: 0;
    }
    .market-filters {
        flex-basis: 100%;
    }
}
.market-results {
    min-width: 0;
}
.results-head {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    margin-bottom: 12px;
}
.results-actions {
    display: flex;
    flex-wrap: wrap;
    gap: @pvx-space-1;
    max-width: 100%;
    margin-inline-start: auto;

    .el-button + .el-button {
        margin-inline-start: 0;
    }
}
.results-head h2,
.disclaimer h2 {
    margin: 0;
    color: @pvx-text-primary;
    font-size: 18px;
}
.results-head small {
    font-size: 12px;
    color: @pvx-text-secondary;
    font-weight: 500;
    margin-left: 5px;
}
.cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 350px), 1fr));
    gap: 14px;
}
.state {
    background: @pvx-surface;
    border: 1px dashed @pvx-border;
    border-radius: @pvx-radius-control;
    min-height: 140px;
    padding: 20px;
    display: grid;
    gap: 8px;
    justify-items: center;
    align-content: center;
    color: @pvx-text-secondary;
}
.el-pagination {
    justify-content: center;
    margin-top: 20px;
}
.disclaimer h2 {
    font-size: 14px;
}
.disclaimer-content {
    margin: 6px 0 0;
    white-space: pre-line;
    overflow-wrap: anywhere;
    line-height: 1.65;
    font-size: 13px;
    color: @pvx-text-secondary;
}
:global(.m-market-contact-dialog.el-dialog) {
    --el-dialog-border-radius: @pvx-radius-card;
    --el-dialog-padding-primary: 22px;
    --el-color-primary: @pvx-primary;
    --el-color-primary-light-9: @pvx-primary-soft;
}

.contact-title {
    display: flex;
    align-items: center;
    gap: @pvx-space-2;
    margin: 0;
    padding-inline-end: 28px;
    color: @pvx-text-primary;
    font-weight: 650;
}
.contact-title-icon {
    display: grid;
    flex: none;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: @pvx-radius-small;
    background: @pvx-primary-soft;
    color: @pvx-primary;
}
.contact-item {
    display: flex;
    align-items: center;
    gap: @pvx-space-2;
    padding-bottom: @pvx-space-3;
    overflow-wrap: anywhere;

    img {
        flex: none;
        width: 48px;
        height: 48px;
        border-radius: @pvx-radius-small;
        background: @pvx-surface-muted;
        object-fit: contain;
    }
}
.contact-name {
    margin: 0;
    color: @pvx-text-primary;
    font-size: 16px;
    font-weight: 650;
}
.contact-author {
    margin: 4px 0 0;
    color: @pvx-text-secondary;
    font-size: 13px;
}
.contact-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: @pvx-space-2;
    margin-bottom: @pvx-space-1;
    padding: @pvx-space-2;
    border: 1px solid @pvx-border;
    border-radius: @pvx-radius-control;
    background: @pvx-surface-muted;

    &:last-child {
        margin-bottom: 0;
    }
}
.contact-info {
    display: grid;
    flex: 1 1 160px;
    min-width: 0;
    gap: 4px;
}
.contact-label {
    color: @pvx-text-secondary;
    font-size: 12px;
}
.contact-account {
    color: @pvx-text-primary;
    font: 600 14px/1.45 ui-monospace, monospace;
    overflow-wrap: anywhere;
}
.contact-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: @pvx-space-1;
    margin-inline-start: auto;

    .el-button + .el-button {
        margin-inline-start: 0;
    }
}
@media (max-width: @phone) {
    .market-filters {
        grid-template-columns: minmax(0, 1fr);
    }
    .market-heading {
        flex-wrap: wrap;
    }
    .market-heading :deep(.c-pvx-section-header__action),
    .market-server {
        width: 100%;
    }
    .market-toolbar {
        padding: @pvx-space-2;
    }
    .tabs {
        gap: 6px;
    }
    .tabs button {
        height: 38px;
        padding: 0 @pvx-space-1;
        font-size: 13px;
    }
}
</style>
