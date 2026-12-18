const assert = require("assert");
const fs = require("fs");
const path = require("path");
const babel = require("@babel/core");
const less = require("less");
const postcss = require("postcss");
const { baseParse, NodeTypes } = require("@vue/compiler-dom");
const { compileStyleAsync, parse: parseSfc } = require("@vue/compiler-sfc");

function loadModule(file, aliases = {}, injectedModules = {}) {
    const result = babel.transformFileSync(file, {
        babelrc: false,
        configFile: false,
        plugins: [
            function resolveAliases() {
                return {
                    visitor: {
                        ImportDeclaration(importPath) {
                            const replacement = aliases[importPath.node.source.value];
                            if (replacement) importPath.node.source.value = replacement;
                        },
                    },
                };
            },
        ],
        presets: [[require.resolve("@babel/preset-env"), { targets: { node: "current" } }]],
    });
    const loadedModule = { exports: {} };
    const localRequire = (request) => injectedModules[request] || require(request);
    const evaluate = new Function("module", "exports", "require", result.code);
    evaluate(loadedModule, loadedModule.exports, localRequire);
    return loadedModule.exports;
}

function loadVueOptionsComponent(file, aliases = {}, injectedModules = {}) {
    const source = fs.readFileSync(file, "utf8");
    const script = source.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    assert.ok(script, `${file} 缺少普通 script 区块`);
    const result = babel.transformSync(script, {
        babelrc: false,
        configFile: false,
        plugins: [
            function resolveAliases() {
                return {
                    visitor: {
                        ImportDeclaration(importPath) {
                            const replacement = aliases[importPath.node.source.value];
                            if (replacement) importPath.node.source.value = replacement;
                        },
                    },
                };
            },
        ],
        presets: [[require.resolve("@babel/preset-env"), { targets: { node: "current" } }]],
    });
    const loadedModule = { exports: {} };
    const localRequire = (request) => injectedModules[request] || require(request);
    new Function("module", "exports", "require", result.code)(loadedModule, loadedModule.exports, localRequire);
    return loadedModule.exports.default;
}

const statisticsModule = loadModule(path.resolve(__dirname, "../src/utils/achievementStatistics.js"));
const workbenchModule = loadModule(path.resolve(__dirname, "../src/utils/achievementWorkbench.js"));
const schoolEligibilityModule = loadModule(
    path.resolve(__dirname, "../src/utils/achievementSchoolEligibility.js"),
    { "@/utils/achievementStatistics": "achievement-statistics-test-module" },
    { "achievement-statistics-test-module": statisticsModule }
);
const progress = loadModule(
    path.resolve(__dirname, "../src/utils/achievementProgress.js"),
    {
        "@/utils/achievementStatistics": "achievement-statistics-test-module",
        "@/utils/achievementWorkbench": "achievement-workbench-test-module",
        "@/utils/achievementSchoolEligibility": "achievement-school-eligibility-test-module",
    },
    {
        "achievement-statistics-test-module": statisticsModule,
        "achievement-workbench-test-module": workbenchModule,
        "achievement-school-eligibility-test-module": schoolEligibilityModule,
    }
);
const stickyColumns = loadModule(path.resolve(__dirname, "../src/directives/shorter-column-sticky.js"));
assert.strictEqual(stickyColumns.getShorterColumnIndex([300, 1200]), 0);
assert.strictEqual(stickyColumns.getShorterColumnIndex([1500, 900]), 1);
assert.strictEqual(stickyColumns.getShorterColumnIndex([900, 900]), -1);
assert.strictEqual(stickyColumns.getShorterColumnIndex([0, 900]), -1);
const achievementServiceTestModule = {
    fetchAchievementWorkbenchCatalog: async () => ({ menus: [], metadata: {} }),
    fetchAchievementWorkbenchHiddenIndex: async () => [{ id: "8" }],
    fetchAchievementWorkbenchMaps: async () => [],
    fetchAchievementWorkbenchDifficultyDimensions: async () => [],
};
const progressPage = loadVueOptionsComponent(
    path.resolve(__dirname, "../src/components/wiki/progress/AchievementProgressPage.vue"),
    {
        "@/directives/shorter-column-sticky": "sticky-columns-test-module",
        "@/mixins/achievement-category-maps": "achievement-component-test-module",
        "@jx3box/jx3box-common/js/user": "achievement-user-test-module",
        "@element-plus/icons-vue": "achievement-icons-test-module",
        "@/components/wiki/compare/AchievementCompareCategoryTree.vue": "achievement-component-test-module",
        "@/components/wiki/progress/AchievementHiddenList.vue": "achievement-component-test-module",
        "@/components/wiki/progress/AchievementCategoryBoard.vue": "achievement-component-test-module",
        "@/components/wiki/progress/AchievementProgressFilters.vue": "achievement-component-test-module",
        "@/components/wiki/progress/AchievementProgressList.vue": "achievement-component-test-module",
        "@/components/wiki/progress/AchievementProgressSummary.vue": "achievement-component-test-module",
        "@/components/design/PvxActionButton.vue": "achievement-component-test-module",
        "@/components/design/PvxEmptyState.vue": "achievement-component-test-module",
        "@/components/design/PvxSurface.vue": "achievement-component-test-module",
        "@/service/achievementWorkbench": "achievement-service-test-module",
        "@/utils/achievementWorkbench": "achievement-workbench-test-module",
        "@/utils/achievementProgress": "achievement-progress-test-module",
        "@/utils/achievementSchoolEligibility": "achievement-school-eligibility-test-module",
        "@/utils/config": "achievement-config-test-module",
    },
    {
        "sticky-columns-test-module": stickyColumns,
        "achievement-user-test-module": { isLogin: () => true },
        "achievement-icons-test-module": {},
        "achievement-component-test-module": {},
        "achievement-service-test-module": achievementServiceTestModule,
        "achievement-workbench-test-module": workbenchModule,
        "achievement-progress-test-module": progress,
        "achievement-school-eligibility-test-module": schoolEligibilityModule,
        "achievement-config-test-module": { __Links: { account: { login: "" } } },
    }
);
const progressFilters = loadVueOptionsComponent(
    path.resolve(__dirname, "../src/components/wiki/progress/AchievementProgressFilters.vue"),
    { "@element-plus/icons-vue": "achievement-icons-test-module" },
    { "achievement-icons-test-module": {} }
);
const progressList = loadVueOptionsComponent(
    path.resolve(__dirname, "../src/components/wiki/progress/AchievementProgressList.vue"),
    {
        "@element-plus/icons-vue": "achievement-icons-test-module",
        "@jx3box/jx3box-editor/src/Item": "achievement-component-test-module",
        "@jx3box/jx3box-common/js/utils": "achievement-link-test-module",
        "@/components/wiki/AchievementDifficultyStars.vue": "achievement-component-test-module",
        "@/mixins/responsive-pagination": "achievement-mixin-test-module",
        "@/service/achievementWorkbench": "achievement-service-test-module",
        "@/utils/achievementWorkbench": "achievement-workbench-test-module",
    },
    {
        "achievement-icons-test-module": {},
        "achievement-component-test-module": {},
        "achievement-link-test-module": {
            getLink: (type, id) => `/${type}/${id}`,
            iconLink: (id) => `/icon/${id}`,
        },
        "achievement-mixin-test-module": {},
        "achievement-service-test-module": achievementServiceTestModule,
        "achievement-workbench-test-module": workbenchModule,
    }
);
assert.strictEqual(progressList.props.clickableCards?.default, false,
    "通用成就列表默认不得启用整行跳转");
assert.strictEqual(typeof progressList.methods.activateAchievementCard, "function",
    "成就卡片必须提供受开关控制的整行跳转行为");
