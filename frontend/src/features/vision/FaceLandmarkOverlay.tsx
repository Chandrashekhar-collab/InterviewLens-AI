import { useEffect, useRef, RefObject } from 'react';
import { HeadLandmarkGuidePoints } from '../../types/headOrientation';

export interface FaceLandmarkOverlayProps {
  guidePoints: HeadLandmarkGuidePoints | null;
  active: boolean;
  videoRef: RefObject<HTMLVideoElement>;
}

/**
 * Optional minimal facial alignment overlay drawn over the mirrored webcam self-view.
 * Renders only a subtle face oval contour, eye corner markers, and nose/chin axis reference
 * without obstructing the presenter's face.
 */
export function FaceLandmarkOverlay({
  guidePoints,
  active,
  videoRef,
}: FaceLandmarkOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;

    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.round(width * dpr);
    const targetH = Math.round(height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    if (!active || !guidePoints || guidePoints.ovalPoints.length === 0) {
      return;
    }

    // Match object-cover video projection so normalized landmarks align across 4:3 and 16:9 cameras
    const video = videoRef.current;
    const videoW = video?.videoWidth || width;
    const videoH = video?.videoHeight || height;
    const videoRatio = videoW / videoH;
    const boxRatio = width / height;

    let drawW = width;
    let drawH = height;
    let offsetX = 0;
    let offsetY = 0;

    if (videoRatio > boxRatio) {
      drawW = height * videoRatio;
      offsetX = (width - drawW) / 2;
    } else {
      drawH = width / videoRatio;
      offsetY = (height - drawH) / 2;
    }

    const toPx = (pt: { x: number; y: number }) => ({
      x: offsetX + pt.x * drawW,
      y: offsetY + pt.y * drawH,
    });

    // Subtle face oval contour
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    guidePoints.ovalPoints.forEach((pt, idx) => {
      const p = toPx(pt);
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.stroke();

    // Subtle eye alignment markers
    for (const eye of guidePoints.eyePoints) {
      const p = toPx(eye);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(22, 163, 74, 0.85)';
      ctx.fill();
    }

    // Subtle nose tip marker
    if (guidePoints.noseTip) {
      const p = toPx(guidePoints.noseTip);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.fill();
    }

    // Subtle chin marker
    if (guidePoints.chinPoint) {
      const p = toPx(guidePoints.chinPoint);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(209, 213, 219, 0.75)';
      ctx.fill();
    }
  }, [guidePoints, active, videoRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full transform -scale-x-100 transition-opacity duration-200"
    />
  );
}
