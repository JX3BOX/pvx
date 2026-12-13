<template>
    <section class="c-custom-comment">
        <header class="m-comment-header">
            <div class="u-title-wrap">
                <h3 class="u-title">{{ $t("exterior.appComment.title") }}</h3>
                <span class="u-count">{{ pager.total || commentList.length || 0 }}</span>
            </div>

            <div class="m-segment">
                <button
                    class="u-segment"
                    :disabled="loading"
                    :class="{ 'is-active': isDesc === 'ASC' }"
                    :aria-pressed="isDesc === 'ASC'"
                    type="button"
                    @click="changeOrder('ASC')"
                >
                    {{ $t("exterior.appComment.asc") }}
                </button>
                <span class="u-divider">|</span>
                <button
                    class="u-segment"
                    :disabled="loading"
                    :class="{ 'is-active': isDesc === 'DESC' }"
                    :aria-pressed="isDesc === 'DESC'"
                    type="button"
                    @click="changeOrder('DESC')"
                >
                    {{ $t("exterior.appComment.desc") }}
                </button>
            </div>
        </header>

        <ReplyInput
            ref="replyInput"
            :replay-info="replyTarget"
            :placeholder="replyPlaceholder"
            :strict="restricted"
            :comment-disabled="submitLoading"
            @restricted="promptVerifyAuth"
            @clearReplay="replyTarget = null"
            @submit="submitComment"
        />
        <section
            v-if="commentList.length || (!loading && !failedPage)"
            class="m-reply-list"
            :class="{ 'is-empty': !commentList.length }"
        >
            <article v-for="item in commentList" :key="item.id" class="u-reply-item">
                <a class="u-reply-avatar-wrap" :href="authorLink(item.userId)">
                    <div class="u-reply-avatar-box" :class="{ 'is-no-frame': !item.user_avatar_frame }">
                        <img
                            class="u-reply-avatar"
                            :src="item.avatar"
                            :alt="item.displayName || $t('exterior.appComment.user')"
                        />
                        <img
                            v-if="item.user_avatar_frame"
                            class="u-reply-avatar-frame"
                            :src="item.user_avatar_frame"
                            alt=""
                        />
                    </div>
                </a>

                <div class="u-reply-main">
                    <header class="u-reply-head">
                        <a class="u-reply-user" :href="authorLink(item.userId)">
                            <div class="u-reply-name-row">
                                <span class="u-reply-name">{{
                                    item.displayName || $t("exterior.appComment.user")
                                }}</span>
                                <span v-if="item.is_top" class="u-badge is-top">{{
                                    $t("exterior.appComment.top")
                                }}</span>
                                <span v-if="item.is_star" class="u-badge is-star">{{
                                    $t("exterior.appComment.star")
                                }}</span>
                                <span v-if="item.is_secret" class="u-badge is-secret">{{
                                    $t("exterior.appComment.secret")
                                }}</span>
                            </div>
                        </a>

                        <div class="u-reply-actions">
                            <button
                                class="u-action u-action-icon u-comment-like"
                                :class="{
                                    'is-active': Number(item.is_likes) === 1,
                                    'is-animating': item.likeAnimating,
                                }"
                                type="button"
                                :aria-pressed="Number(item.is_likes) === 1"
                                :aria-label="likeLabel(item)"
                                :disabled="item.likePending"
                                @click="toggleLike(item)"
                            >
                                <CommentIcon
                                    class="u-action-icon-svg"
                                    :name="commentLikeIcon(item)"
                                    aria-hidden="true"
                                />
                                <span v-if="item.likeAnimating" class="u-comment-like-feedback">+1</span>
                            </button>
                        </div>
                    </header>

                    <div
                        class="u-reply-content-wrap"
                        tabindex="0"
                        @click="handleReplyContentClick(item, null, $event)"
                        @keydown.enter.self.prevent="selectReplyTarget(item, null)"
                    >
                        <div class="u-reply-content" v-html="item.renderContent" />

                        <div v-if="item.attachments?.length" class="m-attachments">
                            <img
                                v-for="url in item.attachments"
                                :key="`${item.id}-${url}`"
                                class="u-attachment"
                                :src="url"
                                :alt="$t('exterior.appComment.imageToken')"
                                loading="lazy"
                            />
                        </div>

                        <footer class="u-reply-meta">
                            <span>{{ formatCommentTime(item.commentDate) }}</span>
                            <button
                                v-if="canDelete(item)"
                                class="u-action u-action-icon is-danger"
                                :aria-label="$t('exterior.appComment.delete')"
                                type="button"
                                @click.stop="deleteComment(item.id)"
                            >
                                <CommentIcon class="u-action-icon-svg" name="trash-outline" />
                            </button>
                        </footer>
                    </div>

                    <section v-if="item.reply.length || item.hasMoreReplies" class="m-children">
                        <article v-for="reply in item.reply" :key="reply.id" class="u-child-item">
                            <div
                                class="u-child-main"
                                tabindex="0"
                                @click="handleReplyContentClick(item, reply, $event)"
                                @keydown.enter.self.prevent="selectReplyTarget(item, reply)"
                            >
                                <div class="u-child-head">
                                    <span class="u-child-name">{{
                                        reply.displayName || $t("exterior.appComment.user")
                                    }}</span>
                                    <span v-if="reply.replyForUsername" class="u-child-reply-for">
                                        {{ $t("exterior.appComment.replyFor", { name: reply.replyForUsername }) }}
                                    </span>
                                    <div class="u-child-actions">
                                        <button
                                            class="u-action u-action-icon u-comment-like"
                                            :class="{
                                                'is-active': Number(reply.is_likes) === 1,
                                                'is-animating': reply.likeAnimating,
                                            }"
                                            type="button"
                                            :aria-pressed="Number(reply.is_likes) === 1"
                                            :aria-label="likeLabel(reply)"
                                            :disabled="reply.likePending"
                                            @click.stop="toggleLike(reply)"
                                        >
                                            <CommentIcon
                                                class="u-action-icon-svg"
                                                :name="commentLikeIcon(reply)"
                                                aria-hidden="true"
                                            />
                                            <span v-if="reply.likeAnimating" class="u-comment-like-feedback">+1</span>
                                        </button>
                                        <button
                                            v-if="canDelete(reply)"
                                            class="u-action u-action-icon is-danger"
                                            :aria-label="$t('exterior.appComment.delete')"
                                            type="button"
                                            @click.stop="deleteComment(reply.id)"
                                        >
                                            <CommentIcon class="u-action-icon-svg" name="trash-outline" />
                                        </button>
                                    </div>
                                </div>
                                <div class="u-child-content" v-html="reply.renderContent" />

                                <div v-if="reply.attachments?.length" class="m-attachments is-child">
                                    <img
                                        v-for="url in reply.attachments"
                                        :key="`${reply.id}-${url}`"
                                        class="u-attachment"
                                        :src="url"
                                        :alt="$t('exterior.appComment.imageToken')"
                                        loading="lazy"
                                    />
                                </div>
                            </div>
                        </article>

                        <div v-if="item.hasMoreReplies" class="u-reply-more-wrap">
                            <button
                                class="u-reply-more"
                                :class="{ 'is-loading': item.replyLoading }"
                                :disabled="item.replyLoading"
                                type="button"
                                @click="loadMoreReplies(item)"
                            >
                                {{
                                    item.replyLoading
                                        ? $t("exterior.appComment.loading")
                                        : $t("exterior.appComment.showAllReplies", {
                                              count: replyRemainCount(item),
                                          })
                                }}
                            </button>
                        </div>
                    </section>
                </div>
            </article>

            <div v-if="!commentList.length" class="u-empty">
                <img class="p-m-empty-icon" src="https://cdn.jx3box.com/design/miniprogram/empty.png" alt="" />
                <div class="p-m-empty-text">{{ $t("exterior.appComment.empty") }}</div>
            </div>
        </section>
        <div v-if="loading" class="u-status" role="status">{{ $t("exterior.appComment.loading") }}</div>
        <button v-else-if="failedPage" type="button" class="u-load-more" @click="reloadCommentList(failedPage)">
            {{ $t("exterior.appComment.loadFailed") }} · {{ $t("exterior.appComment.retry") }}
        </button>
        <button
            v-else-if="!noMoreData && commentList.length"
            class="u-load-more"
            type="button"
            @click="loadMoreComments"
        >
            {{ $t("exterior.appComment.loadMore") }}
        </button>
        <div v-else-if="commentList.length" class="u-status">{{ $t("exterior.appComment.noMore") }}</div>
    </section>