const cardOpenCalls = [];
const originalWindow = global.window;
global.window = { open: (...args) => cardOpenCalls.push(args) };
const clickableCardContext = { clickableCards: true, getLink: (type, id) => `/${type}/${id}` };
progressList.methods.activateAchievementCard.call(clickableCardContext, { id: "7456" }, {
    type: "click",
    target: { closest: () => null },
    currentTarget: {},
});
assert.deepStrictEqual(cardOpenCalls, [["/achievement/7456", "_blank", "noopener,noreferrer"]],
    "点击隐藏成就整行应在新标签打开百科详情");
progressList.methods.activateAchievementCard.call(clickableCardContext, { id: "7456" }, {
    type: "click",
    target: { closest: () => ({ tagName: "A" }) },
    currentTarget: {},
});
assert.strictEqual(cardOpenCalls.length, 1, "点击卡片内原有链接不得重复打开详情");
progressList.methods.activateAchievementCard.call({ ...clickableCardContext, clickableCards: false }, { id: "7456" }, {
    type: "click",
    target: { closest: () => null },
    currentTarget: {},
});
assert.strictEqual(cardOpenCalls.length, 1, "普通成就列表不得启用整行跳转");
global.window = originalWindow;
const progressFiltersSource = fs.readFileSync(
    path.resolve(__dirname, "../src/components/wiki/progress/AchievementProgressFilters.vue"),
    "utf8"
);
const progressFiltersAst = baseParse(parseSfc(progressFiltersSource).descriptor.template?.content);
const findElements = (node, predicate, result = []) => {
    if (node.type === NodeTypes.ELEMENT && predicate(node)) result.push(node);
    for (const child of node.children || []) findElements(child, predicate, result);
    return result;
};
const hasDirective = (node, name, expression) => node.props.some((prop) =>
    prop.type === NodeTypes.DIRECTIVE && prop.name === name && prop.exp?.content === expression);
const completionSelect = findElements(progressFiltersAst, (node) =>
    node.tag === "el-select" && hasDirective(node, "bind", "completion"))[0];
const mapSelect = findElements(progressFiltersAst, (node) =>
    node.tag === "el-select" && hasDirective(node, "bind", "mapSelectValue"))[0];
const completableCheckbox = findElements(progressFiltersAst, (node) =>
    node.tag === "el-checkbox" && hasDirective(node, "if", "showCompletableOnly"))[0];
assert.ok(hasDirective(completionSelect, "if", "showCompletion"), "完成状态筛选必须支持在隐藏页关闭");
assert.ok(hasDirective(mapSelect, "if", "showMap"), "地图筛选必须支持在隐藏页关闭");
assert.ok(completableCheckbox.props.some((prop) => prop.type === NodeTypes.ATTRIBUTE && prop.name === "border"),
    "只看可完成必须使用有边框 checkbox");
assert.ok(completableCheckbox.props.some((prop) => prop.type === NodeTypes.ATTRIBUTE && prop.name === "size" &&
    prop.value?.content === "large"), "只看可完成必须使用大号 checkbox");
const progressListSource = fs.readFileSync(
    path.resolve(__dirname, "../src/components/wiki/progress/AchievementProgressList.vue"),
    "utf8"
);
const progressListSfc = parseSfc(progressListSource);
const progressListTemplate = progressListSfc.descriptor.template?.content;
const progressListAst = baseParse(progressListTemplate);
const findElementByClass = (node, className, parents = []) => {
    if (node.type === NodeTypes.ELEMENT) {
        const classAttribute = node.props.find((prop) => prop.type === NodeTypes.ATTRIBUTE && prop.name === "class");
        if (classAttribute?.value?.content.split(/\s+/).includes(className)) return { node, parents };
    }
    for (const child of node.children || []) {
        const result = findElementByClass(child, className, [...parents, node]);
        if (result) return result;
    }
    return null;
};
const progressCard = findElementByClass(progressListAst, "m-progress-achievement-card")?.node;
assert.ok(hasDirective(progressCard, "on", "activateAchievementCard(record, $event)"),
    "成就卡片模板必须接入整行点击行为");
const hiddenListSource = fs.readFileSync(
    path.resolve(__dirname, "../src/components/wiki/progress/AchievementHiddenList.vue"),
    "utf8"
);
const hiddenListSfc = parseSfc(hiddenListSource);
const hiddenListAst = baseParse(hiddenListSfc.descriptor.template?.content);
const hiddenProgressList = findElements(hiddenListAst, (node) => node.tag === "AchievementProgressList")[0];
assert.ok(hiddenProgressList.props.some((prop) => prop.type === NodeTypes.ATTRIBUTE && prop.name === "clickable-cards"),
    "只有隐藏成就列表显式开启整行跳转");
const compactTags = findElementByClass(progressListAst, "m-progress-achievement-card__compact-tags");
const rightActions = compactTags?.parents.find((node) => node.type === NodeTypes.ELEMENT &&
    node.props.some((prop) => prop.type === NodeTypes.ATTRIBUTE && prop.name === "class" &&
        prop.value?.content.split(/\s+/).includes("m-progress-achievement-card__actions")));
assert.ok(rightActions, "紧凑隐藏成就标签必须放在右侧状态容器");
const statusIndex = rightActions.children.findIndex((node) => node.type === NodeTypes.ELEMENT &&
    node.props.some((prop) => prop.type === NodeTypes.ATTRIBUTE && prop.name === "class" &&
        prop.value?.content.split(/\s+/).includes("u-progress-status")));
assert.ok(rightActions.children.indexOf(compactTags.node) < statusIndex, "标签必须显示在完成状态左侧");
const completableFilterEvents = [];
progressFilters.methods.changeCompletableOnly.call({
    $emit: (...args) => completableFilterEvents.push(args),
}, 1);
assert.deepStrictEqual(completableFilterEvents, [["update:completable-only", true]],
    "可完成 checkbox 始终向页面提交布尔值");

const hiddenMetadata = {
    1: { point: 10, general: 1, visible: false },
    2: { point: 0, general: 1, visible: false },
    3: { point: 25, general: 1, visible: true },
    4: { point: 50, general: 2, visible: false },
    5: { point: 10, general: 0, visible: false },
    6: { point: 10, general: 3, visible: false },
    8: { point: 20, general: 1, visible: false },
};
const hiddenScope = progressPage.computed.listMetadata.call({ hidden: true, metadata: hiddenMetadata });
assert.deepStrictEqual(Object.keys(hiddenScope), ["1", "8"], "隐藏页仅保留有资历点的普通隐藏成就，排除五甲、零资历、绝版及特殊档位");
assert.strictEqual(progressPage.computed.listMetadata.call({ hidden: false, metadata: hiddenMetadata }), hiddenMetadata);
assert.deepStrictEqual(progress.filterAchievementRecords({
    records: Object.keys(hiddenMetadata).map((id) => ({ id, completed: false })),
    metadata: hiddenScope, tier: "hidden",
}).map((record) => record.id), ["1", "8"], "搜索结果使用相同普通隐藏资历范围");
assert.deepStrictEqual(progress.filterAchievementIds({
    metadata: hiddenScope,
    completedIds: [],
    tier: "hidden",
    includedAchievementIds: ["8"],
}), ["8"], "勾选可完成隐藏成就后，仅保留标签命中的完整 ID 集合");
assert.deepStrictEqual(progress.filterAchievementRecords({
    records: Object.keys(hiddenMetadata).map((id) => ({ id, completed: false })),
    metadata: hiddenScope,
    tier: "hidden",
    includedAchievementIds: ["8"],
}).map((record) => record.id), ["8"], "隐藏搜索结果应用同一可完成标签集合");
assert.strictEqual(progressPage.data.call({ hidden: true }).filters.tier, "hidden");
assert.strictEqual(progressPage.data.call({ hidden: true }).filters.completableOnly, true,
    "隐藏页首次进入默认只看可完成");
