<template>
    <component
        :is="appThemeClass ? 'ExteriorAppBottomSheet' : 'el-dialog'"
        v-model="itemDialogVisible"
        class="m-house-dialog m-house-entry-dialog"
        :class="[appThemeClass, { 'm-house-app-sheet': appThemeClass }]"
        :title="dialogTitle"
        v-bind="appThemeClass ? {} : { width: 'min(600px, 94vw)', top: '5vh', appendToBody: true }"
    >
        <PvxEmptyState v-if="!loggedIn" :title="$t('exterior.warehouse.loginRequired')" illustrated>
            <template #action>
                <el-button type="primary" round @click="login">{{ $t("exterior.warehouse.login") }}</el-button>
            </template>
        </PvxEmptyState>
        <el-form v-else label-position="top" class="m-entry-form">
            <el-form-item v-if="!editingItemId" :label="$t('exteriorHouse.pick')" required>
                <div class="w-full space-y-2">
                    <el-input
                        v-if="!itemForm.selectedExterior"
                        v-model="pickSearch"
                        clearable
                        :placeholder="$t('exteriorHouse.pickHint')"
                        @input="debouncedSearchExteriors"
                    >
                        <template #prefix>
                            <el-icon><Search /></el-icon>
                        </template>
                    </el-input>

                    <div v-if="itemForm.selectedExterior" class="m-picked-chip">
                        <div class="u-preview-cover">
                            <img
                                v-if="pickExteriorCover(itemForm.selectedExterior.images, preferredRole)"
                                :src="pickExteriorCover(itemForm.selectedExterior.images, preferredRole)"
                                alt=""
                            />
                        </div>
                        <div class="min-w-0 flex-1">
                            <div class="u-preview-name">
                                {{ itemForm.selectedExterior.name }}
                            </div>
                            <div class="u-preview-meta">
                                <span class="u-preview-domain">{{ domainLabel(itemForm.selectedExterior.domain) }}</span>
                                <span>{{ itemForm.selectedExterior.key }}</span>
                            </div>
                        </div>
                        <el-button v-if="!fixedExterior" link type="primary" @click="itemForm.selectedExterior = null; itemForm.exterior_key = ''">
                            {{ $t('exteriorHouse.chooseAgain') }}
                        </el-button>
                    </div>

                    <div v-else v-loading="pickLoading" class="m-pick-results">
                        <div v-if="!pickCandidates.length && !pickLoading" class="p-3 text-center text-xs text-slate-400">
                            {{ $t('exteriorHouse.pickPrompt') }}
                        </div>
                        <button
                            v-for="cand in pickCandidates"
                            :key="cand.key"
                            type="button"
                            class="u-pick-row"
                            @click="selectExteriorCandidate(cand)"
                        >
                            <img
                                v-if="pickExteriorCover(cand.images, preferredRole)"
                                :src="pickExteriorCover(cand.images, preferredRole)"
                                alt=""
                            />
                            <div class="min-w-0 flex-1 text-left">
                                <div class="truncate font-medium text-slate-800">{{ cand.name }}</div>
                                <div class="text-xs text-slate-400">{{ domainLabel(cand.domain) }} · {{ cand.key }}</div>
                            </div>
                        </button>
                    </div>
                </div>
            </el-form-item>

            <div class="m-entry-fields">
                <el-form-item :label="$t('exteriorHouse.purpose')">
                    <el-radio-group v-model="itemForm.purpose">
                        <el-radio-button value="invest">{{ $t('exterior.warehouse.invest') }}</el-radio-button>
                        <el-radio-button value="self_use">{{ $t('exterior.warehouse.selfUse') }}</el-radio-button>
                    </el-radio-group>
                </el-form-item>

                <el-form-item :label="$t('exteriorHouse.currency')">
                    <el-radio-group v-model="itemForm.currency">
                        <el-radio-button value="cny">{{ $t('exterior.warehouse.cny') }}</el-radio-button>
                        <el-radio-button value="gold">{{ $t('exterior.warehouse.gold') }}</el-radio-button>
                    </el-radio-group>
                </el-form-item>
            </div>

            <el-form-item :label="$t('exterior.warehouse.group')">
                <el-select
                    v-model="itemForm.group_id"
                    clearable
                    :placeholder="$t('exterior.warehouse.ungrouped')"
                    :popper-class="appThemeClass"
                    class="w-full"
                >
                    <el-option v-for="grp in availableGroups" :key="grp.id" :label="grp.name" :value="grp.id" />
                </el-select>
            </el-form-item>

            <div class="m-entry-fields">
                <el-form-item :label="$t('exterior.warehouse.count')">
                    <el-input-number v-model="itemForm.quantity" :min="minEditableQty" :max="999" class="!w-full" />
                </el-form-item>
                <el-form-item :label="$t('exterior.warehouse.inPrice')">
                    <el-input-number
                        v-model="itemForm.in_price"
                        :min="0"
                        :max="99999999"
                        :precision="2"
                        :step="10"
                        class="!w-full"
                    />
                </el-form-item>
            </div>

            <div class="m-entry-fields">
                <el-form-item :label="$t('exteriorHouse.stockDate')">
                    <el-date-picker
                        v-model="itemForm.in_date"
                        type="date"
                        :format="$t('exteriorHouse.dateFormat')"
                        :popper-class="appThemeClass"
                        value-format="YYYY-MM-DD"
                        class="!w-full"
                    />
                </el-form-item>
                <el-form-item :label="$t('exteriorHouse.pinDisplay')">
                    <el-switch v-model="itemForm.pinned" />
                </el-form-item>
            </div>

            <el-form-item :label="$t('exteriorHouse.lotNote')">
                <el-input v-model="itemForm.remark" maxlength="200" :placeholder="$t('exteriorHouse.lotHint')" />
            </el-form-item>

            <div class="m-cost-preview">
                <span>{{ $t('exteriorHouse.lotCost') }}</span>
                <strong>{{ formatMoney((itemForm.quantity || 1) * (itemForm.in_price || 0), itemForm.currency) }}</strong>
            </div>
        </el-form>

        <template v-if="loggedIn" #footer>
            <div class="m-entry-actions">
                <el-button @click="itemDialogVisible = false">{{ $t('exteriorHouse.cancel') }}</el-button>
                <el-button type="primary" :loading="itemSaving" @click="submitItemForm">
                    {{ $t("exterior.warehouse.save") }}
                </el-button>
            </div>
        </template>
    </component>
