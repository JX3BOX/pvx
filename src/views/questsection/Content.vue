<!--
 * QuestSection - 剑侠录右侧内容区域组件
 *
 * @description 展示剑侠录章节详情内容，包含固定按钮区域、图片、章节分组按钮和章节内容
 * @version 2.0.0
 *
 * @props
 * - seasonData: 当前选中的资料片数据
 * - chapterData: 当前选中的大章节数据（包含 sections 小节列表）
 *
 * @emits
 * - section-change: 小节选中变化时触发，参数为选中的小节对象
 -->
<template>
    <div class="m-pvx-questsection-content">
        <div class="m-questsection-content__top">
            <PvxSurface class="m-questsection-content__header-image" padding="small">
                <div class="m-questsection-content__image">
                    <img v-if="firstSectionDetail?.Chapter?.imagePath"
                        :src="getImageUrl(firstSectionDetail.Chapter.imagePath, firstSectionDetail.Chapter.imageFrame)"
                        :alt="pageTitle" class="u-image" />
                    <div v-if="firstSectionDetail?.Chapter" class="m-questsection-content__map-info">
                        <div class="u-map-info-item" v-if="firstSectionDetail.Chapter.title">
                            <span class="u-map-info-text">{{ firstSectionDetail.Chapter.title }}</span>
                        </div>
                        <div class="u-map-info-meta">
                            <span v-if="firstSectionDetail.Chapter.time" class="u-map-info-text">
                                {{ firstSectionDetail.Chapter.time }}
                            </span>
                            <span
                                v-if="firstSectionDetail.Chapter.time && chapterSections.length"
                                class="u-map-info-separator"
                                aria-hidden="true"
                            >·</span>
                            <span v-if="chapterSections.length" class="u-map-info-text">
                                {{ $t("pages.questsection.ui.totalSections", { count: chapterSections.length }) }}
                            </span>
                        </div>
                    </div>
                </div>
            </PvxSurface>
        </div>

        <div class="m-questsection-content__chapters" v-if="chapterGroups.length > 0">
            <div class="m-chapter-list">
                <div v-for="(group, gIndex) in chapterGroups" :key="gIndex" class="u-chapter-group"
                    :class="{ 'is-active': activeGroupIndex === gIndex }"
                    @click="handleGroupClick(gIndex)">
                    <span class="u-chapter-name">{{ group.label }}</span>
                </div>
            </div>
        </div>

        <!-- 内容主体区域 -->
        <div class="m-questsection-content__body">
            <!-- 章节内容展示区块 -->
            <PvxSurface class="m-questsection-content__detail" padding="large"
                v-if="visibleSectionDetails.length > 0">
                <div v-for="item in visibleSectionDetails" :key="item.sectionId" :data-section-id="item.sectionId" class="m-section-block">
                    <h3 class="u-section-title">{{ $t("pages.questsection.ui.sectionTitle", {
                        number: item.sectionIndex + 1,
                        title: item.sectionTitle,
                    }) }}</h3>
                    <div class="u-section-detail" v-html="item.formattedDetail"></div>
                </div>

            </PvxSurface>

            <!-- 空状态展示 -->
            <PvxSurface class="m-questsection-content__empty" padding="medium"
                v-if="visibleSectionDetails.length === 0 && !loading">
                <PvxEmptyState illustrated
                    :title="$t(loadFailed ? 'pages.questsection.ui.loadFailed' : 'pages.questsection.ui.empty')">
                    <template v-if="loadFailed" #action>
                        <PvxActionButton @click="retryFailedLoad">
                            {{ $t("pages.questsection.ui.retry") }}
                        </PvxActionButton>
                    </template>
                </PvxEmptyState>
            </PvxSurface>

            <!-- 加载状态 -->
            <div class="m-questsection-content__loading" v-if="loading && visibleSectionDetails.length === 0">
                <el-icon class="is-loading">
                    <Loading />
                </el-icon>
                <span>{{ $t("pages.questsection.ui.loading") }}</span>
            </div>
        </div>
    </div>
</template>

<script>
import PvxActionButton from "@/components/design/PvxActionButton.vue";
import PvxEmptyState from "@/components/design/PvxEmptyState.vue";
import PvxSurface from "@/components/design/PvxSurface.vue";
import { getDetail } from "@/service/questsection.js";
import { Loading } from "@element-plus/icons-vue";
import { getQuestsectionImageUrl, formatQuestsectionDetail } from "@/utils/questsection.js";

const SECTION_PAGE_SIZE = 4;

