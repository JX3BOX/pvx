<template>
    <div
        class="p-reply-input-root"
        @keydown.esc="isComment && onClickHide()"
        :class="{ 'is-comment-restricted': strict }"
    >
        <div v-if="isComment" class="p-reply-input-overlay" @click="onClickHide" />

        <div ref="inputBox" class="p-reply-input-box">
            <div class="p-reply-input-wrapper">
                <div v-if="hasReplayInfo" class="p-reply-info-title">
                    <div class="p-reply-info-title-text">{{ replayTitle }}</div>
                    <button
                        class="p-reply-info-close"
                        :aria-label="$t('exterior.replyInput.close')"
                        type="button"
                        @click="onClickHide"
                    >
                        ×
                    </button>
                </div>

                <div v-if="hasReplayInfo" class="p-reply-info-body">
                    <div class="p-reply-info-author">
                        {{ replayInfo?.user_info?.display_name || $t("exterior.appComment.user") }}:
                    </div>
                    <div class="p-reply-info-content">{{ replayInfo?.clear_content || "" }}</div>
                </div>

                <div v-if="isComment && fileList.length" class="p-reply-upload-wrapper">
                    <div class="p-reply-upload-list">
                        <button
                            v-if="fileList.length < maxCount"
                            class="p-reply-upload-add"
                            :aria-label="$t('exterior.replyInput.image')"
                            type="button"
                            @click="triggerUpload"
                        >
                            +
                        </button>
                        <div v-for="(item, index) in fileList" :key="item.id" class="p-reply-upload-item">
                            <img v-if="item.url" class="p-reply-upload-image" :src="item.url" alt="" />
                            <button
                                class="p-reply-upload-remove"
                                :aria-label="$t('exterior.replyInput.remove')"
                                :disabled="commentDisabled"
                                type="button"
                                @click="onRemove(index)"
                            >
                                ×
                            </button>
                            <div v-if="item.uploading" class="p-reply-upload-loading">
                                {{ $t("exterior.replyInput.uploading") }}
                            </div>
                        </div>
                    </div>
                </div>

                <div class="p-reply-main" :class="isComment ? 'is-comment' : ''">
                    <textarea
                        v-if="!isComment"
                        ref="editor"
                        :value="inputText"
                        class="p-reply-editor"
                        :disabled="commentDisabled"
                        :placeholder="resolvedPlaceholder"
                        readonly
                        :aria-label="resolvedPlaceholder"
                        @click="openCommentMode"
                        @focus="openCommentMode"
                    />
                    <div
                        v-else
                        ref="editor"
                        class="p-reply-editor is-comment is-rich"
                        :class="!inputText ? 'is-empty' : ''"
                        :contenteditable="commentDisabled ? 'false' : 'true'"
                        :data-placeholder="resolvedPlaceholder"
                        role="textbox"
                        aria-multiline="true"
                        :aria-label="resolvedPlaceholder"
                        @blur="cacheSelection"
                        @paste.prevent="onPaste"
                        @touchend="cacheSelection"
                        @keyup="cacheSelection"
                        @mouseup="cacheSelection"
                        @input="onRichInput"
                    />

                    <button
                        v-if="isComment"
                        class="p-reply-submit"
                        :disabled="!canSubmit"
                        type="button"
                        @click="onSubmit"
                    >
                        {{ $t("exterior.replyInput.submit") }}
                    </button>
                </div>

                <div v-if="isComment" class="p-reply-tools">
                    <button
                        class="p-reply-tool-item"
                        :class="showEmojiPanel ? 'is-active' : ''"
                        type="button"
                        :disabled="commentDisabled"
                        @mousedown.prevent
                        :aria-label="$t('exterior.replyInput.emoji')"
                        :aria-expanded="showEmojiPanel"
                        @click="openEmoji"
                    >
                        <CommentIcon class="p-reply-tool-icon" name="happy-outline" />
                    </button>
                    <button
                        class="p-reply-tool-item"
                        type="button"
                        :aria-label="$t('exterior.replyInput.image')"
                        :disabled="fileList.length >= maxCount || commentDisabled"
                        @click="triggerUpload"
                    >
                        <CommentIcon class="p-reply-tool-icon" name="image-outline" />
                    </button>
                    <button
                        class="p-reply-tool-item"
                        :class="showQuickPanel ? 'is-active' : ''"
                        type="button"
                        :disabled="commentDisabled"
                        :aria-label="$t('exterior.replyInput.quick')"
                        :aria-expanded="showQuickPanel"
                        @click="openQuick"
                    >
                        <CommentIcon class="p-reply-tool-icon" name="chatbox-ellipses-outline" />
                    </button>
                </div>
            </div>

            <div v-if="isComment && !commentDisabled && showEmojiPanel" class="p-reply-panel p-reply-emoji-panel">
                <div v-if="emotionGroups.length" class="p-reply-emo">
                    <div class="p-reply-emo-grid">
                        <button
                            v-for="emo in currentEmotionItems"
                            :key="`${emo.emotion_id || emo.key}-${emo.filename}`"
                            class="p-reply-emo-item"
                            type="button"
                            @mousedown.prevent
                            @click="insertEmo(emo)"
                        >
                            <img class="p-reply-emo-icon" :src="emo.formatUrl" :alt="emo.key || 'emo'" />
                        </button>
                    </div>
                    <div v-if="emotionGroups.length > 1" class="p-reply-emo-tabs">
                        <button
                            v-for="(group, idx) in emotionGroups"
                            :key="group.group_id || idx"
                            class="p-reply-emo-tab"
                            :class="emotionCurrent === idx ? 'is-active' : ''"
                            type="button"
                            @click="emotionCurrent = idx"
                        >
                            <img
                                class="p-reply-emo-tab-icon"
                                :src="group.items?.[0]?.formatUrl || ''"
                                :alt="group.group_name"
                            />
                        </button>
                    </div>
                </div>
                <template v-else>
                    <button
                        v-for="emo in emotionTokens"
                        :key="emo"
                        class="p-reply-panel-item"
                        type="button"
                        @click="insertEmo(emo)"
                    >
                        {{ emo }}
                    </button>
                </template>
            </div>

            <div v-if="isComment && !commentDisabled && showQuickPanel" class="p-reply-panel p-reply-quick-panel">
                <button
                    v-for="text in resolvedQuickList"
                    :key="text"
                    class="p-reply-panel-item"
                    type="button"
                    @click="insertQuick(text)"
                >
                    {{ text }}
                </button>
            </div>

            <div class="p-reply-bottom-gap" />
        </div>

        <input ref="fileInput" class="p-reply-file-input" type="file" accept="image/*" multiple @change="onPickFile" />
    </div>
