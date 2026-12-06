import { getExteriorsDetail } from "@/service/exterior";

export default {
    props: { detailId: { type: String, required: true } },
    data() {
        return {
            favoritesVisible: false,
            moreVisible: false,
            detail: null,
            previewMode: "image",
            detailError: "",
            detailLoading: true,
            detailRequest: 0,
            controller: null,
        };
    },
    computed: {
        listRoute() {
            return { name: "exterior-list", query: { view: this.$route.query.view } };
        },
    },
    watch: {
        detailId: { immediate: true, handler: "loadDetail" },
    },
    beforeUnmount() {
        this.detailRequest++;
        this.controller?.abort();
    },
    methods: {
        setPreviewMode(mode) {
            if (this.previewMode === mode) return;
            this.previewMode = mode;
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
                    this.previewMode = exteriorModelPreviewKey === item.key ? "model" : "image";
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
