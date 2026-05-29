'use client';

import { NormalizedLandmark, Handedness } from "@mediapipe/tasks-vision";
import type { SignLanguage } from "./constants";

// Landmark indices
const WRIST = 0;
const THUMB_CMC = 1;
const THUMB_MCP = 2;
const THUMB_IP = 3;
const THUMB_TIP = 4;
const INDEX_FINGER_MCP = 5;
const INDEX_FINGER_PIP = 6;
const INDEX_FINGER_DIP = 7;
const INDEX_FINGER_TIP = 8;
const MIDDLE_FINGER_MCP = 9;
const MIDDLE_FINGER_PIP = 10;
const MIDDLE_FINGER_DIP = 11;
const MIDDLE_FINGER_TIP = 12;
const RING_FINGER_MCP = 13;
const RING_FINGER_PIP = 14;
const RING_FINGER_DIP = 15;
const RING_FINGER_TIP = 16;
const PINKY_MCP = 17;
const PINKY_PIP = 18;
const PINKY_DIP = 19;
const PINKY_TIP = 20;

function getDistance(p1: NormalizedLandmark, p2: NormalizedLandmark): number {
    if(!p1 || !p2) return Infinity;
    return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
}

/**
 * Compares two sets of hand landmarks.
 * Calculates the Euclidean distance sum after centering both on the wrist.
 */
function compareHandLandmarks(l1: NormalizedLandmark[], l2: NormalizedLandmark[]): number {
    if (!l1 || !l2 || l1.length !== 21 || l2.length !== 21) return Infinity;
    
    let totalDist = 0;
    const wrist1 = l1[WRIST];
    const wrist2 = l2[WRIST];
    
    for (let i = 0; i < 21; i++) {
        const p1 = { x: l1[i].x - wrist1.x, y: l1[i].y - wrist1.y, z: l1[i].z - wrist1.z };
        const p2 = { x: l2[i].x - wrist2.x, y: l2[i].y - wrist2.y, z: l2[i].z - wrist2.z };
        totalDist += Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2) + Math.pow(p1.z - p2.z, 2));
    }
    return totalDist;
}

