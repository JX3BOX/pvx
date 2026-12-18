const assert = require("assert");
const path = require("path");
const babel = require("@babel/core");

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
    const localRequire = (request) => injectedModules[request] || require(
        request.startsWith("@/assets/data/achievements/") ? path.resolve(__dirname, "../src", request.slice(2)) : request
    );
    new Function("module", "exports", "require", result.code)(loadedModule, loadedModule.exports, localRequire);
    return loadedModule.exports;
}

const statistics = loadModule(path.resolve(__dirname, "../src/utils/achievementStatistics.js"));
const schoolEligibility = loadModule(
    path.resolve(__dirname, "../src/utils/achievementSchoolEligibility.js"),
    { "@/utils/achievementStatistics": "achievement-statistics-test-module" },
    { "achievement-statistics-test-module": statistics }
);
const leap = loadModule(
    path.resolve(__dirname, "../src/utils/achievementLeap.js"),
    {
        "@/utils/achievementStatistics": "achievement-statistics-test-module",
        "@/utils/achievementSchoolEligibility": "achievement-school-eligibility-test-module",
    },
    {
        "achievement-statistics-test-module": statistics,
        "achievement-school-eligibility-test-module": schoolEligibility,
    }
);
const workbench = loadModule(path.resolve(__dirname, "../src/utils/achievementWorkbench.js"));

const originalLocation = global.location;
global.location = { href: "https://www.jx3box.com/pvx/" };
const achievementApiCalls = [];
const achievementApi = loadModule(
    path.resolve(__dirname, "../src/service/achievement.js"),
    { "@jx3box/jx3box-common/js/api": "node-api-test-module" },
    {
        "node-api-test-module": {
            $node: () => ({
                get: async (...args) => {
                    achievementApiCalls.push(["get", ...args]);
                    return { data: { data: [] } };
                },
                post: async (...args) => {
                    achievementApiCalls.push(["post", ...args]);
                    return { data: { data: [] } };
                },
            }),
            $cms: () => ({ get: async () => ({ data: { data: {} } }) }),
            $helper: () => ({ get: async () => ({ data: { data: {} } }) }),
            $next: () => ({ get: async () => ({ data: { data: {} } }) }),
        },
    }
);
if (originalLocation === undefined) delete global.location;
else global.location = originalLocation;

const wikiApiCalls = [];
const wikiApi = loadModule(
    path.resolve(__dirname, "../src/service/wiki.js"),
    { "@jx3box/jx3box-common/js/api": "cms-api-test-module" },
    {
        "cms-api-test-module": {
            $cms: () => ({
                get: async (...args) => {
                    wikiApiCalls.push(["get", ...args]);
                    return { data: { code: 0, data: [] } };
                },
                post: async (...args) => {
                    wikiApiCalls.push(["post", ...args]);
                    return { data: { code: 0, data: [] } };
                },
            }),
        },
    }
);

const calls = {
    create: [],
    delete: [],
    detail: [],
    difficultyDimensions: [],
    difficultyList: [],
    hiddenAchievements: [],
    achievementDetail: [],
    achievementRecords: [],
    list: [],
    maps: [],
    progress: [],
    search: [],
    tagDetail: [],
    tagsByAchievements: [],
    update: [],
};
let difficultyDimensionFailuresRemaining = 0;
let hiddenAchievementResponseOverride = null;
let tagDetailResponse = {
    data: {
        code: 0,
        msg: "Success",
        data: {
            tag_id: 7,
            tag_label: "门派：苍云",
            tag_desc: "苍云相关成就",
            tag_type: "normal",
            tag_value: null,
            tag_remark: "仅供管理端查看的备注",
            achievement_count: 16,
        },
    },
};