export default {
    name: "QuestsectionContent",
    components: {
        PvxActionButton,
        PvxEmptyState,
        PvxSurface,
        Loading,
    },
    emits: ["section-change"],
    props: {
        seasonData: {
            type: Object,
            default: () => null,
        },
        chapterData: {
            type: Object,
            default: () => null,
        },
    },
    data() {
        return {
            sectionDetailsMap: {},
            requests: new Map(),
            loading: false,
            requestSequence: 0,
            loadFailed: false,
        };
    },
    computed: {
        pageTitle() {
            if (this.seasonData && this.chapterData) {
                return `${this.seasonData.szTitle} - ${this.chapterData.szTitle}`;
            }
            return this.$t("pages.questsection.title");
        },
        chapterSections() {
            return this.chapterData?.Sections || [];
        },
        chapterGroups() {
            const sections = this.chapterSections;
            if (!sections.length) return [];
            const groups = [];
            for (let i = 0; i < sections.length; i += SECTION_PAGE_SIZE) {
                const start = i + 1;
                const end = Math.min(i + SECTION_PAGE_SIZE, sections.length);
                groups.push({
                    label: start === end ? `${start}` : `${start}-${end}`,
                    startIndex: i,
                    sections: sections.slice(i, i + SECTION_PAGE_SIZE),
                });
            }
            return groups;
        },
        activeGroupIndex() {
            const index = this.chapterSections.findIndex(
                (section) => String(section.nSectionID) === this.$route.params.id
            );
            return Math.max(0, Math.floor(index / SECTION_PAGE_SIZE));
        },
        activeGroup() {
            return this.chapterGroups[this.activeGroupIndex];
        },
        visibleSections() {
            const group = this.activeGroup;
            if (!group) return [];
            return group.sections.map((section, localIdx) => ({
                ...section,
                _globalIndex: group.startIndex + localIdx,
            }));
        },
        visibleSectionDetails() {
            return this.visibleSections
                .map((section) => {
                    const detail = this.sectionDetailsMap[section.nSectionID];
                    if (!detail) return null;
                    return {
                        sectionId: section.nSectionID,
                        sectionIndex: section._globalIndex,
                        sectionTitle: section.szTitle || detail.szTitle || "",
                        formattedDetail: detail.szDetail
                            ? formatQuestsectionDetail(detail.szDetail)
                            : "",
                    };
                })
                .filter(Boolean);
        },
        firstSectionDetail() {
            const firstSection = this.activeGroup?.sections?.[0];
            if (!firstSection) return null;
            return this.sectionDetailsMap[firstSection.nSectionID] || null;
        },
    },
    watch: {
        activeGroup: {
            handler: "loadGroupSections",
            immediate: true,
        },
        "$route.params.id"() {
            this.$nextTick(this.scrollToSection);
        },
    },
    methods: {
        scrollToSection() {
            if (this.loading || this.loadFailed) return;
            const id = this.$route.params.id;
            const section = this.visibleSections.find((item) => String(item.nSectionID) === id);
            if (!section || section === this.visibleSections[0]) {
                if (this.$el.getBoundingClientRect().top < 0) window.scrollTo(0, 0);
                return;
            }
            this.$el.querySelector(`[data-section-id="${section.nSectionID}"]`)?.scrollIntoView();
        },

        getImageUrl(imagePath, nImageFrame) {
            return getQuestsectionImageUrl(imagePath, nImageFrame);
        },

        loadSectionDetail(sectionId) {
            // 快速来回切换时复用进行中的请求，失败后允许重试。
            if (!this.requests.has(sectionId)) {
                const request = getDetail(sectionId, {
                    client: "std",
                    season_id: this.seasonData.nSeasonID,
                    chapter_id: this.chapterData.nChapterID,
                }).then((res) => {
                    const detail = res.data?.data;
                    if (!detail) this.requests.delete(sectionId);
                    return detail;
                }).catch((error) => {
                    this.requests.delete(sectionId);
                    console.error("加载小节详情失败:", error);
                    return null;
                });
                this.requests.set(sectionId, request);
            }
            return this.requests.get(sectionId);
        },

        async loadGroupSections() {
            const group = this.activeGroup;
            if (!group) return;
            const requestId = ++this.requestSequence;
            this.sectionDetailsMap = {};
            this.loading = true;
            this.loadFailed = false;
            const details = await Promise.all(group.sections.map((s) => this.loadSectionDetail(s.nSectionID)));
            if (requestId !== this.requestSequence) return;
            this.loading = false;
            this.loadFailed = details.some((detail) => !detail);
            if (this.loadFailed) return;
            group.sections.forEach((section, index) => {
                this.sectionDetailsMap[section.nSectionID] = details[index];
            });
            this.$nextTick(this.scrollToSection);
        },

        handleGroupClick(groupIndex) {
            if (this.activeGroupIndex === groupIndex) return;
            const group = this.chapterGroups[groupIndex];
            if (group?.sections?.[0]) {
                this.$emit("section-change", group.sections[0]);
            }
        },

        retryFailedLoad() {
            if (!this.loading) this.loadGroupSections();
        },
    },
};
</script>

<style lang="less">
    @import "~@/assets/css/questsection/content.less";
</style>