assert.strictEqual(progressPage.data.call({ hidden: false }).filters.completableOnly, false,
    "普通成就页不启用隐藏成就标签筛选");
assert.strictEqual(progressPage.computed.includedAchievementIds.call({
    hidden: true,
    isVip: true,
    filters: { completableOnly: false },
    completableHiddenIds: ["8"],
}), null, "未勾选时不限制可完成标签集合");
assert.deepStrictEqual(progressPage.computed.includedAchievementIds.call({
    hidden: true,
    filters: { completableOnly: true },
    completableHiddenIds: ["8"],
}), ["8"], "勾选时使用可完成标签命中集合");

for (const isVip of [false, true]) {
    assert.deepStrictEqual(progressPage.computed.includedAchievementIds.call({
        hidden: true, isVip, filters: { completableOnly: false }, completableHiddenIds: ["8"],
    }), isVip ? null : ["8"], "仅会员可取消可完成范围限制");
}
const nonVipFilters = { completableOnly: true };
progressPage.methods.setListFilter.call({ isVip: false, filters: nonVipFilters }, "completableOnly", false);
assert.strictEqual(nonVipFilters.completableOnly, true, "非会员不能通过筛选事件取消限制");

const pagedSearch = Array.from({ length: 47 }, (_, index) => ({ id: String(index + 1) }));
assert.deepStrictEqual(progressPage.computed.visibleAchievementIds.call({ hidden: true, searchMode: true,
    filteredSearchRecords: pagedSearch, page: 2, pageSize: 20 }), pagedSearch.slice(20, 40).map((record) => record.id),
    "隐藏搜索只请求当前页的20个详情ID");
const hydratedRecords = [{ id: "21", iconId: "real-icon" }];
assert.strictEqual(progressPage.computed.visibleRecords.call({ hidden: true, searchMode: true,
    records: hydratedRecords, filteredSearchRecords: pagedSearch, enrichRecords: (records) => records }), hydratedRecords,
    "隐藏搜索渲染当前页详情，不把轻量索引当详情展示");
progressPage.methods.loadVisibleEnrichment.call({ hidden: true,
    loadDifficultyMetrics() { throw new Error("隐藏页不应请求难度"); },
    loadTags() { throw new Error("隐藏页不应请求标签"); },
}, ["21"]);

// 菜单没有隐藏 ID 时，仍按详情的 Sub / Detail 建立分类，并排除无法映射的目录。
const hiddenDetails = [
    { id: "1", name: "朋友", iconId: "21", shortDescription: "好友好感度", category: { id: "1", subId: "5" }, map: { id: "0", worldMapId: "6" } },
    { id: "8", name: "武学", shortDescription: "技能修习", category: { id: "2", subId: "16" }, map: { id: "11,12" } },
];
const hiddenMenus = [{ sub: 1, name: "杂闻", achievements: ["3"], children: [{ sub: 1, detail: 5, name: "朋友", achievements: [] }] },
    { sub: 2, name: "武学", achievements: [], children: [{ sub: 2, detail: 16, name: "天策", achievements: [] }] }];
const hiddenCategories = progress.buildAchievementHiddenCategoryProgress({ menus: hiddenMenus, records: hiddenDetails,
    metadata: hiddenScope, completedIds: ["1"], uncategorizedName: "其他" });
assert.deepStrictEqual(hiddenCategories.map((item) => [item.name, item.totalCount]), [["杂闻", 1], ["武学", 1]]);
assert.strictEqual(hiddenCategories[0].children[0].name, "朋友");
const otherCategories = progress.buildAchievementHiddenCategoryProgress({ menus: [], records: hiddenDetails,
    metadata: hiddenScope, completedIds: [], uncategorizedName: "其他" });
assert.strictEqual(otherCategories.length, 0, "不展示无法映射的分类");
assert.deepStrictEqual(progress.buildAchievementHiddenCategoryProgress({ menus: [...hiddenMenus].reverse(),
    records: hiddenDetails, metadata: hiddenScope, completedIds: [] }).map((item) => item.name), ["武学", "杂闻"], "分类按菜单默认顺序排列");
assert.deepStrictEqual(hiddenCategories[0].children[0].achievementIds, ["1"]);
const countedCategories = progress.buildAchievementHiddenCategoryProgress({ menus: hiddenMenus,
    records: [{ ...hiddenDetails[0], id: "0", iconId: "20" }, { ...hiddenDetails[0], id: "4", iconId: "24" }, ...hiddenDetails, { ...hiddenDetails[0], id: "7", iconId: "27" }],
    metadata: { ...hiddenMetadata, 0: { point: 0, general: 1, visible: false }, 7: { point: 25, general: 1, visible: false } },
    completedIds: ["7"] });
assert.strictEqual(countedCategories[0].totalCount, 2, "一级分类数量统计整个分类的有资历隐藏成就，不按完成状态或当前页统计");
assert.strictEqual(countedCategories[0].children[0].iconId, "21", "二级图标取默认顺序的第一个有效成就，跳过零资历和五甲且不被后续项覆盖");
assert.deepStrictEqual(progress.searchHiddenAchievementRecords(hiddenDetails, { keyword: "好感", mapId: "6" }).map((item) => item.id), ["1"]);
assert.deepStrictEqual(progress.searchHiddenAchievementRecords(hiddenDetails, { mapId: "12" }).map((item) => item.id), ["8"]);
assert.deepStrictEqual(progress.searchHiddenAchievementRecords(hiddenDetails, { keyword: "好感", mapId: "12" }), []);

const metadata = {
    1: { point: 20, general: 1, visible: true },
    2: { point: 0, general: 1, visible: false },
    3: { point: 40, general: 2, visible: true },
    4: { point: 50, general: 2, visible: false },
    5: { point: 60, general: 0, visible: false },
    6: { point: 10, general: 3, visible: true },
};
const menus = {
    journey: {
        sub: 10,
        name: "足迹",
        achievements: [],
        children: [
            { sub: 10, detail: 101, name: "行走江湖", achievements: [1] },
            { sub: 10, detail: 102, name: "江湖见闻", achievements: [2] },
        ],
    },
    dungeon: { sub: 20, name: "秘境", achievements: [3, [4]], children: [] },
    ranking: { sub: 30, name: "个人江湖排名", achievements: [6], children: [] },
    retired: { sub: 40, name: "绝版", achievements: [5], children: [] },
};

const overall = progress.buildAchievementOverallProgress(metadata, [1, 4, 5]);
assert.strictEqual(overall.totalCount, 6);
assert.strictEqual(overall.completedCount, 3);
assert.strictEqual(overall.totalPoints, 180);
assert.strictEqual(overall.completedPoints, 130);
assert.strictEqual(overall.pointProgress, 72.22);

const tiers = Object.fromEntries(
    progress.buildAchievementTierProgress(metadata, [1, 4, 5]).map((item) => [item.key, item])
);
assert.strictEqual(tiers.normal.totalCount, 1);
assert.strictEqual(tiers.normal.totalPoints, 20);
assert.strictEqual(tiers.normal.completedCount, 1);
assert.strictEqual(tiers.hidden.totalCount, 0);
assert.strictEqual(tiers.hidden.completedPoints, 0);
assert.strictEqual(tiers.hidden.remainingCount, null, "未获取标签时不推测可完成数量");

const hiddenSummaryMetadata = { ...hiddenMetadata, 9: { point: 30, general: 1, visible: false } };
const hiddenSummary = progress.buildAchievementTierProgress(hiddenSummaryMetadata, ["1", "9", "4"], [1, "8", "8", "4", "999"])
    .find((item) => item.key === "hidden");