const achievementService = {
    getAchievementPointsV2: async () => ({ data: { data: { points: {} } } }),
    getAchievementsPost: async (params) => {
        calls.achievementRecords.push(params);
        return {
            data: {
                data: [
                    {
                        ID: 101,
                        Name: "可见成就",
                        Point: 10,
                        Visible: true,
                    },
                ],
            },
        };
    },
    get_achievement: async (id, config) => {
        calls.achievementDetail.push([id, config]);
        return {
            data: {
                data: {
                    achievement: {
                        ID: Number(id),
                        Name: "隐藏成就",
                        Point: 20,
                        Visible: false,
                    },
                },
            },
        };
    },
    getMapList: async (params) => {
        calls.maps.push(params);
        return {
            data: {
                data: [
                    { ID: 101, MapName: "扬州", Region: 1, RegionName: "中原" },
                    { ID: 102, MapName: "1024_格子图", Region: 0, RegionName: null },
                    { id: 103, name: "成都", region: 2, regionName: "巴蜀" },
                    { ID: 104, MapName: "无区域场景", Region: 0 },
                ],
            },
        };
    },
    getMenus: async () => ({ data: { data: { menus: {} } } }),
    getRoleGameAchievements: async () => ({ data: { data: {} } }),
    searchAchievements: async (params) => {
        calls.search.push(params);
        if (params.scene !== "10") {
            return { data: { data: { achievements: [], total: 0, per_page: 50 } } };
        }
        const achievements = params.page === 1
            ? Array.from({ length: 50 }, (_, index) => ({ ID: index + 1, SceneID: 10 }))
            : [{ ID: 51, SceneID: 10, SeriesAchievementList: [{ ID: 52, SceneID: 20 }] }];
        return { data: { data: { achievements, total: 51, per_page: 50 } } };
    },
};
const teamService = {
    getUserRoles: async () => ({ data: { data: { list: [] } } }),
};
const wikiService = {
    createdWikiAchievementLeapSchema: async (payload) => {
        calls.create.push(payload);
        return { data: { data: { id: 21, title: payload.title } } };
    },
    deleteWikiAchievementLeapSchema: async (id) => {
        calls.delete.push(id);
        return { data: { code: 0 } };
    },
    getMyKith: async () => ({ data: { data: [
        { kith_id: 11, status: 1, kith_info: { display_name: "已通过亲友" } },
        { kith_id: 12, status: 0 },
        { kith_id: 13, status: "1", display_name: "已通过亲友二" },
        { kith_id: 14, status: "0" },
        { kith_id: 15, status: 2 },
        { kith_id: 16 },
    ] } }),
    getMyKithRoles: async () => ({ data: { data: [] } }),
    getWikiAchievementLeapSchema: async (id) => {
        calls.detail.push(id);
        return { data: { data: { id, title: "详情方案", schema: ["101", "102"] } } };
    },
    getWikiAchievementLeapSchemaList: async (params) => {
        calls.list.push(params);
        return {
            data: {
                data: {
                    list: [{ id: 8, title: "列表方案", schema: "101,102" }],
                    total: 7,
                },
            },
        };
    },
    getWikiAchievementLeapSchemaProgress: async (ids, params) => {
        calls.progress.push([ids, params]);
        return {
            data: {
                data: ids.map((id) => ({
                    achievement_id: id,
                    difficulty: id === "103" ? null : Number(id) - 90,
                })),
            },
        };
    },
    getWikiAchievementDifficultyDimensions: async () => {
        calls.difficultyDimensions.push(true);
        if (difficultyDimensionFailuresRemaining > 0) {
            difficultyDimensionFailuresRemaining -= 1;
            throw new Error("维度接口临时失败");
        }
        return {
            data: {
                code: 0,
                msg: "Success",
                data: [
                    {
                        dimension_id: 5,
                        dimension_key: "overall",
                        dimension_label: "综合难度",
                        sort_order: 50,
                        is_required: 1,
                    },
                    {
                        dimension_id: 1,
                        dimension_key: "money",
                        dimension_label: "金钱",
                        sort_order: 10,
                        is_required: 1,
                    },
                ],
            },
        };
    },
    getWikiAchievementDifficultyList: async (ids, params) => {
        calls.difficultyList.push([ids, params]);
        if (ids.includes(500000)) {
            return { data: { code: 1001, msg: "测试错误", data: null } };
        }
        if (ids.includes(500001)) {
            return { data: { data: [] } };
        }
        if (ids.includes(500002)) {
            return { data: { code: 0, msg: "Success", data: {} } };
        }
        if (ids.includes(500003)) return { data: { code: null, data: [] } };
        if (ids.includes(500004)) return { data: { code: false, data: [] } };
        if (ids.includes(500005)) return { data: { code: "", data: [] } };
        return {
            data: {
                code: 0,
                msg: "Success",
                data: [...ids]
                    .reverse()
                    .filter((id) => id !== 999999)
                    .map((id) => ({
                        achievement_id: id,
                        client: params.client,
                        difficulty: null,
                        completed_role_count: id === 7456 ? 0 : 10,
                        total_role_count: 100,
                        dimensions: {
                            money: id === 7456 ? 0 : 20,
                            time: 40,
                            luck: 50,
                            cost_effectiveness: 10,
                            overall: id === 7456 ? 20 : 40,
                        },
                    })),
            },
        };
    },
    getWikiAchievementDifficultyAchievements: async (payload, params) => {
        calls.hiddenAchievements.push([payload, params]);
        if (hiddenAchievementResponseOverride) return hiddenAchievementResponseOverride;
        const ids = payload.achievement_ids || [];
        const matchedIds = params.tag_id === 44
            ? ids.filter((id) => id % 2 === 0)
            : params.tag_id === 45
            ? []
            : ids;
        const start = (params.page - 1) * params.per;
        const list = matchedIds
            .slice(start, start + params.per)
            .filter((id) => id !== 999)
            .map((id) => ({
                ID: id,
                Name: `隐藏成就${id}`,
                Desc: `隐藏描述${id}`,
                IconID: 2120,
                Point: 20,
                General: 1,
                Visible: 0,
                Sub: 1,
                Detail: 5,
                difficulty: {
                    achievement_id: id,
                    client: params.client,
                    completed_role_count: 10,
                    total_role_count: 100,
                    dimensions: { money: 20, time: 40, luck: 50, cost_effectiveness: 10, overall: 30 },
                },
                tags: [{ tag_id: 24, tag_label: "门派：衍天" }],
            }));
        return {
            data: {
                code: 0,
                msg: "Success",
                data: {
                    list,
                    total: matchedIds.length,
                    page: params.page,
                    per: params.per,
                    pages: Math.ceil(matchedIds.length / params.per),
                },
            },
        };
    },
    getWikiAchievementTagsByAchievements: async (ids, params) => {
        calls.tagsByAchievements.push([ids, params]);
        return {
            data: {
                code: 0,
                msg: "Success",
                data: [...ids]
                    .reverse()
                    .filter((id) => id !== 999999)
                    .map((id) => ({
                        achievement_id: id,
                        tags: id === 7456 ? [{ tag_id: 24, tag_label: "门派：衍天" }] : [],
                    })),
            },
        };
    },
    getWikiAchievementTag: async (id, params) => {
        calls.tagDetail.push([id, params]);
        if (tagDetailResponse instanceof Error) throw tagDetailResponse;
        return tagDetailResponse;
    },
    updateWikiAchievementLeapSchema: async (id, payload) => {
        calls.update.push([id, payload]);
        return { data: { data: { id, title: `${payload.title}-已更新` } } };
    },
};

