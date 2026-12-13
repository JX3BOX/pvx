const assert = require("node:assert/strict");
const vm = require("node:vm");
const babel = require("@babel/core");

async function verify(env) {
    const requests = [];
    const catalogQueries = [];
    let session = "7:1";
    let assetRequests = 0;
    let level = 4;
    let now = Date.now();
    const storage = new Map();
    const body = { code: 0, data: { total: 0, list: [] } };
    const cms = Object.fromEntries(["get", "post", "put"].map(method => [
        method, async (path, payload) => {
            requests.push({ method, path, payload });
            return { data: body };
        },
    ]));
    const modules = {
        "@jx3box/jx3box-common/js/api": { $cms: () => cms },
        "@jx3box/jx3box-common/js/user": {
            isLogin: () => session !== null,
            getAsset: async () => {
                assetRequests++;
                return { experience: level };
            },
            getLevel: experience => experience,
        },
        "@jx3box/jx3box-common/js/utils": {}, "@/components/exterior/meta": { DOMAIN_META: {}, pickExteriorCover: () => "" },
        "./exterior": { getCurrentAuthSessionKey: () => session, getExteriorsList: async params => {
            catalogQueries.push(params);
            return { list: [{ key: "bundle_1", name: "盘龙凤舞礼盒", aliases: ["红盒子"], tradable_item: false },
                { key: "bundle_2", name: "另一套礼盒", aliases: ["大礼盒"], tradable_item: true }] };
        } },
    };
    const { code } = babel.transformFileSync("src/service/exterior-market.js", {
        babelrc: false, configFile: false, plugins: ["@babel/plugin-transform-modules-commonjs"],
    });
    const service = {};
    vm.runInNewContext(code, {
        exports: service,
        process: { env: { NODE_ENV: env } },
        require: id => modules[id],
        Date: { now: () => now },
        localStorage: {
            getItem: key => storage.get(key) ?? null,
            setItem: (key, value) => storage.set(key, value),
        },
    });
    assert.equal(await service.getPublishLevel(), 4);
    assert.equal(await service.getPublishLevel(), 4);
    assert.equal(assetRequests, 1);
    now += 5 * 60 * 1000;
    level = 5;
    assert.equal(await service.getPublishLevel(), 5);
    assert.equal(assetRequests, 2);
    session = "8:2";
    level = 3;
    assert.equal(await service.getPublishLevel(), 3);
    assert.equal(assetRequests, 3);
    session = null;
    assert.equal(await service.getPublishLevel(), 0);
    assert.equal(assetRequests, 3);
    session = "7:3";
    const choices = await service.searchSaleExteriors("红盒子");
    assert.equal(catalogQueries[0].keyword, "红盒子");
    assert.equal(catalogQueries[0].tradable, undefined);
    assert.equal(choices[0].aliases[0], "红盒子");
    assert.equal(choices[0].tradable, false);
    assert.equal(choices[1].tradable, true);
    await service.saveSale({ name: "礼盒", exteriorKey: "bundle_1", price: 100, qq: "DEMO" });
    assert.equal(requests[0].method, "post");
    assert.equal(requests[0].path, "/api/cms/post");
    assert.equal(requests[0].payload.post_type, "exterior_sale");
    assert.equal(requests[0].payload.meta_1, "bundle_1");
    assert.equal(requests[0].payload.post_meta.price, 100);
    await service.searchMarket({ exteriorKey: "bundle_1", keyword: "同城", server: "梦江南", page: 2 });
    await service.searchMarket({ mine: true, keyword: "同城", server: "梦江南" });
    assert.equal(requests[1].path, "/api/cms/posts");
    assert.equal(requests[1].payload.params.type, "exterior_sale");
    assert.equal(requests[1].payload.params.meta_1, "bundle_1");
    assert.equal(requests[1].payload.params.search, "同城");
    assert.equal(requests[1].payload.params.server, "梦江南");
    assert.equal(requests[1].payload.params.page, 2);
    assert.equal(requests[1].payload.params.subtype, "active");
    assert.equal(requests[2].path, "/api/cms/posts/my");
    assert.equal(requests[2].payload.params.type, "exterior_sale");
    assert.equal(requests[2].payload.params.search, "同城");
    assert.equal(requests[2].payload.params.server, "梦江南");
    await service.saveSale({ price: 90 }, 22);
    await service.changeSaleStatus({ id: 22 }, "sold");
    await service.changeSaleStatus({ id: 22 }, "withdrawn");
    for (const call of requests.slice(3)) {
        assert.equal(call.path, "/api/cms/post/22");
        assert.equal(call.method, "put");
        assert.equal(call.payload.visible, undefined);
    }
    assert.equal(requests[4].payload.post_subtype, "sold");
    assert.equal(requests[5].payload.post_subtype, "withdrawn");
    body.data = {
        hit: true,
        matches: [{ id: 1, platform: "wechat", account: "test_wechat", reason_type: "scam", summary: "微信测试记录" }],
    };
    const wechatRisk = await service.lookupRisk("wechat", " test_wechat ");
    assert.equal(wechatRisk.summary, "微信测试记录");
    assert.equal(wechatRisk.reasonLabel, "诈骗跑路");
    assert.equal(requests.at(-1).path, "/api/cms/pvx/exterior/blacklist/check");
    assert.deepEqual(JSON.parse(JSON.stringify(requests.at(-1).payload.params)), {
        platform: "wechat",
        account: "test_wechat",
    });
    body.data = {
        hit: true,
        matches: [{ id: 2, platform: "qq", account: "0123456", reason_type: "impersonate", summary: "QQ 测试记录" }],
    };
    const qqRisk = await service.lookupRisk("qq", "0123456");
    assert.equal(qqRisk.summary, "QQ 测试记录");
    assert.equal(qqRisk.reasonLabel, "冒充担保 / 中介");
    assert.deepEqual(JSON.parse(JSON.stringify(requests.at(-1).payload.params)), {
        platform: "qq",
        account: "0123456",
    });
    body.data = { hit: false, matches: [] };
    assert.equal(await service.lookupRisk("qq", "123456"), null);
    await assert.rejects(service.lookupRisk("alipay", "bad@example.com"), /仅支持查询 QQ 和微信号/);
    const disclaimer = "第一段免责声明。\n\n第二段免责声明。";
    body.data = { html: disclaimer };
    assert.equal(await service.getMarketDisclaimer(), disclaimer);
    assert.equal(requests.at(-1).path, "/api/cms/breadcrumb/exterior_market_tip");
    body.data = null;
    assert.equal(await service.getMarketDisclaimer(), "");
    await assert.rejects(service.lookupRisk("qq", "0123456"), /暂不可用/);
    body.code = 1;
    body.msg = "发布失败";
    await assert.rejects(service.saveSale({ name: "礼盒" }), /发布失败/);
}
Promise.all(["development", "production"].map(verify)).then(() => console.log("开发和生产 CMS 卖单合同通过"));