assert.strictEqual(hiddenSummary.totalCount, 3, "总数仅包含隐藏列表中的普通有资历成就");
assert.strictEqual(hiddenSummary.totalPoints, 60);
assert.strictEqual(hiddenSummary.completedCount, 2, "已完成统计包含列表内未带可完成标签的成就");
assert.strictEqual(hiddenSummary.completedPoints, 40);
assert.strictEqual(hiddenSummary.remainingCount, 1, "尚可完成仅统计带标签且未完成的成就，去重并排除范围外 ID");
assert.strictEqual(hiddenSummary.remainingPoints, 20);
assert.strictEqual(hiddenSummary.pointProgress, 66.67);
const noCompletableHidden = progress.buildAchievementTierProgress(hiddenSummaryMetadata, [], [])
    .find((item) => item.key === "hidden");
assert.strictEqual(noCompletableHidden.totalCount, 3);
assert.strictEqual(noCompletableHidden.remainingCount, 0);
assert.strictEqual(noCompletableHidden.remainingPoints, 0);
const unavailableHidden = progress.buildAchievementTierProgress(hiddenSummaryMetadata, [], null)
    .find((item) => item.key === "hidden");
assert.strictEqual(unavailableHidden.totalPoints, 60);
assert.strictEqual(unavailableHidden.remainingPoints, null);
assert.strictEqual(tiers.wujia.totalPoints, 40);
assert.strictEqual(tiers.retired.completedCount, 1);

const tierScopeMetadata = {
    ...metadata,
    7: { point: 0, general: 1, visible: true },
    8: { point: 0, general: 3, visible: false },
};
assert.strictEqual(progress.getAchievementTier(tierScopeMetadata[6]), "special");
assert.strictEqual(progress.getAchievementTier(tierScopeMetadata[8]), "special");
assert.deepStrictEqual(
    progress.filterAchievementIds({ metadata: tierScopeMetadata, completedIds: [], tier: "normal" }),
    ["1", "7"],
    "常规成就只包括 general=1 的可见项，不能混入特殊成就，也不能排除零资历常规项"
);
const tierScopeRecords = workbenchModule.normalizeAchievementWorkbenchRecords(
    Object.keys(tierScopeMetadata).map((id) => ({ ID: id })),
    { metadata: tierScopeMetadata, completedIds: [] }
);
assert.deepStrictEqual(
    progress.filterAchievementRecords({ records: tierScopeRecords, tier: "normal" }).map((record) => record.id),
    ["1", "7"],
    "搜索和地图接口返回的特殊成就也不能归入常规结果"
);
assert.deepStrictEqual(
    progress.filterAchievementRecords({ records: tierScopeRecords, tier: "hidden" }).map((record) => record.id),
    ["2", "4"],
    "不可见特殊成就保持特殊档位，与目录统计一致"
);

assert.deepStrictEqual(
    progress.filterAchievementRecords({
        records: [...tierScopeRecords.map((record) => ({ ...record, tier: "normal" })), { id: "999", tier: "normal", points: 999 }],
        metadata: tierScopeMetadata,
        tier: "normal",
    }).map((record) => record.id),
    ["1", "7"],
    "搜索的统计范围由当前目录元数据确定，接口档位兜底或未知 ID 不能扩大常规范围"
);

const categories = progress.buildAchievementCategoryProgress({ menus, metadata, completedIds: [1, 4] });
assert.deepStrictEqual(
    categories.map((item) => [item.id, item.name, item.totalCount, item.completedCount]),
    [["10", "足迹", 2, 1]]
);
assert.deepStrictEqual(
    categories[0].children.map((item) => [item.id, item.parentId, item.name, item.totalCount]),
    [
        ["10:101", "10", "行走江湖", 1],
        ["10:102", "10", "江湖见闻", 1],
    ]
);

const schoolMenus = {
    martial: { sub: "martial", name: "武学", children: [
        { detail: "tc", name: "天策招式", achievements: [1] },
        { detail: "wh", name: "万花招式", achievements: [2, 2] },
        { detail: "shared", name: "无相楼招式", achievements: [3, 4] },
    ] },
    other: { sub: "other", name: "其他", achievements: [5] },
};
const schoolMetadata = Object.fromEntries([10, 20, 30, 40, 50].map((point, index) => [
    String(index + 1), { point, general: 1, visible: true },
]));
schoolMetadata[5].restriction = { school: "万花" };
const schoolCompletedIds = [1];
const tianCeEligibility = schoolEligibilityModule.buildAchievementSchoolEligibilityContext({
    menus: schoolMenus, roleSchool: "1",
});
const allCategoryEligibility = schoolEligibilityModule.buildAchievementSchoolEligibilityContext({
    menus: schoolMenus,
    roleSchool: "1",
    tagsById: {
        6: { tags: [{ ruleType: "mount", ruleValue: { operator: "include", values: [2] } }] },
        7: { tags: [{ ruleType: "mount", ruleValue: { operator: "exclude", values: [1] } }] },
        8: { tags: [{ type: "school", value: "万花" }] },
    },
});
assert.strictEqual(
    schoolEligibilityModule.isAchievementEligibleForSchool({ id: 6, context: allCategoryEligibility }),
    false,
    "任意分类中的 mount include 规则都应排除非本门派成就"
);
assert.strictEqual(
    schoolEligibilityModule.isAchievementEligibleForSchool({ id: 7, context: allCategoryEligibility }),
    false,
    "任意分类中的 mount exclude 规则都应排除当前门派成就"
);
assert.strictEqual(
    schoolEligibilityModule.isAchievementEligibleForSchool({ id: 8, context: allCategoryEligibility }),
    true,
    "普通门派展示标签不能被当作资格规则"
);
const taggedCategoryProgress = progress.buildAchievementCategoryProgress({
    menus: { martial: { sub: "martial", name: "武学", children: [
        { detail: "other", name: "其它", achievements: [6] },
    ] } },
    metadata: { 6: { point: 35, general: 1, visible: true } },
    completedIds: [],
    schoolEligibility: allCategoryEligibility,
    allMenus: true,
});
assert.strictEqual(taggedCategoryProgress[0].remainingAvailablePoints, 0, "一级分类余可做应扣除非本门派标签规则");
assert.strictEqual(taggedCategoryProgress[0].children[0].remainingAvailablePoints, 0, "二级分类余可做应扣除非本门派标签规则");
const adjustedOverall = progress.buildAchievementOverallProgress(schoolMetadata, schoolCompletedIds, tianCeEligibility);
assert.strictEqual(adjustedOverall.pointProgress, 53.33, "其他门派限定计入百分比分子，不从分母删除");
assert.strictEqual(adjustedOverall.completedPoints, 10, "资历点仍是实际获得的点数");
assert.strictEqual(adjustedOverall.completedCount, 1, "完成数量仍是真实完成数量");
assert.strictEqual(adjustedOverall.totalPoints, 150);
assert.strictEqual(adjustedOverall.remainingPoints, 140);
const adjustedCategories = progress.buildAchievementCategoryProgress({
    menus: schoolMenus, metadata: schoolMetadata, completedIds: schoolCompletedIds, schoolEligibility: tianCeEligibility,
});
assert.strictEqual(adjustedCategories[0].pointProgress, 30, "一级分类按角色门派调整");
assert.strictEqual(adjustedCategories[0].completedPoints, 10);
assert.deepStrictEqual(adjustedCategories[0].children.map((child) => child.pointProgress), [100, 0, 0], "二级分类保持实际进度，通用招式不豁免");
assert.strictEqual(adjustedCategories[1].pointProgress, 100, "识别元数据里的显式门派限制");
assert.strictEqual(progress.buildAchievementOverallProgress(schoolMetadata, [1, 2], tianCeEligibility).pointProgress, 53.33, "已完成的其他门派成就不能重复计入");
assert.strictEqual(progress.buildAchievementOverallProgress(schoolMetadata, [1, 2, 3, 4, 5], tianCeEligibility).pointProgress, 100);
for (const roleSchool of [null, "未知门派"]) {
    const context = schoolEligibilityModule.buildAchievementSchoolEligibilityContext({ menus: schoolMenus, roleSchool });
    assert.strictEqual(progress.buildAchievementOverallProgress(schoolMetadata, [1], context).pointProgress, 6.67, "门派未知时不推断豁免");
}
const unrestrictedMetadata = { ...schoolMetadata, 2: { ...schoolMetadata[2], restriction: { school: "不限" } },
    5: { ...schoolMetadata[5], restriction: { school: "天策/万花" } } };