</template>

<script>
// 源自 mobile/src/components/common/ReplyInput.vue，使用外观页的主题和上传服务。
import { ElMessage } from "element-plus";
import User from "@jx3box/jx3box-common/js/user";
import { getDecoration } from "@/service/common/user";
import { uploadShowcaseImage } from "@/service/exterior";
import { buildDecorationEmotionGroups, loadEmotionCatalog as fetchEmotionCatalog } from "@/utils/jx3Emo";
import CommentIcon from "./CommentIcon.vue";

const MAX_REPLY_EMOTION_GROUPS = 6;

export default {
    name: "ReplyInput",
    components: { CommentIcon },
    props: {
        replayInfo: {
            type: Object,
            default() {
                return null;
            },
        },
        placeholder: {
            type: String,
            default: "",
        },
        maxCount: {
            type: Number,
            default: 9,
        },
        quickList: {
            type: Array,
            default: null,
        },
        emotionTokens: {
            type: Array,
            default() {
                return ["#高兴", "#笨猪", "#疑问", "#开心", "#可怜", "#发怒", "#赞", "#汗", "#晕", "#坏笑", "#吐舌"];
            },
        },
        strict: {
            type: Boolean,
            default: false,
        },
        commentDisabled: {
            type: Boolean,
            default: false,
        },
    },
    emits: ["submit", "clearReplay", "restricted"],
    data() {
        return {
            inputText: "",
            fileList: [],
            isComment: false,
            showEmojiPanel: false,
            showQuickPanel: false,
            emotionGroups: [],
            emotionCurrent: 0,
            lastEditorRange: null,
            lastEditorOffset: 0,
            lastRestrictedAt: 0,
        };
    },
    computed: {
        hasReplayInfo() {
            return Boolean(this.replayInfo && this.replayInfo.id);
        },
        replayTitle() {
            const replyName = String(
                this.replayInfo?.displayName ||
                    this.replayInfo?.user_info?.display_name ||
                    this.replayInfo?.username ||
                    ""
            ).trim();
            if (replyName) {
                return this.$t("exterior.replyInput.replyUser", { name: replyName });
            }
            return this.$t("exterior.replyInput.replyFloor", { floor: this.replayInfo?.floor || "-" });
        },
        resolvedPlaceholder() {
            return this.placeholder || this.$t("exterior.replyInput.placeholder");
        },
        resolvedQuickList() {
            return (
                this.quickList || [
                    this.$t("exterior.replyInput.quickThanks"),
                    this.$t("exterior.replyInput.quickJx3box"),
                ]
            );
        },
        canSubmit() {
            if (this.commentDisabled) return false;
            return this.inputText.trim().length > 0 || this.fileList.length > 0;
        },
        currentEmotionItems() {
            return this.emotionGroups[this.emotionCurrent]?.items || [];
        },
    },
    watch: {
        replayInfo: {
            handler(value) {
                if (value && value.id && !this.commentDisabled) {
                    this.openCommentMode();
                }
            },
            deep: true,
            immediate: true,
        },
    },
    methods: {
        getEmotionTokenMap() {
            const map = new Map();
            (this.emotionGroups || []).forEach((group) => {
                (group.items || []).forEach((item) => {
                    const key = String(item?.key || "").trim();
                    const url = String(item?.formatUrl || "").trim();
                    if (!key || !url) return;
                    map.set(key.startsWith("#") ? key : `#${key}`, url);
                });
            });
            return map;
        },
        createEmotionImage(token, url) {
            const img = document.createElement("img");
            img.className = "p-reply-inline-emo";
            img.src = url;
            img.alt = token;
            img.dataset.token = token;
            return img;
        },
        syncRichEditorFromText() {
            const editor = this.$refs.editor;
            if (!this.isComment || !editor) return;
            editor.textContent = "";
            const tokenMap = this.getEmotionTokenMap();
            // 表情紧接普通文本时，也要在重新打开草稿后还原为图片。
            const keys = Array.from(tokenMap.keys()).sort((a, b) => b.length - a.length);
            for (const chunk of this.inputText.split(/(?=#)/g)) {
                const token = chunk.startsWith("#") && keys.find((key) => chunk.startsWith(key));
                if (token) editor.appendChild(this.createEmotionImage(token, tokenMap.get(token)));
                editor.appendChild(document.createTextNode(token ? chunk.slice(token.length) : chunk));
            }
        },
        serializeRichEditor() {
            const editor = this.$refs.editor;
            if (!editor) return "";
            const clone = editor.cloneNode(true);
            clone.querySelectorAll("img[data-token]").forEach((img) => img.replaceWith(img.dataset.token));
            // 删除最后一个字符后，浏览器会给空编辑器留一个占位换行。
            clone.querySelectorAll("br:only-child").forEach((br) => {
                if (!br.previousSibling && !br.nextSibling) br.remove();
            });
            clone.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
            clone.querySelectorAll("div, p").forEach((line) => {
                if (line.previousSibling) line.before("\n");
            });
            return clone.textContent.replace(/\u00a0/g, " ");
        },
        placeCaretToEnd() {
            const editor = this.$refs.editor;
            if (!editor) return;
            const selection = window.getSelection?.();
            if (!selection) return;
            const range = document.createRange();
            range.selectNodeContents(editor);
            range.collapse(false);
            selection.removeAllRanges();
            selection.addRange(range);
            this.lastEditorRange = range.cloneRange();
            this.lastEditorOffset = this.getRichNodeTextLength(editor);
        },
        getRichNodeTextLength(node) {
            if (!node) return 0;
            if (node.nodeType === Node.TEXT_NODE) {
                return String(node.nodeValue || "").length;
            }
            if (node.nodeType !== Node.ELEMENT_NODE && node.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) {
                return 0;
            }
            if (node.nodeType === Node.ELEMENT_NODE) {
                const tagName = String(node.tagName || "").toLowerCase();
                if (tagName === "img" && node.hasAttribute?.("data-token")) {
                    return String(node.getAttribute("data-token") || "").length;
                }
                if (tagName === "br") {
                    return 1;
                }
            }
            return Array.from(node.childNodes || []).reduce(
                (total, child) => total + this.getRichNodeTextLength(child),
                0
            );
        },
        getRangeTextOffset(range) {
            const editor = this.$refs.editor;
            if (!editor || !range) return 0;
            const prefixRange = range.cloneRange();
            prefixRange.selectNodeContents(editor);
            prefixRange.setEnd(range.endContainer, range.endOffset);
            return this.getRichNodeTextLength(prefixRange.cloneContents());
        },
        createRangeFromTextOffset(offset = 0) {
            const editor = this.$refs.editor;
            if (!editor) return null;
            const remainingOffset = Math.max(0, Number(offset) || 0);
            const findPosition = (container, remaining) => {
                const children = Array.from(container.childNodes || []);
                for (let index = 0; index < children.length; index += 1) {
                    const child = children[index];
                    const length = this.getRichNodeTextLength(child);
                    if (remaining > length) {
                        remaining -= length;
                        continue;
                    }
                    if (child.nodeType === Node.TEXT_NODE) {
                        return {
                            node: child,
                            offset: Math.min(remaining, String(child.nodeValue || "").length),
                        };
                    }
                    const tagName =
                        child.nodeType === Node.ELEMENT_NODE ? String(child.tagName || "").toLowerCase() : "";
                    if (tagName === "img" || tagName === "br") {
                        return {
                            node: container,
                            offset: remaining <= 0 ? index : index + 1,
                        };
                    }
                    return findPosition(child, remaining);
                }
                return {
                    node: container,
                    offset: children.length,
                };
            };
            const position = findPosition(editor, remainingOffset);
            const range = document.createRange();
            range.setStart(position.node, position.offset);
            range.collapse(true);
            return range;
        },
        restoreCachedSelection(selection) {
            const editor = this.$refs.editor;
            if (!editor || !selection) return false;
            // 选区仍在当前 DOM 中时保留文本选中范围，富文本重建后按偏移还原。
            const range =
                this.lastEditorRange &&
                !this.lastEditorRange.collapsed &&
                editor.contains(this.lastEditorRange.commonAncestorContainer)
                    ? this.lastEditorRange
                    : this.createRangeFromTextOffset(this.lastEditorOffset);
            if (!range) return false;
            selection.removeAllRanges();
            selection.addRange(range);
            return true;
        },
        cacheSelection() {
            if (!this.isComment) return;
            const editor = this.$refs.editor;
            const selection = window.getSelection?.();
            if (!editor || !selection || !selection.rangeCount) return;
            const range = selection.getRangeAt(0);
            if (editor.contains(range.commonAncestorContainer)) {
                this.lastEditorRange = range.cloneRange();
                this.lastEditorOffset = this.getRangeTextOffset(range);
            }
        },
        insertNodeAtCursor(node, options = {}) {
            const editor = this.$refs.editor;
            if (!editor) return false;
            if (options.focus !== false) {
                editor.focus({ preventScroll: true });
            }
            const selection = window.getSelection?.();
            if (!selection) {
                editor.appendChild(node);
                return true;
            }
            this.restoreCachedSelection(selection);
            if (!selection.rangeCount) {
                editor.appendChild(node);
                this.placeCaretToEnd();
                return true;
            }
            let range = selection.getRangeAt(0);
            if (!editor.contains(range.commonAncestorContainer)) {
                this.placeCaretToEnd();
                range = selection.getRangeAt(0);
            }
            range.deleteContents();
            range.insertNode(node);
            range.setStartAfter(node);
            range.setEndAfter(node);
            selection.removeAllRanges();
            selection.addRange(range);
            this.lastEditorRange = range.cloneRange();
            this.lastEditorOffset = this.getRangeTextOffset(range);
            return true;
        },
        emitRestricted() {
            const now = Date.now();
            if (now - this.lastRestrictedAt < 600) {
                return;
            }
            this.lastRestrictedAt = now;
            this.$refs.editor?.blur?.();
            this.$emit("restricted");
        },
        openCommentMode() {
            if (this.commentDisabled) return;
            if (this.strict) {
                this.emitRestricted();
                return;
            }
            if (this.isComment) return;
            this.isComment = true;
            this.$nextTick(() => {
                this.syncRichEditorFromText();
                this.$refs.editor?.focus({ preventScroll: true });
                this.placeCaretToEnd();
            });
        },
        onRichInput() {
            if (this.commentDisabled) return;
            this.inputText = this.serializeRichEditor();
            this.cacheSelection();
        },
        onClickHide() {
            if (this.commentDisabled) return;
            this.isComment = false;
            this.showEmojiPanel = false;
            this.showQuickPanel = false;
            this.$refs.editor?.blur?.();
            this.$emit("clearReplay");
        },
        openEmoji() {
            if (this.commentDisabled) return;
            this.isComment = true;
            this.showQuickPanel = false;
            this.showEmojiPanel = !this.showEmojiPanel;
            if (this.showEmojiPanel && !this.emotionGroups.length) {
                this.loadEmotionCatalog();
            }
            if (this.showEmojiPanel) {
                this.cacheSelection();
                this.$refs.editor?.blur?.();
            }
        },
        openQuick() {
            if (this.commentDisabled) return;
            this.isComment = true;
            this.showEmojiPanel = false;
            this.showQuickPanel = !this.showQuickPanel;
        },
        insertEmo(emo) {
            if (this.commentDisabled) return;
            const token = typeof emo === "string" ? emo : String(emo?.key || "");
            if (!token) return;
            const normalizedToken = token.startsWith("#") ? token : `#${token}`;
            const node = emo.formatUrl
                ? this.createEmotionImage(normalizedToken, emo.formatUrl)
                : document.createTextNode(normalizedToken);
            this.insertNodeAtCursor(node, { focus: false });
            this.inputText = this.serializeRichEditor();
        },
        async loadActiveEmotionKeys() {
            if (!User.isLogin()) return [];
            try {
                const res = await getDecoration({ type: "emotion", using: 1 });
                return Array.isArray(res?.data?.data) ? res.data.data.map((item) => item?.val).filter(Boolean) : [];
            } catch (error) {
                return [];
            }
        },
        async loadEmotionCatalog() {
            try {
                const [catalog, activeEmotionKeys] = await Promise.all([
                    fetchEmotionCatalog(),
                    this.loadActiveEmotionKeys(),
                ]);
                this.emotionGroups = buildDecorationEmotionGroups(catalog, activeEmotionKeys, {
                    maxGroups: MAX_REPLY_EMOTION_GROUPS,
                    fallbackFirst: true,
                });
                this.emotionCurrent = 0;
                if (this.showEmojiPanel && this.inputText.includes("#")) {
                    this.lastEditorRange = null;
                    this.syncRichEditorFromText();
                }
            } catch (error) {
                this.emotionGroups = [];
            }
        },
        insertQuick(text) {
            if (this.commentDisabled) return;
            if (!this.isComment) {
                this.inputText = `${this.inputText}${text}`;
                this.showQuickPanel = false;
                return;
            }
            this.insertNodeAtCursor(document.createTextNode(String(text || "")));
            this.inputText = this.serializeRichEditor();
            this.showQuickPanel = false;
        },
        triggerUpload() {
            if (this.commentDisabled) return;
            this.isComment = true;
            this.$refs.fileInput?.click?.();
        },
        onPaste(event) {
            if (this.commentDisabled) return;
            const files = Array.from(event.clipboardData?.files || []).filter((file) => file.type.startsWith("image/"));
            if (files.length) return this.uploadImages(files);
            const text = event.clipboardData?.getData("text/plain");
            if (text) {
                this.cacheSelection();
                this.insertNodeAtCursor(document.createTextNode(text));
                this.inputText = this.serializeRichEditor();
            }
        },
        onPickFile(event) {
            const files = Array.from(event.target.files);
            event.target.value = "";
            this.uploadImages(files);
        },
        uploadImages(files) {
            if (this.commentDisabled) return;
            for (const file of files) {
                if (this.fileList.length >= this.maxCount) break;
                if (/\.svg$/i.test(file.name) || file.type.includes("svg")) {
                    ElMessage.warning(this.$t("exterior.replyInput.svgForbidden"));
                    continue;
                }
                if (file.type && !file.type.startsWith("image/")) {
                    ElMessage.warning(this.$t("exteriorPreview.notImage", { name: file.name }));
                    continue;
                }
                this.uploadSingle(file);
            }
        },
        async uploadSingle(file) {
            const id = Symbol();
            this.fileList.push({ id, url: "", uploading: true });
            try {
                const url = await uploadShowcaseImage(file);
                const index = this.fileList.findIndex((item) => item.id === id);
                if (index > -1) {
                    this.fileList[index] = { id, url, uploading: false };
                }
            } catch (error) {
                this.fileList = this.fileList.filter((item) => item.id !== id);
                ElMessage.error(
                    error?.response?.data?.msg || error?.message || this.$t("exterior.replyInput.uploadFailed")
                );
            }
        },
        onRemove(index) {
            this.fileList.splice(index, 1);
        },
        onSubmit() {
            if (!this.canSubmit) return;
            if (this.fileList.some((item) => item.uploading)) {
                ElMessage.warning(this.$t("exterior.replyInput.uploadingWait"));
                return;
            }
            const text = this.inputText.trim();
            this.$emit("submit", {
                content: text,
                text,
                fileList: this.fileList.map((item) => item.url).filter(Boolean),
            });
        },
        clear() {
            this.inputText = "";
            this.fileList = [];
            this.showEmojiPanel = false;
            this.showQuickPanel = false;
            this.isComment = false;
            this.lastEditorRange = null;
            this.lastEditorOffset = 0;
        },
    },
};
</script>

<style lang="less" scoped>
@unit: max(14px, var(--ext-unit));

.p-reply-input-root {
    position: relative;
    z-index: 8;
}

.p-reply-editor:disabled {
    pointer-events: none;
}

.p-reply-input-root.is-comment-restricted .p-reply-editor {
    cursor: pointer;
}

.p-reply-input-overlay {
    position: fixed;
    inset: 0;
    z-index: 7;
    background: transparent;
}

.p-reply-input-box {
    position: fixed;
    left: 0;
    right: 0;
    bottom: var(--ext-comment-bar-bottom, 0px);
    z-index: 8;
    max-width: 760px;
    max-height: var(--ext-comment-viewport-height, 100vh);
    margin: 0 auto;
    box-sizing: border-box;
    overflow-y: auto;
    overscroll-behavior: contain;
    background: var(--ext-surface);
    border-top: 1px solid var(--ext-line);
    box-shadow: 0 -2px 4px rgba(0, 0, 0, 0.03);
}
button {
    cursor: pointer;
    padding: 0;
}
.p-reply-input-box button:disabled {
    cursor: default;
    opacity: 0.55;
}

.p-reply-input-wrapper {
    padding: calc(@unit * 0.875) calc(@unit * 1.25) 0;
    box-sizing: border-box;
}

.p-reply-info-title {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: calc(@unit * 0.75);
}

.p-reply-info-title-text {
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: @unit;
    line-height: calc(@unit * 1.5);
    font-weight: 700;
    color: var(--ext-ink);
}

.p-reply-info-close {
    border: none;
    background: transparent;
    color: var(--ext-secondary);
    font-size: calc(@unit * 1.5);
    line-height: 1;
    padding: 0 calc(@unit * 0.25);
}

.p-reply-info-body {
    overflow-wrap: anywhere;
    border-radius: calc(@unit * 0.5);
    background: var(--ext-muted);
    padding: calc(@unit * 0.75) calc(@unit * 0.625);
    margin-bottom: @unit;
}

.p-reply-info-author,
.p-reply-info-content {
    font-size: calc(@unit * 0.75);
    line-height: calc(@unit * 1.125);
    color: var(--ext-secondary);
}

.p-reply-info-content {
    margin-top: calc(@unit * 0.25);
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
}

.p-reply-info-author {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.p-reply-upload-wrapper {
    width: 100%;
    overflow-x: auto;
    margin-bottom: @unit;
}

.p-reply-upload-list {
    display: flex;
    gap: calc(@unit * 0.5);
    align-items: flex-start;
}

.p-reply-upload-add,
.p-reply-upload-item {
    width: calc(@unit * 3.5);
    height: calc(@unit * 3.5);
    min-width: calc(@unit * 3.5);
    min-height: calc(@unit * 3.5);
    border-radius: calc(@unit * 0.5);
}

.p-reply-upload-add {
    border: none;
    background: var(--ext-muted);
    color: var(--ext-secondary);
    font-size: calc(@unit * 1.75);
    line-height: 1;
}

.p-reply-upload-item {
    position: relative;
    overflow: visible;
}

.p-reply-upload-image {
    width: calc(@unit * 3.5);
    height: calc(@unit * 3.5);
    border-radius: calc(@unit * 0.5);
    object-fit: cover;
}

.p-reply-upload-remove {
    position: absolute;
    z-index: 1;
    top: 0;
    right: 0;
    width: calc(@unit * 1.125);
    height: calc(@unit * 1.125);
    border: none;
    border-radius: 50%;
    background: #ff3b30;
    color: #fff;
    font-size: calc(@unit * 0.88);
    line-height: 1;
}

.p-reply-upload-loading {
    position: absolute;
    inset: 0;
    border-radius: calc(@unit * 0.5);
    background: rgba(28, 28, 28, 0.7);
    color: #fff;
    font-size: calc(@unit * 0.625);
    display: flex;
    align-items: center;
    justify-content: center;
}

.p-reply-main {
    position: relative;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: calc(@unit * 0.625);
}

.p-reply-main.is-comment {
    gap: calc(@unit * 0.75);
    align-items: flex-end;
}

.p-reply-editor {
    min-width: 0;
    font-family: inherit;
    flex: 1;
    border: 1px solid transparent;
    width: 100%;
    min-height: calc(@unit * 2.125);
    height: calc(@unit * 2.125);
    max-height: calc(@unit * 2.125);
    resize: none;
    border-radius: 999px;
    background: var(--ext-muted);
    padding: calc(@unit * 0.4375) calc(@unit * 0.75);
    font-size: calc(@unit * 0.875);
    line-height: calc(@unit * 1.25);
    color: var(--ext-ink);
    box-sizing: border-box;
    overflow: hidden;
    outline: none;
    transition: border-color 0.16s ease, box-shadow 0.16s ease, background-color 0.16s ease;
}

.p-reply-editor.is-comment {
    min-height: calc(@unit * 5.75);
    height: auto;
    max-height: calc(@unit * 8.75);
    padding: calc(@unit * 0.625) calc(@unit * 0.75);
    border-radius: calc(@unit * 0.625);
    overflow: auto;
}

.p-reply-editor:focus,
.p-reply-editor:focus-visible {
    border-color: var(--ext-accent);
    box-shadow: 0 0 0 calc(@unit * 0.1875) var(--ext-tint);
    outline: none;
}

.p-reply-editor::placeholder {
    color: var(--ext-secondary);
}

.p-reply-editor:disabled {
    opacity: 1;
    color: var(--ext-secondary);
}

.p-reply-editor.is-rich {
    position: relative;
    white-space: pre-wrap;
    word-break: break-word;
}

.p-reply-editor.is-rich.is-empty::before {
    content: attr(data-placeholder);
    position: absolute;
    left: calc(@unit * 0.75);
    right: calc(@unit * 0.75);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    pointer-events: none;
    color: var(--ext-secondary);
}

.p-reply-editor :deep(.p-reply-inline-emo) {
    display: inline-block;
    width: calc(@unit * 1.125);
    height: calc(@unit * 1.125);
    vertical-align: text-bottom;
    margin: 0 calc(@unit * 0.0625);
    object-fit: contain;
    image-rendering: pixelated;
}

.p-reply-tool-item {
    border: none;
    background: transparent;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: max(40px, calc(@unit * 2.5));
    height: max(40px, calc(@unit * 2.5));
    color: var(--ext-secondary);
}

.p-reply-submit {
    min-width: calc(@unit * 4);
    min-height: max(30px, calc(@unit * 1.78));
    padding: 4px calc(@unit * 0.67);
    border: none;
    border-radius: 999px;
    background: var(--ext-confirm);
    color: var(--ext-confirm-ink);
    font-size: max(12px, calc(@unit * 0.72));
    line-height: 1;
    font-weight: 600;
    flex-shrink: 0;
}

.p-reply-tools {
    display: flex;
    align-items: center;
    margin: calc(@unit * 0.1875) 0 calc(@unit * 0.3125) calc(@unit * -0.5625);
}

.p-reply-tool-item.is-active,
.p-reply-tool-item:active {
    color: var(--ext-accent);
}
.p-reply-tool-icon {
    width: max(20px, calc(@unit * 1.375));
    height: max(20px, calc(@unit * 1.375));
    display: block;
}

.p-reply-panel {
    padding: 0 calc(@unit * 1.25) calc(@unit * 0.75);
}

.p-reply-emoji-panel,
.p-reply-quick-panel {
    display: grid;
    gap: calc(@unit * 0.5);
}

.p-reply-emoji-panel {
    grid-template-columns: repeat(5, minmax(0, 1fr));
}

.p-reply-emo {
    grid-column: 1 / -1;
    display: flex;
    flex-direction: column;
    gap: calc(@unit * 0.625);
    background: var(--ext-muted);
    border-radius: calc(@unit * 0.5);
    padding: calc(@unit * 0.5);
}

.p-reply-emo-grid {
    display: grid;
    grid-template-columns: repeat(8, minmax(0, 1fr));
    gap: calc(@unit * 0.375);
    max-height: calc(@unit * 10.5);
    overflow-y: auto;
}

.p-reply-emo-item {
    border: none;
    background: transparent;
    width: calc(@unit * 2);
    height: calc(@unit * 2);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    justify-self: center;
}

.p-reply-emo-icon {
    width: calc(@unit * 1.125);
    height: calc(@unit * 1.125);
    display: block;
    object-fit: contain;
    object-position: left top;
    image-rendering: pixelated;
}

.p-reply-emo-tabs {
    display: flex;
    align-items: center;
    gap: calc(@unit * 0.5);
    overflow-x: auto;
    overflow-y: hidden;
    flex-wrap: nowrap;
    white-space: nowrap;
}

.p-reply-emo-tab {
    width: calc(@unit * 2.25);
    height: calc(@unit * 2.25);
    border: none;
    border-radius: calc(@unit * 0.5);
    background: transparent;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    opacity: 0.7;
}

.p-reply-emo-tab.is-active {
    opacity: 1;
    background: var(--ext-tint);
}

.p-reply-emo-tab-icon {
    width: calc(@unit * 1.5);
    height: calc(@unit * 1.5);
    display: block;
    object-fit: contain;
    object-position: left top;
    image-rendering: pixelated;
}

.p-reply-panel-item {
    border: none;
    border-radius: calc(@unit * 0.5);
    background: var(--ext-muted);
    color: var(--ext-ink);
    min-height: calc(@unit * 2.125);
    font-size: calc(@unit * 0.8125);
    line-height: calc(@unit * 1.125);
    padding: 4px calc(@unit * 0.5);
    overflow-wrap: anywhere;
}

.p-reply-bottom-gap {
    width: 100%;
    height: calc(@unit * 0.625 + env(safe-area-inset-bottom, 0px));
}

.p-reply-file-input {
    display: none;
}
</style>
