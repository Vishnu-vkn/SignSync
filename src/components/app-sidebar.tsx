
"use client";

import type { Dispatch, SetStateAction } from 'react';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Copy } from 'lucide-react';
import { CONVERSION_OPTIONS, type ConversionMode, type SignLanguage } from '@/lib/constants';
import { cn } from '@/lib/utils';

type AppSidebarProps = {
  user1Lang: SignLanguage;
  user1LangLabel?: string;
  user2LangLabel?: string;
  conversionNeeded: boolean;
  conversionMode: ConversionMode | null;
  setConversionMode: Dispatch<SetStateAction<ConversionMode | null>>;
  isCalling: boolean;
  callId: string;
};

export function AppSidebar({
  user1LangLabel,
  user2LangLabel,
  conversionNeeded,
  conversionMode,
  setConversionMode,
  isCalling,
  callId,
}: AppSidebarProps) {
  const { toast } = useToast();

  const handleCopy = () => {
    if (!callId) return;
    navigator.clipboard.writeText(callId);
    toast({ title: 'Copied!', description: 'Call ID copied to clipboard.' });
  };

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 h-full">
      {isCalling ? (
        <>
           <div className="space-y-4">
              <h3 className="font-semibold text-muted-foreground text-sm">Summary</h3>
              <div className="space-y-3 text-sm">
                  <div className="flex justify-between items-center">
                      <Label className="text-muted-foreground">Your Language</Label>
                      <span className="font-medium text-right">{user1LangLabel}</span>
                  </div>
                  <div className="flex justify-between items-center">
                      <Label className="text-muted-foreground">Peer's Language</Label>
                      {user2LangLabel ? (
                        <span className="font-medium text-right">{user2LangLabel}</span>
                      ) : (
                        <span className="font-medium text-right text-muted-foreground/80">Waiting...</span>
                      )}
                  </div>
              </div>
          </div>

          {callId && (
            <div className="space-y-2">
                <Label htmlFor="call-id">Share Call ID</Label>
                <div className="flex items-center gap-2">
                    <p id="call-id" className="flex-1 text-lg font-mono p-2 bg-muted rounded-md truncate">{callId}</p>
                    <Button variant="ghost" size="icon" onClick={handleCopy} aria-label="Copy Call ID">
                        <Copy className="h-5 w-5" />
                    </Button>
                </div>
            </div>
          )}

          <Separator />

          <div className="space-y-4">
            <Label>Conversion Mode</Label>
            <RadioGroup 
              value={conversionMode ?? ''} 
              onValueChange={(v) => setConversionMode(v as ConversionMode)}
              className="gap-3"
              disabled={!conversionNeeded}
            >
              {CONVERSION_OPTIONS.map(opt => (
                <div key={opt.value} className="flex items-center space-x-2">
                  <RadioGroupItem value={opt.value} id={`mode-${opt.value}`} />
                  <Label htmlFor={`mode-${opt.value}`} className={cn("font-normal", !conversionNeeded && "text-muted-foreground")}>
                    {opt.label}
                  </Label>
                </div>
              ))}
            </RadioGroup>
            {user2LangLabel && !conversionNeeded && (
              <div className="p-3 bg-muted rounded-lg text-sm text-muted-foreground mt-4">
                  <p className="font-medium">No conversion needed.</p>
                  <p>Both users have the same language preference.</p>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="p-3 bg-muted rounded-lg text-sm text-muted-foreground flex-1 flex items-center justify-center text-center">
            <p>Start or join a call to see and manage call settings.</p>
        </div>
      )}
    </div>
  );
}
