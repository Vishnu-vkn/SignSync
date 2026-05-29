
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useUser, useFirestore } from '@/firebase';
import Image from 'next/image';
import { Progress } from '@/components/ui/progress';
import { detector } from '@/lib/detector';
import { SIGN_LANGUAGES } from '@/lib/constants';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export default function SplashPage() {
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const router = useRouter();

  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('Initializing...');
  const [loadingComplete, setLoadingComplete] = useState(false);

  useEffect(() => {
    const preloadAssets = async () => {
      // 1. Load AI Model
      setStatus('Loading AI models...');
      if (!detector.isLoaded()) {
        try {
          await detector.load();
        } catch (error) {
            console.error("Failed to load gesture detector on splash screen", error);
        }
      }
      setProgress(20);

      // 2. Preload Demo/User Gestures
      setStatus('Synchronizing gestures...');
      if (firestore) {
          const effectiveId = user?.uid || 'demo-guest-user';
          await detector.loadCustomGestures(effectiveId, firestore);
      }
      setProgress(40);

      // 3. Preload Images
      setStatus('Preloading sign images...');
      const imagePromises: Promise<void>[] = [];
      const totalImages = SIGN_LANGUAGES.length * ALPHABET.length;
      let loadedImages = 0;

      for (const lang of SIGN_LANGUAGES) {
        for (const char of ALPHABET) {
          const promise = new Promise<void>((resolve) => {
            const img = new window.Image();
            img.src = `/images/${lang.value}/${char}.png`;
            img.onload = () => {
              loadedImages++;
              setProgress(40 + Math.floor((loadedImages / totalImages) * 60));
              resolve();
            };
            img.onerror = () => {
              loadedImages++;
              setProgress(40 + Math.floor((loadedImages / totalImages) * 60));
              resolve();
            };
          });
          imagePromises.push(promise);
        }
      }

      await Promise.all(imagePromises);
      setStatus('Loading complete!');
      setProgress(100);
      
      setTimeout(() => {
        setLoadingComplete(true);
      }, 500);
    };

    preloadAssets();
  }, [firestore, user]);

  useEffect(() => {
    if (loadingComplete && !isUserLoading) {
      if (user) {
        router.replace('/dashboard');
      } else {
        router.replace('/login');
      }
    }
  }, [loadingComplete, user, isUserLoading, router]);

  return (
    <div className="h-svh w-full flex items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4 text-center w-full max-w-sm px-4">
        <Image src="/images/logo.svg" alt="SignSync Logo" width={100} height={100} />
        <h1 className="text-4xl font-bold font-headline"><span style={{color: '#233158'}}>Sign</span><span style={{color: '#28A09E'}}>Sync</span></h1>
        <div className="w-full space-y-2 pt-2">
            <Progress value={progress} className="w-full" />
            <p className="text-muted-foreground text-sm">{status}</p>
        </div>
      </div>
    </div>
  );
}