// --- ASL Recognizer ---
function recognizeASL(landmarks: NormalizedLandmark[]): string | null {
  if (!landmarks || landmarks.length !== 21) {
    return null;
  }

  const isThumbOpen = landmarks[THUMB_IP].x < landmarks[THUMB_MCP].x;
  const isIndexOpen = landmarks[INDEX_FINGER_TIP].y < landmarks[INDEX_FINGER_PIP].y;
  const isMiddleOpen = landmarks[MIDDLE_FINGER_TIP].y < landmarks[MIDDLE_FINGER_PIP].y;
  const isRingOpen = landmarks[RING_FINGER_TIP].y < landmarks[RING_FINGER_PIP].y;
  const isPinkyOpen = landmarks[PINKY_TIP].y < landmarks[PINKY_PIP].y;
  
  const allFingersClosed = !isIndexOpen && !isMiddleOpen && !isRingOpen && !isPinkyOpen;

  // A: Fist, thumb to the side
  if (allFingersClosed && landmarks[THUMB_TIP].y < landmarks[INDEX_FINGER_MCP].y && landmarks[THUMB_TIP].x > landmarks[INDEX_FINGER_PIP].x) {
    return 'A';
  }
  
  // B: Open hand, fingers together, thumb across palm
  if (isIndexOpen && isMiddleOpen && isRingOpen && isPinkyOpen && !isThumbOpen && landmarks[THUMB_TIP].x > landmarks[INDEX_FINGER_MCP].x) {
    return 'B';
  }

  // C: Curved hand
  const isCurvedShape = (tip: number, mcp: number) => landmarks[tip].x < landmarks[mcp].x;
  if(isCurvedShape(INDEX_FINGER_TIP, INDEX_FINGER_MCP) && 
     isCurvedShape(MIDDLE_FINGER_TIP, MIDDLE_FINGER_MCP) && 
     isCurvedShape(RING_FINGER_TIP, RING_FINGER_MCP) && 
     isCurvedShape(PINKY_TIP, PINKY_MCP) &&
     isCurvedShape(THUMB_TIP, THUMB_CMC)) {
       return 'C';
     }

  // D: Index up, others forming a circle with thumb
  if (isIndexOpen && !isMiddleOpen && !isRingOpen && !isPinkyOpen && getDistance(landmarks[THUMB_TIP], landmarks[MIDDLE_FINGER_TIP]) < 0.07) {
    return 'D';
  }

  // E: Fist, fingers tucked
  if (allFingersClosed && isThumbOpen && landmarks[THUMB_TIP].y > landmarks[INDEX_FINGER_PIP].y) {
      return 'E';
  }

  // F: Index and thumb circle, others up
  if (!isIndexOpen && isMiddleOpen && isRingOpen && isPinkyOpen && getDistance(landmarks[INDEX_FINGER_TIP], landmarks[THUMB_TIP]) < 0.05) {
    return 'F';
  }

  // G: Index and thumb pointing left (approx)
  if (!isIndexOpen && !isMiddleOpen && !isRingOpen && !isPinkyOpen && Math.abs(landmarks[INDEX_FINGER_TIP].y - landmarks[INDEX_FINGER_MCP].y) < 0.05 && landmarks[INDEX_FINGER_TIP].x < landmarks[WRIST].x) {
    return 'G';
  }

  // H: Index and middle pointing left
  if (isIndexOpen && isMiddleOpen && !isRingOpen && !isPinkyOpen && landmarks[INDEX_FINGER_TIP].x < landmarks[WRIST].x && landmarks[MIDDLE_FINGER_TIP].x < landmarks[WRIST].x) {
      return 'H';
  }

  // I: Pinky up
  if (isPinkyOpen && !isIndexOpen && !isMiddleOpen && !isRingOpen) {
    return 'I';
  }

  // K: Index and Middle up, thumb in between
  if (isIndexOpen && isMiddleOpen && !isRingOpen && !isPinkyOpen && landmarks[THUMB_TIP].y > landmarks[INDEX_FINGER_PIP].y && landmarks[THUMB_TIP].x > landmarks[INDEX_FINGER_PIP].x && landmarks[THUMB_TIP].x < landmarks[MIDDLE_FINGER_PIP].x) {
    return 'K';
  }

  // L: Index up, thumb out
  if (isIndexOpen && !isMiddleOpen && !isRingOpen && !isPinkyOpen && isThumbOpen && landmarks[THUMB_TIP].x < landmarks[INDEX_FINGER_MCP].x) {
    return 'L';
  }

  // O: Fingers circle with thumb
  const circleTipDist = getDistance(landmarks[THUMB_TIP], landmarks[INDEX_FINGER_TIP]);
  if (circleTipDist < 0.08 && !isIndexOpen && !isMiddleOpen && !isRingOpen && !isPinkyOpen) {
    return 'O';
  }
  
  // S: Fist, thumb over fingers
  if (allFingersClosed && !isThumbOpen && landmarks[THUMB_TIP].y < landmarks[INDEX_FINGER_PIP].y && landmarks[THUMB_TIP].x < landmarks[INDEX_FINGER_PIP].x) {
      return 'S';
  }

  // U: Index and Middle up and together
  if (isIndexOpen && isMiddleOpen && !isRingOpen && !isPinkyOpen && getDistance(landmarks[INDEX_FINGER_TIP], landmarks[MIDDLE_FINGER_TIP]) < 0.07) {
    return 'U';
  }
  
  // V: Index and Middle up and apart
  if (isIndexOpen && isMiddleOpen && !isRingOpen && !isPinkyOpen && getDistance(landmarks[INDEX_FINGER_TIP], landmarks[MIDDLE_FINGER_TIP]) >= 0.07) {
    return 'V';
  }
  
  // W: Index, Middle, Ring up
  if (isIndexOpen && isMiddleOpen && isRingOpen && !isPinkyOpen) {
    return 'W';
  }
  
  // X: Index hooked
  if (landmarks[INDEX_FINGER_PIP].y < landmarks[INDEX_FINGER_MCP].y && landmarks[INDEX_FINGER_TIP].y > landmarks[INDEX_FINGER_DIP].y && !isMiddleOpen && !isRingOpen && !isPinkyOpen) {
      return 'X';
  }
  
  // Y: Thumb and Pinky out
  if (isThumbOpen && !isIndexOpen && !isMiddleOpen && !isRingOpen && isPinkyOpen) {
    return 'Y';
  }

  return null;
}

