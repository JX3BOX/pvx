const pages = {
    // 含首页、奇遇珍卷、资历宝典
    index: {
        title: "休闲栏目",
        entry: "src/main.js",
        template: "public/index.html",
        filename: "index.html",
    },

    face: {
        title: "捏脸数据",
        entry: "src/pages/face/index.js",
        template: "public/index.html",
        filename: "face/index.html",
    },
    body: {
        title: "体型数据",
        entry: "src/pages/body/index.js",
        template: "public/index.html",
        filename: "body/index.html",
    },
    homeland: {
        title: "家园蓝图",
        entry: "src/pages/homeland/index.js",
        template: "public/index.html",
        filename: "homeland/index.html",
    },

    adventure: {
        title: "奇遇大全",
        entry: "src/pages/adventure/index.js",
        template: "public/index.html",
        filename: "adventure/index.html",
    },
    exterior: {
        title: "外观大全",
        entry: "src/pages/exterior/index.js",
        template: "public/index.html",
        filename: "exterior/index.html",
    },
    pet: {
        title: "宠物大全",
        entry: "src/pages/pet/index.js",
        template: "public/index.html",
        filename: "pet/index.html",
    },
    horse: {
        title: "坐骑大全",
        entry: "src/pages/horse/index.js",
        template: "public/index.html",
        filename: "horse/index.html",
    },
    furniture: {
        title: "家具大全",
        entry: "src/pages/furniture/index.js",
        template: "public/index.html",
        filename: "furniture/index.html",
    },
    reputation: {
        title: "声望大全",
        entry: "src/pages/reputation/index.js",
        template: "public/index.html",
        filename: "reputation/index.html",
    },
    book: {
        title: "书籍大全",
        entry: "src/pages/book/index.js",
        template: "public/index.html",
        filename: "book/index.html",
    },

    exam: {
        title: "剑三考试",
        entry: "src/pages/exam/index.js",
        template: "public/index.html",
        filename: "exam/index.html",
    },
    keju: {
        title: "科举大全",
        entry: "src/pages/keju/index.js",
        template: "public/index.html",
        filename: "keju/index.html",
    },
    pvg: {
        title: "商贾奇才",
        entry: "src/pages/pvg/index.js",
        template: "public/index.html",
        filename: "pvg/index.html",
    },
    qqbot: {
        title: "QQBot PVX",
        entry: "src/pages/qqbot/index.js",
        template: "public/index.html",
        filename: "qqbot/index.html",
    },
    questsection: {
        title: "剑侠录",
        entry: "src/pages/questsection/index.js",
        template: "public/index.html",
        filename: "questsection/index.html",
    },
    partner: {
        title: "红尘侠影",
        entry: "src/pages/partner/index.js",
        template: "public/index.html",
        filename: "partner/index.html",
    },
};

const path = require("path");
const fs = require("fs");
const webpack = require("webpack");
const autoprefixer = require("autoprefixer");
const tailwindPostcss = require("@tailwindcss/postcss");
const commonDomains = require("@jx3box/jx3box-common/data/jx3box.json");
const postcssConfig = path.resolve(__dirname, "./postcss.config.js");
const tailwindEntry = path.resolve(__dirname, "./src/assets/css/tailwind.css");

// 本地联调和发布包可能同版本但能力不同，按实际 SDK 的构建产物决定画质菜单。
function exteriorQualities() {
    const sdk = process.env.JX3BOX_EXTERIOR_SDK;
    if (sdk) {
        const file = path.resolve(sdk, "dist/browser/qualities.json");
        if (fs.existsSync(file)) return require(file);
    } else {
        try {
            return require("@jx3box/jx3box-exterior/qualities.json");
        } catch (error) {
            if (error.code !== "ERR_PACKAGE_PATH_NOT_EXPORTED") throw error;
        }
    }
    // 0.4.4 发布包尚未导出档位清单。
    return ["auto", "high", "medium", "low"];
}

