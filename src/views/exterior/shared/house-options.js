import { ElMessage, ElMessageBox } from "element-plus";
import User from "@jx3box/jx3box-common/js/user";
import responsivePagination from "@/mixins/responsive-pagination";
import { BODY_LABEL_MAP, formatWarehouseMoney, localizedExteriorLabel, normalizeBodyType, pickExteriorCover } from "@/components/exterior/meta";
import { getUserRoles } from "@/service/team";
import {
    createWarehouseGroup,
    deleteWarehouseGroup,
    deleteWarehouseItem,
    getExteriorsDetail,
    getWarehouseGroups,
    getWarehouseItems,
    getWarehouseSales,
    getWarehouseSummary,
    sellWarehouseItem,
    undoWarehouseSale,
    updateWarehouseGroup,
    updateWarehouseItem,
} from "@/service/exterior";

const roundMoney = (val) => Math.round((Number(val || 0) + Number.EPSILON) * 100) / 100;
const todayIso = () => new Date().toISOString().slice(0, 10);

const EMPTY_SUMMARY = () => ({
    cny: {
        invest: { holding_lots: 0, holding_quantity: 0, holding_cost: 0, sold_count: 0, sold_quantity: 0, realized_revenue: 0, realized_cost: 0, total_fee: 0, realized_profit: 0, profit_rate: 0 },
        self_use: { lots: 0, quantity: 0, total_cost: 0 },
    },
    gold: {
        invest: { holding_lots: 0, holding_quantity: 0, holding_cost: 0, sold_count: 0, sold_quantity: 0, realized_revenue: 0, realized_cost: 0, total_fee: 0, realized_profit: 0, profit_rate: 0 },
        self_use: { lots: 0, quantity: 0, total_cost: 0 },
    },
});

