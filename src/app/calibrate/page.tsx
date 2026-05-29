
'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useUser, useFirestore } from '@/firebase';
import { doc, setDoc, collection, getDocs } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { SIGN_LANGUAGES, type SignLanguage } from '@/lib/constants';
import { Loader2, ArrowLeft, Camera, Keyboard, CheckCircle2, UserCircle, RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { detector } from '@/lib/detector';
import { HandBoundingBox } from '@/components/hand-bounding-box';
import type { Detection } from '@/lib/hand-gesture-detector';
import { cn } from '@/lib/utils';
import type { NormalizedRect, HandLandmarkerResult } from '@mediapipe/tasks-vision';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const GUEST_DEMO_ID = 'demo-guest-user';

export default function CalibratePage() {
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const router = useRouter();
  const { toast } = useToast();

  const [selectedLang, setSelectedLang] = useState<SignLanguage>('ASL');
  const [selectedLetter, setSelectedLetter] = useState<string>('A');
  const [calibratedLetters, setCalibratedLetters] = useState<Set<string>>(new Set());
  const [isSaving, setIsSaving] = useState(false);
  
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [handRects, setHandRects] = useState<NormalizedRect[] | null>(null);
  const [handLandmarks, setHandLandmarks] = useState<HandLandmarkerResult['landmarks'] | null>(null);
  const currentDetection = useRef<Detection | null>(null);

  const effectiveUserId = user?.uid || GUEST_DEMO_ID;

  // Load existing calibrations (Guest or User)
  useEffect(() => {
      if (!firestore) return;
      
      const loadCalibrations = async () => {
          try {
            const colRef = collection(firestore, 'users', effectiveUserId, 'calibratedGestures');
            const snap = await getDocs(colRef);
            const calibrated = new Set<string>();
            snap.forEach(doc => {
                const data = doc.data();
                if (data.language === selectedLang) {
                    calibrated.add(data.letter);
                }
            });
            setCalibratedLetters(calibrated);
          } catch (err) {
            console.error("Failed to load calibrations", err);
          }
      };
      
      loadCalibrations();
  }, [effectiveUserId, firestore, selectedLang]);

  // Camera setup
  useEffect(() => {
    let stream: MediaStream | null = null;
    const startCamera = async () => {
        try {
            stream = await navigator.mediaDevices.getUserMedia({ video: true });
            setLocalStream(stream);
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
            }
        } catch (error) {
            console.error("Camera access error", error);
            toast({ title: "Camera Error", description: "Could not access webcam.", variant: "destructive" });
        }
    };
    startCamera();
    return () => {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
        }
    };
  }, [toast]);

  // AI Detector setup
  useEffect(() => {
      const setupDetector = async () => {
          if (!detector.isLoaded()) await detector.load();
          
          const numHands = selectedLang === 'ISL' ? 2 : 1;
          await detector.setNumHands(numHands);
          
          if (videoRef.current) {
              detector.start(videoRef.current, (detection) => {
                  if (detection) {
                      currentDetection.current = detection;
                      setHandRects(detection.rects);
                      setHandLandmarks(detection.landmarks);
                  } else {
                      currentDetection.current = null;
                      setHandRects(null);
                      setHandLandmarks(null);
                  }
              }, selectedLang, true);
          }
      }
      setupDetector();
      return () => detector.stop();
  }, [selectedLang, localStream]);

  // Capture logic
  const handleCapture = useCallback(async () => {
      if (!firestore || !selectedLetter || !selectedLang) return;
      
      if (!currentDetection.current || !currentDetection.current.landmarks || currentDetection.current.landmarks.length === 0) {
          toast({ title: "No Hand Detected", description: "Please show your hand to the camera clearly.", variant: "destructive" });
          return;
      }

      setIsSaving(true);
      const isOverwrite = calibratedLetters.has(selectedLetter);
      const gestureId = `${selectedLang}_${selectedLetter}`;
      const docRef = doc(firestore, 'users', effectiveUserId, 'calibratedGestures', gestureId);

      try {
          // Flatten nested array into an object to avoid Firestore nested array error
          const landmarksObject = currentDetection.current.landmarks.reduce((acc, hand, index) => {
              acc[index] = hand;
              return acc;
          }, {} as Record<number, any>);

          await setDoc(docRef, {
              language: selectedLang,
              letter: selectedLetter,
              landmarks: landmarksObject,
              updatedAt: new Date().toISOString()
          });
          
          setCalibratedLetters(prev => new Set(prev).add(selectedLetter));
          toast({ 
            title: isOverwrite ? "Updated!" : "Calibrated!", 
            description: `Gesture for '${selectedLetter}' ${isOverwrite ? 'updated' : 'saved'} successfully.` 
          });
          
          // Auto-select next letter only if it wasn't an overwrite of the current one
          if (!isOverwrite) {
            const currentIndex = ALPHABET.indexOf(selectedLetter);
            if (currentIndex < ALPHABET.length - 1) {
                setSelectedLetter(ALPHABET[currentIndex + 1]);
            }
          }

          // Reload custom gestures in detector
          await detector.loadCustomGestures(effectiveUserId, firestore);

      } catch (error: any) {
          toast({ title: "Save Failed", description: error.message, variant: "destructive" });
      } finally {
          setIsSaving(false);
      }
  }, [effectiveUserId, firestore, selectedLetter, selectedLang, toast, calibratedLetters]);

  // Keyboard listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
        if (e.code === 'Space') {
            e.preventDefault();
            handleCapture();
        }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleCapture]);

  if (isUserLoading) return <div className="h-svh flex items-center justify-center bg-background"><Loader2 className="animate-spin h-10 w-10 text-primary" /></div>;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="p-4 border-b flex items-center justify-between bg-card">
          <Button variant="ghost" onClick={() => router.push(user ? '/dashboard' : '/login')}>
              <ArrowLeft className="mr-2 h-4 w-4" /> {user ? 'Back to Dashboard' : 'Back to Login'}
          </Button>
          <div className="flex items-center gap-4">
              {!user && (
                <div className="hidden sm:flex items-center gap-2 px-3 py-1 bg-amber-100 text-amber-800 rounded-full text-xs font-bold border border-amber-200">
                    <UserCircle className="w-3 h-3" /> DEMO MODE
                </div>
              )}
              <div className="flex gap-2">
                  {SIGN_LANGUAGES.map(lang => (
                      <Button 
                        key={lang.value} 
                        variant={selectedLang === lang.value ? 'default' : 'outline'}
                        onClick={() => setSelectedLang(lang.value as SignLanguage)}
                        size="sm"
                      >
                          {lang.label.split(' ')[0]}
                      </Button>
                  ))}
              </div>
          </div>
      </header>

      <main className="flex-1 p-4 md:p-8 grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-7xl mx-auto w-full">
          <div className="space-y-6">
              <Card className="overflow-hidden shadow-xl border-2">
                  <div className="relative aspect-video bg-black rounded-t-lg overflow-hidden">
                      <video 
                        ref={videoRef} 
                        className="w-full h-full object-cover transform -scale-x-100" 
                        autoPlay 
                        muted 
                        playsInline 
                      />
                      <HandBoundingBox 
                        handRects={handRects} 
                        handLandmarks={handLandmarks} 
                        videoRef={videoRef} 
                        isMirrored={true} 
                      />
                      <div className="absolute top-4 left-4 bg-primary/80 text-white px-3 py-1 rounded-full text-sm font-bold backdrop-blur-sm flex items-center gap-2">
                          <Camera className="w-4 h-4" /> Live Calibration
                      </div>
                  </div>
                  <CardContent className="p-6 bg-card">
                      <div className="flex items-center justify-between mb-4">
                          <div className="space-y-1">
                            <h2 className="text-2xl font-bold font-headline flex items-center gap-2">
                                Letter {selectedLetter}
                                {calibratedLetters.has(selectedLetter) && (
                                    <span className="text-xs font-normal text-green-600 bg-green-50 px-2 py-0.5 rounded-full border border-green-200 flex items-center gap-1">
                                        <RefreshCw className="w-3 h-3" /> Re-calibrating
                                    </span>
                                )}
                            </h2>
                            <p className="text-muted-foreground text-sm">Hold the gesture and press spacebar.</p>
                          </div>
                          <Button 
                            size="lg" 
                            className="h-16 w-16 rounded-full shadow-lg hover:scale-105 transition-transform" 
                            onClick={handleCapture}
                            disabled={isSaving}
                          >
                              {isSaving ? <Loader2 className="animate-spin" /> : <Keyboard className="h-8 w-8" />}
                          </Button>
                      </div>
                  </CardContent>
              </Card>

              <Card className="bg-muted/50 border-dashed">
                  <CardContent className="p-6">
                      <h3 className="font-semibold mb-2 flex items-center gap-2"> <CheckCircle2 className="w-4 h-4 text-green-500" /> Instructions</h3>
                      <ul className="text-sm space-y-2 text-muted-foreground list-disc pl-4">
                          <li>Select any letter from the grid to calibrate or <strong>re-calibrate</strong>.</li>
                          <li>Show your hand to the camera in the correct sign for that letter.</li>
                          <li>Ensure the hand tracking (skeleton) is clearly visible and stable.</li>
                          <li>Press the <strong>Spacebar</strong> or click the capture button to save.</li>
                          <li>Green letters indicate existing calibrations that you can overwrite.</li>
                      </ul>
                  </CardContent>
              </Card>
          </div>

          <div className="space-y-6">
              <Card className="h-full border-2">
                  <CardHeader>
                      <CardTitle className="font-headline">Alphabet Grid</CardTitle>
                      <CardDescription>Click a letter to select, space to capture or overwrite.</CardDescription>
                  </CardHeader>
                  <CardContent>
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                          {ALPHABET.map(letter => (
                              <Button
                                key={letter}
                                variant={selectedLetter === letter ? 'default' : 'outline'}
                                className={cn(
                                    "h-14 text-xl font-bold relative transition-all",
                                    calibratedLetters.has(letter) && selectedLetter !== letter && "border-green-500 text-green-700 bg-green-50 hover:bg-green-100",
                                    calibratedLetters.has(letter) && selectedLetter === letter && "ring-2 ring-green-500 ring-offset-2"
                                )}
                                onClick={() => setSelectedLetter(letter)}
                              >
                                  {letter}
                                  {calibratedLetters.has(letter) && (
                                      <CheckCircle2 className="absolute -top-1 -right-1 w-4 h-4 text-green-600 bg-white rounded-full border shadow-sm" />
                                  )}
                              </Button>
                          ))}
                      </div>
                  </CardContent>
              </Card>
          </div>
      </main>
    </div>
  );
}
