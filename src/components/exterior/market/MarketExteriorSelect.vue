<template>
    <el-select
        :model-value="modelValue?.exteriorKey || ''"
        :placeholder="placeholder"
        filterable
        remote
        :remote-method="search"
        :loading="loading"
        :no-data-text="emptyText"
        @change="selectItem"
    >
        <template #label="{ label }">{{ modelValue?.name || label }}</template>
        <template v-if="showRanking" #empty>{{ loading ? "加载中…" : emptyText }}</template>
        <el-option
            v-for="item in options"
            :key="item.exteriorKey"
            :value="item.exteriorKey"
            :label="item.name"
            :disabled="!isSelectable(item)"
        >
            <span class="market-exterior-option">
                <span class="option-name">{{ item.name }}</span>
                <small v-if="item.aliases?.length" class="option-aliases">{{ item.aliases.join(" / ") }}</small>
                <small v-if="!isSelectable(item) || item.category" class="option-category">
                    {{ optionStatusText(item) }}
                </small>
            </span>
        </el-option>
    </el-select>
</template>

<script>
import { getMarketExteriorRanking, searchSaleExteriors } from "@/service/exterior-market";

export default {
    name: "MarketExteriorSelect",
    props: {
        modelValue: Object,
        placeholder: { type: String, default: "选择外观" },
        showRanking: Boolean,
        allowWbl: Boolean,
    },
    emits: ["update:modelValue"],
    data() {
        return {
            keyword: "",
            matches: [],
            ranking: null,
            rankingRequest: null,
            request: 0,
            loading: false,
            error: "",
        };
    },
    computed: {
        options() {
            if (this.keyword) return this.matches;
            if (this.showRanking) return this.ranking || [];
            return this.modelValue ? [this.modelValue] : [];
        },
        emptyText() {
            if (this.error) return this.error;
            if (this.keyword) return "未找到匹配的外观";
            return this.showRanking ? "暂无收藏榜外观" : "输入名称、别名或俗称搜索";
        },
    },
    beforeUnmount() {
        this.request++;
    },
    methods: {
        async loadRanking() {
            if (!this.rankingRequest) {
                this.rankingRequest = getMarketExteriorRanking()
                    .then(options => { this.ranking = options; })
                    .finally(() => { this.rankingRequest = null; });
            }
            await this.rankingRequest;
        },
        async search(input) {
            const request = ++this.request;
            const keyword = input.trim();
            this.keyword = keyword;
            this.error = "";
            this.matches = [];
            this.loading = Boolean(keyword || (this.showRanking && !this.ranking));
            if (!this.loading) return;
            try {
                if (keyword) {
                    const matches = await searchSaleExteriors(keyword);
                    if (request === this.request) this.matches = matches;
                } else {
                    await this.loadRanking();
                }
            } catch (error) {
                if (request === this.request) {
                    const fallback = keyword ? "外观搜索失败，请重试" : "收藏榜加载失败，请重试";
                    this.error = error.response?.data?.msg || error.message || fallback;
                }
            } finally {
                if (request === this.request) this.loading = false;
            }
        },
        isSelectable(item) {
            if (!item) return false;
            return item.tradable === true || (this.allowWbl && item.wblTradable === true);
        },
        optionStatusText(item) {
            if (this.isSelectable(item)) {
                return item.tradable !== true && item.wblTradable === true ? "仅可上楼" : item.category;
            }
            if (item.tradable === false && (!this.allowWbl || item.wblTradable === false)) return "不可交易";
            return "交易状态未确认";
        },
        selectItem(key) {
            if (!key) {
                this.$emit("update:modelValue", null);
                return;
            }
            const item = this.options.find((option) => option.exteriorKey === key);
            if (this.isSelectable(item)) this.$emit("update:modelValue", item);
        },
    },
};
</script>

<style scoped>
.market-exterior-option {
    display: flex;
    align-items: center;
    gap: 8px;
}
.option-name,
.option-aliases {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
}
.option-aliases {
    color: var(--el-text-color-secondary);
}
.is-disabled .market-exterior-option .option-aliases {
    color: inherit;
}
.option-category {
    flex: none;
    margin-inline-start: auto;
}
</style>
