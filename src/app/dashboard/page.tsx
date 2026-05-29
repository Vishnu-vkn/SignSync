
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth, useFirestore, useUser } from '@/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Loader2, LogOut, Settings2 } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SIGN_LANGUAGES, SignLanguage } from '@/lib/constants';
import Image from 'next/image';
import { UserProfile } from '@/lib/user-profile';
import { useUserProfile } from '@/hooks/use-user-profile';
import { detector } from '@/lib/detector';

export default function DashboardPage() {
  const { user, isUserLoading } = useUser();
  const { userProfile, isLoading: isProfileLoading } = useUserProfile();
  const auth = useAuth();
  const firestore = useFirestore();
  const router = useRouter();
  const { toast } = useToast();

  const [callIdInput, setCallIdInput] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);

  useEffect(() => {
    if (!isUserLoading && !user) {
      router.replace('/login');
    }
  }, [user, isUserLoading, router]);

  // Load custom gestures when landing on dashboard
  useEffect(() => {
    if (firestore) {
      const effectiveId = user?.uid || 'demo-guest-user';
      detector.loadCustomGestures(effectiveId, firestore);
    }
  }, [user, firestore]);

  const handleSignOut = async () => {
    if (auth) {
      await auth.signOut();
      router.push('/login');
    }
  };

  const handleCreateCall = async () => {
    if (!firestore || !user || !userProfile) return;
    setIsCreating(true);

    const newCallId = Math.random().toString(36).substring(2, 8).toUpperCase();
    const newCallDocRef = doc(firestore, 'calls', newCallId);

    try {
        await setDoc(newCallDocRef, {
            creatorId: user.uid,
            creatorLang: userProfile.preferredSignLanguage,
            participants: [user.uid],
            pendingRequests: [],
            status: 'waiting',
        });
        router.push(`/call/${newCallId}`);
    } catch(error: any) {
        toast({ title: 'Error creating call', description: error.message, variant: 'destructive' });
        setIsCreating(false);
    }
  };

  const handleJoinCall = async () => {
    if (!callIdInput.trim()) {
        toast({ title: 'Call ID required', description: 'Please enter a Call ID.', variant: 'destructive' });
        return;
    }
    setIsJoining(true);
    router.push(`/call/${callIdInput.trim().toUpperCase()}`);
  };

  if (isUserLoading || isProfileLoading || !userProfile) {
    return (
      <div className="h-svh w-full flex items-center justify-center bg-background">
        <Loader2 className="w-12 h-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background p-4">
        <div className="absolute top-4 right-4 flex gap-2">
            <Button variant="outline" onClick={() => router.push('/calibrate')}>
                <Settings2 className="mr-2 h-4 w-4" /> Calibrate Gestures
            </Button>
            <Button variant="ghost" onClick={handleSignOut}>
                <LogOut className="mr-2 h-4 w-4" /> Sign Out
            </Button>
        </div>
      <Card className="w-full max-w-md text-center">
        <CardHeader>
            <Image src="/images/logo.svg" alt="SignSync Logo" width={80} height={80} className="mx-auto mb-4" />
            <CardTitle className="text-2xl">Welcome, {userProfile.username}!</CardTitle>
            <CardDescription>Create a new call or join an existing one.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          
          <div className="space-y-4 p-4 border rounded-lg">
            <h3 className="font-semibold text-lg">Create a New Call</h3>
            <div className="grid grid-cols-1 gap-4 text-left">
                <div className="space-y-2">
                    <Label>Your Language</Label>
                    <Input value={SIGN_LANGUAGES.find(l => l.value === userProfile.preferredSignLanguage)?.label} readOnly disabled />
                </div>
            </div>
            <Button size="lg" onClick={handleCreateCall} className="w-full" disabled={isCreating} style={{backgroundColor: '#233158'}}>
              {isCreating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Call
            </Button>
          </div>

          <div className="flex items-center justify-center space-x-2">
              <div className="flex-1 h-px bg-border" />
              <span className="text-xs text-muted-foreground">OR</span>
              <div className="flex-1 h-px bg-border" />
          </div>

          <div className="space-y-4 p-4 border rounded-lg">
            <h3 className="font-semibold text-lg">Join a Call</h3>
            <div className="flex w-full items-center space-x-2">
                <Input 
                    type="text" 
                    placeholder="Enter Call ID"
                    value={callIdInput}
                    onChange={(e) => setCallIdInput(e.target.value.toUpperCase())}
                    className="text-center font-mono"
                    disabled={isJoining}
                />
                <Button type="submit" onClick={handleJoinCall} disabled={isJoining}>
                    {isJoining && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Join Call
                </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
