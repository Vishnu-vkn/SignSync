
'use client';

import {
  HandLandmarker,
  FilesetResolver,
  HandLandmarkerResult,
  NormalizedRect,
  Handedness,
  NormalizedLandmark,
} from "@mediapipe/tasks-vision";
import { recognize } from './gesture-recognizer';
import type { SignLanguage } from "./constants";
import { collection, getDocs, Firestore } from "firebase/firestore";

export type Detection = {
    gesture: string | null;
    rects: NormalizedRect[];
    landmarks: HandLandmarkerResult['landmarks'];
    handedness: Handedness[][];
}

export class HandGestureDetector {
  private handLandmarker: HandLandmarker | null = null;
  private animationFrameId: number | null = null;
  private detectionHistory: (string | null)[] = [];
  private numHands: number = 1;
  public customGestures: Record<string, NormalizedLandmark[][]> = {};

  async createHandLandmarker(numHands: number): Promise<HandLandmarker> {
    const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
    );
    return await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
            modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
            delegate: "GPU"
        },
        runningMode: "VIDEO",
        numHands: numHands,
        minHandDetectionConfidence: 0.7,
        minHandPresenceConfidence: 0.7,
        minTrackingConfidence: 0.7,
    });
  }

  async load() {
    try {
      if (this.isLoaded()) {
        console.log('Hand gesture detector already loaded.');
        return;
      }
      
      console.log('Loading MediaPipe Hand Landmarker model...');
      this.handLandmarker = await this.createHandLandmarker(this.numHands);
      console.log('Hand Landmarker model loaded successfully.');
    } catch (error) {
      console.error('Failed to load Hand Landmarker model:', error);
      throw error;
    }
  }

  async loadCustomGestures(userId: string, firestore: Firestore) {
    console.log(`Loading custom gestures for user: ${userId}`);
    try {
      const colRef = collection(firestore, 'users', userId, 'calibratedGestures');
      const snap = await getDocs(colRef);
      this.customGestures = {};
      snap.forEach(doc => {
        const data = doc.data();
        const landmarksData = data.landmarks;

        // Reconstruct nested array from Firestore-stored object to avoid nested array error
        if (landmarksData && !Array.isArray(landmarksData)) {
            const reconstructed: NormalizedLandmark[][] = [];
            Object.keys(landmarksData)
                .sort((a, b) => Number(a) - Number(b))
                .forEach(key => {
                    reconstructed.push(landmarksData[key]);
                });
            this.customGestures[`${data.language}_${data.letter}`] = reconstructed;
        } else if (Array.isArray(landmarksData)) {
            // Fallback for legacy data if any exists
            this.customGestures[`${data.language}_${data.letter}`] = landmarksData;
        }
      });
      console.log(`Loaded ${Object.keys(this.customGestures).length} custom gestures.`);
    } catch (error) {
      console.error("Failed to load custom gestures", error);
    }
  }

  async setNumHands(numHands: number) {
      if (this.numHands === numHands && this.isLoaded()) return;

      this.numHands = numHands;
      console.log(`Reconfiguring detector for ${numHands} hand(s)...`);
      this.stop(); 
      this.handLandmarker = null;
      await this.load();
  }

  isLoaded(): boolean {
    return !!this.handLandmarker;
  }

  start(videoElement: HTMLVideoElement, onDetection: (detection: Detection | null) => void, language: SignLanguage, isMirrored: boolean = false) {
    if (!this.isLoaded() || !this.handLandmarker) {
      console.warn("Detector not loaded, cannot start.");
      return;
    }

    if (this.animationFrameId) {
      console.log("Detector already running.");
      return;
    }

    let lastVideoTime = -1;

    const predictWebcam = async () => {
      if (videoElement.readyState >= 2 && videoElement.videoWidth > 0 && videoElement.videoHeight > 0) {
        if (videoElement.currentTime !== lastVideoTime) {
          lastVideoTime = videoElement.currentTime;
          const results = this.handLandmarker!.detectForVideo(videoElement, performance.now());
          
          if (results.landmarks && results.landmarks.length > 0) {
            let landmarksForRecognition = results.landmarks;
            let handednessForRecognition = results.handedness;

            if (language === 'ASL' && !isMirrored) {
                landmarksForRecognition = results.landmarks.map(hand => 
                    hand.map(landmark => ({ ...landmark, x: 1 - landmark.x }))
                );
                handednessForRecognition = results.handedness.map(hand => 
                    [{...hand[0], categoryName: hand[0].categoryName === 'Left' ? 'Right' : 'Left'}]
                );
            }

            const gesture = recognize(landmarksForRecognition, handednessForRecognition, language, this.customGestures);
            
            this.detectionHistory.push(gesture);
            if (this.detectionHistory.length > 5) {
              this.detectionHistory.shift();
            }

            if (this.detectionHistory.length >= 3) {
              const lastThree = this.detectionHistory.slice(-3);
              const allSame = lastThree.every(d => d === lastThree[0]);

              if (allSame) {
                onDetection({ gesture: lastThree[0], rects: results.handRects, landmarks: results.landmarks, handedness: results.handedness });
              } else {
                onDetection({ gesture: null, rects: results.handRects, landmarks: results.landmarks, handedness: results.handedness });
              }
            } else {
               onDetection({ gesture: null, rects: results.handRects, landmarks: results.landmarks, handedness: results.handedness });
            }
          } else {
            this.detectionHistory = [];
            onDetection(null);
          }
        }
      }
      
      this.animationFrameId = requestAnimationFrame(predictWebcam);
    };

    this.animationFrameId = requestAnimationFrame(predictWebcam);
  }

  stop() {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    this.detectionHistory = [];
  }
}