assert.strictEqual(progress.buildAchievementOverallProgress(unrestrictedMetadata, [1], tianCeEligibility).pointProgress, 6.67, "通用和包含本门派的限制不能豁免");
assert.strictEqual(progress.buildAchievementOverallProgress({}, [], tianCeEligibility).pointProgress, null);
assert.strictEqual(progress.buildAchievementOverallProgress({ 5: { ...schoolMetadata[5], point: 0 } }, [], tianCeEligibility).pointProgress, null);
assert.deepStrictEqual(schoolCompletedIds, [1], "真实完成列表不能被改写");
assert.ok(progress.filterAchievementIds({ metadata: schoolMetadata, completedIds: schoolCompletedIds, completion: "incomplete" }).includes("2"), "其他门派成就仍可筛选为未完成");

// 普通页面切换角色及咨询快照都走同一个组件的统计计算。
const schoolPage = { ...progressPage.data(), snapshot: null, metadata: schoolMetadata, menus: schoolMenus,
    completedIds: schoolCompletedIds, roles: [{ id: "tc", school: "傲血战意" }, { id: "wh", school: "万花" }],
    currentRoleId: "tc", $t: (key) => key };
for (const key of ["listMetadata", "currentRole", "schoolEligibility", "overallProgress", "categoryMetadata", "categoryProgress", "sortedCategoryProgress", "categories"]) {
    Object.defineProperty(schoolPage, key, { get: progressPage.computed[key].bind(schoolPage) });
}
const schoolList = {
    ...progressPage.data(), menus: schoolMenus, metadata: schoolMetadata,
    roles: schoolPage.roles, currentRoleId: "tc", completedIds: schoolCompletedIds,
    searchRecords: Object.keys(schoolMetadata).map((id) => ({ id, completed: id === "1" })),
    enrichRecords: (records) => records,
    tagsById: { 1: {}, 2: {}, 3: {}, 4: { tags: [
        { ruleType: "mount", ruleValue: { operator: "include", values: [1] } },
        { ruleType: "mount", ruleValue: { operator: "exclude", values: [1] } },
    ] }, 5: {} },
};
for (const key of ["currentRole", "schoolEligibility", "schoolEligibilityAchievementIds", "listMetadata", "categoryMetadata",
    "categoryProgress", "selectedCategory", "showSchoolOnly", "includedAchievementIds", "filteredAchievementIds", "searchMode", "filteredSearchRecords", "resultTotal"]) {
    Object.defineProperty(schoolList, key, { get: progressPage.computed[key].bind(schoolList) });
}
schoolList.filters.completion = "incomplete";
assert.strictEqual(schoolList.showSchoolOnly, true);
assert.deepStrictEqual(schoolList.filteredAchievementIds, ["3"], "默认保留通用项，排除外派和没有门派满足的组合规则");
schoolList.currentRoleId = "wh";
assert.deepStrictEqual(schoolList.filteredAchievementIds, ["2", "3", "5"]);
assert.deepStrictEqual(schoolList.filteredSearchRecords.map(({ id }) => id), schoolList.filteredAchievementIds);
assert.strictEqual(schoolList.resultTotal, 3);
schoolList.filters.schoolOnly = false;
assert.deepStrictEqual(schoolList.filteredAchievementIds, ["2", "3", "4", "5"]);
schoolList.filters.schoolOnly = true;
schoolList.currentRoleId = "tc";
schoolList.filters.categoryId = "martial";
for (const [completion, expected] of [
    ["all", ["1", "3"]], ["completed", ["1"]], ["incomplete", ["3"]],
]) {
    schoolList.filters.completion = completion;
    assert.strictEqual(schoolList.showSchoolOnly, true);
    assert.deepStrictEqual(schoolList.filteredAchievementIds, expected);
    assert.deepStrictEqual(schoolList.filteredSearchRecords.map(({ id }) => id), expected);
}
schoolList.filters.categoryId = "all";
schoolList.currentRoleId = "";
assert.strictEqual(schoolList.showSchoolOnly, false);
assert.strictEqual(schoolList.includedAchievementIds, null);
schoolList.currentRoleId = "wh";
delete schoolList.tagsById[4];
assert.strictEqual(schoolList.showSchoolOnly, true, "选项只取决于角色门派");
schoolList.hidden = true;
schoolList.metadata = Object.fromEntries(Object.entries(schoolMetadata).map(([id, item]) => [id, { ...item, visible: false }]));
schoolList.completableHiddenIds = ["1", "2", "3"];
assert.deepStrictEqual(schoolList.schoolEligibilityAchievementIds, ["1", "2", "3", "4", "5"]);
assert.deepStrictEqual(schoolList.includedAchievementIds, ["2", "3"], "隐藏页门派筛选与可完成范围取交集");
schoolList.filters.schoolOnly = false;
assert.deepStrictEqual(schoolList.includedAchievementIds, schoolList.completableHiddenIds);
// 分类统计随档位切换，排除隐藏、绝版、特殊项，五甲专属分类也应出现。
const tierPage = { ...progressPage.data(), metadata, menus, completedIds: [1, 3, 4, 5],
    hidden: false, isGuest: false, schoolEligibility: null, $t: (key) => key };
for (const key of ["categoryMetadata", "categoryProgress", "sortedCategoryProgress", "categories"]) {
    Object.defineProperty(tierPage, key, { get: progressPage.computed[key].bind(tierPage) });
}
assert.strictEqual(tierPage.categories[0].totalCount, 1);
assert.strictEqual(tierPage.categories[0].completedCount, 1);
assert.deepStrictEqual(tierPage.categoryProgress.map((item) => item.name), ["足迹"]);
assert.strictEqual(tierPage.categoryProgress[0].children.length, 1);
tierPage.filters.tier = "wujia";
assert.deepStrictEqual(tierPage.categoryProgress.map((item) => item.name), ["秘境"]);
assert.strictEqual(tierPage.categories[0].totalCount, 1);
assert.strictEqual(tierPage.categories[0].completedCount, 1);
assert.strictEqual(tierPage.categories[0].totalPoints, 40);
tierPage.isGuest = true;
assert.strictEqual(tierPage.categories[0].completedCount, null);

assert.strictEqual(schoolPage.overallProgress.pointProgress, 53.33);
assert.strictEqual(schoolPage.categories[0].pointProgress, 53.33, "全部与总览口径一致");
schoolPage.currentRoleId = "wh";
assert.strictEqual(schoolPage.overallProgress.pointProgress, 6.67, "切换角色后按新门派计算");
schoolPage.snapshot = { role: { school: "天策府" } };
assert.strictEqual(schoolPage.overallProgress.pointProgress, 53.33, "咨询页面使用咨询角色门派，而非当前登录角色");
assert.strictEqual(schoolPage.categoryProgress[0].children[1].pointProgress, 0);

