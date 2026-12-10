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
            :disabled="item.tradable !== true"
        >
            <span class="market-exterior-option">
                <span class="option-name">{{ item.name }}</span>
                <small v-if="item.aliases?.length" class="option-aliases">{{ item.aliases.join(" / ") }}</small>
                <small v-if="item.tradable !== true || item.category" class="option-category">
                    {{ item.tradable === false ? "不可交易" : item.tradable === true ? item.category : "交易状态未确认" }}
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
        selectItem(key) {
            if (!key) {
                this.$emit("update:modelValue", null);
                return;
            }
            const item = this.options.find((option) => option.exteriorKey === key);
            if (item?.tradable === true) this.$emit("update:modelValue", item);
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