const service = loadModule(
    path.resolve(__dirname, "../src/service/achievementWorkbench.js"),
    {
        "@/service/achievement": "achievement-service-test-module",
        "@/service/team": "team-service-test-module",
        "@/service/wiki": "wiki-service-test-module",
        "@/utils/achievementWorkbench": "achievement-workbench-test-module",
        "@/utils/achievementLeap": "achievement-leap-test-module",
        "@/utils/achievementStatistics": "achievement-statistics-test-module",
    },
    {
        "achievement-service-test-module": achievementService,
        "team-service-test-module": teamService,
        "wiki-service-test-module": wikiService,
        "achievement-workbench-test-module": workbench,
        "achievement-leap-test-module": leap,
        "achievement-statistics-test-module": statistics,
    }
);

(async () => {
    const friends = await service.fetchAchievementWorkbenchFriends();
    assert.deepStrictEqual(friends.map((friend) => [friend.id, friend.name]), [
        ["11", "已通过亲友"],
        ["13", "已通过亲友二"],
    ]);
    const originalGetRoleAchievements = achievementService.getRoleGameAchievements;
    achievementService.getRoleGameAchievements = async () => ({
        data: { data: { jx3id: "432345564228640185", achievements: "1,2", updated_at: "2025-05-26 20:51:50" } },
    });
    const syncedRole = await service.fetchAchievementWorkbenchRoleState("432345564228640185");
    assert.strictEqual(syncedRole.updatedAt, "2025-05-26 20:51:50");
    assert.strictEqual(syncedRole.synced, true);
    achievementService.getRoleGameAchievements = originalGetRoleAchievements;
    assert.strictEqual((await service.fetchAchievementWorkbenchRoleState("other-role")).updatedAt, null);
    assert.strictEqual((await service.fetchAchievementWorkbenchRoleState(null)).updatedAt, null);

    await achievementApi.getAchievementsPost({ ids: "7456", client: "origin" });
    await achievementApi.searchAchievements({ keyword: "测试", client: "origin" });
    assert.deepStrictEqual(achievementApiCalls, [
        ["post", "/api/node/achievement/list", { ids: "7456", client: "origin" }],
        ["get", "/api/node/achievement/search", { params: { keyword: "测试", client: "origin" } }],
    ]);

    await wikiApi.getWikiAchievementDifficultyDimensions();
    await wikiApi.getWikiAchievementLeapSchemaProgress([101, 102], { client: "origin" });
    await wikiApi.getWikiAchievementDifficultyList([7456, 7457], { client: "origin" });
    await wikiApi.getWikiAchievementDifficultyAchievements(
        { achievement_ids: [34, 39] },
        { client: "std", page: 1, per: 20, __hidden: 1, with_tags: 1 }
    );
    await wikiApi.getWikiAchievementTagsByAchievements([7456], { client: "std" });
    await wikiApi.getWikiAchievementTag(7, { client: "origin" });
    await wikiApi.getWikiAchievementTag(8);
    assert.deepStrictEqual(wikiApiCalls, [
        ["get", "/api/cms/pvx/wiki_achievement_difficulty/dimensions"],
        [
            "post",
            "/api/cms/pvx/wiki_achievement_difficulty/list",
            [101, 102],
            { params: { client: "origin" } },
        ],
        [
            "post",
            "/api/cms/pvx/wiki_achievement_difficulty/list",
            [7456, 7457],
            { params: { client: "origin" } },
        ],
        [
            "post",
            "/api/cms/pvx/wiki_achievement_difficulty/achievements",
            { achievement_ids: [34, 39] },
            { params: { client: "std", page: 1, per: 20, __hidden: 1, with_tags: 1 } },
        ],
        [
            "post",
            "/api/cms/pvx/wiki_achievement_tag/by-achievements",
            [7456],
            { params: { client: "std" } },
        ],
        ["get", "/api/cms/pvx/wiki_achievement_tag/7", { params: { client: "origin" } }],
        ["get", "/api/cms/pvx/wiki_achievement_tag/8", { params: {} }],
    ]);

    const dimensions = await service.fetchAchievementWorkbenchDifficultyDimensions();
    assert.deepStrictEqual(calls.difficultyDimensions, [true]);
    assert.deepStrictEqual(
        dimensions.map((dimension) => [dimension.id, dimension.key, dimension.sortOrder]),
        [
            ["1", "money", 10],
            ["5", "overall", 50],
        ]
    );

    const cachedDimensions = await service.fetchAchievementWorkbenchDifficultyDimensions();
    assert.strictEqual(cachedDimensions, dimensions);
    assert.deepStrictEqual(calls.difficultyDimensions, [true]);

    const dimensionCallOffset = calls.difficultyDimensions.length;
    const [concurrentDimensionsA, concurrentDimensionsB] = await Promise.all([
        service.fetchAchievementWorkbenchDifficultyDimensions({ force: true }),
        service.fetchAchievementWorkbenchDifficultyDimensions({ force: true }),
    ]);
    assert.deepStrictEqual(concurrentDimensionsA, dimensions);
    assert.deepStrictEqual(concurrentDimensionsB, dimensions);
    assert.strictEqual(calls.difficultyDimensions.length - dimensionCallOffset, 1);

    difficultyDimensionFailuresRemaining = 1;
    await assert.rejects(
        () => service.fetchAchievementWorkbenchDifficultyDimensions({ force: true }),
        /维度接口临时失败/
    );
    const retryCallOffset = calls.difficultyDimensions.length;
    await service.fetchAchievementWorkbenchDifficultyDimensions({ force: true });
    assert.strictEqual(calls.difficultyDimensions.length - retryCallOffset, 1);

    const difficultyMetrics = await service.fetchAchievementWorkbenchDifficultyMetrics(
        ["7456", "07456", "7.456e3", 7457, "7456", 999999],
        { client: "origin", batchSize: 2 }
    );
    assert.deepStrictEqual(calls.difficultyList, [
        [[7456, 7457], { client: "origin" }],
        [[999999], { client: "origin" }],
    ]);
    assert.strictEqual(difficultyMetrics["7456"].difficulty, 2);
    assert.strictEqual(difficultyMetrics["7456"].cost.money, 0);
    assert.strictEqual(difficultyMetrics["7456"].completionStatistics.rate, 0);
    assert.strictEqual(difficultyMetrics["7457"].difficulty, 4);
    assert.strictEqual(difficultyMetrics["999999"], null);

    const defaultDifficultyBatchOffset = calls.difficultyList.length;
    await service.fetchAchievementWorkbenchDifficultyMetrics(
        Array.from({ length: 5001 }, (_, index) => index + 1),
        { client: "std" }
    );
    assert.deepStrictEqual(
        calls.difficultyList.slice(defaultDifficultyBatchOffset).map(([ids]) => ids.length),
        [5000, 1]
    );

    const achievementTags = await service.fetchAchievementWorkbenchTags(["7456", 7457, 999999], {
        client: "std",
        batchSize: 2,
    });
    assert.deepStrictEqual(calls.tagsByAchievements, [
        [[7456, 7457], { client: "std" }],
        [[999999], { client: "std" }],
    ]);
    assert.deepStrictEqual(achievementTags["7456"].tagGroups.schools, ["衍天"]);
    assert.deepStrictEqual(achievementTags["7457"].tags, []);
    assert.deepStrictEqual(achievementTags["999999"].tagGroups, {
        schools: [],
        festivals: [],
        activities: [],
        camps: [],
        unknown: [],
    });

    const tagDetail = await service.fetchAchievementWorkbenchTag("7", { client: "origin" });
    assert.deepStrictEqual(calls.tagDetail, [[7, { client: "origin" }]]);
    assert.deepStrictEqual(tagDetail, {
        id: "7",
        label: "门派：苍云",
        description: "苍云相关成就",
        type: "school",
        category: "门派",
        value: "苍云",
        ruleType: "normal",
        ruleValue: null,
    });
    assert.ok(!Object.prototype.hasOwnProperty.call(tagDetail, "tag_remark"), "公开标签不能暴露管理备注");

    tagDetailResponse.data.code = "0";
    assert.deepStrictEqual(await service.fetchAchievementWorkbenchTag(7), tagDetail, "字符串 0 也是成功码");
    assert.deepStrictEqual(calls.tagDetail.at(-1), [7, { client: "std" }]);
    await service.fetchAchievementWorkbenchTag("0007", { client: "invalid-client" });
    assert.deepStrictEqual(calls.tagDetail.at(-1), [7, { client: "std" }], "客户端参数使用已有归一化规则");

    const validTagCallCount = calls.tagDetail.length;
    for (const invalidId of [undefined, null, "", " ", 0, -7, 7.5, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1, "7,8", "../7", true, false, [], {}]) {
        assert.strictEqual(await service.fetchAchievementWorkbenchTag(invalidId), null);
    }
    assert.strictEqual(calls.tagDetail.length, validTagCallCount, "非法标签 ID 不能发送请求");

    for (const emptyRecord of [null, {}, { tag_id: 7 }, { tag_id: 7, tag_label: "  " }, { tag_id: 7, tag_desc: "没有名称" }]) {
        tagDetailResponse = { data: { code: 0, data: emptyRecord } };
        assert.strictEqual(await service.fetchAchievementWorkbenchTag(7), null, "空记录或没有名称时不创建占位标签");
    }
    tagDetailResponse = { data: { code: 0, data: { tag_id: 7, tag_label: "门派：苍云", tag_desc: "", tag_remark: "不能回退成公开描述" } } };
    assert.strictEqual((await service.fetchAchievementWorkbenchTag(7)).description, null, "空公开描述不能回退到管理备注");

    tagDetailResponse = { data: { code: 1001, msg: "标签加载失败", data: null } };
    await assert.rejects(
        () => service.fetchAchievementWorkbenchTag(7),
        (error) => error.message === "标签加载失败" && error.code === 1001
    );
    for (const code of [null, false, ""]) {
        tagDetailResponse = { data: { code, data: null } };
        await assert.rejects(() => service.fetchAchievementWorkbenchTag(7), /成就标签加载失败/);
    }
    for (const malformedResponse of [{}, { data: {} }, { data: { code: 0 } }, { data: { code: 0, data: [] } }, { data: { code: 0, data: "7" } }]) {
        tagDetailResponse = malformedResponse;
        await assert.rejects(() => service.fetchAchievementWorkbenchTag(7), /成就标签响应格式异常/);
    }
    tagDetailResponse = new Error("标签网络请求失败");
    await assert.rejects(() => service.fetchAchievementWorkbenchTag(7), /标签网络请求失败/);

    const defaultTagBatchOffset = calls.tagsByAchievements.length;
    await service.fetchAchievementWorkbenchTags(
        Array.from({ length: 5001 }, (_, index) => index + 1),
        { client: "std" }
    );
    assert.deepStrictEqual(
        calls.tagsByAchievements.slice(defaultTagBatchOffset).map(([ids]) => ids.length),
        [5000, 1]
    );

    const hiddenTagCallOffset = calls.hiddenAchievements.length;
    const completableHiddenIds = await service.fetchAchievementWorkbenchHiddenTagIds({
        ids: Array.from({ length: 205 }, (_, index) => index + 1),
        tagId: 44,
        client: "std",
    });
    assert.deepStrictEqual(completableHiddenIds, Array.from({ length: 102 }, (_, index) => String((index + 1) * 2)));
    assert.deepStrictEqual(
        calls.hiddenAchievements.slice(hiddenTagCallOffset).map(([, params]) => params),
        [
            { client: "std", page: 1, per: 100, __hidden: 1, tag_id: 44, with_tags: 0 },
            { client: "std", page: 2, per: 100, __hidden: 1, tag_id: 44, with_tags: 0 },
        ],
        "可完成标签集合按接口上限分页查询"
    );
    assert.deepStrictEqual(await service.fetchAchievementWorkbenchHiddenTagIds({
        ids: [1, 2],
        tagId: 45,
        client: "std",
    }), [], "标签没有命中时返回空集合");

    hiddenAchievementResponseOverride = {
        data: { code: 0, msg: "Success", data: { list: [], page: 1, per: 100 } },
    };
    await assert.rejects(
        () => service.fetchAchievementWorkbenchHiddenTagIds({ ids: [1], tagId: 44, client: "std" }),
        /分页格式异常/
    );
    for (const malformedData of [
        { list: [], page: 1, per: 100, total: null, pages: null },
        { list: [], page: 1, per: 100, total: "", pages: "" },
        { list: [], page: 1, per: 100, total: 1, pages: 1 },
    ]) {
        hiddenAchievementResponseOverride = {
            data: { code: 0, msg: "Success", data: malformedData },
        };
        await assert.rejects(
            () => service.fetchAchievementWorkbenchHiddenTagIds({ ids: [1], tagId: 44, client: "std" }),
            /分页格式异常/
        );
    }
    hiddenAchievementResponseOverride = {
        data: {
            code: 0,
            msg: "Success",
            data: { list: [{}], page: 1, per: 100, total: 1, pages: 1 },
        },
    };
    await assert.rejects(
        () => service.fetchAchievementWorkbenchHiddenTagIds({ ids: [1], tagId: 44, client: "std" }),
        /记录格式异常/
    );
    hiddenAchievementResponseOverride = null;

    await assert.rejects(
        () => service.fetchAchievementWorkbenchDifficultyMetrics([500000]),
        /测试错误/
    );
    await assert.rejects(
        () => service.fetchAchievementWorkbenchDifficultyMetrics([500001]),
        /响应格式异常/
    );
    await assert.rejects(
        () => service.fetchAchievementWorkbenchDifficultyMetrics([500002]),
        /响应格式异常/
    );
    for (const id of [500003, 500004, 500005]) {
        await assert.rejects(
            () => service.fetchAchievementWorkbenchDifficultyMetrics([id]),
            /成就难度加载失败/
        );
    }

    const largeTagIds = Array.from({ length: 20001 }, (_, index) => index + 1);
    const tagCallOffset = calls.tagsByAchievements.length;
    await service.fetchAchievementWorkbenchTags(largeTagIds, { client: "std", batchSize: 25000 });
    assert.deepStrictEqual(
        calls.tagsByAchievements.slice(tagCallOffset).map(([ids]) => ids.length),
        [20000, 1]
    );

    const params = { page: 2, per: 10, client: "std" };
    const plans = await service.fetchAchievementWorkbenchLeapPlans(params);
    assert.deepStrictEqual(calls.list, [params]);
    assert.strictEqual(plans.total, 7);
    assert.strictEqual(plans.list[0].id, "8");
    assert.deepStrictEqual(plans.list[0].schema, ["101", "102"]);

    const detail = await service.fetchAchievementWorkbenchLeapPlan(8);
    assert.deepStrictEqual(calls.detail, [8]);
    assert.strictEqual(detail.id, "8");
    assert.deepStrictEqual(detail.schema, ["101", "102"]);

    const payload = {
        title: "冲刺测试",
        client: "std",
        fork_from: 8,
        tag: ["测试"],
        desc: "保留现有接口字段",
        schema: ["101", "102"],
        meta: {
            targetPoints: 100000,
            estimatedMinutes: null,
            cost: { money: null, time: null, luck: null },
        },
    };
    const created = await service.saveAchievementWorkbenchLeapPlan(payload);
    assert.deepStrictEqual(calls.create, [payload]);
    assert.strictEqual(created.id, "21");
    assert.deepStrictEqual(created.meta, payload.meta);

    const updated = await service.saveAchievementWorkbenchLeapPlan(payload, "21");
    assert.deepStrictEqual(calls.update, [["21", {
        title: payload.title,
        meta: payload.meta,
        desc: payload.desc,
        tag: payload.tag,
        schema: payload.schema,
    }]]);
    assert.strictEqual(payload.client, "std");
    assert.strictEqual(payload.fork_from, 8);
    assert.strictEqual(updated.id, "21");
    assert.strictEqual(updated.title, "冲刺测试-已更新");
    assert.deepStrictEqual(updated.meta, payload.meta);

    await service.deleteAchievementWorkbenchLeapPlan("21");
    assert.deepStrictEqual(calls.delete, ["21"]);

    const difficulty = await service.fetchAchievementWorkbenchDifficulty(
        ["101", "102", "103"],
        2,
        { client: "origin" }
    );
    assert.deepStrictEqual(calls.progress, [
        [["101", "102"], { client: "origin" }],
        [["103"], { client: "origin" }],
    ]);
    assert.deepStrictEqual(difficulty, { 101: 1.1, 102: 1.2, 103: null });

    const maps = await service.fetchAchievementWorkbenchMaps("std");
    assert.deepStrictEqual(calls.maps, [{ client: "std", _no_page: 1 }]);
    assert.deepStrictEqual(maps, [
        { id: "101", name: "扬州", regionId: "1", regionName: "中原" },
        { id: "103", name: "成都", regionId: "2", regionName: "巴蜀" },
    ]);

    const hiddenRecords = await service.fetchAchievementWorkbenchRecords({
        ids: ["101", "102"],
        metadata: {
            101: { point: 10, general: 1, visible: true },
            102: { point: 20, general: 1, visible: false },
        },
        client: "std",
        includeHidden: true,
    });
    assert.deepStrictEqual(calls.achievementDetail, [["102", { params: { client: "std" } }]]);
    assert.strictEqual(calls.achievementRecords.at(-1).client, "std");
    assert.deepStrictEqual(
        hiddenRecords.map((record) => [record.id, record.name, record.tier]),
        [
            ["101", "可见成就", "normal"],
            ["102", "隐藏成就", "hidden"],
        ]
    );

    await service.fetchAchievementWorkbenchRecords({ ids: [101], client: "origin" });
    assert.strictEqual(calls.achievementRecords.at(-1).client, "origin");
    await service.searchAchievementWorkbenchRecords({ keyword: "测试", client: "origin" });
    assert.deepStrictEqual(calls.search, [
        { keyword: "测试", scene: "", general: 1, client: "origin", per: 50, page: 1 },
    ]);

    const searchResults = await service.searchAchievementWorkbenchRecords({ keyword: " 五甲 ", mapId: "10", tier: "wujia" });
    assert.deepStrictEqual(calls.search.slice(1), [1, 2].map((page) => ({
        keyword: "五甲", scene: "10", general: 2, client: "std", per: 50, page,
    })), "五甲搜索逐页保留档位、地图和关键词");
    assert.strictEqual(searchResults.length, 51);
    assert.strictEqual(searchResults.at(-1).id, "51", "保留第二页成就，排除其他地图的系列成就");

    const hiddenMetadata = Object.fromEntries(Array.from({ length: 65 }, (_, index) =>
        [String(2000 + index), { point: 20, general: 1, visible: false }]));
    const beforeHiddenRequests = calls.achievementDetail.length;
    const firstPage = Object.keys(hiddenMetadata).slice(0, 20);
    const secondPage = Object.keys(hiddenMetadata).slice(20, 40);
    const beforeBatchRequests = calls.achievementRecords.length;
    const index = await service.fetchAchievementWorkbenchHiddenIndex("std");
    assert.ok(index.length > 0 && index.every((record) => record.id && record.category));
    assert.strictEqual(index.find((record) => record.id === "34").iconId, "2120", "分类首个成就的图标随轻量索引读取");
    assert.ok(index.every((record) => Array.isArray(record.relatedIds)), "关联索引须覆盖完整目录，才能统计关联条数");
    assert.deepStrictEqual(index.find((record) => record.id === "3372").relatedIds,
        ["3373", "3374", "3375", "3376", "3377"], "关联成就从 SubAchievements 索引读取，无需额外请求详情");
    const indexedRecord = await service.fetchAchievementWorkbenchHiddenRecords({
        ids: ["34"],
        metadata: { 34: { point: 35, general: 1, visible: false } },
    });
    assert.strictEqual(indexedRecord[0].map.worldMapId, "6", "批量接口缺失的地图字段由现有隐藏索引补齐");
    const beforeHiddenBatchRequests = calls.hiddenAchievements.length;
    await service.fetchAchievementWorkbenchHiddenRecords({ metadata: hiddenMetadata });
    assert.strictEqual(calls.achievementDetail.length, beforeHiddenRequests, "索引和空页面不能触发详情请求");
    assert.strictEqual(calls.hiddenAchievements.length, beforeHiddenBatchRequests, "空页面不能触发隐藏成就批量请求");
    const [pageRecords] = await Promise.all([
        service.fetchAchievementWorkbenchHiddenRecords({ ids: firstPage, metadata: hiddenMetadata }),
        service.fetchAchievementWorkbenchHiddenRecords({ ids: firstPage, metadata: hiddenMetadata }),
    ]);
    assert.deepStrictEqual(pageRecords.map((record) => record.id), firstPage);
    assert.strictEqual(calls.achievementDetail.length, beforeHiddenRequests, "隐藏页不再逐条请求详情");
    assert.strictEqual(calls.hiddenAchievements.length, beforeHiddenBatchRequests + 1, "首屏20条合并为一次批量请求，并合并并发请求");
    assert.deepStrictEqual(calls.hiddenAchievements[beforeHiddenBatchRequests], [
        { achievement_ids: firstPage.map(Number) },
        { client: "std", page: 1, per: 20, __hidden: 1, with_tags: 1 },
    ]);
    assert.strictEqual(pageRecords[0].shortDescription, `隐藏描述${firstPage[0]}`, "Desc 映射为页面描述");
    assert.strictEqual(pageRecords[0].difficulty, 3, "嵌套难度完成归一化");
    assert.deepStrictEqual(pageRecords[0].tagGroups.schools, ["衍天"], "接口标签完成归一化");
    await service.fetchAchievementWorkbenchHiddenRecords({ ids: secondPage, metadata: hiddenMetadata });
    assert.strictEqual(calls.hiddenAchievements.length, beforeHiddenBatchRequests + 2, "翻页只批量补取新页");
    const completedPage = await service.fetchAchievementWorkbenchHiddenRecords({ ids: firstPage, metadata: hiddenMetadata, completedIds: [firstPage[0]] });
    assert.strictEqual(calls.hiddenAchievements.length, beforeHiddenBatchRequests + 2, "返回已加载页与切换角色不重复请求详情");
    assert.strictEqual(completedPage[0].completed, true);
    assert.strictEqual(pageRecords[0].completed, false, "共享详情不能保存角色状态");
    assert.strictEqual(calls.achievementRecords.length, beforeBatchRequests, "隐藏页不请求会过滤隐藏项的批量详情接口");
    await service.fetchAchievementWorkbenchHiddenRecords({ ids: [firstPage[0]], metadata: hiddenMetadata, client: "origin" });
    assert.strictEqual(calls.hiddenAchievements.at(-1)[1].client, "origin");
    const hiddenRetired = await service.fetchAchievementWorkbenchHiddenRecords({ ids: ["3000"],
        metadata: { 3000: { point: 20, general: 0, visible: false } } });
    assert.deepStrictEqual(hiddenRetired, [], "隐藏列表不加载绝版档位详情");
    const requestsBeforeWujia = calls.hiddenAchievements.length;
    const hiddenWujia = await service.fetchAchievementWorkbenchHiddenRecords({ ids: ["3001"],
        metadata: { 3001: { point: 40, general: 2, visible: false } } });
    assert.deepStrictEqual(hiddenWujia, [], "隐藏列表排除五甲");
    assert.strictEqual(calls.hiddenAchievements.length, requestsBeforeWujia, "隐藏五甲不能触发详情请求");
    const overlappingMetadata = {
        4000: { point: 10, general: 1, visible: false },
        4001: { point: 10, general: 1, visible: false },
    };
    const overlappingRequestOffset = calls.hiddenAchievements.length;
    const [overlappingPage, overlappingSubset] = await Promise.all([
        service.fetchAchievementWorkbenchHiddenRecords({ ids: ["4000", "4001"], metadata: overlappingMetadata }),
        service.fetchAchievementWorkbenchHiddenRecords({ ids: ["4001"], metadata: overlappingMetadata }),
    ]);
    assert.deepStrictEqual(overlappingPage.map((record) => record.id), ["4000", "4001"]);
    assert.deepStrictEqual(overlappingSubset.map((record) => record.id), ["4001"]);
    assert.strictEqual(calls.hiddenAchievements.length - overlappingRequestOffset, 1,
        "部分重叠的并发页面按成就 ID 合并在途请求");
    const missingRequestOffset = calls.hiddenAchievements.length;
    for (let i = 0; i < 2; i++) {
        await assert.rejects(service.fetchAchievementWorkbenchHiddenRecords({ ids: ["999"], metadata: { 999: { point: 10, general: 1, visible: false } } }), /详情不完整/);
    }
    assert.strictEqual(calls.hiddenAchievements.length - missingRequestOffset, 2, "失败应清理缓存并允许重试");

    console.log("Achievement service contract tests passed.");
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
