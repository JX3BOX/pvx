<template>
    <component
        :is="appThemeClass ? 'ExteriorAppBottomSheet' : drawer ? 'el-drawer' : 'el-dialog'"
        v-bind="panelProps"
        :model-value="true"
        :title="row ? '编辑出售信息' : '发布出售信息'"
        append-to-body
        :before-close="beforeClose"
        @opened="prefillExterior"
    >
        <form
            :id="appThemeClass ? 'market-app-sale-form' : undefined"
            class="sale-form"
            :class="{ 'is-app': appThemeClass }"
            @submit.prevent="submit"
        >
            <label class="wide"
                ><span class="required-label">交易外观</span>
                <MarketExteriorSelect
                    size="large"
                    :popper-class="appUiClass"
                    :model-value="selectedItem"
                    :disabled="drawer && !!exteriorKey"
                    placeholder="搜索外观名称、别名或俗称"
                    aria-required="true"
                    aria-label="交易外观"
                    @update:model-value="selectItem"
                />
            </label>
            <label class="wide"
                >所在服务器
                <el-select
                    v-model="form.server"
                    size="large"
                    :popper-class="appUiClass"
                    clearable
                    filterable
                    placeholder="不限区服"
                    aria-label="所在服务器"
                >
                    <el-option v-for="server in servers" :key="server" :value="server" :label="server" />
                </el-select>
            </label>
            <label
                ><span class="required-label">出售单价（元）</span><el-input
                    size="large"
                    v-model="form.price"
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    placeholder="0.00"
            /></label>
            <label>数量<el-input size="large" v-model="form.quantity" type="number" min="1" step="1" placeholder="默认 1" /></label>
            <p class="wide contact-heading"><span class="required-label">联系方式</span> <small>QQ、微信至少填写一项，将随出售信息公开。</small></p>
            <label>QQ 号<el-input size="large" v-model.trim="form.qq" maxlength="30" placeholder="填写 QQ 号" /></label>
            <label>微信号<el-input size="large" v-model.trim="form.wechat" maxlength="80" placeholder="填写微信号" /></label>
            <label class="wide"
                >交易备注<el-input
                    size="large"
                    v-model.trim="form.note"
                    type="textarea"
                    :maxlength="noteLimit"
                    show-word-limit
                    :rows="3"
                    placeholder="可填写可联系时段、交付方式等信息"
            /></label>
            <div v-if="!appThemeClass" class="form-actions wide">
                <el-button size="large" :disabled="saving" @click="$emit('close')">取消</el-button>
                <el-button size="large" type="primary" native-type="submit" :loading="saving" :disabled="!valid || saving">{{
                    row ? "保存修改" : "发布出售"
                }}</el-button>
            </div>
        </form>
        <template v-if="appThemeClass" #footer>
            <el-button size="large" :disabled="saving" @click="$emit('close')">取消</el-button>
            <el-button
                size="large"
                type="primary"
                native-type="submit"
                form="market-app-sale-form"
                :loading="saving"
                :disabled="!valid || saving"
            >
                {{ row ? "保存修改" : "发布出售" }}
            </el-button>
        </template>
    </component>
</template>

<script>
import { ElDialog, ElDrawer, ElMessage } from "element-plus";
import servers from "@jx3box/jx3box-data/data/server/server_std.json";
import { getTradableItem, saveSale } from "@/service/exterior-market";
import ExteriorAppBottomSheet from "@/components/exterior/ExteriorAppBottomSheet.vue";
import MarketExteriorSelect from "./MarketExteriorSelect.vue";

