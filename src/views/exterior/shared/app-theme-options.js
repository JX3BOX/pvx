export default {
    computed: {
        appThemeClass() {
            return this.$route.query.__theme === "dark" ? "m-ext-app-dark" : "m-ext-app-light";
        },
    },
};
