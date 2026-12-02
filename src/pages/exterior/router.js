import { createRouter, createWebHistory } from "vue-router";

import { ElMessage } from "element-plus";
import User from "@jx3box/jx3box-common/js/user";
import { tGlobal as t } from "@jx3box/jx3box-ui/i18n";

let catalogScrollPosition;

function isCatalogList(route) {
    return route.name === "exterior-list" && !route.query.id;
}

const router = createRouter({
    history: createWebHistory("/exterior/"),
    routes: [
        {
            name: "exterior-list",
            path: "/",
            component: () => import("@/views/exterior/List.vue"),
            meta: { i18n: { title: "pages.index.ui.menus.exterior" } },
        },
        {
            name: "exterior-house",
            path: "/house",
            component: () => import("@/views/exterior/House.vue"),
            meta: { i18n: { title: "exterior.warehouse.title" } },
        },
        {
            name: "exterior-studio",
            path: "/studio",
            async beforeEnter(to, from) {
                try {
                    if (User.isLogin() && await User.isPRO()) return true;
                    ElMessage.warning(t("exteriorStudio.proRequired"));
                } catch {
                    ElMessage.error(t("exteriorStudio.proCheckFailed"));
                }
                return from.matched.length ? false : { name: "exterior-list", replace: true };
            },
            component: () => import("@/views/exterior/Studio.vue"),
            meta: { i18n: { title: "exterior.studio.title" } },
        },
    ],
    scrollBehavior(to, from, savedPosition) {
        if (savedPosition) return savedPosition;
        if (isCatalogList(to) && from.name === "exterior-list" && from.query.id && catalogScrollPosition) {
            return catalogScrollPosition;
        }
        if (to.name !== from.name || to.query.id !== from.query.id) return { top: 0 };
    },
});

router.beforeResolve((to, from) => {
    if (isCatalogList(from) && !isCatalogList(to)) {
        catalogScrollPosition =
            to.name === "exterior-list" ? { left: window.scrollX, top: window.scrollY } : undefined;
    }
});

export default router;