assert.strictEqual(adjustedOverall.remainingAvailablePoints, 70, "可做资历排除其他门派未完成成就");
assert.deepStrictEqual(adjustedCategories.map((item) => item.remainingAvailablePoints), [70, 0]);
assert.deepStrictEqual(adjustedCategories[0].children.map((item) => item.remainingAvailablePoints), [0, 0, 70], "二级同样排除非本派，保留公共成就");
assert.strictEqual(progress.buildAchievementOverallProgress(schoolMetadata, [1, 2], tianCeEligibility).remainingAvailablePoints, 70);
assert.strictEqual(progress.buildAchievementOverallProgress(schoolMetadata, [1, 2, 3, 4, 5], tianCeEligibility).remainingAvailablePoints, 0);
assert.strictEqual(progress.buildAchievementOverallProgress({}, [], tianCeEligibility).remainingAvailablePoints, 0);
assert.strictEqual(progress.buildAchievementOverallProgress(schoolMetadata, [1]).remainingAvailablePoints, 140);
assert.strictEqual(schoolPage.categories[0].remainingAvailablePoints, 70, "咨询按详情角色门派计算可做资历");
schoolPage.snapshot = null;
assert.strictEqual(schoolPage.categories[0].remainingAvailablePoints, 140, "退出咨询恢复所选角色的可做资历");

assert.deepStrictEqual(progress.filterAchievementIds({ metadata, completedIds: [1, 4, 5], completion: "incomplete" }), [
    "2",
    "3",
    "6",
]);
assert.deepStrictEqual(
    progress.filterAchievementIds({
        metadata,
        completedIds: [1, 4, 5],
        completion: "incomplete",
        sort: "priority",
    }),
    ["3", "6", "2"]
);
assert.deepStrictEqual(
    progress.filterAchievementIds({ metadata, completedIds: [], tier: "hidden", sort: "points-desc" }),
    ["4", "2"]
);
assert.deepStrictEqual(progress.paginateAchievementItems([1, 2, 3, 4, 5], 2, 2), [3, 4]);

const difficultyById = {
    1: { difficulty: 3, cost: { time: 5 } },
    2: null,
    3: { difficulty: 0, cost: { time: 0 } },
    4: { difficulty: 1, cost: { time: 2 } },
    5: { difficulty: 1, cost: { time: 3 } },
    6: { difficulty: 1, cost: { time: 1 } },
};
assert.strictEqual(
    progress.hasAchievementDifficultyMetricCoverage(Object.keys(metadata), difficultyById, "difficulty"),
    true
);
assert.strictEqual(
    progress.hasAchievementDifficultyMetricCoverage(Object.keys(metadata), { 1: difficultyById[1] }, "difficulty"),
    false
);
assert.deepStrictEqual(
    progress.filterAchievementIds({
        metadata,
        completedIds: [],
        sort: "difficulty-asc",
        difficultyById,
    }),
    ["3", "4", "5", "6", "1", "2"]
);
assert.deepStrictEqual(
    progress.filterAchievementIds({
        metadata,
        completedIds: [],
        sort: "time-asc",
        difficultyById,
    }),
    ["3", "6", "4", "5", "1", "2"]
);
assert.deepStrictEqual(
    progress.filterAchievementIds({
        metadata,
        completedIds: [],
        sort: "difficulty-asc",
        difficultyById: { 1: difficultyById[1] },
    }),
    Object.keys(metadata)
);

const dynamicDifficultyById = {
    1: { difficultyDimensions: { money: 2, overall: null, operation: 1 } },
    2: null,
    3: { difficultyDimensions: { money: 0, overall: 4, operation: 2 } },
    4: { difficultyDimensions: { money: 1, overall: 1, operation: 1 } },
    5: { difficultyDimensions: { money: 1, overall: 1, operation: 1 } },
    6: { difficultyDimensions: { money: null, overall: 0, operation: null } },
};
assert.strictEqual(
    progress.hasAchievementDifficultyMetricCoverage(Object.keys(metadata), dynamicDifficultyById, "operation"),
    true
);
assert.strictEqual(
    progress.hasAchievementDifficultyMetricCoverage(
        Object.keys(metadata),
        { ...dynamicDifficultyById, 6: undefined },
        "operation"
    ),
    true
);
assert.strictEqual(
    progress.hasAchievementDifficultyMetricCoverage(
        Object.keys(metadata),
        Object.fromEntries(Object.entries(dynamicDifficultyById).filter(([id]) => id !== "6")),
        "operation"
    ),
    false
);
assert.deepStrictEqual(
    progress.filterAchievementIds({
        metadata,
        completedIds: [],
        sort: "dimension:money:asc",
        difficultyById: dynamicDifficultyById,
    }),
    ["3", "4", "5", "1", "2", "6"]
);
assert.deepStrictEqual(
    progress.filterAchievementIds({
        metadata,
        completedIds: [],
        sort: "dimension:overall:asc",
        difficultyById: dynamicDifficultyById,
    }),
    ["6", "4", "5", "3", "1", "2"]
);
assert.deepStrictEqual(
    progress.filterAchievementIds({
        metadata,
        completedIds: [],
        sort: "dimension:operation:asc",
        difficultyById: dynamicDifficultyById,
    }),
    ["1", "4", "5", "3", "2", "6"]
);
assert.deepStrictEqual(
    progress.filterAchievementIds({
        metadata,
        completedIds: [],
        sort: "dimension:operation:asc",
        difficultyById: Object.fromEntries(
            Object.entries(dynamicDifficultyById).filter(([id]) => id !== "6")
        ),
    }),
    Object.keys(metadata)
);

// 性价比“从高到低”使用成本等级升序：白给、划算、硬干、深坑、巨渊，未评分最后。
const costEffectivenessById = Object.fromEntries(
    [50, null, 0, 20, 30, 40].map((score, index) => [
        String(index + 1),
        workbenchModule.normalizeAchievementWorkbenchDifficulty({ dimensions: { cost_effectiveness: score } }),
    ])
);
const costEffectivenessOrder = ["3", "4", "5", "6", "1", "2"];
assert.deepStrictEqual(
    progress.filterAchievementIds({
        metadata,
        completedIds: [],
        sort: "dimension:costEffectiveness:asc",
        difficultyById: costEffectivenessById,
    }),
    costEffectivenessOrder
);
assert.deepStrictEqual(
    progress.filterAchievementRecords({
        records: Object.entries(costEffectivenessById).map(([id, difficulty]) => ({ id, ...difficulty })),
        sort: "dimension:costEffectiveness:asc",
    }).map((item) => item.id),
    costEffectivenessOrder
);

