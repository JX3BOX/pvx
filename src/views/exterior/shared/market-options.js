import { defineAsyncComponent } from "vue";
import User from "@jx3box/jx3box-common/js/user";
import serverNames from "@jx3box/jx3box-data/data/server/server_std.json";
import { ElMessage, ElMessageBox } from "element-plus";
import PvxSurface from "@/components/design/PvxSurface.vue";
import PvxEmptyState from "@/components/design/PvxEmptyState.vue";
import PvxSectionHeader from "@/components/design/PvxSectionHeader.vue";
import MarketListing from "@/components/exterior/market/MarketListing.vue";
import publishAccess from "@/components/exterior/market/publish-access";
import MarketSaleForm from "@/components/exterior/market/MarketSaleForm.vue";
import MarketExteriorSelect from "@/components/exterior/market/MarketExteriorSelect.vue";
import MarketContact from "@/components/exterior/market/MarketContact.vue";
import MarketRisk from "@/components/exterior/market/MarketRisk.vue";
import { searchMarket, changeSaleStatus } from "@/service/exterior-market";

const MarketCompare = defineAsyncComponent(() => import("@/components/exterior/market/MarketCompare.vue"));

function message(error, fallback) {
    return error.response?.data?.msg || error.message || fallback;
}

export default {
    mixins: [publishAccess],
    components: {
        MarketContact, PvxEmptyState, PvxSurface, PvxSectionHeader,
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
            comparisonItem: null,
            servers: [...new Set(serverNames)],
            server: view?.server || "",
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
            refreshing: false,
            refreshError: "",
            appendError: "",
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
        tabs() {
            return [
                { label: this.$t("exterior.market.all"), mine: false },
                { label: this.$t("exterior.market.mine"), mine: true },
            ];
        },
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
        "$route": {
            immediate: true,
            handler({ name, query }, from) {
                if (name !== "exterior-market") return;
                // 缓存中的列表只和上次黑市参数比较，详情页的 id 不参与筛选。
                const previous = this.lastMarketQuery;
                this.lastMarketQuery = query;
                if (!previous) this.load();
                else if (query.item !== previous.item || query.sale !== previous.sale) this.firstPage();
                else if (from.name !== name) {
                    this.restoreSale(this.$router.options.history.state.exteriorMarketReturnSale);
                }
                if (query.publish === "1" && previous?.publish !== "1") this.openRouteForm();
            },
        },
    },
    beforeUnmount() {
        clearTimeout(this.searchTimer);
        this.request++;
    },
    methods: {
        async load(page = this.page, mode = "replace") {
            const request = ++this.request;
            this.loading = true;
            this.refreshing = mode === "refresh";
            this.error = "";
            this.refreshError = "";
            this.appendError = "";
            if (mode === "replace") {
                this.rows = [];
                this.page = page;
            }
            try {
                const result = await searchMarket({
                    keyword: this.keyword,
                    server: this.server,
                    exteriorKey: this.itemKey,
                    sale: this.saleId,
                    mine: this.mine,
                    page,
                    limit: this.limit,
                });
                if (request !== this.request) return;
                if (mode === "append") {
                    // 卖单会随发布、编辑重新排序，翻页时可能再次遇到上一页的卖单。
                    const seen = new Set(this.rows.map(row => row.id));
                    this.rows.push(...result.list.filter(row => !seen.has(row.id)));
                } else {
                    this.rows = result.list;
                }
                this.page = page;
                this.total = result.total;
            } catch (error) {
                if (request !== this.request) return;
                const text = message(error, this.$t("exterior.loadError"));
                if (mode === "append") this.appendError = text;
                else if (this.refreshing && this.rows.length) this.refreshError = text;
                else this.error = text;
            } finally {
                if (request === this.request) {
                    this.loading = false;
                    this.refreshing = false;
                }
            }
            if (request === this.request && !this.error && this.returnSaleId != null) {
                this.restoreSale(this.returnSaleId);
                this.returnSaleId = null;
            }
        },
        async restoreSale(id) {
            if (id == null) return;
            await this.$nextTick();
            document.getElementById("market-sale-" + id)?.scrollIntoView({ block: "center" });
        },
        firstPage() {
            clearTimeout(this.searchTimer);
            this.keyword = this.draftKeyword;
            this.returnSaleId = null;
            if (this.isApp) window.scrollTo(0, 0);
            return this.load(1);
        },
        scheduleSearch() {
            clearTimeout(this.searchTimer);
            if (this.draftKeyword === this.keyword) return;
            this.searchTimer = setTimeout(() => this.applyFilters(), 350);
        },
        applyFilters() {
            clearTimeout(this.searchTimer);
            if (this.draftKeyword === this.keyword && this.page === 1 && !this.error) return;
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
            if (item.tradable !== true && item.wblTradable !== true) return;
            this.preparedExterior = item.tradable === true ? item : null;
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
                    customClass: this.isApp ? "m-market-app-ui " + this.appThemeClass : "",
                });
                await changeSaleStatus(row, status);
                ElMessage.success("出售状态已更新");
                if (this.isApp) await this.firstPage();
                else await this.load();
            } catch (error) {
                if (error !== "cancel" && error !== "close") ElMessage.error(message(error, "更新失败"));
            } finally {
                this.changing = "";
            }
        },
    },
};
