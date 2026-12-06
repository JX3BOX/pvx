<template>
    <PvxSurface
        tag="section"
        padding="medium"
        class="m-ext-discussion"
        :class="{ 'is-comment-expanded': composerExpanded }"
        @keydown.esc="composerExpanded && !$event.defaultPrevented && collapseComposer()"
    >
        <PvxSectionHeader
            class="m-ext-comments-header"
            :title="$t('exterior.comments')"
            :description="appEmbedded ? '' : $t('exterior.commentsDesc')"
        >
            <template #icon><ChatDotRound /></template>
        </PvxSectionHeader>
        <Comment ref="comment" :id="commentId" category="exterior" order="desc" />
        <div
            v-if="appEmbedded && composerExpanded"
            class="m-ext-comment-scrim"
            aria-hidden="true"
            @click="collapseComposer"
        />
        <Teleport v-if="appEmbedded && commentForm && !composerExpanded" :to="commentForm">
            <button ref="commentTrigger" type="button" class="u-ext-comment-trigger" @click="expandComposer">
                {{ $t("exterior.commentPlaceholder") }}
            </button>
        </Teleport>
    </PvxSurface>
</template>

<script>
import { ChatDotRound } from "@element-plus/icons-vue";
import Comment from "@jx3box/jx3box-ui/src/single/Comment.vue";
import PvxSectionHeader from "@/components/design/PvxSectionHeader.vue";
import PvxSurface from "@/components/design/PvxSurface.vue";

export default {
    name: "ExteriorDiscussion",
    components: { ChatDotRound, Comment, PvxSectionHeader, PvxSurface },
    props: {
        commentId: { type: String, required: true },
        appEmbedded: Boolean,
    },
    data() {
        return { composerExpanded: false, commentForm: null };
    },
    watch: {
        appEmbedded: { flush: "post", handler: "syncCommentBar" },
    },
    mounted() {
        this.syncCommentBar();
    },
    beforeUnmount() {
        this.stopCommentBar?.();
    },
    methods: {
        expandComposer() {
            this.composerExpanded = true;
            this.$nextTick(() => {
                const comment = this.$refs.comment;
                if (this.composerExpanded && comment && !comment.$el.classList.contains("c-comment-mask")) {
                    this.commentForm?.querySelector("textarea")?.focus({ preventScroll: true });
                }
            });
        },
        collapseComposer() {
            this.commentForm.querySelector("textarea")?.blur();
            this.composerExpanded = false;
            this.$nextTick(() => this.$refs.commentTrigger?.focus({ preventScroll: true }));
        },
        syncCommentBar() {
            this.stopCommentBar?.();
            this.stopCommentBar = null;
            if (!this.appEmbedded) {
                this.commentForm = null;
                this.composerExpanded = false;
                return;
            }

            const editor = this.$refs.comment.$el.querySelector(".el-main > .c-comment-box");
            this.commentForm = editor;
            const layout = this.$el.closest(".c-pvx-exterior-main") || this.$el;
            const viewport = window.visualViewport;
            const updateSpace = () => {
                const layoutHeight = document.documentElement.clientHeight;
                const visibleHeight = viewport?.height ?? layoutHeight;
                const bottom = Math.max(0, layoutHeight - visibleHeight - (viewport?.offsetTop ?? 0));
                layout.style.setProperty("--ext-comment-bar-bottom", `${bottom}px`);
                layout.style.setProperty("--ext-comment-viewport-height", `${visibleHeight}px`);
                layout.style.setProperty("--ext-comment-bar-space", `${Math.ceil(editor.getBoundingClientRect().height + bottom)}px`);
            };
            const observer = new ResizeObserver(updateSpace);
            observer.observe(editor, { box: "border-box" });
            viewport?.addEventListener("resize", updateSpace);
            viewport?.addEventListener("scroll", updateSpace);
            updateSpace();

            this.stopCommentBar = () => {
                observer.disconnect();
                viewport?.removeEventListener("resize", updateSpace);
                viewport?.removeEventListener("scroll", updateSpace);
                layout.style.removeProperty("--ext-comment-bar-bottom");
                layout.style.removeProperty("--ext-comment-viewport-height");
                layout.style.removeProperty("--ext-comment-bar-space");
            };
        },
    },
};
</script>

<style lang="less" scoped>
.m-ext-comments-header :deep(.c-pvx-section-header__description) {
    font-weight: 400;
}
</style>