</template>

<script>
import { Search } from "@element-plus/icons-vue";
import { ElMessage } from "element-plus";
import User from "@jx3box/jx3box-common/js/user";
import PvxEmptyState from "@/components/design/PvxEmptyState.vue";
import { createWarehouseItem, getExteriorsList, getWarehouseGroups, updateWarehouseItem } from "@/service/exterior";
import ExteriorAppBottomSheet from "./ExteriorAppBottomSheet.vue";
import { DOMAIN_META, formatWarehouseMoney, localizedExteriorLabel, pickExteriorCover } from "./meta";

const todayIso = () => new Date().toISOString().slice(0, 10);

export default {
    name: "ExteriorWarehouseEntryDialog",
    components: { ExteriorAppBottomSheet, PvxEmptyState, Search },
    props: {
        appThemeClass: { type: String, default: "" },
        groups: { type: Array, default: null },
        preferredRole: { type: Number, default: 2 },
        fixedExterior: Boolean,
    },
    emits: ["saved"],
    data() {
        return {
            loggedIn: false,
            loadedGroups: [],
            pickRequest: 0,
            itemDialogVisible: false,
            editingItemId: null,
            editingSoldQty: 0,
            itemSaving: false,
            pickSearch: "",
            pickLoading: false,
            pickCandidates: [],
            pickTimer: null,
            itemForm: {
                exterior_key: "",
                selectedExterior: null,
                group_id: null,
                purpose: "invest",
                currency: "cny",
                quantity: 1,
                in_price: 0,
                in_date: todayIso(),
                pinned: false,
                remark: "",
            },
        };
    },
    computed: {
        dialogTitle() {
            if (this.editingItemId) return this.$t("exteriorHouse.editStock");
            return this.$t(this.appThemeClass && this.fixedExterior ? "exterior.warehouse.add" : "exteriorHouse.newStock");
        },
        availableGroups() {
            return this.groups || this.loadedGroups;
        },
        minEditableQty() {
            return Math.max(1, this.editingSoldQty || 0);
        },
    },
    beforeUnmount() {
        this.resetExteriorSearch();
    },
    methods: {
        pickExteriorCover,
        login() {
            User.toLogin();
        },
        async loadGroups() {
            try {
                this.loadedGroups = await getWarehouseGroups();
            } catch (err) {
                ElMessage.error(err?.response?.data?.msg || err?.message || this.$t("exteriorHouse.loadGroupsError"));
            }
        },
        formatMoney(value, currency) {
            return formatWarehouseMoney(value, currency, this.$i18n.locale, this.$t);
        },
        domainLabel(domain) {
            return localizedExteriorLabel(this.$t, DOMAIN_META[domain]?.label || domain || "");
        },
        openAddDialog(presetExterior = null, { groupId = null, currency = "cny" } = {}) {
            if (this.itemSaving) return;
            this.resetExteriorSearch();
            this.loggedIn = User.isLogin();
            this.editingItemId = null;
            this.editingSoldQty = 0;
            this.itemForm = {
                exterior_key: presetExterior?.key || "",
                selectedExterior: presetExterior || null,
                group_id: groupId,
                purpose: "invest",
                currency,
                quantity: 1,
                in_price: 0,
                in_date: todayIso(),
                pinned: false,
                remark: "",
            };
            this.itemDialogVisible = true;
            if (this.loggedIn && !this.groups) this.loadGroups();
        },
        openEditDialog(row) {
            if (this.itemSaving) return;
            this.resetExteriorSearch();
            this.loggedIn = User.isLogin();
            this.editingItemId = row.id;
            this.editingSoldQty = Number(row.quantity) - Number(row.remaining);
            this.itemForm = {
                exterior_key: row.exterior_key,
                selectedExterior: row.exterior || null,
                group_id: row.group_id || null,
                purpose: row.purpose || "invest",
                currency: row.currency || "cny",
                quantity: Number(row.quantity),
                in_price: Number(row.in_price),
                in_date: String(row.in_date || "").slice(0, 10),
                pinned: Boolean(row.pinned),
                remark: row.remark || "",
            };
            this.itemDialogVisible = true;
        },
        resetExteriorSearch() {
            clearTimeout(this.pickTimer);
            this.pickRequest++;
            this.pickSearch = "";
            this.pickCandidates = [];
            this.pickLoading = false;
        },
        debouncedSearchExteriors() {
            clearTimeout(this.pickTimer);
            const request = ++this.pickRequest;
            const keyword = this.pickSearch.trim();
            this.pickCandidates = [];
            this.pickLoading = Boolean(keyword);
            if (!keyword) return;

            this.pickTimer = setTimeout(async () => {
                try {
                    const res = await getExteriorsList({ keyword, limit: 15, include_total: false });
                    if (request === this.pickRequest) this.pickCandidates = res?.list || [];
                } catch {
                    if (request === this.pickRequest) this.pickCandidates = [];
                } finally {
                    if (request === this.pickRequest) this.pickLoading = false;
                }
            }, 220);
        },
        selectExteriorCandidate(cand) {
            this.itemForm.exterior_key = cand.key;
            this.itemForm.selectedExterior = cand;
        },
        async submitItemForm() {
            if (this.itemSaving || !this.loggedIn) return;
            if (!this.editingItemId && !this.itemForm.exterior_key) {
                ElMessage.warning(this.$t("exteriorHouse.pickFirst"));
                return;
            }
            this.itemSaving = true;
            try {
                const payload = {
                    group_id: this.itemForm.group_id || null,
                    purpose: this.itemForm.purpose,
                    currency: this.itemForm.currency,
                    quantity: this.itemForm.quantity,
                    in_price: this.itemForm.in_price,
                    in_date: this.itemForm.in_date || todayIso(),
                    pinned: this.itemForm.pinned,
                    remark: this.itemForm.remark || "",
                };
                if (this.editingItemId) {
                    await updateWarehouseItem(this.editingItemId, payload);
                    ElMessage.success(this.$t("exteriorHouse.stockUpdated"));
                } else {
                    await createWarehouseItem({ ...payload, exterior_key: this.itemForm.exterior_key });
                    ElMessage.success(this.$t("exteriorHouse.stockAdded"));
                }
                this.itemDialogVisible = false;
                this.$emit("saved");
            } catch (err) {
                ElMessage.error(err?.response?.data?.msg || err?.message || this.$t("exterior.requestError"));
            } finally {
                this.itemSaving = false;
            }
        },
    },
};
</script>

