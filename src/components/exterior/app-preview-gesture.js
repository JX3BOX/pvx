const DISMISS_DISTANCE = 80;
const DISMISS_DIRECTION_RATIO = 1.25;
const DIRECTION_THRESHOLD = 8;
const FIT_SCALE_TOLERANCE = 1.01;
const SETTLE_DURATION = 180;
const BACKDROP_OPACITY = 0.5;

export function bindAppPreviewDismiss(viewer) {
    const { viewer: overlay, canvas, button, footer } = viewer;
    const controls = [button, footer];
    const gestureWindow = overlay.ownerDocument.defaultView;
    let origin = null;
    let offset = 0;
    let fadeDistance = 0;
    let settleAnimations = [];
    let dismissing = false;

    function isAtFitSize() {
        return viewer.viewed && viewer.imageData.ratio <= viewer.initialImageData.ratio * FIT_SCALE_TOLERANCE;
    }

    function fadeOpacity(distance) {
        return 1 - Math.min(distance / fadeDistance, 0.85);
    }

    function backdropColor(opacity) {
        return `rgba(0, 0, 0, ${BACKDROP_OPACITY * opacity})`;
    }

    function setOffset(distance, opacity) {
        offset = distance;
        if (distance) {
            const visibility = opacity ?? fadeOpacity(distance);
            canvas.style.transform = `translateY(${distance}px)`;
            overlay.style.backgroundColor = backdropColor(visibility);
            for (const control of controls) control.style.opacity = String(visibility);
        } else {
            canvas.style.removeProperty("transform");
            overlay.style.removeProperty("background-color");
            for (const control of controls) control.style.removeProperty("opacity");
        }
    }

    function reset() {
        origin = null;
        for (const animation of settleAnimations) {
            animation.onfinish = null;
            animation.cancel();
        }
        settleAnimations = [];
        setOffset(0);
    }

    function start(event) {
        if (event.pointerType !== "touch" || dismissing || viewer.hiding) return;
        reset();
        if (!event.isPrimary || !canvas.contains(event.target)) return;

        const canSwipe = isAtFitSize();
        // 在 Viewer.js 的画布监听前切换，让放大后的单指手势继续用于平移。
        viewer.options.slideOnTouch = canSwipe;
        if (canSwipe) {
            fadeDistance = overlay.clientHeight / 2;
            origin = { id: event.pointerId, x: event.clientX, y: event.clientY, index: viewer.index, dragging: false };
        }
    }

    function move(event) {
        if (event.pointerId !== origin?.id) return;
        if (origin.index !== viewer.index || !isAtFitSize()) {
            reset();
            return;
        }

        const dx = Math.abs(event.clientX - origin.x);
        const dy = event.clientY - origin.y;
        if (!origin.dragging) {
            // 确定方向前先留出少量移动距离，避免 Viewer.js 把下拉时的手指抖动识别为切图。
            if (Math.max(dx, Math.abs(dy)) < DIRECTION_THRESHOLD) {
                event.stopPropagation();
                return;
            }
            if (dy <= dx * DISMISS_DIRECTION_RATIO) {
                origin = null;
                return;
            }
            origin.dragging = true;
            viewer.pointerMoved = true;
        }

        event.stopPropagation();
        setOffset(Math.max(0, dy));
    }

    function finish(event) {
        if (event.pointerId !== origin?.id) return;
        const { y, index, dragging } = origin;
        origin = null;
        if (!dragging) return;

        // Viewer.js 仍会清理该指针，但已经接管的下拉无需再模拟点击或双击。
        viewer.action = false;
        dismissing = event.type !== "pointercancel" && index === viewer.index && isAtFitSize()
            && event.clientY - y >= DISMISS_DISTANCE;

        const from = offset;
        const to = dismissing ? overlay.clientHeight : 0;
        const fromOpacity = fadeOpacity(from);
        const toOpacity = dismissing ? 0 : 1;
        setOffset(to, toOpacity);
        const reduceMotion = gestureWindow.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const timing = { duration: reduceMotion ? 0 : SETTLE_DURATION, easing: "cubic-bezier(.2, .8, .25, 1)" };
        const slide = canvas.animate(
            [{ transform: `translateY(${from}px)` }, { transform: `translateY(${to}px)` }],
            timing
        );
        const fade = overlay.animate(
            [{ backgroundColor: backdropColor(fromOpacity) }, { backgroundColor: backdropColor(toOpacity) }],
            timing
        );
        const controlFades = controls.map((control) => control.animate([{ opacity: fromOpacity }, { opacity: toOpacity }], timing));
        settleAnimations = [slide, fade, ...controlFades];
        slide.onfinish = () => {
            settleAnimations = [];
            if (dismissing) viewer.hide(true);
        };
    }

    overlay.addEventListener("pointerdown", start, true);
    gestureWindow.addEventListener("pointermove", move, true);
    gestureWindow.addEventListener("pointerup", finish, true);
    gestureWindow.addEventListener("pointercancel", finish, true);
    return () => {
        overlay.removeEventListener("pointerdown", start, true);
        gestureWindow.removeEventListener("pointermove", move, true);
        gestureWindow.removeEventListener("pointerup", finish, true);
        gestureWindow.removeEventListener("pointercancel", finish, true);
        reset();
    };
}
