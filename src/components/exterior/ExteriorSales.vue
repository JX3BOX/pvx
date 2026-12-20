<template>
    <PvxSurface v-loading="loading" tag="section" padding="medium" class="m-ext-sales">
        <PvxSectionHeader title="黑市" :title-to="{ name: 'exterior-market' }">
            <template #title-suffix><span v-if="total" class="sale-count">（{{ total }}）</span></template>
            <template #icon><ShoppingBag /></template>
            <template #action>
                <el-button v-if="localPreview && item.tradable_item" round size="small" @click="showUnverifiedRequirements">
                    限制预览
                </el-button>
                <el-button
                    v-if="item.tradable_item || item.wbl_tradable"
                    plain
                    round
                    size="small"
                    @click="showCompare = true"
                >
                    <el-icon class="el-icon--left"><TrendCharts /></el-icon>比价
                </el-button>
                <el-button v-if="item.tradable_item" type="primary" round size="small" :loading="checking" @click="openPublish">
                    <el-icon class="el-icon--left"><Plus /></el-icon>发布
                </el-button>
            </template>
        </PvxSectionHeader>
        <PvxEmptyState v-if="failed" title="在售列表加载失败">
            <template #action>
                <el-button @click="load(page)">{{ $t("exterior.retry") }}</el-button>
            </template>
        </PvxEmptyState>
        <PvxEmptyState v-else-if="!loading && !rows.length" title="该外观暂无在售" />
        <div v-else class="sales-grid">
            <article v-for="row in rows" :key="row.id" class="sale">
                <div class="seller">
                    <el-avatar :src="row.avatar ? showAvatar(row.avatar) : ''">
                        {{ String(row.author || "卖家").slice(0, 1) }}
                    </el-avatar>
                    <div class="identity">
                        <b>{{ row.author || "卖家" }}</b>
                        <time v-if="row.updated">{{ formatTime(row.updated) }}</time>
                    </div>
                    <strong>{{ formatPrice(row.price) }}</strong>
                </div>
                <p v-if="row.note" :title="row.note">{{ row.note }}</p>
                <div class="terms">
                    <span v-if="row.server && row.server !== '不限区服'" class="server">{{ row.server }}</span>
                    <span v-else>不限区服</span>
                    <span v-if="row.quantity">数量 <span class="quantity">{{ row.quantity }}</span></span>
                    <div class="actions">
                        <a :href="reportUrl(row)" target="_blank" rel="noopener noreferrer" title="在反馈中心举报此卖单">
                            <el-icon><Warning /></el-icon>举报
                        </a>
                        <el-button v-if="row.qq || row.wechat" type="primary" plain round size="small" @click="contact = row">
                            <el-icon class="el-icon--left"><ChatDotRound /></el-icon>联系方式
                        </el-button>
                    </div>
                </div>
            </article>
        </div>
        <MarketSaleForm
            v-if="showForm"
            drawer
            :exterior-key="item.key"
            :initial-item="saleItem"
            :check-publish-access="checkPublishAccess"
            @close="showForm = false"
            @saved="afterSave"
        />
        <MarketContact v-if="contact" :key="contact.id" :contact="contact" @close="contact = null" />
        <MarketCompare
            v-if="showCompare"
            :initial-item="saleItem"
            @close="showCompare = false"
        />
        <el-pagination
            v-if="total > limit"
            :current-page="page"
            :page-size="limit"
            :total="total"
            :disabled="loading"
            :pager-count="5"
            layout="prev, pager, next"
            small
            @current-change="load"
        />
    </PvxSurface>
</template>

<script>
import { defineAsyncComponent } from "vue";
import { ElMessage } from "element-plus";
import publishAccess from "./market/publish-access";
import MarketSaleForm from "./market/MarketSaleForm.vue";
import dayjs from "dayjs";
import { showAvatar } from "@jx3box/jx3box-common/js/utils";
import { ChatDotRound, Plus, TrendCharts, Warning, ShoppingBag } from "@element-plus/icons-vue";
import PvxEmptyState from "@/components/design/PvxEmptyState.vue";
import PvxSectionHeader from "@/components/design/PvxSectionHeader.vue";
import PvxSurface from "@/components/design/PvxSurface.vue";
import MarketContact from "./market/MarketContact.vue";
import { exteriorOption, reportUrl, searchMarket } from "@/service/exterior-market";

