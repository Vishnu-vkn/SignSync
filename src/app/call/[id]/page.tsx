
'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AppSidebar } from '@/components/app-sidebar';
import { VideoFeeds } from '@/components/video-feeds';
import { CallControls } from '@/components/call-controls';
import { ConversionOutput } from '@/components/conversion-output';
import { Button } from '@/components/ui/button';
import { Loader2, Settings } from 'lucide-react';
import { SIGN_LANGUAGES, type SignLanguage, type ConversionMode } from '@/lib/constants';
import { useToast } from '@/hooks/use-toast';
import { useDoc, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { arrayRemove, arrayUnion, doc, getDoc, setDoc, updateDoc, collection, onSnapshot, addDoc, getDocs, writeBatch, CollectionReference, Firestore, DocumentReference } from 'firebase/firestore';
import { JoinRequestDialog } from '@/components/join-request-dialog';
import type { Call } from '@/lib/firebase-types';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { detector } from '@/lib/detector';
import { type Detection } from '@/lib/hand-gesture-detector';
import type { NormalizedRect, HandLandmarkerResult } from '@mediapipe/tasks-vision';
import { useUserProfile } from '@/hooks/use-user-profile';
import { useDebounce } from 'use-debounce';
import { transcribeSignLanguageToText } from '@/ai/flows/transcribe-sign-language-to-text';
import { convertSignToSignWithImageOverlay } from '@/ai/flows/convert-sign-to-sign-with-image-overlay';

async function deleteSubcollection(firestore: Firestore, collectionRef: CollectionReference) {
    const querySnapshot = await getDocs(collectionRef);
    const batch = writeBatch(firestore);
    querySnapshot.forEach((doc) => {
        batch.delete(doc.ref);
    });
    await batch.commit();
};

export default function CallPage() {
    const params = useParams();
    const callId = params.id as string;
    const { user, isUserLoading } = useUser();
    const { userProfile, isLoading: isProfileLoading } = useUserProfile();
    const router = useRouter();

    const [hasMounted, setHasMounted] = useState(false);
    
    const [user1Lang, setUser1Lang] = useState<SignLanguage>('ASL'); // local user
    const [user2Lang, setUser2Lang] = useState<SignLanguage | null>(null); // peer
    
    const [conversionMode, setConversionMode] = useState<ConversionMode | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);
    const [transcription, setTranscription] = useState('');
    const [signImages, setSignImages] = useState<string[]>([]);
    
    const [isCalling, setIsCalling] = useState(false);
    const [isJoining, setIsJoining] = useState(false);
    const [isCreator, setIsCreator] = useState(false);
    const [joinRequests, setJoinRequests] = useState<Call['pendingRequests']>([]);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    
    const [localStream, setLocalStream] = useState<MediaStream | null>(null);
    const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
    const [hasCameraPermission, setHasCameraPermission] = useState<boolean | undefined>(undefined);
    const [isMuted, setIsMuted] = useState(false);
    const [isVideoOff, setIsVideoOff] = useState(false);
    const [peerDisconnected, setPeerDisconnected] = useState(false);
    
    const wasPeerConnected = useRef(false);
    const peerConnection = useRef<RTCPeerConnection | null>(null);
    const localVideoRef = useRef<HTMLVideoElement>(null);
    const remoteVideoRef = useRef<HTMLVideoElement>(null);

    const [detectedSign, setDetectedSign] = useState<string | null>(null);
    const [handRects, setHandRects] = useState<NormalizedRect[] | null>(null);
    const [handLandmarks, setHandLandmarks] = useState<HandLandmarkerResult['landmarks'] | null>(null);

    const { toast } = useToast();
    const firestore = useFirestore();

    const isCreatorRef = useRef(isCreator);
    useEffect(() => {
        isCreatorRef.current = isCreator;
    }, [isCreator]);

    const callDocRef = useMemoFirebase(() => {
      if (!firestore || !callId) return null;
      return doc(firestore, 'calls', callId);
    }, [firestore, callId]);

    const { data: callData, isLoading: isCallLoading } = useDoc<Call>(callDocRef as DocumentReference<Call> | null | undefined);
    
    const peerConnected = callData ? callData.participants.length > 1 : false;
    
    // AI state
    const [debouncedSign] = useDebounce(detectedSign, 500); // Debounce sign for 500ms
    const wordBuffer = useRef('');
    const wordTimeout = useRef<NodeJS.Timeout | null>(null);

    const isPracticeMode = isCalling && !peerConnected;
    const conversionIsNeeded = isCalling && peerConnected && user1Lang !== user2Lang;
    const isDetectionActive = isPracticeMode || conversionIsNeeded;

    // Load custom gestures for current user or demo guest
    useEffect(() => {
        if (firestore) {
            const effectiveId = user?.uid || 'demo-guest-user';
            detector.loadCustomGestures(effectiveId, firestore);
        }
    }, [user, firestore]);

    // Auth Check
    useEffect(() => {
        if (!isUserLoading && !user) {
          router.replace('/login');
        }
    }, [user, isUserLoading, router]);

    // Set local user language from profile
    useEffect(() => {
        if (userProfile) {
            setUser1Lang(userProfile.preferredSignLanguage);
        }
    }, [userProfile]);

    useEffect(() => {
        setHasMounted(true);
        return () => {
            detector.stop();
        }
    }, []);
    
    const handleEndCall = useCallback(() => {
        router.push('/dashboard');
    }, [router]);
    
    // Call status management
    useEffect(() => {
        if (!callData || isCallLoading || !user || !userProfile) return;

        if (callData.status === 'ended' && callData.creatorId !== user.uid) {
            toast({ title: "Call Ended", description: "The host has ended the call." });
            router.push('/dashboard');
            return;
        }
        
        const amICreator = callData.creatorId === user.uid;
        setIsCreator(amICreator);
        
        if (amICreator) {
            setJoinRequests(callData.pendingRequests);
        }

        const amIParticipant = callData.participants.includes(user.uid);

        if (amIParticipant) {
            if (!isCalling) {
                setIsCalling(true);
                setIsJoining(false); 
            }
            if (!amICreator) {
                const creatorLangRequest = callData.creatorLang;
                if(creatorLangRequest){
                    setUser2Lang(creatorLangRequest);
                }
            }
        } 
        else if (!isJoining) {
             setIsJoining(true);
             const amIPending = callData.pendingRequests.some(req => req.userId === user.uid);
             if(!amIPending) { 
                  updateDoc(callDocRef as DocumentReference, {
                      pendingRequests: arrayUnion({ userId: user.uid, userName: userProfile.username, lang: userProfile.preferredSignLanguage })
                  });
             }
        }

    }, [callData, isCallLoading, user, userProfile, callDocRef, router, toast, isCalling, isJoining]);

    // This effect handles the entire WebRTC call lifecycle.
    useEffect(() => {
        if (!isCalling || !firestore || !callDocRef) {
            return;
        }
    
        const servers = { iceServers: [{ urls: ['stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'] }] };
        const pc = new RTCPeerConnection(servers);
        peerConnection.current = pc;
    
        const unsubscribers: (() => void)[] = [];
        let localStreamForCleanup: MediaStream | null = null;
    
        const startCall = async () => {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
                localStreamForCleanup = stream;
                setLocalStream(stream);
                setHasCameraPermission(true);
    
                stream.getTracks().forEach(track => {
                    pc.addTrack(track, stream);
                });
    
                pc.ontrack = (event) => {
                    setRemoteStream(event.streams[0]);
                };
    
                pc.onconnectionstatechange = () => {
                    if (pc.connectionState === 'connected') {
                        wasPeerConnected.current = true;
                        setPeerDisconnected(false);
                    } else if ((pc.connectionState === 'disconnected' || pc.connectionState === 'failed') && wasPeerConnected.current) {
                        setPeerDisconnected(true);
                        setRemoteStream(null);
                    }
                };
    
                const offerCandidatesRef = collection(callDocRef, 'offerCandidates');
                const answerCandidatesRef = collection(callDocRef, 'answerCandidates');
                const iceCandidateQueue: RTCIceCandidateInit[] = [];
    
                pc.onicecandidate = event => {
                    if (event.candidate) {
                        const candidatesRef = isCreatorRef.current ? offerCandidatesRef : answerCandidatesRef;
                        addDoc(candidatesRef, event.candidate.toJSON());
                    }
                };
    
                const processIceQueue = () => {
                    while (iceCandidateQueue.length > 0) {
                        const candidate = iceCandidateQueue.shift();
                        if (candidate) {
                             if (pc.signalingState !== 'closed') {
                                pc.addIceCandidate(candidate).catch(e => console.error('Error adding queued ICE candidate', e));
                            }
                        }
                    }
                };
    
                const remoteCandidatesRef = isCreatorRef.current ? answerCandidatesRef : offerCandidatesRef;
                unsubscribers.push(
                    onSnapshot(remoteCandidatesRef, (snapshot) => {
                        snapshot.docChanges().forEach((change) => {
                            if (change.type === 'added') {
                                const candidate = new RTCIceCandidate(change.doc.data());
                                if (pc.remoteDescription) {
                                     if (pc.signalingState !== 'closed') {
                                        pc.addIceCandidate(candidate).catch(e => console.error('Error adding received ICE candidate', e));
                                    }
                                } else {
                                    iceCandidateQueue.push(candidate);
                                }
                            }
                        });
                    })
                );
    
                if (isCreatorRef.current) {
                    unsubscribers.push(
                        onSnapshot(callDocRef, async (docSnap) => {
                            const data = docSnap.data();
                            if (pc.signalingState !== 'closed' && !pc.currentRemoteDescription && data?.answer) {
                                try {
                                    await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
                                    processIceQueue();
                                } catch (e) {
                                    console.error("Error setting creator's remote description", e);
                                }
                            }
                        })
                    );
    
                    const offer = await pc.createOffer();
                    await pc.setLocalDescription(offer);
                    if (pc.localDescription) {
                        await updateDoc(callDocRef, { offer: pc.localDescription.toJSON(), status: 'active' });
                    }
    
                } else { // Joiner logic
                    unsubscribers.push(
                        onSnapshot(callDocRef, async (docSnap) => {
                            const data = docSnap.data();
                            if (pc.signalingState !== 'closed' && !pc.currentRemoteDescription && data?.offer) {
                                try {
                                    await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
                                    processIceQueue();
                                    const answer = await pc.createAnswer();
                                    await pc.setLocalDescription(answer);
                                    if(pc.localDescription){
                                        await updateDoc(callDocRef, { answer: pc.localDescription.toJSON() });
                                    }
                                } catch (e) {
                                     console.error("Error as joiner:", e);
                                }
                            }
                        })
                    );
                }
            } catch (error) {
                console.error('Error accessing camera:', error);
                setHasCameraPermission(false);
                toast({
                    variant: 'destructive',
                    title: 'Camera Access Denied',
                    description: 'Please enable camera permissions in your browser settings.',
                });
                router.push('/dashboard');
            }
        };
    
        startCall();
    
        // Return cleanup function
        return () => {
            unsubscribers.forEach(unsub => unsub());
            if (localStreamForCleanup) {
                localStreamForCleanup.getTracks().forEach(track => track.stop());
            }
            if (peerConnection.current) {
                peerConnection.current.close();
                peerConnection.current = null;
            }

            // Consolidated Firestore cleanup
            if (isCreatorRef.current && callDocRef && firestore) {
                getDoc(callDocRef).then(async (callSnap) => {
                    if (callSnap.exists() && callSnap.data().status !== 'ended') {
                        const offerCandidatesRef = collection(callDocRef, 'offerCandidates');
                        const answerCandidatesRef = collection(callDocRef, 'answerCandidates');
                        await deleteSubcollection(firestore, offerCandidatesRef);
                        await deleteSubcollection(firestore, answerCandidatesRef);
                        await updateDoc(callDocRef, { status: 'ended', offer: null, answer: null, participants: [], pendingRequests: [] });
                    }
                }).catch(error => {
                    console.error("Error during creator cleanup:", error);
                });
            } else if (callDocRef && user) {
                updateDoc(callDocRef, { participants: arrayRemove(user.uid) }).catch(error => {
                    console.error("Error during joiner cleanup:", error);
                });
            }
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isCalling]);

    // Detection setup
    useEffect(() => {
        const setupDetector = async () => {
            detector.stop();

            if (isPracticeMode && detector.isLoaded() && localVideoRef.current && localStream) {
                if (!conversionMode) setConversionMode('text');
                
                const languageToDetect = user1Lang;
                const numHands = languageToDetect === 'ISL' ? 2 : 1;
                await detector.setNumHands(numHands);

                detector.start(localVideoRef.current, (detection: Detection | null) => {
                    if (detection) {
                        setDetectedSign(detection.gesture);
                        setHandRects(detection.rects);
                        setHandLandmarks(detection.landmarks);
                    } else { 
                        setDetectedSign(null); setHandRects(null); setHandLandmarks(null); 
                    }
                }, languageToDetect, true); // Local video is mirrored

            } else if (conversionIsNeeded && user2Lang && detector.isLoaded() && remoteVideoRef.current && remoteStream) {
                 if (!conversionMode) setConversionMode('text');
                
                const languageToDetect = user2Lang;
                const numHands = languageToDetect === 'ISL' ? 2 : 1;
                await detector.setNumHands(numHands);

                detector.start(remoteVideoRef.current, (detection: Detection | null) => {
                     if (detection) {
                        setDetectedSign(detection.gesture);
                        setHandRects(detection.rects);
                        setHandLandmarks(detection.landmarks);
                    } else { 
                        setDetectedSign(null); setHandRects(null); setHandLandmarks(null); 
                    }
                }, languageToDetect, false); // Remote video is not mirrored

            } else {
                setDetectedSign(null);
                setHandRects(null);
                setHandLandmarks(null);
            }
        }
        
        setupDetector();
        
        return () => { 
            detector.stop(); 
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isPracticeMode, conversionIsNeeded, user1Lang, user2Lang, localStream, remoteStream]);
    
    // AI Processing logic
    useEffect(() => {
        if (!debouncedSign || !isDetectionActive) return;

        const processSign = async () => {
            setIsProcessing(true);

            if (wordTimeout.current) clearTimeout(wordTimeout.current);

            try {
                const result = await transcribeSignLanguageToText({
                    sign: debouncedSign,
                    currentText: wordBuffer.current,
                });
                wordBuffer.current = result.transcription;
            } catch (error) {
                console.error("Transcription failed", error);
                toast({ title: 'Transcription Failed', variant: 'destructive' });
                setIsProcessing(false);
                return;
            }

            setTranscription(prev => {
                const parts = prev.split(' ');
                parts[parts.length - 1] = wordBuffer.current;
                return parts.join(' ');
            });
            setSignImages([]);


            wordTimeout.current = setTimeout(async () => {
                const completedWord = wordBuffer.current.trim();
                if (completedWord) {
                    setTranscription(prev => prev.trim() + ' ');
                    wordBuffer.current = '';

                    if (conversionMode === 'signs') {
                         try {
                            const conversionResult = await convertSignToSignWithImageOverlay({
                                text: completedWord,
                                targetLanguage: user1Lang, // Convert to the LOCAL user's language
                            });
                             if (conversionResult && conversionResult.signs) {
                                const images = conversionResult.signs.map(char => `/images/${user1Lang}/${char.toUpperCase()}.png`);
                                setSignImages(images);
                            }
                         } catch (error) {
                             console.error("Sign image conversion failed", error);
                             toast({ title: 'Sign Conversion Failed', variant: 'destructive' });
                         }
                    }
                }
            }, 2000);

            setIsProcessing(false);
        };

        processSign();

        return () => {
             if (wordTimeout.current) clearTimeout(wordTimeout.current);
        }

    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [debouncedSign, isDetectionActive, conversionMode, user1Lang, toast]);

    const handleRequestResponse = async (requestingUserId: string, accept: boolean) => {
        if (!callDocRef || !firestore) return;
        const request = joinRequests.find(r => r.userId === requestingUserId);
        if (!request) return;

        if (accept) {
            await updateDoc(callDocRef, {
                pendingRequests: arrayRemove(request),
                participants: arrayUnion(requestingUserId)
            });
            setUser2Lang(request.lang);
        } else {
             await updateDoc(callDocRef, { pendingRequests: arrayRemove(request) });
        }
    };

    const user1LangLabel = useMemo(() => SIGN_LANGUAGES.find(lang => lang.value === user1Lang)?.label, [user1Lang]);
    const user2LangLabel = useMemo(() => SIGN_LANGUAGES.find(lang => lang.value === user2Lang)?.label, [user2Lang]);

    const toggleMute = useCallback(() => {
      if (!localStream) return;
      localStream.getAudioTracks().forEach(track => { track.enabled = !track.enabled; });
      setIsMuted(prev => !prev);
    }, [localStream]);

    const toggleVideo = useCallback(() => {
        if (!localStream) return;
        localStream.getVideoTracks().forEach(track => { track.enabled = !track.enabled; });
        setIsVideoOff(prev => !prev);
    }, [localStream]);

    if (isUserLoading || isProfileLoading || !hasMounted) {
        return (
            <div className="h-svh w-full flex items-center justify-center bg-background">
                <Loader2 className="w-12 h-12 animate-spin text-primary" />
            </div>
        );
    }
    
    if (isJoining) {
        return (
            <div className="flex-1 flex items-center justify-center h-screen">
                <div className="flex flex-col items-center gap-4 text-lg">
                    <Loader2 className="w-12 h-12 animate-spin text-primary" />
                    <p>Requesting to join call...</p>
                    <p className="text-muted-foreground text-sm">Waiting for the host to let you in.</p>
                </div>
            </div>
        )
    }

    return (
        <Sheet open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
            <div className="h-svh bg-background text-foreground font-body overflow-hidden flex flex-col">
                <main className="flex-1 flex flex-col relative min-h-0">
                    <div className="flex-1 flex flex-col p-4 md:p-6 gap-6 relative min-h-0">
                        <div className="absolute top-4 right-4 z-10">
                            <SheetTrigger asChild>
                                <Button variant="outline" size="icon">
                                    <Settings className="h-5 w-5" />
                                </Button>
                            </SheetTrigger>
                        </div>
                        <VideoFeeds 
                            localStream={localStream} 
                            remoteStream={remoteStream} 
                            peerConnected={peerConnected}
                            hasCameraPermission={hasCameraPermission}
                            localVideoRef={localVideoRef}
                            remoteVideoRef={remoteVideoRef}
                            detection={detectedSign}
                            handRects={handRects}
                            handLandmarks={handLandmarks}
                            conversionMode={conversionMode}
                            isVideoOff={isVideoOff}
                            isDetectionActive={isDetectionActive}
                            isPracticeMode={isPracticeMode}
                            user1Lang={user1Lang}
                        />

                        <ConversionOutput 
                            mode={conversionMode} 
                            transcription={transcription} 
                            signImages={signImages} 
                            isProcessing={isProcessing} 
                        />
                    </div>
                    <footer className="p-4 sm:p-6 border-t bg-card/80 backdrop-blur-sm">
                        <CallControls 
                            onEndCall={handleEndCall}
                            isMuted={isMuted}
                            onToggleMute={toggleMute}
                            isVideoOff={isVideoOff}
                            onToggleVideo={toggleVideo}
                        />
                    </footer>
                    
                    {isCreator && joinRequests.map(req => (
                        <JoinRequestDialog key={req.userId} request={req} onResponse={handleRequestResponse} />
                    ))}

                    {peerDisconnected && (
                        <AlertDialog open={peerDisconnected} onOpenChange={setPeerDisconnected}>
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                    <AlertDialogTitle>Peer Disconnected</AlertDialogTitle>
                                    <AlertDialogDescription>The other user has left. You can wait or end the call.</AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel onClick={() => setPeerDisconnected(false)}>Wait</AlertDialogCancel>
                                    <AlertDialogAction onClick={handleEndCall}>End Call</AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    )}
                </main>
            </div>
            <SheetContent className="w-full max-w-sm md:max-w-md p-0 flex flex-col">
                <SheetHeader className="p-4 md:p-6 border-b flex-shrink-0">
                    <SheetTitle className={cn("text-xl font-bold font-headline flex items-center justify-between")}>
                        <span className="flex items-center gap-2"> <Settings className="h-6 w-6"/> Call Settings </span>
                    </SheetTitle>
                </SheetHeader>
                <div className="flex-1 overflow-y-auto">
                    <AppSidebar 
                        user1Lang={user1Lang}
                        user1LangLabel={user1LangLabel}
                        user2LangLabel={user2LangLabel}
                        conversionNeeded={conversionIsNeeded}
                        conversionMode={conversionMode}
                        setConversionMode={setConversionMode}
                        isCalling={isCalling}
                        callId={callId}
                    />
                </div>
            </SheetContent>
        </Sheet>
    );
}