// --- ISL Recognizer ---
function recognizeISL(allLandmarks: NormalizedLandmark[][], handedness: Handedness[][]): string | null {
  if (!allLandmarks || allLandmarks.length === 0) return null;

  if (allLandmarks.length === 1) {
    const landmarks = allLandmarks[0];
    const isCurvedShape = (tip: number, mcp: number) => landmarks[tip].x < landmarks[mcp].x;
    if(isCurvedShape(INDEX_FINGER_TIP, INDEX_FINGER_MCP) && isCurvedShape(MIDDLE_FINGER_TIP, MIDDLE_FINGER_MCP) && isCurvedShape(RING_FINGER_TIP, RING_FINGER_MCP) && isCurvedShape(PINKY_TIP, PINKY_MCP) && isCurvedShape(THUMB_TIP, THUMB_CMC)) {
         return 'C';
    }
    if (landmarks[PINKY_TIP].y < landmarks[PINKY_DIP].y && landmarks[INDEX_FINGER_TIP].y > landmarks[INDEX_FINGER_PIP].y && landmarks[MIDDLE_FINGER_TIP].y > landmarks[MIDDLE_FINGER_PIP].y && landmarks[RING_FINGER_TIP].y > landmarks[RING_FINGER_PIP].y) {
        return 'I';
    }
    if (landmarks[INDEX_FINGER_TIP].y < landmarks[INDEX_FINGER_PIP].y && landmarks[THUMB_TIP].x < landmarks[THUMB_IP].x && landmarks[MIDDLE_FINGER_TIP].y > landmarks[MIDDLE_FINGER_PIP].y) {
        return 'L';
    }
    if (landmarks[INDEX_FINGER_TIP].y < landmarks[INDEX_FINGER_PIP].y && landmarks[MIDDLE_FINGER_TIP].y < landmarks[MIDDLE_FINGER_PIP].y && landmarks[RING_FINGER_TIP].y > landmarks[RING_FINGER_PIP].y && getDistance(landmarks[INDEX_FINGER_TIP], landmarks[MIDDLE_FINGER_TIP]) < 0.1) {
        return 'U';
    }
    if (landmarks[INDEX_FINGER_TIP].y < landmarks[INDEX_FINGER_PIP].y && landmarks[MIDDLE_FINGER_TIP].y < landmarks[MIDDLE_FINGER_PIP].y && landmarks[RING_FINGER_TIP].y > landmarks[RING_FINGER_PIP].y && getDistance(landmarks[INDEX_FINGER_TIP], landmarks[MIDDLE_FINGER_TIP]) >= 0.1) {
        return 'V';
    }
    return null;
  }
  
  const leftHandIndex = handedness.findIndex(h => h[0].categoryName === 'Left');
  const rightHandIndex = handedness.findIndex(h => h[0].categoryName === 'Right');

  if(leftHandIndex === -1 || rightHandIndex === -1) return null; 

  const left = allLandmarks[leftHandIndex];
  const right = allLandmarks[rightHandIndex];

  if (getDistance(left[THUMB_TIP], right[THUMB_TIP]) < 0.05 && getDistance(left[INDEX_FINGER_TIP], right[INDEX_FINGER_TIP]) < 0.05) {
      return 'A';
  }
  if (getDistance(left[WRIST], right[WRIST]) < 0.1 && getDistance(left[INDEX_FINGER_TIP], right[INDEX_FINGER_TIP]) > 0.2) {
      return 'B';
  }
  if (right[INDEX_FINGER_TIP].y < right[INDEX_FINGER_PIP].y && getDistance(left[INDEX_FINGER_TIP], left[THUMB_TIP]) < 0.05) {
      return 'D';
  }
  if (getDistance(left[WRIST], right[MIDDLE_FINGER_MCP]) < 0.1) {
      return 'G';
  }
  if (left[MIDDLE_FINGER_TIP].y < left[MIDDLE_FINGER_PIP].y && getDistance(right[WRIST], left[MIDDLE_FINGER_MCP]) < 0.15) {
      return 'H';
  }
  if (left[INDEX_FINGER_TIP].x > left[PINKY_TIP].x && right[RING_FINGER_TIP].y < right[RING_FINGER_PIP].y && getDistance(left[MIDDLE_FINGER_MCP], right[MIDDLE_FINGER_MCP]) < 0.1) {
      return 'M';
  }
  if (left[INDEX_FINGER_TIP].x > left[PINKY_TIP].x && right[MIDDLE_FINGER_TIP].y < right[MIDDLE_FINGER_PIP].y && right[RING_FINGER_TIP].y > right[RING_FINGER_PIP].y && getDistance(left[MIDDLE_FINGER_MCP], right[MIDDLE_FINGER_MCP]) < 0.1) {
      return 'N';
  }
  if(getDistance(left[INDEX_FINGER_TIP], left[THUMB_TIP]) < 0.05 && getDistance(right[INDEX_FINGER_TIP], right[THUMB_TIP]) < 0.05 && getDistance(left[INDEX_FINGER_MCP], right[INDEX_FINGER_MCP]) < 0.1) {
      return 'O';
  }
  if (left[INDEX_FINGER_TIP].y < left[INDEX_FINGER_PIP].y && Math.abs(right[INDEX_FINGER_TIP].y - right[INDEX_FINGER_MCP].y) < 0.05 && getDistance(left[INDEX_FINGER_TIP], right[INDEX_FINGER_MCP]) < 0.08) {
      return 'T';
  }
  if(getDistance(left[INDEX_FINGER_TIP], right[MIDDLE_FINGER_PIP]) < 0.05 && getDistance(right[INDEX_FINGER_TIP], left[MIDDLE_FINGER_PIP]) < 0.05) {
      return 'W';
  }
  if (left[INDEX_FINGER_TIP].y < left[INDEX_FINGER_PIP].y && right[INDEX_FINGER_TIP].y < right[INDEX_FINGER_PIP].y && getDistance(left[INDEX_FINGER_PIP], right[INDEX_FINGER_PIP]) < 0.1) {
      return 'X';
  }

  return null;
}