export default {
    mixins: [responsivePagination],
    data() {
        return {
            loggedIn: User.isLogin(),
            activeCurrency: "cny",
            activeTab: "holding",
            summary: EMPTY_SUMMARY(),
            groups: [],
            userRoles: [],
            items: [],
            itemsLoading: false,
            filterGroup: "all",
            filterPurpose: "",
            filterStatus: "holding",
            filterKeyword: "",
            keywordTimer: null,
            sales: [],
            salesLoading: false,
            saleChannel: "",
            salesPage: 1,
            salesPer: 20,
            salesTotal: 0,

            sellDialogVisible: false,
            sellingItem: null,
            sellSaving: false,
            sellForm: {
                quantity: 1,
                out_price: 0,
                fee: 0,
                autoWblFee: true,
                channel: "wbl",
                out_date: todayIso(),
                remark: "",
            },

            groupDrawerVisible: false,
            groupSaving: false,
            groupForm: {
                id: null,
                name: "",
                role_id: null,
                remark: "",
            },
        };
    },
    computed: {
        preferredRole() {
            return this.$store.state.preferredRole || 2;
        },
        currencyLabel() {
            return this.activeCurrency === "cny" ? this.$t("exteriorHouse.cnyName") : this.$t("exterior.warehouse.gold");
        },
        currencySummary() {
            return this.summary[this.activeCurrency] || EMPTY_SUMMARY()[this.activeCurrency];
        },
        totalStock() {
            return this.currencySummary.invest.holding_quantity + this.currencySummary.self_use.quantity;
        },
        sellPreview() {
            if (!this.sellingItem) return { cost: 0, revenue: 0, fee: 0, profit: 0, rate: 0 };
            const qty = Number(this.sellForm.quantity) || 1;
            const cost = roundMoney(qty * Number(this.sellingItem.in_price));
            const revenue = roundMoney(qty * (Number(this.sellForm.out_price) || 0));
            const fee = this.sellForm.autoWblFee
                ? roundMoney(revenue * 0.05)
                : roundMoney(Number(this.sellForm.fee) || 0);
            const profit = roundMoney(revenue - cost - fee);
            const rate = cost > 0 ? roundMoney((profit / cost) * 100) : 0;
            return { cost, revenue, fee, profit, rate };
        },
    },
    watch: {
        activeCurrency() {
            if (!this.loggedIn) return;
            if (this.activeTab === "sales") this.loadSales(1);
            else this.loadItems();
        },
        "sellForm.autoWblFee"(enabled) {
            if (enabled) this.syncAutoFee();
        },
        "sellForm.quantity"() {
            if (this.sellForm.autoWblFee) this.syncAutoFee();
        },
        "sellForm.out_price"() {
            if (this.sellForm.autoWblFee) this.syncAutoFee();
        },
        "$route.query.add"(key) {
            if (key && this.loggedIn) this.handleAddQueryKey(String(key));
        },
    },
    created() {
        this.$store.dispatch("initPreferredRole");
        if (this.loggedIn) {
            this.loadAll();
            if (this.$route.query.add) {
                this.handleAddQueryKey(String(this.$route.query.add));
            }
        }
    },
    beforeUnmount() {
        clearTimeout(this.keywordTimer);
    },
    methods: {
        login() {
            User.toLogin();
        },
        bodyLabel(raw) {
            const role = normalizeBodyType(raw);
            return localizedExteriorLabel(this.$t, BODY_LABEL_MAP[role] || String(raw || ""));
        },
        roleBadgeText(role) {
            if (!role) return "";
            const body = this.bodyLabel(role.body_type);
            return body ? `${role.name}·${body}` : role.name;
        },
        itemCover(row) {
            const groupRole = row.group?.role ? normalizeBodyType(row.group.role.body_type) : null;
            return pickExteriorCover(row.exterior?.images, groupRole || this.preferredRole);
        },
        formatMoney(val, currency = "cny", signed = false) {
            return formatWarehouseMoney(val, currency, this.$i18n.locale, this.$t, signed);
        },
        formatSignedMoney(val, currency = "cny") {
            return this.formatMoney(val, currency, true);
        },
        formatRate(val) {
            return (roundMoney(val) / 100).toLocaleString(this.$i18n.locale, {
                style: "percent", signDisplay: "exceptZero", minimumFractionDigits: 1, maximumFractionDigits: 1,
            });
        },
        profitTone(val) {
            const num = Number(val) || 0;
            if (num > 0) return "is-profit";
            if (num < 0) return "is-loss";
            return "";
        },
        channelLabel(ch) {
            const keys = { wbl: "exteriorHouse.wbl", private: "exteriorHouse.private", other: "exteriorHouse.other" };
            return keys[ch] ? this.$t(keys[ch]) : ch;
        },
        formatDate(raw) {
            if (!raw) return "-";
            return new Date(String(raw).slice(0, 10) + "T00:00:00Z").toLocaleDateString(this.$i18n.locale, { timeZone: "UTC" });
        },
        errMsg(err, fallback = this.$t("exterior.requestError")) {
            return err?.response?.data?.msg || err?.message || fallback;
        },
        async loadAll() {
            await Promise.all([this.loadSummary(), this.loadGroups(), this.loadItems(), this.loadUserRoles()]);
        },
        async loadSummary() {
            try {
                const data = await getWarehouseSummary();
                if (data) this.summary = data;
            } catch (err) {
                ElMessage.error(this.errMsg(err, this.$t("exteriorHouse.loadSummaryError")));
            }
        },
        async loadGroups() {
            try {
                this.groups = await getWarehouseGroups();
            } catch (err) {
                ElMessage.error(this.errMsg(err, this.$t("exteriorHouse.loadGroupsError")));
            }
        },
        async loadUserRoles() {
            try {
                const res = await getUserRoles();
                this.userRoles = res?.data?.data?.list || [];
            } catch {
                this.userRoles = [];
            }
        },
        async loadItems() {
            this.itemsLoading = true;
            try {
                const params = {
                    status: this.filterStatus,
                    currency: this.activeCurrency,
                };
                if (this.filterGroup !== "all") params.group_id = Number(this.filterGroup);
                if (this.filterPurpose) params.purpose = this.filterPurpose;
                if (this.filterKeyword.trim()) params.keyword = this.filterKeyword.trim();
                this.items = await getWarehouseItems(params);
            } catch (err) {
                ElMessage.error(this.errMsg(err, this.$t("exteriorHouse.loadStockError")));
            } finally {
                this.itemsLoading = false;
            }
        },
        debouncedLoadItems() {
            clearTimeout(this.keywordTimer);
            this.keywordTimer = setTimeout(() => this.loadItems(), 260);
        },
        setGroupFilter(val) {
            this.filterGroup = val;
            this.loadItems();
        },
        switchTab(tab) {
            this.activeTab = tab;
            if (tab === "sales") this.loadSales(1);
            else this.loadItems();
        },
        async loadSales(page = 1) {
            this.salesPage = page;
            this.salesLoading = true;
            try {
                const params = { page, per: this.salesPer, currency: this.activeCurrency };
                if (this.saleChannel) params.channel = this.saleChannel;
                const res = await getWarehouseSales(params);
                this.sales = res?.list || [];
                this.salesTotal = Number(res?.total) || 0;
            } catch (err) {
                ElMessage.error(this.errMsg(err, this.$t("exteriorHouse.loadSalesError")));
            } finally {
                this.salesLoading = false;
            }
        },
        async handleAddQueryKey(key) {
            try {
                const ext = await getExteriorsDetail(key);
                this.openAddDialog(ext);
            } catch {
                this.openAddDialog();
            }
        },
        openAddDialog(presetExterior = null) {
            const groupId = this.filterGroup !== "all" && this.filterGroup !== "0" ? Number(this.filterGroup) : null;
            this.$refs.warehouseEntry?.openAddDialog(presetExterior, { groupId, currency: this.activeCurrency });
        },
        openEditDialog(row) {
            this.$refs.warehouseEntry.openEditDialog(row);
        },
        refreshStock() {
            return Promise.all([this.loadSummary(), this.loadItems()]);
        },
        async toggleItemPin(row) {
            try {
                await updateWarehouseItem(row.id, { pinned: !row.pinned });
                await this.loadItems();
            } catch (err) {
                ElMessage.error(this.errMsg(err));
            }
        },
        async requestWarehouseAction({ title, message, confirmText, run }) {
            try {
                await ElMessageBox.confirm(message, title, {
                    type: "warning",
                    confirmButtonText: confirmText,
                    cancelButtonText: this.$t("exteriorHouse.cancel"),
                });
            } catch (err) {
                if (err !== "cancel" && err !== "close") ElMessage.error(this.errMsg(err));
                return;
            }
            await this.runWarehouseAction(run);
        },
        async runWarehouseAction(run) {
            try {
                await run();
            } catch (err) {
                ElMessage.error(this.errMsg(err));
            }
        },
        removeItem(row) {
            return this.requestWarehouseAction({
                title: this.$t("exteriorHouse.confirmDelete"),
                message: this.$t("exterior.warehouse.confirmRemove"),
                confirmText: this.$t("exteriorHouse.delete"),
                run: async () => {
                    await deleteWarehouseItem(row.id);
                    ElMessage.success(this.$t("exteriorHouse.stockRemoved"));
                    await Promise.all([this.loadSummary(), this.loadItems()]);
                },
            });
        },
        openSellDialog(row) {
            this.sellingItem = row;
            this.sellForm = {
                quantity: 1,
                out_price: Number(row.in_price) || 0,
                fee: 0,
                autoWblFee: true,
                channel: "wbl",
                out_date: todayIso(),
                remark: "",
            };
            this.syncAutoFee();
            this.sellDialogVisible = true;
        },
        onSellChannelChange(ch) {
            this.sellForm.autoWblFee = ch === "wbl";
            if (this.sellForm.autoWblFee) this.syncAutoFee();
            else this.sellForm.fee = 0;
        },
        syncAutoFee() {
            const total = (Number(this.sellForm.quantity) || 1) * (Number(this.sellForm.out_price) || 0);
            this.sellForm.fee = roundMoney(total * 0.05);
        },
        async submitSellForm() {
            if (!this.sellingItem) return;
            this.sellSaving = true;
            try {
                await sellWarehouseItem(this.sellingItem.id, {
                    quantity: this.sellForm.quantity,
                    out_price: this.sellForm.out_price,
                    fee: this.sellForm.autoWblFee ? this.sellPreview.fee : this.sellForm.fee,
                    channel: this.sellForm.channel,
                    out_date: this.sellForm.out_date || todayIso(),
                    remark: this.sellForm.remark || "",
                });
                ElMessage.success(this.$t("exteriorHouse.saleSaved"));
                this.sellDialogVisible = false;
                await Promise.all([this.loadSummary(), this.loadItems()]);
            } catch (err) {
                ElMessage.error(this.errMsg(err));
            } finally {
                this.sellSaving = false;
            }
        },
        undoSale(sale) {
            return this.requestWarehouseAction({
                title: this.$t("exteriorHouse.undoSale"),
                message: this.$t("exterior.warehouse.confirmUndoSale"),
                confirmText: this.$t("exteriorHouse.confirmUndo"),
                buttonType: "primary",
                run: async () => {
                    await undoWarehouseSale(sale.id);
                    ElMessage.success(this.$t("exteriorHouse.saleUndone"));
                    await Promise.all([this.loadSummary(), this.loadSales(this.salesPage), this.loadItems()]);
                },
            });
        },
        tryOnItem(row) {
            const role = row.group?.role ? normalizeBodyType(row.group.role.body_type) : this.preferredRole;
            this.$router.push({
                name: "exterior-studio",
                query: { role: String(role || 2), wear: row.exterior_key },
            });
        },
        openGroupDrawer() {
            this.resetGroupForm();
            this.groupDrawerVisible = true;
        },
        editGroup(grp) {
            this.groupForm = {
                id: grp.id,
                name: grp.name,
                role_id: grp.role_id ? Number(grp.role_id) : null,
                remark: grp.remark || "",
            };
        },
        resetGroupForm() {
            this.groupForm = { id: null, name: "", role_id: null, remark: "" };
        },
        async saveGroupForm() {
            const name = this.groupForm.name.trim();
            if (!name) {
                ElMessage.warning(this.$t("exteriorHouse.enterName"));
                return;
            }
            this.groupSaving = true;
            try {
                const payload = {
                    name,
                    role_id: this.groupForm.role_id || null,
                    remark: this.groupForm.remark || "",
                };
                if (this.groupForm.id) {
                    await updateWarehouseGroup(this.groupForm.id, payload);
                    ElMessage.success(this.$t("exteriorHouse.groupUpdated"));
                } else {
                    await createWarehouseGroup(payload);
                    ElMessage.success(this.$t("exteriorHouse.groupCreated"));
                }
                this.resetGroupForm();
                await Promise.all([this.loadGroups(), this.loadItems()]);
            } catch (err) {
                ElMessage.error(this.errMsg(err));
            } finally {
                this.groupSaving = false;
            }
        },
        removeGroup(grp) {
            return this.requestWarehouseAction({
                title: this.$t("exteriorHouse.removeGroup"),
                message: this.$t("exteriorHouse.confirmRemoveGroup", { name: grp.name }),
                confirmText: this.$t("exteriorHouse.delete"),
                run: async () => {
                    await deleteWarehouseGroup(grp.id);
                    if (this.filterGroup === String(grp.id)) this.filterGroup = "all";
                    await Promise.all([this.loadGroups(), this.loadItems()]);
                },
            });
        },
    },
};
