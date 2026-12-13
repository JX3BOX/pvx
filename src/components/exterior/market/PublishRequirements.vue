<template>
    <div class="requirements">
        <div class="reason">{{ reason }}</div>
        <div class="conditions">
            <div class="condition">
                <el-icon><Medal /></el-icon>
                <div class="copy">
                    <b>账号等级</b>
                    <span>魔盒账号达到 Lv.4 及以上</span>
                </div>
                <span v-if="state === 'level'" class="pending"><el-icon><WarningFilled /></el-icon>未达标</span>
                <span v-else-if="state !== 'login'" class="passed"><el-icon><CircleCheckFilled /></el-icon>已达标</span>
            </div>
            <div class="condition">
                <el-icon><UserFilled /></el-icon>
                <div class="copy">
                    <b>账号认证</b>
                    <span>绑定微信公众号或手机号即可</span>
                </div>
                <span v-if="state === 'verify'" class="pending"><el-icon><WarningFilled /></el-icon>未认证</span>
                <a v-else :href="authUrl" target="_blank" rel="noopener noreferrer">去认证 ↗</a>
            </div>
        </div>
        <div class="hint"><el-icon><InfoFilled /></el-icon>认证完成后，请重新登录魔盒账号。</div>
    </div>
</template>

<script>
import { Medal, UserFilled, CircleCheckFilled, WarningFilled, InfoFilled } from "@element-plus/icons-vue";

export default {
    name: "PublishRequirements",
    components: { Medal, UserFilled, CircleCheckFilled, WarningFilled, InfoFilled },
    props: { state: String, reason: String, authUrl: String },
};
</script>

<style lang="less">
@import (reference) "~@/assets/css/design-system/_tokens.less";

.el-message-box.m-market-requirements {
    @u: var(--ext-unit, 16px);
    --el-color-primary: var(--ext-confirm, @pvx-primary);
    --el-text-color-primary: var(--ext-ink, @pvx-text-primary);
    --el-text-color-regular: var(--ext-secondary, @pvx-text-secondary);
    --el-border-color: var(--ext-line, @pvx-border);
    --el-fill-color-blank: var(--ext-surface, white);
    width: min(448px, 93vw);
    max-width: none;
    padding: calc(@u * 1.4);
    border-radius: calc(@u * 1.25);
    background: var(--el-fill-color-blank);
    .el-message-box__header { padding: 0 0 calc(@u * .5); }
    .el-message-box__title { font-size: calc(@u * 1.15); font-weight: 650; line-height: 1.4; }
    .el-message-box__headerbtn { top: calc(@u * .7); right: calc(@u * .7); width: calc(@u * 3); height: calc(@u * 3); }
    .el-message-box__message { width: 100%; font-size: calc(@u * .875); line-height: 1.55; }
    .el-message-box__btns {
        padding-top: calc(@u * 1.25);
        .el-button { border-radius: calc(@u * .625); height: calc(@u * 2.375); font-size: calc(@u * .875); }
        .el-button--primary { color: var(--ext-confirm-ink, white); }
    }
    .conditions {
        margin: @u 0 calc(@u * .75);
        padding: 0 calc(@u * .875);
        border: 1px solid var(--el-border-color);
        border-radius: calc(@u * .875);
    }
    .condition, .hint { display: flex; align-items: center; }
    .condition {
        padding: calc(@u * .875) 0;
        gap: calc(@u * .75);
        & + .condition { border-top: 1px solid var(--el-border-color); }
        > .el-icon {
            width: calc(@u * 2.25);
            height: calc(@u * 2.25);
            border-radius: calc(@u * .7);
            font-size: calc(@u * 1.125);
            background: var(--ext-tint, @pvx-primary-soft);
            color: var(--ext-accent, @pvx-primary);
        }
    }
    .copy {
        flex: 1;
        font-size: calc(@u * .78);
        b { display: block; color: var(--el-text-color-primary); font-size: calc(@u * .9); margin-bottom: 2px; }
    }
    .pending, .passed, .hint, a { font-size: calc(@u * .78); gap: calc(@u * .3); }
    .passed, .pending {
        display: inline-flex;
        align-items: center;
        flex: none;
        padding: 0 calc(@u * .5);
        height: calc(@u * 1.55);
        border-radius: 999px;
        line-height: 1;
        .el-icon { font-size: calc(@u * .875); }
    }
    .passed { color: #168362; background: #e7f8f0; }
    .pending { color: #b45309; background: #fff7e6; }
    a { color: var(--ext-accent, @pvx-primary); }
    &.m-ext-app-dark {
        .passed { color: #6ee7b7; background: #163e34; }
        .pending { color: #fcd38b; background: #49351e; }
    }
}
</style>