module.exports = {
    productionSourceMap: false,
    transpileDependencies: true,
    //❤️ define path for static files ~
    publicPath: process.env.BUILD_PREVIEW
        ? "/" + process.env.APP_NAME
        : process.env.NODE_ENV === "development"
        ? "/"
        : process.env.STATIC_PATH + "/" + process.env.APP_NAME,

    //🌈多页面配置，详见 https://cli.vuejs.org/zh/config/#pages
    pages: pages,

    //⚛️ Proxy ~
    devServer: {
        host: "localhost",
        // 与 @jx3box/jx3box-common/js/api.js 对齐：
        // 本地开发开启 `VUE_APP_PROXY_ENABLE=1` 后，会把请求 baseURL 切到 `${VUE_APP_PROXY_PREFIX}/${serviceKey}`
        proxy: buildEnvProxy(),
        // 多页面 + vue-router history 模式：直接打开 `/pvg/manufacture` 这类地址时，
        // 需要回退到对应页面的 `index.html`，否则 Express 会返回 `Cannot GET ...` 404
        historyApiFallback: {
            disableDotRule: true,
            rewrites: buildHistoryApiFallbackRewrites(pages),
        },
        setupMiddlewares(middlewares) {
            middlewares.unshift({
                name: "exterior-entry-redirect",
                middleware(request, response, next) {
                    if (request.method !== "GET" && request.method !== "HEAD") return next();
                    const location = request.url.replace(/^\/pvx(?=\/exterior(?:\/house)?\/?(?:\?|$))/, "");
                    if (location === request.url) return next();
                    response.writeHead(302, { Location: location, "Cache-Control": "no-store" });
                    response.end();
                },
            });
            if (process.env.NODE_ENV === "development" && process.env.PVX_EXTERIOR_MOCK === "1") {
                const exteriorPreviewMiddleware = require("./scripts/dev-exterior-mock");
                middlewares.unshift({
                    name: "exterior-local-preview",
                    middleware: exteriorPreviewMiddleware(process.env.VUE_APP_PROXY_PREFIX || "/__proxy"),
                });
            }
            return middlewares;
        },
        allowedHosts: "all",
        port: process.env.DEV_PORT || 12028,
    },

    // 依赖包（element-plus/theme-chalk 等）会输出大量 Sass deprecation 警告
    // 这些不是运行错误，开启 quietDeps 让它们不刷屏（只保留项目自身的警告）
    css: {
        loaderOptions: {
            sass: {
                sassOptions: {
                    quietDeps: true,
                },
            },
            scss: {
                sassOptions: {
                    quietDeps: true,
                },
            },
        },
    },

    // 过滤依赖包里的已知兼容性 warning（不影响运行，但会刷屏）
    configureWebpack: {
        stats: {
            warningsFilter: [/node_modules[\\\\/]+@jx3box[\\\\/]+jx3box-common[\\\\/]+/],
        },
        plugins: [
            new webpack.DefinePlugin({
                // 全局注入，用于 JS 或其他代码中
                __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false,
                __EXTERIOR_QUALITIES__: JSON.stringify(exteriorQualities()),
                __EXTERIOR_DEV_GALLERY__: process.env.BUILD_PREVIEW === "1" && process.env.NODE_ENV === "development",
            }),
        ],
    },

    //❤️ Webpack configuration
    chainWebpack: (config) => {
        //💝 in-line small imgs ~
        config.module.rule("images").set("parser", {
            dataUrlCondition: {
                maxSize: 4 * 1024, // 4KiB
            },
        });

        // 3D 外观渲染核心已预打包为现代 ESM，保留 import.meta.url 与原生运行时资产路径。
        const sdk = process.env.JX3BOX_EXTERIOR_SDK;
        const exteriorPkg = sdk ? path.resolve(sdk, "dist/browser") : /node_modules[\\/]@jx3box[\\/]jx3box-exterior/;
        if (sdk) {
            // 与 service-build 共用本地 SDK 构建，确保主入口、Vue 和两个 Worker 来自同一份产物。
            if (!fs.existsSync(path.join(exteriorPkg, "mesh-cloth-worker.js"))) {
                throw new Error("请先在 JX3BOX_EXTERIOR_SDK 指向的目录运行 npm run build，生成网格布料 Worker");
            }
            for (const [entry, file] of [
                ["", "index.js"],
                ["/worker", "worker.js"],
                ["/vue", "vue/index.js"],
                ["/vue/style.css", "vue/style.css"],
            ]) {
                config.resolve.alias.set("@jx3box/jx3box-exterior" + entry + "$", path.join(exteriorPkg, file));
            }
        }
        config.module.rule("js").exclude.add(exteriorPkg);
        config.module
            .rule("exterior-camera")
            .test(/dist[\\/]browser[\\/](?:index|preview-worker)\.js$/)
            .include.add(exteriorPkg)
            .end()
            .use("exterior-camera")
            .loader(path.resolve(__dirname, "scripts/exterior-camera-loader.js"));
        config.module
            .rule("exterior-assets")
            .test(/\.(filamat|wasm)$/)
            .include.add(exteriorPkg)
            .end()
            .type("asset/resource")
            .set("generator", {
                filename: "exterior-runtime/[name].[contenthash:8][ext]",
            });
        config.module
            .rule("exterior-runtime-mjs")
            .test(/dist[\\/]browser[\\/]runtime[\\/].*\.mjs$/)
            .include.add(exteriorPkg)
            .end()
            .type("asset/resource")
            .set("generator", {
                filename: "exterior-runtime/[name].[contenthash:8][ext]",
            });
        config.module
            .rule("exterior-workers")
            .test(/dist[\\/]browser[\\/].*-worker\.js$/)
            .include.add(exteriorPkg)
            .end()
            .type("asset/resource")
            .set("generator", {
                filename: "exterior-runtime/[name].[contenthash:8][ext]",
            });

        // 💝 quick svg ~
        config.module
            .rule("svg")
            .exclude.add(path.join(__dirname, "src/assets/img/icon")) // 排除自定义svg目录
            .end();
        config.module
            .rule("icons") // 新规则
            .test(/\.svg$/)
            .include.add(path.join(__dirname, "src/assets/img/icon")) // 新规则应用于我们存放svg的目录
            .end()
            .use("svg-sprite-loader") // 用sprite-loader接卸
            .loader("svg-sprite-loader")
            .options({
                symbolId: "icon-[name]",
            })
            .end();

        //💝 in-line svg imgs ~
        config.module.rule("vue").use("vue-svg-inline-loader").loader("vue-svg-inline-loader");

        //💖 import common less var * mixin ~
        const types = ["vue-modules", "vue", "normal-modules", "normal"];
        types.forEach((type) => addStyleResource(config.module.rule("less").oneOf(type)));

        // 依赖包源码可能携带仅供其自身开发使用的 PostCSS 配置。
        // 统一指定本项目配置，避免构建 node_modules 源码时误加载依赖包的 devDependencies。
        const styleRules = ["css", "postcss", "scss", "sass", "less", "stylus"];
        styleRules.forEach((styleRule) => {
            types.forEach((type) => {
                config.module
                    .rule(styleRule)
                    .oneOf(type)
                    .use("postcss-loader")
                    .tap((options = {}) => ({
                        ...options,
                        postcssOptions: {
                            config: postcssConfig,
                        },
                    }));
            });
        });

        // Tailwind v4 只处理唯一入口，普通 CSS/Less 不进入其增量缓存。
        types.forEach((type) => {
            config.module
                .rule("css")
                .oneOf(type)
                .use("postcss-loader")
                .tap((options = {}) => ({
                    ...options,
                    postcssOptions: (loaderContext) => ({
                        plugins: [
                            ...(path.resolve(loaderContext.resourcePath) === tailwindEntry ? [tailwindPostcss()] : []),
                            autoprefixer,
                        ],
                    }),
                }));
        });

        config.externals = {
            tinyMCE: "tinyMCE",
        };
    },
};

