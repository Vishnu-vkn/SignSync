'use client';

import { useEffect, useRef } from 'react';
import { DrawingUtils, HandLandmarker, HandLandmarkerResult, NormalizedRect } from '@mediapipe/tasks-vision';

type HandOverlayProps = {
  handRects: NormalizedRect[] | null;
  handLandmarks: HandLandmarkerResult['landmarks'] | null;
  videoRef: React.RefObject<HTMLVideoElement>;
  isMirrored?: boolean;
};

export function HandBoundingBox({ handRects, handLandmarks, videoRef, isMirrored = false }: HandOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    
    if (!canvas || !video) {
        if(canvas) {
            const ctx = canvas.getContext('2d');
            if(ctx) ctx.clearRect(0,0,canvas.width, canvas.height);
        }
        return;
    }
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    canvas.width = video.clientWidth;
    canvas.height = video.clientHeight;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (handLandmarks && handLandmarks.length > 0) {
        const drawingUtils = new DrawingUtils(ctx);
        for (const landmarks of handLandmarks) {
            // Flip the landmarks horizontally to match the mirrored video feed
            const finalLandmarks = isMirrored ? landmarks.map(landmark => ({ ...landmark, x: 1 - landmark.x })) : landmarks;
            
            drawingUtils.drawConnectors(finalLandmarks, HandLandmarker.HAND_CONNECTIONS, { color: 'hsl(var(--primary))', lineWidth: 2 });
            drawingUtils.drawLandmarks(finalLandmarks, { color: 'hsl(var(--accent))', radius: 3 });
        }
    }

    if (!handRects) return;
    
    const videoWidth = video.clientWidth;
    const videoHeight = video.clientHeight;

    for (const handRect of handRects) {
      // The video is flipped horizontally, so we must flip our X coordinates.
      const rectXCenter = isMirrored ? (1 - handRect.xCenter) * videoWidth : handRect.xCenter * videoWidth;
      
      const rectWidth = handRect.width * videoWidth;
      const rectHeight = handRect.height * videoHeight;
      const rectX = rectXCenter - rectWidth / 2;
      const rectY = (handRect.yCenter * videoHeight) - rectHeight / 2;

      ctx.strokeStyle = 'hsl(var(--primary) / 0.5)';
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.strokeRect(rectX, rectY, rectWidth, rectHeight);
    }

  }, [handRects, handLandmarks, videoRef, isMirrored]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute top-0 left-0 w-full h-full pointer-events-none"
    />
  );
}
