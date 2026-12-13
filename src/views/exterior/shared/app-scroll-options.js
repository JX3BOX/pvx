// 外观大全和黑市共享手势与滚动监听，分页和刷新由各列表处理。
export default {
    data() {
        return { pullOrigin: null, pullDistance: 0, pullThreshold: 64 };
    },
    activated() {
        if (this.moreButton) this.observeMore(this.moreButton);
    },
    deactivated() {
        this.cancelPull();
        this.moreObserver?.disconnect();
    },
    beforeUnmount() {
        this.moreObserver?.disconnect();
    },
    methods: {
        goAppBack() {
            if (window.parent !== window) {
                window.parent.postMessage({ type: "jx3box:webview-close" }, "*");
            } else if (window.history.length > 1) {
                this.$router.back();
            } else {
                window.location.assign("/pvx/");
            }
        },
        startPull(event) {
            if (window.scrollY > 0 || this.pullBlocked || this.refreshing || event.touches.length !== 1) return;
            const { clientX, clientY } = event.touches[0];
            this.pullOrigin = { x: clientX, y: clientY };
        },
        movePull(event) {
            if (!this.pullOrigin) return;
            const { clientX, clientY } = event.touches[0];
            const dy = clientY - this.pullOrigin.y;
            if (event.touches.length !== 1 || dy < 0 || Math.abs(clientX - this.pullOrigin.x) > dy || window.scrollY > 0) {
                this.cancelPull();
                return;
            }
            if (dy && event.cancelable) event.preventDefault();
            this.pullDistance = Math.min(100, dy);
        },
        finishPull() {
            const shouldRefresh = this.pullDistance >= this.pullThreshold;
            this.cancelPull();
            if (shouldRefresh) this.refreshCatalog();
        },
        cancelPull() {
            this.pullOrigin = null;
            this.pullDistance = 0;
        },
        observeMore(button) {
            this.moreButton = button;
            if (!button) {
                this.moreObserver?.disconnect();
                return;
            }
            if (!this.moreObserver && typeof IntersectionObserver !== "undefined") {
                this.moreObserver = new IntersectionObserver(([entry]) => {
                    if (entry.isIntersecting && entry.target === this.moreButton && entry.target.isConnected) this.loadMore();
                }, { rootMargin: "0px 0px 120px" });
            }
            this.moreObserver?.observe(button);
        },
    },
};