<style lang="less" scoped>
@import (reference) "~@/assets/css/design-system/_tokens.less";

.m-entry-form,
.m-entry-fields {
    display: grid;
    gap: @pvx-space-2 @pvx-space-3;
}

.m-entry-form {
    --el-border-radius-base: @pvx-radius-small;
    --el-component-size: 38px;

    :deep(.el-form-item) {
        min-width: 0;
        margin-bottom: 0;
    }

    :deep(.el-form-item__label) {
        margin-bottom: 4px;
        line-height: 20px;
        color: @pvx-text-regular;
        font-weight: 600;
    }

    :deep(.el-radio-group) {
        display: inline-flex;
        gap: @pvx-space-1;
        padding: 3px;
        border-radius: @pvx-radius-pill;
        background: @pvx-surface-muted;
    }

    :deep(.el-radio-button .el-radio-button__inner) {
        border: 0;
        border-radius: @pvx-radius-pill;
        background: transparent;
        box-shadow: none;
    }

    :deep(.el-radio-button.is-active .el-radio-button__inner) {
        background: @pvx-primary;
        color: @pvx-text-inverse;
    }
}

.m-entry-fields {
    grid-template-columns: repeat(2, minmax(0, 1fr));

    @media (max-width: 540px) {
        grid-template-columns: minmax(0, 1fr);
    }
}

