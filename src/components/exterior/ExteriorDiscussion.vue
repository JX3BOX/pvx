<template>
    <PvxSurface tag="section" padding="medium" class="m-ext-discussion">
        <PvxSectionHeader
            class="m-ext-comments-header"
            :title="$t('exterior.comments')"
            :description="$t('exterior.commentsDesc')"
        >
            <template #icon><ChatDotRound /></template>
        </PvxSectionHeader>
        <Comment :id="commentId" category="exterior" order="desc" />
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
    },
};
</script>

<style lang="less" scoped>
.m-ext-comments-header :deep(.c-pvx-section-header__description) {
    font-weight: 400;
}
</style>
