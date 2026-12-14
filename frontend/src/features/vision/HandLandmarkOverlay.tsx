import { useEffect, useRef, RefObject } from 'react';
import { DetectedHandState } from '../../types/gesture';
import { HAND_LANDMARK_CONNECTIONS } from '../../services/vision/gestureEngine';

export interface HandLandmarkOverlayProps {
  hands: DetectedHandState[];
  active: boolean;
  videoRef: RefObject<HTMLVideoElement>;
}

const FINGERTIP_INDICES = new Set([4, 8, 12, 16, 20]);

/**
 * Renders 21 MediaPipe hand landmarks over the mirrored webcam self-view canvas.
 * Compensates for CSS object-cover cropping so landmarks align accurately with 4:3 and 16:9 feeds.
 */
export function HandLandmarkOverlay({
  hands,
  active,
  videoRef,
}: HandLandmarkOverlayProps) {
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

    if (!active || hands.length === 0) {
      return;
    }

    // Match object-cover projection of the underlying <video>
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

    for (const hand of hands) {
      const pts = hand.landmarks;
      if (pts.length < 21) continue;

      // Skeleton connections
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.75)';
      ctx.beginPath();
      for (const [startIdx, endIdx] of HAND_LANDMARK_CONNECTIONS) {
        const a = pts[startIdx];
        const b = pts[endIdx];
        ctx.moveTo(offsetX + a.x * drawW, offsetY + a.y * drawH);
        ctx.lineTo(offsetX + b.x * drawW, offsetY + b.y * drawH);
      }
      ctx.stroke();

      // Landmark joints
      for (let i = 0; i < pts.length; i++) {
        const pt = pts[i];
        const px = offsetX + pt.x * drawW;
        const py = offsetY + pt.y * drawH;
        const isTip = FINGERTIP_INDICES.has(i);

        ctx.beginPath();
        ctx.arc(px, py, isTip ? 3.2 : 2.1, 0, Math.PI * 2);
        ctx.fillStyle = isTip ? 'rgba(167, 139, 250, 0.95)' : 'rgba(99, 102, 241, 0.9)';
        ctx.fill();

        if (isTip) {
          ctx.beginPath();
          ctx.arc(px, py, 1.1, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
          ctx.fill();
        }
      }
    }
  }, [hands, active, videoRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full transform -scale-x-100 transition-opacity duration-200"
    />
  );
}
