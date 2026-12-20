import User from "@jx3box/jx3box-common/js/user";
import { scrollHorizontally } from "@/utils/horizontal-wheel";
import {
    BODY_LABEL_MAP,
    BODY_TYPES,
    DOMAIN_META,
    HIDDEN_LIST_DOMAINS,
    VISIBLE_LIST_DOMAINS,
    WEAPON_SCHOOLS,
    localizedExteriorLabel,
} from "@/components/exterior/meta";
import { getExteriorCategories, getExteriorCount, getExteriorsList } from "@/service/exterior";

const PAGE_SIZE = 30;

export default {
    data() {
        return {
            isPro: false,
            pageSize: PAGE_SIZE,
            rankingPreviewVisible: true,
            tradableOnly: false,
            wblTradableOnly: false,
            filterOpen: false,
            refreshing: false,
            refreshError: "",
            appendError: "",
            draftRole: null,
            draftCategory: "",
            draftTradableOnly: false,
            draftWblTradableOnly: false,
            bodyTypes: BODY_TYPES,
            starDrawers: ["favorites", "ranking"],
            categories: [],
            domain: "",
            category: "",
            total: null,
            countRequest: null,
            listAbort: null,
            cursors: [0],
            nextCursor: null,
            page: 1,
            searchInput: "",
            keyword: "",
            searchTimer: null,
            items: [],
            loading: true,
            listError: "",
            listRequest: 0,
        };
    },
    computed: {
        defaultRole() {
            return this.$store.state.characterRole?.role || 2;
        },
        selectedRole() {
            return this.$store.state.preferredRole || 2;
        },
        bodyTypeHint() {
            const { roleSource, characterRole } = this.$store.state;
            if (roleSource !== "character" || !characterRole?.role) return this.$t("exterior.bodyTypeHint");
            const bodyLabel = localizedExteriorLabel(this.$t, BODY_LABEL_MAP[characterRole.role]) || "";
            return characterRole.name
                ? this.$t("exterior.namedBodyHint", { name: characterRole.name, body: bodyLabel })
                : this.$t("exterior.defaultBodyHint", { body: bodyLabel });
        },
        activeDrawer() {
            const { name, query } = this.$route;
            if (name === "exterior-list" && !query.id && this.starDrawers.includes(query.view)) return query.view;
            return "";
        },
        categoryGroups() {
            const byDomain = new Map();
            for (const cat of this.categories) {
                if (!cat.domain || HIDDEN_LIST_DOMAINS.has(cat.domain)) continue;
                if (!byDomain.has(cat.domain)) byDomain.set(cat.domain, []);
                byDomain.get(cat.domain).push(cat);
            }
            const orderIndex = (d) => {
                const idx = VISIBLE_LIST_DOMAINS.indexOf(d);
                return idx >= 0 ? idx : 99;
            };
            return Array.from(byDomain, ([domain, categories]) => ({
                domain,
                categories,
                name: localizedExteriorLabel(this.$t, DOMAIN_META[domain]?.label) || (categories.length === 1 ? categories[0].name : domain),
            })).sort((a, b) => orderIndex(a.domain) - orderIndex(b.domain));
        },
        domainTabs() {
            const groups = this.categoryGroups.length
                ? this.categoryGroups
                : VISIBLE_LIST_DOMAINS.map((domain) => ({
                      domain,
                      name: localizedExteriorLabel(this.$t, DOMAIN_META[domain]?.label) || domain,
                  }));
            return [{ domain: "", name: this.$t("exterior.allTypes") }, ...groups];
        },
        selectedGroup() {
            return this.categoryGroups.find((group) => group.domain === this.domain);
        },
        subcategories() {
            const options = this.domain === "weapon" ? WEAPON_SCHOOLS : this.selectedGroup?.categories || [];
            return options.map((option) => ({ ...option, name: localizedExteriorLabel(this.$t, option.name) }));
        },
        selectedSubcategory() {
            return this.subcategories.find(({ key }) => key === this.category);
        },
        resultTitle() {
            if (this.keyword) return this.$t("exterior.searchResults", { keyword: this.keyword });
            return this.selectedSubcategory?.name || this.selectedGroup?.name || this.$t("pages.index.ui.menus.exterior");
        },
        pageCount() {
            if (typeof this.total !== "number" || this.total < 0) return null;
            return Math.max(1, Math.ceil(this.total / this.pageSize));
        },
        filters() {
            const category =
                this.domain === "weapon"
                    ? undefined
                    : this.category || (this.subcategories.length === 1 ? this.subcategories[0].key : undefined);
            return {
                limit: this.pageSize,
                tradable: this.tradableOnly ? 1 : undefined,
                wbl_tradable: this.wblTradableOnly ? 1 : undefined,
                domain: category ? undefined : this.domain || undefined,
                category,
                school: this.selectedSubcategory?.school,
                keyword: this.keyword || undefined,
            };
        },
    },
    watch: {
        selectedRole(role, previousRole) {
            if (this.filterOpen && this.draftRole === previousRole) this.draftRole = role;
        },
        filters() {
            this.page = 1;
            this.cursors = [0];
            this.nextCursor = null;
            this.countRequest?.abort();
            this.countRequest = null;
            this.total = null;
            this.items = [];
            this.loadList(1);
            this.loadTotal();
        },
    },
    async created() {
        this.$store.dispatch("initPreferredRole");
        this.loadCatalog();
        if (User.isLogin()) this.isPro = await User.isPRO().catch(() => false);
    },
    activated() {
        this.rankingPreviewVisible = true;
    },
    deactivated() {
        this.filterOpen = false;
        // 保留榜单高度，让路由返回时能恢复列表的滚动位置。
        if (this.$route.name !== "exterior-studio") this.rankingPreviewVisible = false;
    },
    beforeUnmount() {
        clearTimeout(this.searchTimer);
        this.listRequest++;
        this.listAbort?.abort();
        this.countRequest?.abort();
    },
    methods: {
        scrollHorizontally,
        enterFittingRoom() {
            this.$router.push({
                name: "exterior-studio",
                query: { role: this.selectedRole },
                state: { preserveCatalogRole: true },
            });
        },
        beginFilterEdit() {
            this.draftRole = this.selectedRole;
            this.draftCategory = this.category;
            this.draftTradableOnly = this.tradableOnly;
            this.draftWblTradableOnly = this.wblTradableOnly;
        },
        resetFilterEdit() {
            this.draftRole = this.defaultRole;
            this.draftCategory = "";
            this.draftTradableOnly = false;
            this.draftWblTradableOnly = false;
        },
        applyFilterEdit(category = this.category) {
            if (this.draftRole !== this.selectedRole) {
                this.$store.commit("setPreferredRole", { role: this.draftRole, persist: true });
            }
            this.category = category;
            this.tradableOnly = this.draftTradableOnly;
            this.wblTradableOnly = this.draftWblTradableOnly;
            this.filterOpen = false;
        },
        selectDomain(domain) {
            if (this.domain === domain) return;
            this.domain = domain;
            this.category = "";
        },
        onSearchInput() {
            clearTimeout(this.searchTimer);
            this.searchTimer = setTimeout(() => {
                this.applySearch();
            }, 420);
        },
        applySearch() {
            clearTimeout(this.searchTimer);
            const clean = this.searchInput.trim();
            if (clean !== this.keyword) this.keyword = clean;
        },
        resetFilters() {
            this.tradableOnly = false;
            this.wblTradableOnly = false;
            this.searchInput = "";
            this.keyword = "";
            this.domain = "";
            this.category = "";
        },
        openStarDrawer(view) {
            this.$router.replace({ query: { ...this.$route.query, view } });
        },
        closeStarDrawer(view, visible) {
            if (visible || this.activeDrawer !== view) return;
            this.$router.replace({ query: { ...this.$route.query, view: undefined } });
        },
        loadCatalog() {
            if (!this.categories.length) this.loadCategories();
            this.loadList(this.page);
            if (this.total == null && !this.countRequest) this.loadTotal();
        },
        async loadCategories() {
            try {
                this.categories = await getExteriorCategories();
            } catch (error) {
                console.warn("Failed to load exterior categories", error);
            }
        },
        async loadTotal() {
            this.countRequest?.abort();
            const request = (this.countRequest = new AbortController());
            const { domain, category, school, keyword, tradable, wbl_tradable } = this.filters;
            try {
                const { total } = await getExteriorCount(
                    { domain, category, school, keyword, tradable, wbl_tradable },
                    request.signal
                );
                if (!request.signal.aborted) this.total = total;
            } catch (error) {
                if (!request.signal.aborted) console.warn("Failed to load exterior count", error.message);
            } finally {
                if (this.countRequest === request) this.countRequest = null;
            }
        },
        scrollTopSmooth() {
            if (typeof window !== "undefined") {
                window.scrollTo({ top: 0, behavior: "smooth" });
            }
        },
        goFirstPage() {
            if (this.page <= 1 || this.loading) return;
            this.loadList(1);
            this.scrollTopSmooth();
        },
        goPrevPage() {
            if (this.page <= 1 || this.loading) return;
            this.loadList(this.page - 1);
            this.scrollTopSmooth();
        },
        goNextPage() {
            if (this.nextCursor === null || this.loading) return;
            const targetPage = this.page + 1;
            this.cursors[targetPage - 1] = this.nextCursor;
            this.loadList(targetPage);
            this.scrollTopSmooth();
        },
        async loadList(targetPage = 1, mode = "replace") {
            const request = ++this.listRequest;
            this.listAbort?.abort();
            const controller = (this.listAbort = new AbortController());
            this.loading = true;
            this.refreshing = mode === "refresh";
            this.appendError = "";
            this.refreshError = "";
            this.listError = "";
            try {
                const cursor = mode === "append" ? this.nextCursor : this.cursors[targetPage - 1] || 0;
                const params = {
                    ...this.filters,
                    cursor: cursor > 0 ? cursor : undefined,
                };
                const result = await getExteriorsList(params, controller.signal);
                const { nextCursor } = result;
                const list = result.list || [];
                if (request !== this.listRequest || controller.signal.aborted) return;
                if (targetPage === 1 && nextCursor === null) {
                    this.total = list.length;
                }
                if (mode === "append") {
                    const keys = new Set(this.items.map((item) => item.key));
                    this.items.push(...list.filter((item) => !keys.has(item.key)));
                } else {
                    this.items = list;
                }
                if (targetPage === 1) this.cursors = [0];
                this.page = targetPage;
                this.nextCursor = nextCursor ?? null;
                if (nextCursor !== null && nextCursor !== undefined) {
                    this.cursors[targetPage] = nextCursor;
                }
            } catch (error) {
                if (request !== this.listRequest || controller.signal.aborted) return;
                const message = error.code ? `${error.message} (${error.code})` : this.$t("exterior.requestError");
                if (mode === "append") this.appendError = message;
                else if (mode === "refresh" && this.items.length) this.refreshError = message;
                else this.listError = message;
            } finally {
                if (request === this.listRequest) {
                    this.loading = false;
                    this.refreshing = false;
                }
            }
        },
    },
};
