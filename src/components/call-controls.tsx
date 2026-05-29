
"use client";
import { Button } from '@/components/ui/button';
import { PhoneOff, Mic, Video, MicOff, VideoOff } from 'lucide-react';

type CallControlsProps = {
  onEndCall: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  isVideoOff: boolean;
  onToggleVideo: () => void;
};

export function CallControls({ onEndCall, isMuted, onToggleMute, isVideoOff, onToggleVideo }: CallControlsProps) {
    return (
        <div className="flex justify-center items-center gap-4">
            <Button variant="outline" size="icon" className="h-12 w-12 rounded-full" onClick={onToggleMute}>
                {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                <span className="sr-only">Toggle Microphone</span>
            </Button>
            <Button variant="outline" size="icon" className="h-12 w-12 rounded-full" onClick={onToggleVideo}>
                {isVideoOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
                <span className="sr-only">Toggle Camera</span>
            </Button>
            
            <Button
                variant="destructive"
                size="lg"
                onClick={onEndCall}
                className="rounded-full w-20 h-14"
            >
                <PhoneOff />
                <span className="sr-only">End Call</span>
            </Button>
        </div>
    );
}
