
"use client";

import { Card } from '@/components/ui/card';
import { useEffect, useState, useRef } from 'react';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { cn } from '@/lib/utils';
import { Loader2, VideoOff } from 'lucide-react';
import { DetectionOverlay } from './detection-overlay';
import { HandBoundingBox } from './hand-bounding-box';
import type { NormalizedRect, HandLandmarkerResult } from '@mediapipe/tasks-vision';
import type { ConversionMode, SignLanguage } from '@/lib/constants';

type VideoFeedsProps = {
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  peerConnected: boolean;
  hasCameraPermission?: boolean;
  localVideoRef: React.RefObject<HTMLVideoElement>;
  remoteVideoRef: React.RefObject<HTMLVideoElement>;
  detection: string | null;
  handRects: NormalizedRect[] | null;
  handLandmarks: HandLandmarkerResult['landmarks'] | null;
  conversionMode: ConversionMode | null;
  isVideoOff: boolean;
  isDetectionActive: boolean;
  isPracticeMode: boolean;
  user1Lang: SignLanguage;
};

export function VideoFeeds({ 
    localStream, 
    remoteStream, 
    peerConnected, 
    hasCameraPermission, 
    localVideoRef,
    remoteVideoRef,
    detection,
    handRects,
    handLandmarks,
    conversionMode,
    isVideoOff,
    isDetectionActive,
    isPracticeMode,
    user1Lang,
}: VideoFeedsProps) {
    const [mainView, setMainView] = useState<'user' | 'peer'>(peerConnected ? 'peer' : 'user');

    useEffect(() => {
        if(peerConnected) {
            setMainView('peer');
        } else {
            setMainView('user');
        }
    }, [peerConnected]);
    
    // Attach local stream to its video element. Re-run when view is switched or video is toggled.
    useEffect(() => {
        const videoEl = localVideoRef.current;
        if (videoEl && localStream && !isVideoOff) {
            if (videoEl.srcObject !== localStream) {
                videoEl.srcObject = localStream;
            }
            videoEl.play().catch(e => {
                if (e.name !== 'AbortError') {
                    console.error("Error playing local stream", e);
                }
            });
        }
    }, [localStream, localVideoRef, mainView, isVideoOff]);

    // Attach remote stream to its video element. Re-run when view is switched.
    useEffect(() => {
        const videoEl = remoteVideoRef.current;
        if (videoEl && remoteStream) {
             if (videoEl.srcObject !== remoteStream) {
                videoEl.srcObject = remoteStream;
            }
            videoEl.play().catch(e => {
                if (e.name !== 'AbortError') {
                    console.error("Error playing remote stream", e);
                }
            });
        } else if (videoEl && !remoteStream) {
            videoEl.srcObject = null;
        }
    }, [remoteStream, remoteVideoRef, mainView]);


    const toggleView = () => {
        if (!peerConnected) return;
        setMainView(current => (current === 'user' ? 'peer' : 'user'));
    };

    const UserVideo = (
        <div className="relative w-full h-full group">
            {isVideoOff ? (
                <div className="w-full h-full flex items-center justify-center bg-black rounded-xl">
                    <VideoOff className="h-12 w-12 text-muted-foreground" />
                </div>
            ) : (
                <>
                    <video
                        ref={localVideoRef}
                        className="w-full h-full object-cover transform -scale-x-100 rounded-xl"
                        autoPlay
                        muted
                        playsInline
                    />
                    {isPracticeMode && isDetectionActive && (
                        <>
                            <DetectionOverlay detection={detection} mode={conversionMode} language={user1Lang} />
                            <HandBoundingBox handRects={handRects} handLandmarks={handLandmarks} videoRef={localVideoRef} isMirrored={true} />
                        </>
                    )}
                </>
            )}
            <div className="absolute bottom-2 left-2 bg-black/50 text-white px-2 py-0.5 text-xs rounded-md font-semibold">You</div>
        </div>
    );

    const PeerVideo = (
        <div className="relative w-full h-full group">
             { remoteStream && remoteStream.active ?
             (
                <>
                    {!isPracticeMode && isDetectionActive && <DetectionOverlay detection={detection} mode={conversionMode} language={user1Lang} />}
                    <video
                        ref={remoteVideoRef}
                        className="w-full h-full object-cover rounded-xl"
                        autoPlay
                        playsInline
                    />
                    {!isPracticeMode && isDetectionActive && <HandBoundingBox handRects={handRects} handLandmarks={handLandmarks} videoRef={remoteVideoRef} isMirrored={false} />}
                </>
             )
                :
                <div className="absolute inset-0 bg-muted flex flex-col items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /><p className="text-muted-foreground mt-2">Waiting for peer to connect...</p></div>
            }
             { remoteStream && remoteStream.active && <div className="absolute bottom-2 left-2 bg-black/50 text-white px-2 py-0.5 text-xs rounded-md font-semibold">Peer</div>}
        </div>
    );

    const MainViewContent = mainView === 'user' ? UserVideo : PeerVideo;
    const PipViewContent = mainView === 'user' ? PeerVideo : UserVideo;

    return (
        <div className="w-full relative flex-1 min-h-0">
            { hasCameraPermission !== false ? (
              <>
                <Card
                  className={cn(
                      "w-full h-full overflow-hidden shadow-lg rounded-xl bg-black",
                      peerConnected && "cursor-pointer"
                  )}
                  onClick={toggleView}
                >
                    {MainViewContent}
                </Card>

                {peerConnected && (
                    <Card
                        className="absolute top-4 right-4 w-1/3 max-w-64 aspect-video overflow-hidden shadow-lg rounded-xl border-4 border-background bg-black cursor-pointer"
                        onClick={toggleView}
                    >
                        {PipViewContent}
                    </Card>
                )}
              </>
            ) : (
                <div className="absolute inset-0 flex items-center justify-center p-2 text-center bg-background/90 rounded-xl">
                    <Alert variant="destructive">
                        <AlertTitle className="mb-1">Camera Error</AlertTitle>
                        <AlertDescription>
                            Please allow camera access.
                        </AlertDescription>
                    </Alert>
                </div>
            )}
        </div>
    );
}
