<template>
    <el-dialog
        :model-value="true"
        title="交易避雷"
        class="m-market-risk-dialog"
        :class="isApp ? ['m-market-app-ui', appThemeClass] : ''"
        :align-center="isApp"
        width="min(480px, calc(100vw - 32px))"
        append-to-body
        @close="$emit('close')"
    >
        <template #header="{ titleId, titleClass }">
            <h2 :id="titleId" :class="[titleClass, 'risk-title']">
                <span class="risk-title-icon"><el-icon aria-hidden="true"><Lock /></el-icon></span>
                交易避雷
            </h2>
        </template>

        <form class="risk-form" @submit.prevent="search">
            <el-radio-group v-model="type" class="risk-types" aria-label="账号类型" @change="reset">
                <el-radio-button value="qq">QQ</el-radio-button>
                <el-radio-button value="wechat">微信</el-radio-button>
            </el-radio-group>
            <div class="risk-fields">
                <el-input
                    v-model.trim="account"
                    :placeholder="'请输入' + accountLabel + '号'"
                    :aria-label="accountLabel + '号'"
                    maxlength="80"
                    clearable
                    @input="reset"
                >
                    <template #prefix><el-icon aria-hidden="true"><User /></el-icon></template>
                </el-input>
                <el-button native-type="submit" type="primary" :disabled="!account" :loading="busy">
                    查询
                </el-button>
            </div>
        </form>

        <div class="risk-result" role="status">
            <el-alert v-if="message" :title="message" :type="tone" :closable="false" show-icon>
                <p v-if="record?.reasonLabel" class="risk-reason">风险类型：{{ record.reasonLabel }}</p>
                <p v-if="record?.summary" class="risk-summary">{{ record.summary }}</p>
            </el-alert>
        </div>

        <p class="risk-hint">
            <el-icon aria-hidden="true"><InfoFilled /></el-icon>
            <span>记录可能存在遗漏。交易前请核对对方身份、联系方式与物品信息。</span>
        </p>
    </el-dialog>
</template>

<script>
import { InfoFilled, Lock, User } from "@element-plus/icons-vue";
import { lookupRisk } from "@/service/exterior-market";
import appThemeOptions from "@/views/exterior/shared/app-theme-options";

export default {
    name: "MarketRisk",
    mixins: [appThemeOptions],
    components: { InfoFilled, Lock, User },
    props: { initialType: { type: String, default: "qq" }, initialAccount: { type: String, default: "" } },
    emits: ["close"],
    data() {
        return {
            type: this.initialType,
            account: this.initialAccount,
            busy: false,
            version: 0,
            message: "",
            tone: "info",
            record: null,
        };
    },
    computed: {
        accountLabel() {
            return this.type === "qq" ? "QQ" : "微信";
        },
    },
    mounted() {
        if (this.account) this.search();
    },
    methods: {
        reset() {
            this.version++;
            this.message = "";
            this.record = null;
            this.busy = false;
        },
        async search() {
            if (!this.account || this.busy) return;
            const version = ++this.version;
            this.busy = true;
            this.message = "";
            try {
                const record = await lookupRisk(this.type, this.account);
                if (version !== this.version) return;
                this.record = record;
                this.tone = record ? "warning" : "info";
                this.message = record ? "该账号有公开风险记录" : "暂未查到该账号的公开风险记录";
            } catch (error) {
                if (version !== this.version) return;
                this.record = null;
                this.tone = "error";
                this.message = error.response?.data?.msg || error.message || "查询失败，请稍后重试";
            } finally {
                if (version === this.version) this.busy = false;
            }
        },
    },
};
</script>

<style scoped lang="less">
@import (reference) "~@/assets/css/design-system/_tokens.less";

:global(.m-market-risk-dialog.el-dialog) {
    --el-dialog-border-radius: @pvx-radius-card;
    --el-dialog-padding-primary: 22px;
    --el-color-primary: var(--ext-accent, @pvx-primary);
}

.risk-title {
    display: flex;
    align-items: center;
    gap: @pvx-space-2;
    margin: 0;
    padding-right: 28px;
    color: var(--ext-ink, @pvx-text-primary);
    font-weight: 650;
}
.risk-title-icon {
    display: grid;
    flex: none;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: @pvx-radius-small;
    background: var(--ext-tint, @pvx-primary-soft);
    color: var(--ext-accent, @pvx-primary);
}
.risk-form {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: @pvx-space-1;
    padding: @pvx-space-2;
    border: 1px solid var(--ext-line, @pvx-border);
    border-radius: @pvx-radius-control;
    background: var(--ext-muted, @pvx-surface-muted);
}
.risk-types {
    justify-self: start;
}
.risk-fields {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: @pvx-space-1;
    .el-button {
        min-width: 72px;
        padding-inline: @pvx-space-2;
    }
}
@media (max-width: 440px) {
    .risk-form {
        grid-template-columns: minmax(0, 1fr);
    }
}
.risk-result {
    overflow-wrap: anywhere;
    .el-alert {
        margin-top: @pvx-space-3;
        border-radius: @pvx-radius-small;
    }
}
.risk-reason,
.risk-summary {
    margin: 6px 0 0;
    color: var(--ext-ink, @pvx-text-regular);
    line-height: 1.6;
    white-space: pre-wrap;
}
.risk-reason {
    font-weight: 600;
}
.risk-hint {
    display: flex;
    align-items: flex-start;
    gap: @pvx-space-1;
    margin: @pvx-space-3 0 0;
    color: var(--ext-secondary, @pvx-text-secondary);
    line-height: 1.6;
    font-size: 13px;
    .el-icon {
        flex: none;
        margin-top: 3px;
    }
}
</style>

<style lang="less">
.el-dialog.m-market-risk-dialog.m-market-app-ui {
    --el-dialog-padding-primary: var(--ext-unit);
    --el-dialog-border-radius: calc(var(--ext-unit) * 1.2);
    display: flex;
    flex-direction: column;
    max-height: 94vh;
    max-height: 94dvh;

    .el-dialog__body { overflow-y: auto; overscroll-behavior: contain; }
    .el-dialog__headerbtn { top: 8px; right: 6px; }
    .risk-title { padding: 0; font-size: clamp(15px, calc(var(--ext-unit) * 1.06), 18px); }
    .risk-title-icon { width: 32px; height: 32px; }
    .risk-form { grid-template-columns: minmax(0, 1fr); gap: 12px; }
    .risk-types { width: 100%; }
    .el-radio-button { flex: 1; }
    .el-radio-button__inner { width: 100%; padding-block: 12px; }
    .risk-fields .el-button { min-width: 60px; }
    .risk-fields .el-input, .risk-fields .el-button { height: 40px; }
    .el-alert {
        --el-alert-padding: 12px;
        --el-alert-icon-large-size: 20px;
        --el-alert-title-with-description-font-size: 14px;
        --el-alert-bg-color: var(--ext-muted);
        --el-color-info: var(--ext-secondary);
        --el-color-warning: #a95b06;
        --el-color-error: #b42318;
    }
    &.m-ext-app-dark .el-alert {
        --el-color-warning: #fedaa3;
        --el-color-error: #ff928b;
    }
}
</style>