export default {
    name: "MarketSaleForm",
    components: { ElDialog, ElDrawer, ExteriorAppBottomSheet, MarketExteriorSelect },
    props: {
        appThemeClass: { type: String, default: "" },
        drawer: Boolean,
        row: Object,
        exteriorKey: String,
        initialItem: Object,
        checkPublishAccess: { type: Function, required: true },
    },
    emits: ["close", "saved"],
    data() {
        const item = this.row;
        return {
            servers,
            selectedItem: item,
            noteLimit: 200,
            form: {
                exteriorKey: item?.exteriorKey || "",
                name: item?.name || "",
                category: item?.category || "",
                image: item?.image || "",
                server: this.row?.server || "",
                price: this.row?.price || "",
                quantity: this.row?.quantity || 1,
                qq: this.row?.qq || "",
                wechat: this.row?.wechat || "",
                note: this.row?.note || "",
            },
            saving: false,
            prefillRequest: null,
        };
    },
    computed: {
        appUiClass() {
            return this.appThemeClass ? "m-market-app-ui " + this.appThemeClass : "";
        },
        panelProps() {
            if (this.appThemeClass) {
                return {
                    class: this.appUiClass,
                    "onUpdate:modelValue": (visible) => {
                        if (!visible) this.beforeClose();
                    },
                };
            }
            return this.drawer
                ? { size: "min(520px, 100vw)", direction: "rtl", headerClass: "m-exterior-drawer-header" }
                : { width: "min(520px, 94vw)" };
        },
        price() {
            return Number(this.form.price);
        },
        quantity() {
            return this.form.quantity === "" ? 1 : Number(this.form.quantity);
        },
        valid() {
            return Boolean(this.form.exteriorKey && (this.form.qq.trim() || this.form.wechat.trim())) &&
                this.form.note.length <= this.noteLimit &&
                this.price > 0 && Number.isFinite(this.price) && Number(this.price.toFixed(2)) === this.price &&
                Number.isSafeInteger(this.quantity) && this.quantity > 0;
        },
    },
    beforeUnmount() {
        this.prefillRequest?.abort();
    },
    methods: {
        async prefillExterior() {
            if (this.row || !this.exteriorKey || this.selectedItem) return;
            if (this.initialItem?.tradable === true) {
                this.selectItem(this.initialItem);
                return;
            }
            const request = (this.prefillRequest = new AbortController());
            try {
                const item = await getTradableItem(this.exteriorKey, request.signal);
                if (item && !request.signal.aborted && !this.selectedItem) this.selectItem(item);
            } catch {
                if (!request.signal.aborted && !this.selectedItem) {
                    ElMessage.warning("未能预填外观，请在表单中选择");
                }
            } finally {
                this.prefillRequest = null;
            }
        },
        beforeClose(done) {
            if (!this.saving) {
                this.$emit("close");
                done?.();
            }
        },
        selectItem(item) {
            this.selectedItem = item;
            const { exteriorKey, name, image, category } = item;
            Object.assign(this.form, { exteriorKey, name, image, category });
        },
        async submit() {
            if (this.saving || !this.valid) return;
            this.saving = true;
            try {
                if (!(await this.checkPublishAccess())) return;
                await saveSale({ ...this.form, price: this.price, quantity: this.quantity }, this.row?.id);
                ElMessage.success(this.row ? "出售信息已更新" : "出售信息已发布");
                this.$emit("saved");
            } catch (error) {
                ElMessage.error(error.response?.data?.msg || error.message || "保存失败，请稍后重试");
            } finally {
                this.saving = false;
            }
        },
    },
};
</script>

<style scoped lang="less">
@import (reference) "~@/assets/css/design-system/_tokens.less";

.sale-form {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18px 12px;
    --el-border-radius-base: @pvx-space-2;

    &:not(.is-app) {
        --el-fill-color-blank: @pvx-surface-muted;
        --el-border-color: @pvx-border;
        --el-border-color-hover: @pvx-border-focus;
        --el-color-primary: @pvx-primary;
    }

    :deep(.el-input__wrapper),
    :deep(.el-select__wrapper),
    :deep(.el-textarea__inner) {
        border-radius: @pvx-space-2;
        font-size: 14px;
    }
    :deep(.el-textarea__inner) {
        padding: 10px 14px 22px;
    }
    :deep(.el-input__count) {
        background: transparent;
    }
    :deep(.el-button) {
        border-radius: @pvx-space-2;
    }
}
.sale-form label {
    display: grid;
    min-width: 0;
    gap: 8px;
    font-size: 14px;
    font-weight: 400;
    color: #334155;
}
.wide {
    grid-column: 1/-1;
}
.required-label::before {
    content: "*";
    color: var(--el-color-danger);
    margin-right: 4px;
}
.contact-heading {
    margin: 0;
    font-size: 14px;
    font-weight: 500;
    color: #334155;
}
.contact-heading small {
    display: block;
    font-weight: 400;
    color: #64748b;
    margin-top: 3px;
}
.form-actions {
    display: flex;
    justify-content: flex-end;
    padding-top: 8px;
}

.sale-form.is-app {
    gap: 14px 10px;
    label {
        grid-template-columns: minmax(0, 1fr);
        gap: 6px;
    }
    label, .contact-heading {
        color: var(--ext-ink);
        font-size: clamp(13px, calc(var(--ext-unit) * .84), 15px);
        font-weight: 600;
        line-height: 1.4;
    }
    .contact-heading small {
        color: var(--ext-secondary);
        font-size: 12px;
    }
    :deep(.el-input__wrapper), :deep(.el-select__wrapper) {
        min-height: 44px;
        padding-inline: 10px;
    }
    :deep(.el-input__inner), :deep(.el-select__input), :deep(.el-textarea__inner) {
        font-size: 16px;
    }
}
</style>