const filteredRecords = progress.filterAchievementRecords({
    records: [
        { id: "1", category: { id: "10" }, tier: "normal", completed: true, points: 20 },
        { id: "2", category: { id: "10" }, tier: "hidden", completed: false, points: 0 },
        { id: "3", category: { id: "20" }, tier: "wujia", completed: false, points: 40 },
    ],
    categoryId: "10",
    tier: "hidden",
    completion: "incomplete",
});
assert.deepStrictEqual(
    filteredRecords.map((item) => item.id),
    ["2"]
);
assert.deepStrictEqual(
    progress
        .filterAchievementRecords({
            records: [
                { id: "3", tier: "normal", completed: true, points: 5 },
                { id: "1", tier: "normal", completed: false, points: 20 },
            ],
        })
        .map((item) => item.id),
    ["3", "1"]
);
assert.deepStrictEqual(
    progress
        .filterAchievementRecords({
            records: [
                { id: "3", tier: "normal", completed: true, points: 5 },
                { id: "1", tier: "normal", completed: false, points: 20 },
            ],
            sort: "priority",
        })
        .map((item) => item.id),
    ["1", "3"]
);
assert.deepStrictEqual(
    progress
        .filterAchievementRecords({
            records: [
                { id: "1", category: { id: "10", subId: "101" }, tier: "normal", completed: true },
                { id: "2", category: { id: "10", subId: "102" }, tier: "hidden", completed: false },
            ],
            categoryId: "10:101",
            categoryAchievementIds: ["1"],
        })
        .map((item) => item.id),
    ["1"]
);
assert.deepStrictEqual(
    progress
        .filterAchievementRecords({
            records: [
                { id: "1", tier: "normal", points: 20, estimatedMinutes: 1, cost: { time: 4 } },
                { id: "2", tier: "normal", points: 30, estimatedMinutes: 999, cost: { time: 0 } },
                { id: "3", tier: "normal", points: 40, estimatedMinutes: 5, cost: { time: null } },
            ],
            sort: "time-asc",
        })
        .map((item) => item.id),
    ["2", "1", "3"]
);
assert.deepStrictEqual(
    progress
        .filterAchievementRecords({
            records: [
                { id: "1", tier: "normal", points: 10, difficultyDimensions: { operation: 2 } },
                { id: "2", tier: "normal", points: 40, difficultyDimensions: { operation: 0 } },
                { id: "3", tier: "normal", points: 30, difficultyDimensions: { operation: null } },
                { id: "4", tier: "normal", points: 50, difficultyDimensions: { operation: 2 } },
            ],
            sort: "dimension:operation:asc",
        })
        .map((item) => item.id),
    ["2", "1", "4", "3"]
);
assert.deepStrictEqual(
    progress
        .filterAchievementRecords({
            records: [
                { id: "1", tier: "normal", difficultyDimensions: { operation: 2 } },
                { id: "2", tier: "normal", difficultyDimensions: { operation: 0 } },
                { id: "3", tier: "normal", difficultyDimensions: {} },
            ],
            sort: "dimension:operation:asc",
        })
        .map((item) => item.id),
    ["1", "2", "3"]
);

const dimensionSortRequestContext = {
    requestId: 7,
    pageRequestId: 3,
    recordRequestId: 11,
    roleId: "role-old",
    client: "std",
    epoch: 5,
    candidateIds: ["1", "2"],
};
assert.strictEqual(
    progressPage.methods.isCurrentDimensionSortRequest.call(
        {
            dimensionSortRequestId: 7,
            pageRequestId: 3,
            recordRequestId: 11,
            currentRoleId: "role-new",
            metricCandidateIds: ["1", "2"],
            isCurrentEnrichmentRequest: () => true,
        },
        dimensionSortRequestContext
    ),
    false
);
assert.strictEqual(
    progressPage.methods.isCurrentDimensionSortRequest.call(
        {
            dimensionSortRequestId: 7,
            pageRequestId: 3,
            recordRequestId: 11,
            currentRoleId: "role-new",
            metricCandidateIds: ["1", "2"],
            isCurrentEnrichmentRequest: () => true,
        },
        {
            ...dimensionSortRequestContext,
            roleId: "role-new",
        }
    ),
    true
);

const candidateChangeCalls = [];
const candidateChangeContext = {
    filters: {
        tier: "normal",
        sort: "dimension:operation:asc",
    },
    page: 4,
    searchMode: false,
    cancelDimensionSortRequest() {
        candidateChangeCalls.push(["cancel"]);
    },
    setListSort(sort) {
        candidateChangeCalls.push(["sort", sort, this.filters.tier]);
        return Promise.resolve();
    },
    loadVisibleRecords() {
        candidateChangeCalls.push(["load"]);
        return Promise.resolve();
    },
    $nextTick() {
        return Promise.resolve();
    },
    loadVisibleEnrichment() {},
    visibleRecords: [],
};

function createDimensionSortFailureContext(loadDifficultyMetrics) {
    const errors = [];
    const loadCalls = [];
    const context = {
        dimensionSortRequestId: 0,
        pageRequestId: 3,
        recordRequestId: 11,
        currentRoleId: "role-current",
        currentClient: "std",
        enrichmentClient: "std",
        enrichmentEpoch: 5,
        metricCandidateIds: ["1", "2"],
        dimensionSortLoading: false,
        filters: { tier: "normal", sort: "priority" },
        page: 4,
        searchMode: false,
        visibleRecords: [],
        loadDifficultyMetrics,
        loadVisibleRecords() {
            loadCalls.push("records");
            return Promise.resolve();
        },
        loadVisibleEnrichment() {
            loadCalls.push("enrichment");
        },
        $nextTick() {
            return Promise.resolve();
        },
        $t(key) {
            return key;
        },
        $message: {
            error(key) {
                errors.push(key);
            },
        },
    };
    context.isCurrentEnrichmentRequest = progressPage.methods.isCurrentEnrichmentRequest.bind(context);
    context.isCurrentDimensionSortRequest = progressPage.methods.isCurrentDimensionSortRequest.bind(context);
    return { context, errors, loadCalls };
}