// Main recognition function
export function recognize(allLandmarks: NormalizedLandmark[][], handedness: Handedness[][], language: SignLanguage, customGestures?: Record<string, NormalizedLandmark[][]>): string | null {
  if (!allLandmarks || allLandmarks.length === 0) {
    return null;
  }

  // 1. Try Personalized (Calibrated) Gestures First
  if (customGestures) {
      let bestMatch: string | null = null;
      let minScore = 0.5; // Threshold for matching personalized gestures (lower is better)

      for (const [key, savedLandmarkSets] of Object.entries(customGestures)) {
          if (!key.startsWith(language)) continue;
          
          const letter = key.split('_')[1];
          
          // For single-handed personalized check
          if (allLandmarks.length === 1 && savedLandmarkSets.length === 1) {
              const score = compareHandLandmarks(allLandmarks[0], savedLandmarkSets[0]);
              if (score < minScore) {
                  minScore = score;
                  bestMatch = letter;
              }
          } 
          // For two-handed personalized check (ISL)
          else if (allLandmarks.length === 2 && savedLandmarkSets.length === 2) {
              // Try both combinations to handle potential handedness detection differences
              const score1 = (compareHandLandmarks(allLandmarks[0], savedLandmarkSets[0]) + compareHandLandmarks(allLandmarks[1], savedLandmarkSets[1])) / 2;
              const score2 = (compareHandLandmarks(allLandmarks[0], savedLandmarkSets[1]) + compareHandLandmarks(allLandmarks[1], savedLandmarkSets[0])) / 2;
              const finalScore = Math.min(score1, score2);
              
              if (finalScore < minScore) {
                  minScore = finalScore;
                  bestMatch = letter;
              }
          }
      }

      if (bestMatch) return bestMatch;
  }

  // 2. Fallback to Hardcoded Rules
  if (language === 'ASL') {
    return recognizeASL(allLandmarks[0]);
  } else if (language === 'ISL') {
    return recognizeISL(allLandmarks, handedness);
  }

  return null;
}
