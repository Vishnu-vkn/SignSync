'use client';
import { useState, useEffect } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { useUser, useFirestore } from '@/firebase';
import { UserProfile } from '@/lib/user-profile';

export function useUserProfile() {
  const { user } = useUser();
  const firestore = useFirestore();
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // a flag to track whether the component is mounted
    let isMounted = true;
    if (user && firestore) {
      setIsLoading(true);
      const userDocRef = doc(firestore, 'users', user.uid);
      getDoc(userDocRef).then((docSnap) => {
        if (isMounted) {
            if (docSnap.exists()) {
                setUserProfile(docSnap.data() as UserProfile);
            }
            setIsLoading(false);
        }
      });
    } else if (!user) {
        // if there is no user, we are not loading a profile
        setIsLoading(false);
    }
    return () => { isMounted = false; }
  }, [user, firestore]);

  return { userProfile, isLoading };
}