async function runPageBehaviorTests() {
    const hiddenListStyle = await compileStyleAsync({
        source: `@phone: 768px;\n${hiddenListSfc.descriptor.styles[0].content}`,
        filename: "AchievementHiddenList.vue",
        id: "data-v-hidden-list-test",
        scoped: true,
        preprocessLang: "less",
    });
    assert.deepStrictEqual(hiddenListStyle.errors, [], "隐藏成就列表样式必须能够正常编译");
    let hiddenIconAlignment;
    postcss.parse(hiddenListStyle.code).walkRules((rule) => {
        if (!rule.selector.includes(".m-hidden-list") || !rule.selector.includes(".u-progress-achievement-icon")) return;
        rule.walkDecls("align-self", (declaration) => {
            hiddenIconAlignment = declaration.value;
        });
    });
    assert.strictEqual(hiddenIconAlignment, "center", "隐藏成就页图标应在两行内容区域中垂直居中");

    const compactListCss = (await less.render(
        `@phone: 768px;\n${progressListSfc.descriptor.styles[0].content}`
    )).css;
    const compactListStyles = {};
    postcss.parse(compactListCss).walkRules((rule) => {
        if (rule.selector !== ".m-progress-list.is-compact .m-progress-achievement-card") return;
        rule.walkDecls((declaration) => {
            compactListStyles[declaration.prop] = declaration.value;
        });
    });
    assert.deepStrictEqual(
        {
            minHeight: compactListStyles["min-height"],
            rows: compactListStyles["grid-template-rows"],
            padding: compactListStyles.padding,
            alignment: compactListStyles["align-content"],
        },
        { minHeight: "0", rows: "auto auto", padding: "6px 8px", alignment: "center" },
        "紧凑隐藏成就卡片应使用内容高度和对称上下内边距"
    );

    const resetContext = {
        hidden: true,
        completableFilterAvailable: true,
        filters: { tier: "hidden", completableOnly: false, completion: "completed", mapId: "101" },
        searchRecords: [{ id: "8" }],
        page: 3,
        cancelDimensionSortRequest() {},
        async loadVisibleRecords() {},
    };
    await progressPage.methods.resetListFilters.call(resetContext);
    assert.strictEqual(resetContext.filters.completableOnly, true, "隐藏页重置后仍默认只看可完成");
    assert.strictEqual(resetContext.filters.tier, "hidden");
    const normalResetContext = {
        ...resetContext,
        hidden: false,
        filters: { ...resetContext.filters, tier: "wujia", completableOnly: true },
    };
    await progressPage.methods.resetListFilters.call(normalResetContext);
    assert.deepStrictEqual(normalResetContext.filters, {
        categoryId: "all", tier: "normal", completion: "all", completableOnly: false, schoolOnly: true,
        mapId: "", sort: "default", keyword: "",
    }, "普通页重置恢复常规档位及全部默认筛选");
    assert.strictEqual(normalResetContext.page, 1);
    assert.strictEqual(normalResetContext.searchRecords, null);
    const unavailableResetContext = {
        ...resetContext,
        completableFilterAvailable: false,
        filters: { ...resetContext.filters, completableOnly: false },
    };
    await progressPage.methods.resetListFilters.call(unavailableResetContext);
    assert.strictEqual(unavailableResetContext.filters.completableOnly, true,
        "标签接口失败后重置仍只看可完成，不得回退显示全部");

    const initializationCalls = [];
    let releaseCompletableIds;
    const completableIdsReady = new Promise((resolve) => {
        releaseCompletableIds = resolve;
    });
    const initializationContext = {
        snapshot: null,
        pageRequestId: 0,
        pageLoading: false,
        pageError: false,
        recordError: false,
        currentClient: "std",
        hidden: true,
        isLogin: false,
        isGuest: true,
        currentRoleId: "",
        roles: [],
        maps: [],
        menus: [],
        metadata: {},
        schoolEligibilityAchievementIds: [],
        dimensions: [],
        completedIds: [],
        synced: false,
        syncedAt: null,
        resetEnrichment() {},
        async loadTags() {},
        async loadHiddenCompletableIds() {
            initializationCalls.push("completable:start");
            await completableIdsReady;
            initializationCalls.push("completable:ready");
        },
        async loadVisibleRecords() {
            initializationCalls.push("records");
        },
    };
    const originalLocalStorage = global.localStorage;
    global.localStorage = { getItem: () => "" };
    const initialization = progressPage.methods.initializePage.call(initializationContext);
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepStrictEqual(initializationCalls, ["completable:start"],
        "默认勾选时必须等待可完成标签集合，不能提前加载错误列表");
    releaseCompletableIds();
    await initialization;
    assert.deepStrictEqual(initializationCalls, ["completable:start", "completable:ready", "records"]);

    const overviewCalls = [];
    const overviewTagCalls = [];
    const overviewContext = {
        ...initializationContext,
        hidden: false,
        pageRequestId: 0,
        schoolEligibilityAchievementIds: ["1", "2"],
        async loadTags(ids, options) {
            overviewTagCalls.push({ ids, options });
        },
        async loadHiddenCompletableIds(records, requestId, client) {
            overviewCalls.push({ ids: records.map((record) => record.id), requestId, client });
        },
        async loadVisibleRecords() {},
    };
    await progressPage.methods.initializePage.call(overviewContext);
    assert.deepStrictEqual(overviewTagCalls, [{ ids: ["1", "2"], options: { client: "std", epoch: undefined } }],
        "完成进度首页必须预加载全分类门派规则标签");
    assert.strictEqual(overviewCalls.length, 1, "完成进度首页也必须加载可完成标签");
    assert.deepStrictEqual(overviewCalls[0].ids, Object.keys(progress.selectHiddenAchievementMetadata(overviewContext.metadata)));
    assert.strictEqual(overviewCalls[0].client, "std");

    const staleCalls = [];
    let releaseStaleCompletableIds;
    const staleCompletableIdsReady = new Promise((resolve) => {
        releaseStaleCompletableIds = resolve;
    });
    const staleInitializationContext = {
        ...initializationContext,
        pageRequestId: 0,
        pageLoading: false,
        async loadHiddenCompletableIds() {
            staleCalls.push("completable:start");
            await staleCompletableIdsReady;
            staleCalls.push("completable:ready");
        },
        async loadVisibleRecords() {
            staleCalls.push("records");
        },
    };
    const staleInitialization = progressPage.methods.initializePage.call(staleInitializationContext);
    await new Promise((resolve) => setImmediate(resolve));
    staleInitializationContext.pageRequestId += 1;
    releaseStaleCompletableIds();
    await staleInitialization;
    global.localStorage = originalLocalStorage;
    assert.deepStrictEqual(staleCalls, ["completable:start", "completable:ready"],
        "等待可完成标签期间失效的初始化不得继续加载角色或首屏记录");

    await progressPage.methods.setListFilter.call(candidateChangeContext, "tier", "wujia");
    assert.deepStrictEqual(candidateChangeCalls, [
        ["cancel"],
        ["sort", "dimension:operation:asc", "wujia"],
    ]);
    assert.strictEqual(candidateChangeContext.page, 1);

    const failedSort = createDimensionSortFailureContext(async () => {
        throw new Error("metrics unavailable");
    });
    await progressPage.methods.setListSort.call(failedSort.context, "dimension:operation:asc");
    assert.strictEqual(failedSort.context.filters.sort, "priority", "补数失败应保留进入请求前的排序");
    assert.strictEqual(failedSort.context.page, 4, "补数失败不应重置当前页");
    assert.deepStrictEqual(failedSort.loadCalls, [], "补数失败不应额外重载列表或可见项增强数据");
    assert.deepStrictEqual(
        failedSort.errors,
        ["pages.wiki.difficultyDimensions.sortLoadFailed"],
        "当前请求失败只提示一次独立的排序数据错误"
    );
    assert.strictEqual(failedSort.context.dimensionSortLoading, false, "当前失败请求必须结束 loading");

    let rejectStaleMetrics;
    const staleSort = createDimensionSortFailureContext(
        () =>
            new Promise((_, reject) => {
                rejectStaleMetrics = reject;
            })
    );
    const staleRequest = progressPage.methods.setListSort.call(staleSort.context, "dimension:operation:asc");
    await Promise.resolve();
    assert.strictEqual(staleSort.context.dimensionSortLoading, true);
    staleSort.context.dimensionSortRequestId += 1;
    staleSort.context.dimensionSortLoading = false;
    rejectStaleMetrics(new Error("stale metrics unavailable"));
    await staleRequest;
    assert.strictEqual(staleSort.context.filters.sort, "priority");
    assert.strictEqual(staleSort.context.page, 4);
    assert.deepStrictEqual(staleSort.loadCalls, []);
    assert.deepStrictEqual(staleSort.errors, [], "过期失败请求不得提示错误");
    assert.strictEqual(staleSort.context.dimensionSortLoading, false, "取消边界设置的 loading 状态不得被旧请求改写");
}

runPageBehaviorTests()
    .then(() => console.log("Achievement progress tests passed."))
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    });

// 系列按项计数，所有有效阶段完成才算完成，资历与列表 ID 保留逐阶段口径。
const seriesMenus = [{ sub: 1, name: "系列", achievements: [[1, [2, 3]], 4, 5], children: [
    { sub: 1, detail: 1, achievements: [[1, [2, 3]]] },
] }];
const seriesMetadata = Object.fromEntries([1, 2, 3, 4].map((id) => [id, { general: 1, visible: true, point: 10 }]));
const seriesResult = progress.buildAchievementCategoryProgress({ menus: seriesMenus, metadata: seriesMetadata, completedIds: [1, 2, 4] })[0];
assert.deepStrictEqual([seriesResult.totalCount, seriesResult.completedCount, seriesResult.remainingCount], [2, 1, 1]);
assert.deepStrictEqual([seriesResult.totalPoints, seriesResult.completedPoints], [40, 30]);
assert.strictEqual(seriesResult.children[0].completedCount, 0);
assert.strictEqual(seriesResult.achievementIds.length, 4);
assert.strictEqual(progress.buildAchievementSeriesCounts(seriesMenus, seriesMetadata, [1, 2, 3, 4]).completedCount, 2);
assert.strictEqual(progress.buildAchievementSeriesCounts(seriesMenus, {}, []).totalCount, 0);
