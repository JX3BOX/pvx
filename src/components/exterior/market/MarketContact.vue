<template>
    <el-dialog
        :model-value="true"
        title="联系卖家"
        class="m-market-contact-dialog"
        :class="isApp ? appThemeClass : ''"
        :width="isApp ? 'min(568px, 94vw)' : 'min(568px, calc(100vw - 32px))'"
        align-center
        append-to-body
        @close="$emit('close')"
    >
        <template #header="{ titleId, titleClass }">
            <h2 :id="titleId" :class="[titleClass, 'contact-title']">
                <span class="contact-title-icon"><el-icon aria-hidden="true"><ChatDotRound /></el-icon></span>
                联系卖家
            </h2>
        </template>
        <div class="contact-item">
            <img v-if="contact.image" :src="contact.image" alt="" />
            <div>
                <p class="contact-name">{{ contact.name }}</p>
                <p class="contact-author">卖家 · {{ contact.author || "匿名" }}</p>
            </div>
        </div>
        <div v-for="entry in contactEntries" :key="entry.type" class="contact-row">
            <div class="contact-info">
                <span class="contact-label">
                    <img :src="entry.icon" width="16" height="16" alt="" />
                    {{ entry.label }}
                </span>
                <strong class="contact-account">{{ entry.account }}</strong>
            </div>
            <div class="contact-actions">
                <el-button :icon="CopyDocument" @click="copy(entry.account)">复制</el-button>
                <el-button
                    type="primary"
                    plain
                    :icon="Lock"
                    :loading="risks[entry.type]?.busy"
                    @click="checkRisk(entry)"
                >查风险</el-button>
            </div>
            <div v-if="risks[entry.type]?.message" class="contact-risk" :class="risks[entry.type].tone" role="status">
                <el-icon class="risk-icon" aria-hidden="true">
                    <InfoFilled v-if="risks[entry.type].tone === 'info'" />
                    <WarningFilled v-else />
                </el-icon>
                <div>
                    <strong>{{ risks[entry.type].message }}</strong>
                    <p v-if="risks[entry.type].reasonLabel" class="risk-reason">
                        风险类型：{{ risks[entry.type].reasonLabel }}
                    </p>
                    <p v-if="risks[entry.type].summary" class="risk-summary">{{ risks[entry.type].summary }}</p>
                    <p v-if="risks[entry.type].tone !== 'error'">名单可能有遗漏，交易前请核实卖家身份和物品信息。</p>
                </div>
            </div>
        </div>
        <aside class="contact-disclaimer">
            <div class="notice-summary">
                <h3><el-icon aria-hidden="true"><InfoFilled /></el-icon>免责声明</h3>
                <div v-if="notice.summary" v-html="notice.summary"></div>
                <span v-else role="status">{{ notice.summary === null ? "正在加载免责声明…" : "免责声明暂不可用" }}</span>
            </div>
            <div v-if="notice.details" class="notice-details" v-html="notice.details"></div>
        </aside>
    </el-dialog>
</template>

<script>
import { ChatDotRound, CopyDocument, InfoFilled, Lock, WarningFilled } from "@element-plus/icons-vue";
import { ElMessage } from "element-plus";
import { sanitizeBasicHtml } from "@/utils/sanitize-html";
import { getMarketDisclaimer, lookupRisk } from "@/service/exterior-market";
import appThemeOptions from "@/views/exterior/shared/app-theme-options";
import qqIcon from "@/assets/img/common/qq.svg";
import wechatIcon from "@/assets/img/common/wechat.svg";

export default {
    name: "MarketContact",
    mixins: [appThemeOptions],
    components: { ChatDotRound, InfoFilled, WarningFilled },
    props: {
        contact: { type: Object, required: true },
        disclaimer: String,
    },
    emits: ["close"],
    data() {
        return { CopyDocument, Lock, risks: {}, localNotice: null };
    },
    computed: {
        isApp() {
            return this.$route.query.__env === "app";
        },
        notice() {
            const html = this.disclaimer === undefined ? this.localNotice : this.disclaimer;
            if (!html) return { summary: html, details: "" };
            const content = document.createElement("div");
            content.innerHTML = html;
            const first = content.firstElementChild;
            if (first?.tagName !== "P" || !content.querySelector("p ~ p")) {
                return { summary: html, details: "" };
            }
            content.querySelectorAll(":scope > br").forEach((br) => br.remove());
            first.remove();
            return { summary: first.outerHTML, details: content.innerHTML };
        },
        contactEntries() {
            return [
                { type: "qq", label: "QQ", icon: qqIcon, account: this.contact?.qq },
                { type: "wechat", label: "微信", icon: wechatIcon, account: this.contact?.wechat },
            ].filter((entry) => entry.account);
        },
    },
    async created() {
        if (this.disclaimer === undefined) {
            this.localNotice = await getMarketDisclaimer().then(sanitizeBasicHtml).catch(() => "");
        }
    },
    methods: {
        async checkRisk({ type, account }) {
            if (this.risks[type]?.busy) return;
            this.risks[type] = { busy: true };
            try {
                const record = await lookupRisk(type, String(account));
                this.risks[type] = {
                    tone: record ? "warning" : "info",
                    message: record ? "该账号有公开风险记录" : "暂未查到该账号的公开风险记录",
                    reasonLabel: record?.reasonLabel ?? "",
                    summary: record?.summary ?? "",
                };
            } catch (error) {
                this.risks[type] = {
                    tone: "error",
                    message: error.response?.data?.msg || error.message || "查询失败，请稍后重试",
                };
            }
        },
        async copy(account) {
            try {
                await navigator.clipboard.writeText(String(account));
                ElMessage.success("联系方式已复制");
            } catch {
                ElMessage.warning("请选中账号并手动复制");
            }
        },
    },
};
</script>

