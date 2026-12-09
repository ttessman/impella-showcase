import { useEffect, useRef } from "react";
import { MathUtils, type Camera, Quaternion, Vector3 } from "three";

// Apply a user-controlled offset after the scene computes its authored camera pose.
export function useRidgeCameraDrag(
  canvas: HTMLCanvasElement,
  camera: Camera,
  invalidate: () => void,
  view: string | undefined,
  canOrbit: boolean,
  resetRequest: number,
  reducedMotion: boolean,
  onViewAdjustedChange?: (adjusted: boolean) => void,
) {
  const offset = useRef({ panX: 0, panY: 0, yaw: 0, pitch: 0, logZoom: 0 });
  const reportedAdjustment = useRef<boolean | undefined>(undefined);
  const lastReset = useRef(resetRequest);
  const reset = useRef<{ from: typeof offset.current; elapsed: number } | null>(
    null,
  );
  useEffect(() => {
    if (resetRequest === lastReset.current) return;
    lastReset.current = resetRequest;
    reset.current = { from: { ...offset.current }, elapsed: 0 };
    invalidate();
  }, [resetRequest, invalidate]);
  useEffect(() => {
    reset.current = null;
    offset.current = { panX: 0, panY: 0, yaw: 0, pitch: 0, logZoom: 0 };
    if (view === undefined) return;
    let pointer: number | undefined;
    let touchOrigin: { x: number; y: number; spread: number } | undefined;
    let lastX = 0,
      lastY = 0;
    let dragged = false,
      orbit = false;
    function finish() {
      const id = pointer;
      pointer = undefined;
      touchOrigin = undefined;
      if (id !== undefined && canvas.hasPointerCapture(id))
        canvas.releasePointerCapture(id);
      canvas.classList.remove("is-dragging");
    }
    function down(event: PointerEvent) {
      if (
        event.pointerType !== "mouse" ||
        event.button !== 0 ||
        pointer !== undefined ||
        touchOrigin
      )
        return;
      dragged = false;
      orbit = event.ctrlKey;
      if (orbit && !canOrbit) return;
      pointer = event.pointerId;
      lastX = event.clientX;
      lastY = event.clientY;
      canvas.setPointerCapture(pointer);
    }
    function dragBy(dx: number, dy: number, orbitView: boolean) {
      if (!dragged && Math.hypot(dx, dy) < 4) return false;
      dragged = true;
      reset.current = null;
      canvas.classList.add("is-dragging");
      const height = Math.max(1, canvas.clientHeight);
      const pose = offset.current;
      if (orbitView) {
        pose.yaw -= (dx * Math.PI) / height;
        pose.pitch = MathUtils.clamp(
          pose.pitch - (dy * Math.PI) / height,
          -0.7,
          0.7,
        );
      } else {
        const limit = canOrbit ? 1.5 : 6;
        pose.panX = MathUtils.clamp(
          pose.panX - (dx * limit * 3) / height,
          -limit,
          limit,
        );
        pose.panY = MathUtils.clamp(
          pose.panY + (dy * limit * 3) / height,
          -limit,
          limit,
        );
      }
      invalidate();
      return true;
    }
    function move(event: PointerEvent) {
      if (pointer !== event.pointerId) return;
      if (dragBy(event.clientX - lastX, event.clientY - lastY, orbit)) {
        lastX = event.clientX;
        lastY = event.clientY;
      }
    }
    function touchCenter(touches: TouchList) {
      if (touches.length < 2) return undefined;
      const points = Array.from(touches);
      let x = 0;
      let y = 0;
      for (const touch of points) {
        x += touch.clientX;
        y += touch.clientY;
      }
      x /= points.length;
      y /= points.length;
      const spread = points.reduce(
        (sum, touch) => sum + Math.hypot(touch.clientX - x, touch.clientY - y),
        0,
      ) / points.length;
      return { x, y, spread: Math.max(1, spread) };
    }
    function touchStart(event: TouchEvent) {
      if (pointer !== undefined) return;
      if (event.targetTouches.length === 1) dragged = false;
      touchOrigin = touchCenter(event.targetTouches);
      if (touchOrigin && event.cancelable) event.preventDefault();
    }
    function touchMove(event: TouchEvent) {
      const center = touchCenter(event.targetTouches);
      if (!touchOrigin || !center || !event.cancelable) return;
      // Leave single-finger scrolling and taps to the browser.
      event.preventDefault();
      const dx = center.x - touchOrigin.x;
      const dy = center.y - touchOrigin.y;
      const spreadChange = center.spread - touchOrigin.spread;
      const zooming = Math.abs(spreadChange) >= (dragged ? 1 : 3);
      const moving = (dx !== 0 || dy !== 0) && dragBy(dx, dy, canOrbit);
      if (zooming) {
        dragged = true;
        reset.current = null;
        canvas.classList.add("is-dragging");
        offset.current.logZoom = MathUtils.clamp(
          offset.current.logZoom + Math.log(center.spread / touchOrigin.spread),
          Math.log(0.65),
          Math.log(1.8),
        );
        invalidate();
      }
      if (moving || zooming) touchOrigin = center;
    }
    function touchEnd(event: TouchEvent) {
      if (!touchOrigin) return;
      touchOrigin = touchCenter(event.targetTouches);
      if (!touchOrigin) canvas.classList.remove("is-dragging");
    }
    function up(event: PointerEvent) {
      if (event.pointerId === pointer) finish();
    }
    function click(event: MouseEvent) {
      if (dragged || event.ctrlKey) {
        event.preventDefault();
        event.stopPropagation();
      }
      dragged = false;
    }
    function contextMenu(event: MouseEvent) {
      if (event.ctrlKey) event.preventDefault();
    }
    canvas.classList.add("is-draggable");
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("lostpointercapture", up);
    canvas.addEventListener("touchstart", touchStart, { passive: false });
    canvas.addEventListener("touchmove", touchMove, { passive: false });
    canvas.addEventListener("touchend", touchEnd);
    canvas.addEventListener("touchcancel", touchEnd);
    canvas.addEventListener("click", click, true);
    canvas.addEventListener("contextmenu", contextMenu);
    window.addEventListener("blur", finish);
    return () => {
      finish();
      canvas.classList.remove("is-draggable");
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("lostpointercapture", up);
      canvas.removeEventListener("touchstart", touchStart);
      canvas.removeEventListener("touchmove", touchMove);
      canvas.removeEventListener("touchend", touchEnd);
      canvas.removeEventListener("touchcancel", touchEnd);
      canvas.removeEventListener("click", click, true);
      canvas.removeEventListener("contextmenu", contextMenu);
      window.removeEventListener("blur", finish);
    };
  }, [canvas, invalidate, view, canOrbit]);

  return (aim: Vector3, pivot: Vector3, dt: number) => {
    if (reset.current) {
      const animation = reset.current;
      animation.elapsed += dt;
      const remaining = reducedMotion
        ? 0
        : 1 - MathUtils.smootherstep(animation.elapsed, 0, 0.45);
      const pose = offset.current;
      pose.panX = remaining * animation.from.panX;
      pose.panY = remaining * animation.from.panY;
      pose.pitch = remaining * animation.from.pitch;
      pose.logZoom = remaining * animation.from.logZoom;
      pose.yaw =
        remaining *
        (MathUtils.euclideanModulo(animation.from.yaw + Math.PI, 2 * Math.PI) -
          Math.PI);
      if (remaining > 0) invalidate();
      else reset.current = null;
    }
    const { panX, panY, pitch, yaw, logZoom } = offset.current;
    const zoom = Math.exp(logZoom);
    const adjusted = Math.max(Math.abs(panX), Math.abs(panY), Math.abs(pitch), Math.abs(Math.sin(yaw / 2)), Math.abs(logZoom)) > 0.00001;
    if (reportedAdjustment.current !== adjusted) {
      reportedAdjustment.current = adjusted;
      onViewAdjustedChange?.(adjusted);
    }
    if (!panX && !panY && !pitch && !yaw) return zoom;
    const translation = new Vector3(panX, panY, 0).applyQuaternion(
      camera.quaternion,
    );
    camera.position.add(translation);
    aim.add(translation);
    if (!pitch && !yaw) return zoom;
    const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const rotation = new Quaternion()
      .setFromAxisAngle(camera.up, yaw)
      .multiply(new Quaternion().setFromAxisAngle(right, pitch));
    camera.position.sub(pivot).applyQuaternion(rotation).add(pivot);
    aim.sub(pivot).applyQuaternion(rotation).add(pivot);
    camera.quaternion.premultiply(rotation);
    return zoom;
  };
}