// 注入全局样式资源（变量、mixin 等）
// 本地css/var.less、mixin.less会覆盖node_modules里的同名文件，方便定制化
// 注意此类文件都是变量和mixin函数，不要写全局样式，否则可能会被重复注入多次
function addStyleResource(rule) {
    const preload_styles = [
        path.resolve(__dirname, "./node_modules/@jx3box/jx3box-common/css/var.less"),
        path.resolve(__dirname, "./node_modules/@jx3box/jx3box-common/css/mixin.less"),
        // 本项目自定义变量/混入（路径在 src 下）
        path.resolve(__dirname, "./src/assets/css/var.less"),
        path.resolve(__dirname, "./src/assets/css/mixin.less"),
        path.resolve(__dirname, "./node_modules/csslab/base.less"),
    ].filter((p) => fs.existsSync(p));
    rule.use("style-resource").loader("style-resources-loader").options({
        patterns: preload_styles,
    });
}

function normalizeTarget(value) {
    if (!value) return "";
    const trimmed = String(value).trim();
    if (!trimmed) return "";
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed.replace(/^\/+/, "")}`;
}

function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildEnvProxy() {
    const nodeEnv = String(process.env.NODE_ENV || "").toLowerCase();
    if (nodeEnv && nodeEnv !== "development") return {};

    // Vue CLI 加载 .env 的时机/覆盖关系可能导致这里读不到或读到意外值：
    // - 明确设置为 false 才禁用
    // - 未设置/无法读取时，仍然生成代理（仅在 devServer 生效）
    const rawEnabled = String(process.env.VUE_APP_PROXY_ENABLE || "").toLowerCase();
    const disabled = ["0", "false", "no", "off"].includes(rawEnabled);
    if (disabled) return {};

    const prefix = process.env.VUE_APP_PROXY_PREFIX || "/__proxy";
    const mk = (serviceKey, target) => {
        const normalized = normalizeTarget(target);
        if (!normalized) return {};
        const context = `${prefix}/${serviceKey}`;
        const contextRe = new RegExp(`^${escapeRegExp(context)}`);
        return {
            [context]: {
                target: normalized,
                changeOrigin: true,
                secure: false,
                cookieDomainRewrite: "",
                pathRewrite: (p) => p.replace(contextRe, ""),
                onProxyReq: (request) => {
                    // 本地开发时避免把 localhost 的来源头转发给上游，
                    // 某些支付/会员接口会直接按 Origin/Referer 拒绝请求。
                    request.setHeader("origin", "");
                    request.setHeader("referer", "");
                },
            },
        };
    };

    const serviceTargets = {
        cms: process.env.VUE_APP_CMS_API || commonDomains.__cms,
        next: process.env.VUE_APP_NEXT_API || commonDomains.__next,
        team: process.env.VUE_APP_TEAM_API || commonDomains.__team,
        pay: process.env.VUE_APP_PAY_API || commonDomains.__pay,
        lua: process.env.VUE_APP_LUA_API || commonDomains.__lua,
        node: process.env.VUE_APP_NODE_API || commonDomains.__node,
        helper: process.env.VUE_APP_HELPER_API || commonDomains.__helperUrl,
        pull: process.env.VUE_APP_PULL_API || commonDomains.__pull,
    };

    return Object.keys(serviceTargets).reduce((acc, key) => Object.assign(acc, mk(key, serviceTargets[key])), {});
}

function buildHistoryApiFallbackRewrites(pages) {
    // 主站入口（index）在本项目里实际挂在 `/pvx/`（见 `src/router/index.js`）
    const rewrites = [{ from: /^\/pvx(?:\/.*)?$/, to: "/index.html" }];

    // 其他子应用：`/<pageName>/...` -> `/<pageName>/index.html`
    Object.keys(pages || {})
        .filter((name) => name && name !== "index")
        .forEach((name) => {
            rewrites.push({
                from: new RegExp(`^/${escapeRegExp(name)}(?:/.*)?$`),
                to: `/${name}/index.html`,
            });
        });

    return rewrites;
}