<style scoped lang="less">
@import (reference) "~@/assets/css/design-system/_mixins.less";

:global(.m-market-contact-dialog.el-dialog) {
    align-self: center;
    max-height: calc(100dvh - 32px);
    display: flex;
    flex-direction: column;
    --el-dialog-border-radius: @pvx-radius-card;
    --el-dialog-padding-primary: 22px;
    --el-color-primary: @pvx-primary;
    --el-color-primary-light-9: @pvx-primary-soft;
}

:global(.m-market-contact-dialog.el-dialog .el-dialog__headerbtn) {
    top: 17px;
    right: 12px;
}

:global(.m-market-contact-dialog .el-dialog__body) {
    overflow-y: auto;
}
.contact-title {
    display: flex;
    align-items: center;
    gap: @pvx-space-2;
    margin: 0;
    padding-inline-end: 28px;
    color: @pvx-text-primary;
    font-weight: 650;
}
.contact-title-icon {
    display: grid;
    flex: none;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: @pvx-radius-small;
    background: @pvx-primary-soft;
    color: @pvx-primary;
}
.contact-item {
    display: flex;
    align-items: center;
    gap: @pvx-space-2;
    padding-bottom: @pvx-space-3;
    overflow-wrap: anywhere;

    img {
        flex: none;
        width: 48px;
        height: 48px;
        border-radius: @pvx-radius-small;
        background: @pvx-surface-muted;
        object-fit: contain;
    }
}
.contact-name {
    margin: 0;
    color: @pvx-text-primary;
    font-size: 16px;
    font-weight: 650;
}
.contact-author {
    margin: 4px 0 0;
    color: @pvx-text-secondary;
    font-size: 13px;
}
.contact-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: @pvx-space-2;
    margin-bottom: @pvx-space-1;
    padding: @pvx-space-2;
    border: 1px solid @pvx-border;
    border-radius: @pvx-radius-control;
    background: @pvx-surface-muted;

    &:last-child {
        margin-bottom: 0;
    }
}
.contact-risk {
    flex: 0 0 100%;
    min-width: 0;
    overflow-wrap: anywhere;
    display: grid;
    grid-template-columns: 16px minmax(0, 1fr);
    gap: 8px;
    padding-top: 12px;
    border-top: 1px solid @pvx-border;
    color: @pvx-text-regular;
    font-size: 14px;
    line-height: 20px;
    .risk-icon {
        margin-top: 2px;
        font-size: 16px;
        color: @pvx-primary;
    }
    &.warning, &.error {
        color: #b42318;
        .risk-icon {
            color: @pvx-danger;
        }
    }
    .risk-summary {
        color: @pvx-text-regular;
        font-size: 13px;
        white-space: pre-wrap;
    }
    p {
        margin: 4px 0 0;
        color: @pvx-text-secondary;
        font-size: 12px;
        line-height: 1.6;
    }
}
.contact-info {
    display: grid;
    flex: 1 1 160px;
    min-width: 0;
    gap: 4px;
}
.contact-label {
    display: flex;
    align-items: center;
    gap: 4px;
    color: @pvx-text-secondary;
    font-size: 12px;
}
.contact-account {
    color: @pvx-text-primary;
    font: 600 14px/1.45 ui-monospace, monospace;
    overflow-wrap: anywhere;
}
.contact-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: @pvx-space-1;
    margin-inline-start: auto;

    .el-button + .el-button {
        margin-inline-start: 0;
    }
}
.contact-disclaimer {
    margin-top: 16px;
    border: 1px solid @pvx-border;
    border-radius: 14px;
    overflow: hidden;
    font-size: 12px;
    line-height: 1.7;
    overflow-wrap: anywhere;
    :deep(p) {
        margin: 0;
    }
}
.notice-summary {
    border-bottom: 1px solid @pvx-border;
    .el-icon {
        color: @pvx-primary;
    }
    padding: 12px 16px;
    background: @pvx-surface-muted;
    color: @pvx-text-regular;
    h3 {
        display: flex;
        align-items: center;
        gap: 6px;
        margin: 0 0 3px;
        color: @pvx-text-primary;
        font-size: 14px;
        font-weight: 600;
    }
    :deep(strong) {
        font-weight: 400;
    }
}
.notice-details {
    padding: 2px 16px;
    color: #737e90;
    :deep(p) {
        padding: 10px 0;
    }
    :deep(p + p) {
        border-top: 1px solid @pvx-border-light;
    }
    :deep(strong) {
        color: @pvx-text-secondary;
        font-weight: 600;
    }
    :deep(p > strong:first-child) {
        display: block;
        margin-bottom: 3px;
        font-size: 13px;
        color: @pvx-text-regular;
    }
    :deep(p > strong:first-child + br) {
        display: none;
    }
}
</style>

