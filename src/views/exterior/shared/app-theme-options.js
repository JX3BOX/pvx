export default {
    computed: {
        isApp() {
            return this.$route.query.__env === "app";
        },
        appTheme() {
            return this.$route.query.__theme === "dark" ? "dark" : "light";
        },
        appThemeClass() {
            return "m-ext-app-" + this.appTheme;
        },
    },
};
