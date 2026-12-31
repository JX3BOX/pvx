<!--
 * QuestSection - 剑侠录模块主入口组件
 *
 * @description 剑侠录模块的根组件，整合左侧导航栏和右侧内容区
 * @version 1.0.0
 *
 * @components
 * - CommonHeader: 公共头部组件（全局注册）
 * - Nav: 导航栏组件
 * - Sidebar: 左侧导航栏组件（资料片和大章节列表）
 * - Content: 右侧内容区组件（章节详情展示）
 * - Main: 主内容区组件（全局注册）
 * - CommonFooter: 公共页脚组件（全局注册）
 *
 * @data-flow
 * - 路由小节 ID 与菜单共同决定当前章节和分组
 * - Content 接收数据，展示对应的章节详情
 * - 默认加载"风起稻香"第一个大章节的第一个小节
 *
 * @routes
 * - /questsection: 剑侠录列表页
 -->
<template>
    <div id="app" class="p-pvx-questsection">
        <CommonHeader></CommonHeader>
        <Nav @statusChange="statusChange" class="p-nav"></Nav>
        <Main :class="navStatusClass" :withoutRight="true" :withoutLeft="true" :withoutBread="true">
            <PvxPageShell class="m-pvx-questsection-shell" :full-height="false">
                <div class="m-main">
                    <Sidebar
                        :seasons="seasons"
                        :selectedSeason="selection.season"
                        :selectedChapter="selection.chapter"
                        @select="navigate"
                    />
                    <Content
                        :seasonData="selection.season"
                        :chapterData="selection.chapter"
                        @section-change="navigate"
                    />
                </div>
            </PvxPageShell>
            <PvxBacktop color="#fff" bgColor="#5b5cf5" />
        </Main>
        <CommonFooter></CommonFooter>
    </div>
</template>

<script>
import { getMenu } from "@/service/questsection";
import Nav from "@/components/Nav_v5.vue";
import PvxBacktop from "@/components/PvxBacktop.vue";
import PvxPageShell from "@/components/design/PvxPageShell.vue";
import Sidebar from "./Sidebar.vue";
import Content from "./Content.vue";

export default {
    name: "QuestsectionIndex",
    components: {
        Nav,
        PvxBacktop,
        PvxPageShell,
        Sidebar,
        Content,
    },
    data() {
        return {
            // 导航栏状态类名，用于控制布局
            navStatusClass: "is-regular",
            seasons: [],
        };
    },
    computed: {
        selection() {
            const id = this.$route.params.id;
            let fallback;
            for (const season of this.seasons) {
                for (const chapter of season.Chapters || []) {
                    if (!chapter.Sections?.length) continue;
                    if (!fallback || (season.szTitle === "风起稻香" && fallback.season !== season)) {
                        fallback = { season, chapter };
                    }
                    if (chapter.Sections.some((section) => String(section.nSectionID) === id)) {
                        return { season, chapter };
                    }
                }
            }
            return fallback || {};
        },
    },
    async mounted() {
        try {
            const res = await getMenu({ client: "std" });
            this.seasons = res.data?.data || [];
        } catch (error) {
            console.error("获取剑侠录菜单失败:", error);
        }
    },
    methods: {
        /**
         * 导航栏状态变化回调
         * @param {string} navStatusClass - 导航栏状态类名
         */
        statusChange(navStatusClass) {
            this.navStatusClass = navStatusClass;
        },

        navigate(section) {
            if (!section) return;
            const { name, query, hash } = this.$route;
            this.$router.push({
                name: name === "home" || name === "detail" ? "detail" : "questsection-detail",
                params: { id: section.nSectionID },
                query,
                hash,
            });
        },
    },
};
</script>

<style lang="less">
@import "~@/assets/css/app.less";
@import "~@/assets/css/questsection/index.less";
</style>
