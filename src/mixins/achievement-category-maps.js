import { fetchAchievementWorkbenchRecordsBatched } from "@/service/achievementWorkbench";

export default {
    data() {
        return { categoryMapSceneIds: {} };
    },
    computed: {
        categoryMapsLoading() {
            return this.categoryMapSceneIds[this.categoryMapScope?.key] === null;
        },
        mapOptions() {
            const sceneIds = this.categoryMapSceneIds[this.categoryMapScope?.key];
            const maps = this.categoryMapScope ? this.maps.filter((map) => sceneIds?.has(map.id)) : this.maps;
            return maps.map((map) => ({
                ...map,
                label: map.regionName ? `${map.regionName} · ${map.name}` : map.name,
            })).sort((left, right) => left.label.localeCompare(right.label));
        },
    },
    methods: {
        async loadCategoryMaps(visible) {
            const scope = this.categoryMapScope;
            if (!visible || !scope || this.categoryMapSceneIds[scope.key] !== undefined) return;

            const { key, achievementIds } = scope;
            const requestId = this.pageRequestId;
            this.categoryMapSceneIds[key] = null;
            try {
                const records = await fetchAchievementWorkbenchRecordsBatched({
                    ids: achievementIds,
                    client: this.currentClient,
                    attributes: "ID,SceneID",
                });
                if (requestId !== this.pageRequestId) return;
                this.categoryMapSceneIds[key] = new Set(records.map((record) => record.map.sceneId));
            } catch (error) {
                if (requestId !== this.pageRequestId) return;
                delete this.categoryMapSceneIds[key];
                if (key === this.categoryMapScope?.key) {
                    this.$message.error(this.$t("pages.wiki.overview.ui.workbench.mapLoadFailed"));
                }
                console.warn("Failed to load achievement category maps:", error);
            }
        },
    },
};
