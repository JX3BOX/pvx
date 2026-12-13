import User from "@jx3box/jx3box-common/js/user";
import { getExteriorsDetail } from "@/service/exterior";

export default {
    props: { detailId: { type: String, required: true } },
    data() {
        return {
            favoritesVisible: false,
            moreVisible: false,
            detail: null,
            isPro: false,
            requestedMode: "image",
            detailError: "",
            detailLoading: true,
            detailRequest: 0,
            controller: null,
        };
    },
    computed: {
        previewMode() {
            return this.isPro ? this.requestedMode : "image";
        },
        backLabel() {
            return this.$t(this.$route.query.from === "market" ? "exterior.backToMarket" : "exterior.backToList");
        },
        listRoute() {
            if (this.$route.query.from === "market") {
                const origin = this.$router.options.history.state.exteriorMarketReturn;
                return {
                    name: "exterior-market",
                    query: origin?.query || { __env: this.$route.query.__env, __theme: this.$route.query.__theme },
                    state: {
                        exteriorMarketView: origin?.view || null,
                        exteriorMarketReturnSale: origin?.saleId ?? null,
                    },
                    replace: true,
                };
            }
            return { name: "exterior-list", query: { view: this.$route.query.view } };
        },
    },
    watch: {
        detailId: { immediate: true, handler: "loadDetail" },
    },
    async created() {
        if (User.isLogin()) this.isPro = await User.isPRO().catch(() => false);
    },
    beforeUnmount() {
        this.detailRequest++;
        this.controller?.abort();
    },
    methods: {
        setPreviewMode(mode) {
            if ((mode === "model" && !this.isPro) || this.requestedMode === mode) return;
            this.requestedMode = mode;
            this.$router.options.history.replace(this.$route.fullPath, {
                exteriorModelPreviewKey: mode === "model" ? this.detail.key : null,
            });
        },
        async loadDetail(id) {
            const request = ++this.detailRequest;
            this.controller?.abort();
            const controller = (this.controller = new AbortController());
            this.moreVisible = false;
            this.detail = null;
            this.detailError = "";
            this.detailLoading = Boolean(id);

            try {
                const item = await getExteriorsDetail(id, controller.signal);
                if (request !== this.detailRequest || controller.signal.aborted) return;
                if (item) {
                    const { exteriorModelPreviewKey } = this.$router.options.history.state;
                    this.requestedMode = exteriorModelPreviewKey === item.key ? "model" : "image";
                    this.detail = item;
                    if (item.name) document.title = `${item.name} - ${this.$t("pages.index.ui.menus.exterior")}`;
                } else {
                    this.detailError = this.$t("exterior.empty");
                }
            } catch (error) {
                if (request !== this.detailRequest || controller.signal.aborted) return;
                this.detailError = error.code ? `${error.message} (${error.code})` : this.$t("exterior.requestError");
            } finally {
                if (request === this.detailRequest) this.detailLoading = false;
            }
        },
    },
};
