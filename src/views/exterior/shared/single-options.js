import User from "@jx3box/jx3box-common/js/user";
import { getExteriorsDetail, getExteriorShowcasePost } from "@/service/exterior";

export default {
    props: {
        detailId: { type: String, required: true },
        showId: { type: String, default: "" },
    },
    provide() {
        return { getLinkedShowcasePost: () => this.linkedShowcasePost };
    },
    data() {
        return {
            favoritesVisible: false,
            moreVisible: false,
            detail: null,
            linkedShowcasePost: null,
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
            this.linkedShowcasePost = null;
            this.detailLoading = Boolean(id || this.showId);

            try {
                if (this.showId) {
                    const post = await getExteriorShowcasePost(this.showId, controller.signal);
                    if (request !== this.detailRequest || controller.signal.aborted) return;
                    // CMS 拒绝阅读时仍返回部分字段，不能仅凭封面或外观 ID 打开返图。
                    if (post?.post_type !== "show" || post.post_status !== "publish" || post._check !== true || !post.meta_1) {
                        this.detailError = this.$t("exteriorPreview.postUnavailable");
                        return;
                    }
                    this.linkedShowcasePost = post;
                    id = post.meta_1;
                }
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
                if (this.showId && [60001, 60004].includes(Number(error.data?.code ?? error.code))) {
                    this.detailError = this.$t("exteriorPreview.postUnavailable");
                    return;
                }
                this.detailError = error.code ? `${error.message} (${error.code})` : this.$t("exterior.requestError");
            } finally {
                if (request === this.detailRequest) this.detailLoading = false;
            }
        },
    },
};