</template>

<script>
// 源自 mobile/src/components/common/CustomComment.vue。外观详情按评论目标挂载独立实例，使用 PVX 的请求与账号体系。
import dayjs from "dayjs";
import Viewer from "viewerjs";
import { ElMessage, ElMessageBox } from "element-plus";
import JX3BOX from "@jx3box/jx3box-common/data/jx3box.json";
import User from "@jx3box/jx3box-common/js/user";
import { authorLink, resolveImagePath, showAvatar } from "@jx3box/jx3box-common/js/utils";
import { getConfig } from "@jx3box/jx3box-ui/service/cms";
import { openVerifyAuthPage } from "@/service/exterior";
import { requestComment, getOrderMode, setOrderMode } from "@/service/exterior-comment";
import { renderEmotionHTML } from "@/utils/jx3Emo";
import { bindAppPreviewDismiss } from "../app-preview-gesture";
import CommentIcon from "./CommentIcon.vue";
import ReplyInput from "./ReplyInput.vue";

const REPLY_PREVIEW_SIZE = 3;

export default {
    name: "CustomComment",
    components: { CommentIcon, ReplyInput },
    props: {
        id: { type: String, required: true },
        category: { type: String, required: true },
        authorId: { type: [Number, String], default: 0 },
    },
    data() {
        return {
            commentList: [],
            pager: { index: 1, pageTotal: 1, total: 0 },
            isDesc: "DESC",
            loading: true,
            listRequest: 0,
            failedPage: 0,
            replyTarget: null,
            submitLoading: false,
            restricted: false,
        };
    },
    computed: {
        baseAPI() {
            return `/api/next2/comment/${this.category}/article/${this.id}`;
        },
        noMoreData() {
            return Number(this.pager.index) >= Number(this.pager.pageTotal);
        },
        replyPlaceholder() {
            if (this.replyTarget) {
                return this.$t("exterior.appComment.replyFor", { name: this.replyTarget.displayName });
            }
            return this.$t("exterior.appComment.placeholder");
        },
    },
    mounted() {
        this.syncCommentBar();
        this.initComment();
    },
    beforeUnmount() {
        this.disposed = true;
        this.stopCommentBar?.();
        this.destroyViewer();
    },
    methods: {
        authorLink,
        syncCommentBar() {
            const editor = this.$refs.replyInput.$refs.inputBox;
            const layout = this.$el.closest(".c-pvx-exterior-main") || this.$el;
            const viewport = window.visualViewport;
            const updateSpace = () => {
                const layoutHeight = document.documentElement.clientHeight;
                const visibleHeight = viewport?.height ?? layoutHeight;
                const bottom = Math.max(0, layoutHeight - visibleHeight - (viewport?.offsetTop ?? 0));
                layout.style.setProperty("--ext-comment-bar-bottom", `${bottom}px`);
                layout.style.setProperty("--ext-comment-viewport-height", `${visibleHeight}px`);
                layout.style.setProperty(
                    "--ext-comment-bar-space",
                    `${Math.ceil(editor.getBoundingClientRect().height + bottom)}px`
                );
            };
            const observer = window.ResizeObserver && new ResizeObserver(updateSpace);
            observer?.observe(editor, { box: "border-box" });
            viewport?.addEventListener("resize", updateSpace);
            viewport?.addEventListener("scroll", updateSpace);
            updateSpace();
            this.stopCommentBar = () => {
                observer?.disconnect();
                viewport?.removeEventListener("resize", updateSpace);
                viewport?.removeEventListener("scroll", updateSpace);
                layout.style.removeProperty("--ext-comment-bar-bottom");
                layout.style.removeProperty("--ext-comment-viewport-height");
                layout.style.removeProperty("--ext-comment-bar-space");
            };
        },
        async initComment() {
            if (User.isLogin() && Number(User.getInfo().group) < 16) {
                this.authCheck = getConfig({ key: "comment_strict" })
                    .then((res) => {
                        this.restricted = Number(res?.val) === 1;
                    })
                    .catch(() => {});
            }
            const mode = await getOrderMode().catch(() => "DESC");
            if (this.disposed) return;
            this.isDesc = mode === "ASC" ? "ASC" : "DESC";
            this.reloadCommentList();
        },
        ensureLogin() {
            if (User.isLogin()) return true;
            User.toLogin();
            return false;
        },
        showRequestError(error, fallback) {
            if (this.disposed) return;
            const { status, data } = error?.response || {};
            if (status === 401 || status === 403) return User.toLogin();
            if (status === 423) {
                location.href = JX3BOX.__Links.account.email_verify + "?redirect=" + encodeURIComponent(location.href);
                return;
            }
            const message = typeof data === "string" && status === 406 ? data : data?.msg;
            ElMessage.error(message || (error?.isAxiosError ? "" : error?.message) || this.$t(fallback));
        },
        promptVerifyAuth() {
            ElMessageBox.confirm(this.$t("exterior.appComment.restricted"), this.$t("exteriorPreview.verifyRequired"), {
                confirmButtonText: this.$t("exteriorPreview.verify"),
                cancelButtonText: this.$t("exterior.appComment.cancel"),
            })
                .then(openVerifyAuthPage)
                .catch(() => {});
        },
        resolveAvatarFrame(frame) {
            if (!frame) return "";
            if (/^https?:\/\//i.test(frame)) return frame;
            return `${JX3BOX.__imgPath}avatar/images/${frame}/${frame}.svg`;
        },
        parseAttachments(value) {
            if (!value) return [];
            try {
                const list = Array.isArray(value) ? value : JSON.parse(value);
                return Array.isArray(list)
                    ? list.filter((url) => typeof url === "string" && url).map(resolveImagePath)
                    : [];
            } catch {
                return [];
            }
        },
        async normalizeReply(item) {
            return {
                ...item,
                renderContent: await renderEmotionHTML(item.content || ""),
                attachments: this.parseAttachments(item.attachments),
            };
        },
        async normalizeComment(item) {
            const replyList = Array.isArray(item.reply) ? item.reply : [];
            const reply = await Promise.all(replyList.map(this.normalizeReply));
            const replyTotal = Number(item.reply_num || item.reply_count || item.reply_total || item.replyCount || 0);
            return {
                ...(await this.normalizeReply(item)),
                avatar: showAvatar(item.avatar || JX3BOX.default_avatar, 144),
                user_avatar_frame: this.resolveAvatarFrame(item.user_avatar_frame),
                reply,
                replyPager: {
                    index: reply.length ? 1 : 0,
                    total: replyTotal,
                    pageSize: reply.length || REPLY_PREVIEW_SIZE,
                },
                // 接口可能只返回 hasReply，未满预览条数时已经展示了全部回复。
                hasMoreReplies: replyTotal
                    ? reply.length < replyTotal
                    : !!item.hasReply && (!reply.length || reply.length >= REPLY_PREVIEW_SIZE),
                replyLoading: false,
            };
        },
        async reloadCommentList(index = 1) {
            const request = ++this.listRequest;
            this.loading = true;
            this.failedPage = 0;
            try {
                const query = { orderby_likes: false };
                if (this.isDesc === "DESC") query.desc = true;
                const resp = await requestComment(`${this.baseAPI}/comment/page/${index}`, { params: query });
                const list = await Promise.all((resp.data || []).map(this.normalizeComment));
                if (this.disposed || this.listRequest !== request) return;
                this.commentList = index > 1 ? this.commentList.concat(list) : list;
                this.pager = resp.page;
            } catch (error) {
                if (this.listRequest === request && !this.disposed) {
                    this.failedPage = index;
                    this.showRequestError(error, "exterior.appComment.loadFailed");
                }
            } finally {
                if (this.listRequest === request) this.loading = false;
            }
        },
        loadMoreComments() {
            if (!this.loading && !this.noMoreData) this.reloadCommentList(Number(this.pager.index) + 1);
        },
        changeOrder(mode) {
            if (this.loading || this.isDesc === mode) return;
            this.isDesc = mode;
            setOrderMode(mode).catch(() => {});
            this.reloadCommentList();
        },
        replyRemainCount(item) {
            const remain = Number(item.replyPager.total) - item.reply.length;
            return remain > 0 ? ` (${remain})` : "";
        },
        async loadMoreReplies(item) {
            if (item.replyLoading) return;
            item.replyLoading = true;
            const index = Number(item.replyPager.index) + 1;
            try {
                const resp = await requestComment(`${this.baseAPI}/comment/${item.id}/reply/page/${index}`, {
                    params: { pageSize: item.replyPager.pageSize || REPLY_PREVIEW_SIZE },
                });
                const replies = await Promise.all((resp.data || []).map(this.normalizeReply));
                item.reply.push(...replies);
                item.replyPager = resp.page;
                item.hasMoreReplies = index < Number(resp.page.pageTotal);
            } catch (error) {
                this.showRequestError(error, "exterior.appComment.replyLoadFailed");
            } finally {
                item.replyLoading = false;
            }
        },
        selectReplyTarget(comment, reply) {
            if (this.submitLoading) return;
            if (this.restricted) return this.promptVerifyAuth();
            const target = reply || comment;
            const displayName = target.displayName || this.$t("exterior.appComment.user");
            const content = document.createElement("div");
            content.innerHTML = target.renderContent;
            const imageToken = this.$t("exterior.appComment.imageToken");
            content.querySelectorAll("img").forEach((img) => img.replaceWith(img.alt || imageToken));
            this.replyTarget = {
                id: target.id,
                parentId: comment.id,
                displayName,
                user_info: { display_name: displayName },
                clear_content: content.textContent.trim() || (target.attachments.length ? imageToken : ""),
                replyForUID: target.userId,
                replyForCommentId: target.id,
            };
        },
        handleReplyContentClick(comment, reply, event) {
            if (event.target.closest("a, button")) return;
            const image = event.target.closest("img");
            if (image) {
                if (!image.classList.contains("u-jx3-emo")) this.openImageViewer(event.currentTarget, image);
                return;
            }
            this.selectReplyTarget(comment, reply);
        },
        openImageViewer(container, image) {
            if (this.viewer) return;
            const images = [...container.querySelectorAll("img:not(.u-jx3-emo)")];
            this.viewer = new Viewer(container, {
                className: "m-ext-app-image-viewer",
                filter: (element) => images.includes(element),
                initialViewIndex: images.indexOf(image),
                slideOnTouch: true,
                toolbar: false,
                navbar: false,
                title: false,
                shown: () => {
                    this.unbindPreview = bindAppPreviewDismiss(this.viewer);
                },
                hidden: () => this.destroyViewer(),
            });
            this.viewer.show();
        },
        destroyViewer() {
            this.unbindPreview?.();
            this.unbindPreview = null;
            this.viewer?.destroy();
            this.viewer = null;
        },
        async submitComment({ text, fileList }) {
            if (this.submitLoading || !this.ensureLogin()) return;
            this.submitLoading = true;
            const target = this.replyTarget;
            try {
                await this.authCheck;
                if (this.disposed) return;
                if (this.restricted) return this.promptVerifyAuth();
                const body = { content: text, attachmentList: fileList };
                let url = `${this.baseAPI}/comment`;
                if (target) {
                    url += `/${target.parentId}/reply`;
                    body.replyForUID = target.replyForUID;
                    body.replyForCommentId = target.replyForCommentId;
                }
                await requestComment(url, { method: "POST", data: body });
                if (this.disposed) return;
                this.replyTarget = null;
                this.$refs.replyInput.clear();
                ElMessage.success(this.$t("exterior.appComment.submitSuccess"));
                this.reloadCommentList();
            } catch (error) {
                this.showRequestError(error, "exterior.appComment.submitFailed");
            } finally {
                this.submitLoading = false;
            }
        },
        async toggleLike(item) {
            if (item.likePending || !this.ensureLogin()) return;
            item.likePending = true;
            const nextLike = Number(item.is_likes) !== 1;
            item.is_likes = nextLike ? 1 : 0;
            if (nextLike) {
                item.likeAnimating = true;
                window.setTimeout(() => {
                    item.likeAnimating = false;
                }, 760);
            }
            try {
                await requestComment(`${this.baseAPI}/comment/${item.id}/${nextLike ? "like" : "unlike"}`, {
                    method: "PUT",
                });
            } catch (error) {
                item.is_likes = nextLike ? 0 : 1;
                item.likeAnimating = false;
                this.showRequestError(error, "exterior.appComment.operationFailed");
            } finally {
                item.likePending = false;
            }
        },
        likeLabel(item) {
            return Number(item.is_likes) === 1
                ? this.$t("exterior.appComment.unlike")
                : this.$t("exterior.appComment.like");
        },
        commentLikeIcon(item) {
            return this.$route.query.__theme === "dark" && Number(item.is_likes) !== 1 ? "heart-outline" : "heart";
        },
        canDelete(item) {
            const uid = Number(User.getInfo()?.uid);
            return uid > 0 && (uid === Number(item.userId) || uid === Number(this.authorId));
        },
        async deleteComment(id) {
            try {
                await ElMessageBox.confirm(
                    this.$t("exterior.appComment.deleteMessage"),
                    this.$t("exterior.appComment.deleteTitle"),
                    {
                        confirmButtonText: this.$t("exterior.appComment.confirm"),
                        cancelButtonText: this.$t("exterior.appComment.cancel"),
                    }
                );
                if (this.disposed) return;
                await requestComment(`${this.baseAPI}/comment/${id}`, { method: "DELETE" });
                if (this.disposed) return;
                ElMessage.success(this.$t("exterior.appComment.deleteSuccess"));
                this.reloadCommentList();
            } catch (error) {
                if (error !== "cancel" && error !== "close")
                    this.showRequestError(error, "exterior.appComment.deleteFailed");
            }
        },
        formatCommentTime(value) {
            if (!value) return "";
            const time = dayjs(value);
            return time.year() === dayjs().year() ? time.format("MM-DD HH:mm") : time.format("YYYY-MM-DD HH:mm");
        },
    },
};
</script>

<style lang="less" src="./custom-comment.less" scoped></style>