<style lang="less">
.m-market-contact-dialog.el-dialog:is(.m-ext-app-light, .m-ext-app-dark) {
    @u: var(--ext-unit);
    @text: calc(@u * .8125);
    @small: calc(@u * .75);
    @gap: calc(@u * .625);
    --el-dialog-padding-primary: var(--ext-unit);
    --el-dialog-border-radius: calc(@u * 1.2);
    --el-dialog-bg-color: var(--ext-surface);
    --el-color-primary: var(--ext-accent);
    --el-color-primary-light-9: var(--ext-tint);
    --el-color-primary-light-5: var(--ext-selected-border);
    --el-fill-color-blank: var(--ext-surface);
    --el-border-color: var(--ext-line);
    max-height: 94dvh;

    .el-dialog__headerbtn {
        top: @gap;
        right: @gap;
        width: calc(@u * 2.75);
        height: calc(@u * 2.75);
        font-size: calc(@u * 1.125);
        .el-icon { color: var(--ext-secondary); }
    }
    .contact-title {
        gap: @gap;
        color: var(--ext-ink);
        font-size: calc(@u * 1.06);
    }
    .contact-title-icon {
        width: calc(@u * 2);
        height: calc(@u * 2);
        border-radius: @gap;
        color: var(--ext-accent);
        background: var(--ext-tint);
    }
    .contact-item {
        gap: @gap;
        padding-bottom: @gap;
        img {
            width: calc(@u * 2.5);
            height: calc(@u * 2.5);
            border-radius: @gap;
        }
    }
    .contact-name { font-size: calc(@u * .94); color: var(--ext-ink); }
    .contact-author, .contact-label { font-size: @small; color: var(--ext-secondary); }
    .contact-row, .contact-disclaimer {
        border-radius: calc(@u * .875);
        border-color: var(--ext-line);
    }
    .contact-row {
        padding: @gap;
        gap: @gap;
        background: var(--ext-muted);
    }
    .contact-info { flex-basis: calc(@u * 7); gap: calc(@u * .2); }
    .contact-label img { width: @u; height: @u; }
    .contact-account { font-size: calc(@u * .875); color: var(--ext-ink); }
    .contact-actions {
        gap: calc(@u * .375);
        .el-button {
            padding: 0 calc(@u * .55);
            height: calc(@u * 2.125);
            font-size: @small;
            border-radius: calc(@u * .5);
        }
    }
    .contact-risk {
        grid-template-columns: @u minmax(0, 1fr);
        gap: calc(@u * .4);
        padding-top: @gap;
        border-color: var(--ext-line);
        font-size: @text;
        line-height: 1.5;
        &.info, .risk-summary { color: var(--ext-ink); }
        &.info .risk-icon { color: var(--ext-accent); }
        .risk-icon { font-size: @u; }
        .risk-summary { font-size: @text; }
        p { font-size: @small; color: var(--ext-secondary); }
    }
    &.m-ext-app-dark .contact-risk:not(.info) { color: #ff928b; }
    .contact-disclaimer { margin-top: calc(@u * .75); font-size: @small; line-height: 1.6; }
    .notice-summary {
        padding: @gap calc(@u * .75);
        background: var(--ext-muted);
        border-color: var(--ext-line);
        color: var(--ext-ink);
        h3 { font-size: calc(@u * .875); color: inherit; }
        .el-icon { color: var(--ext-accent); }
    }
    .notice-details {
        padding: 0 calc(@u * .75);
        color: var(--ext-secondary);
        p { padding: calc(@u * .5) 0; border-color: var(--ext-line); }
        strong { color: var(--ext-ink); }
        p > strong:first-child { font-size: @text; color: var(--ext-ink); }
    }
}
</style>