const MarketCompare = defineAsyncComponent(() => import("./market/MarketCompare.vue"));

export default {
    name: "ExteriorSales",
    mixins: [publishAccess],
    components: {
        MarketSaleForm,
        MarketContact,
        MarketCompare,
        ChatDotRound,
        Plus,
        TrendCharts,
        Warning,
        ShoppingBag,
        PvxEmptyState,
        PvxSectionHeader,
        PvxSurface,
    },
    props: { item: { type: Object, required: true } },
    data() {
        return {
            checking: false,
            showForm: false,
            showCompare: false,
            contact: null,
            rows: [],
            total: 0,
            page: 1,
            limit: 6,
            loading: false,
            failed: false,
        };
    },
    computed: {
        localPreview() {
            return process.env.NODE_ENV === "development" && ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
        },
        saleItem() {
            return exteriorOption(this.item);
        },
    },
    mounted() {
        this.load(1);
    },
    methods: {
        showAvatar,
        reportUrl,
        async openPublish() {
            if (this.checking) return;
            this.checking = true;
            try {
                this.showForm = await this.checkPublishAccess();
            } catch (error) {
                ElMessage.error(error.message || "无法打开发布表单，请重试");
            } finally {
                this.checking = false;
            }
        },
        afterSave() {
            this.showForm = false;
            this.load(1);
        },
        formatTime(value) {
            const date = dayjs(value);
            return date.isValid() ? date.format("YYYY-MM-DD HH:mm") : "";
        },
        formatPrice(price) {
            if (price == null || price === "") return "面议";
            return "¥" + Number(price).toLocaleString("zh-CN", { maximumFractionDigits: 2 });
        },
        async load(page) {
            this.loading = true;
            this.failed = false;
            this.page = page;
            try {
                const result = await searchMarket({ exteriorKey: this.item.key, page, limit: this.limit });
                this.rows = result.list;
                this.total = result.total;
            } catch {
                this.rows = [];
                this.failed = true;
            } finally {
                this.loading = false;
            }
        },
    },
};
</script>

<style scoped lang="less">
@import (reference) "~@/assets/css/design-system/_tokens.less";

.m-ext-sales {
    container-type: inline-size;
}
.sale-count {
    color: @pvx-primary;
}
.sales-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
    @container (max-width: 920px) {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    @container (max-width: 600px) {
        grid-template-columns: minmax(0, 1fr);
    }
}
.sale {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 16px;
    border: 1px solid @pvx-border;
    border-radius: 16px;
    background: @pvx-surface;
    color: @pvx-text-secondary;
    font-size: 12px;
    transition: border-color .2s, box-shadow .2s;
    &:hover, &:focus-within {
        border-color: @pvx-border-focus;
        box-shadow: 0 4px 14px fade(@pvx-primary, 10%);
    }
    .seller, .terms, .actions, .actions a {
        display: flex;
        align-items: center;
        gap: 10px;
    }
    .el-avatar {
        --el-avatar-size: 38px;
        flex-shrink: 0;
        background: @pvx-primary-soft;
        color: @pvx-primary;
    }
    .identity {
        flex: 1;
        min-width: 0;
    }
    b, time {
        display: block;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
    }
    b {
        color: @pvx-text-primary;
        font-size: 14px;
        margin-bottom: 3px;
    }
    strong {
        color: @pvx-primary;
        font-size: 20px;
    }
    p {
        margin: 0;
        display: -webkit-box;
        max-height: 3.3em;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
        overflow-wrap: anywhere;
        font-size: 13px;
        line-height: 1.65;
    }
    .quantity {
        font-weight: 700;
        color: @pvx-text-primary;
    }
    .server {
        color: #ffaa47;
    }
    .terms {
        margin-top: auto;
        border-top: 1px solid @pvx-border-light;
        padding-top: 12px;
        flex-wrap: wrap;
    }
    .actions {
        margin-left: auto;
        a {
            gap: 4px;
            color: @pvx-text-secondary;
            &:hover {
                color: @pvx-danger;
            }
        }
    }
}
.el-pagination {
    justify-content: center;
}
</style>