.m-picked-chip {
    display: flex;
    align-items: center;
    gap: @pvx-space-2;
    padding: @pvx-space-1 @pvx-space-2;
    border: 1px solid @pvx-border;
    border-radius: @pvx-radius-control;
    background: @pvx-surface-muted;

    .u-preview-cover {
        flex: none;
        width: 52px;
        height: 64px;
        overflow: hidden;
        border-radius: @pvx-radius-small;
        background: url("~@/assets/img/exterior/stage-bg.webp") center / cover;

        img {
            width: 100%;
            height: 100%;
            object-fit: cover;
            object-position: top center;
        }
    }

    .u-preview-name {
        color: @pvx-text-primary;
        font-size: 18px;
        font-weight: 700;
        line-height: 1.35;
        overflow-wrap: anywhere;
    }

    .u-preview-meta {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 8px;
        margin-top: 6px;
        color: @pvx-text-secondary;
        font-size: 12px;
        line-height: 1.5;
        overflow-wrap: anywhere;
    }

    .u-preview-domain {
        padding: 2px 8px;
        border-radius: @pvx-radius-pill;
        background: @pvx-primary-soft;
        color: @pvx-primary-hover;
    }
}

.m-entry-actions {
    display: flex;
    justify-content: flex-end;
    gap: @pvx-space-1;
    padding-top: @pvx-space-2;
    border-top: 1px solid @pvx-border-light;

    .el-button {
        min-width: 80px;
        min-height: 40px;
        margin: 0;
        border-radius: @pvx-radius-control;
        font-weight: 600;
    }
}

.m-pick-results {
    max-height: 210px;
    overflow-y: auto;
    border: 1px solid @pvx-border;
    border-radius: 12px;
    background: #fff;
}

.u-pick-row {
    display: flex;
    width: 100%;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border: none;
    border-bottom: 1px solid #f1f5f9;
    background: transparent;
    cursor: pointer;

    &:hover {
        background: #f8fafc;
    }

    &:last-child {
        border-bottom: none;
    }

    img {
        width: 36px;
        height: 44px;
        border-radius: 6px;
        object-fit: cover;
        object-position: top center;
    }
}

:global(.el-dialog.m-house-entry-dialog) {
    --el-dialog-border-radius: @pvx-radius-panel;
    --el-dialog-padding-primary: clamp(16px, 4vw, 24px);
}

:global(.el-dialog.m-house-entry-dialog) {
    display: flex;
    flex-direction: column;
    max-height: 90vh;
    max-height: 90dvh;
    box-sizing: border-box;
}

:global(.m-house-entry-dialog > .el-dialog__header) {
    padding-bottom: @pvx-space-2;
}

:global(.m-house-entry-dialog > .el-dialog__body) {
    min-height: 0;
    overflow-y: auto;
}

:global(.m-house-entry-dialog > .el-dialog__footer) {
    padding-top: @pvx-space-2;
}

.m-entry-form .m-cost-preview {
    padding-block: @pvx-space-1;
}

.m-cost-preview {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: @pvx-space-2;
    padding: 12px 16px;
    border: 1px solid @pvx-border;
    border-radius: 14px;
    background: @pvx-surface-muted;
    font-size: 13px;
    color: @pvx-text-secondary;
    text-align: right;

    strong {
        color: @pvx-primary-hover;
        font-size: 18px;
        font-variant-numeric: tabular-nums;
    }
}

</style>

<style lang="less">
.m-house-entry-dialog.m-house-app-sheet {
    @unit: var(--ext-unit);

    .m-entry-form {
        --el-border-radius-base: 10px;
        gap: calc(@unit * .6);
    }
    .m-entry-fields { gap: 8px; }
    @media (min-width: 375px) {
        .m-entry-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    .el-form-item__label, .m-cost-preview {
        font-size: var(--house-body-size);
        color: var(--ext-ink);
    }
    .el-radio-group {
        max-width: 100%;
        background: var(--ext-muted);
    }
    .el-radio-button .el-radio-button__inner {
        padding: 7px 9px;
        color: var(--ext-secondary);
        font-size: var(--house-body-size);
        line-height: 1.3;
        white-space: normal;
    }
    .el-radio-button.is-active .el-radio-button__inner {
        background: var(--ext-selected);
        color: var(--ext-selected-ink);
    }
    .m-picked-chip, .m-pick-results, .m-cost-preview {
        border-color: var(--ext-line);
        border-radius: 14px;
        background: var(--ext-surface);
    }
    .m-picked-chip .u-preview-name, .u-pick-row .text-slate-800 {
        color: var(--ext-ink);
        font-size: calc(@unit * .94);
    }
    .m-picked-chip .u-preview-meta, .u-pick-row .text-slate-400, .m-pick-results > .text-slate-400 {
        color: var(--ext-secondary);
        font-size: var(--house-caption-size);
    }
    .m-picked-chip .u-preview-domain { color: var(--ext-accent); background: var(--ext-tint); }
    .m-cost-preview strong { color: var(--ext-accent); font-size: clamp(14px, calc(@unit * .94), 17px); }
    .u-pick-row { border-color: var(--ext-line); }
    .u-pick-row:hover, .u-pick-row:focus-visible { background: var(--ext-muted); }
    .m-entry-actions {
        width: 100%;
        padding: 0;
        border: 0;
    }
    .m-entry-actions .el-button { min-width: 0; }
}
</style>
