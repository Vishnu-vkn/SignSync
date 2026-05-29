"use client";

import Image from 'next/image';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { AnimatePresence, motion } from 'framer-motion';

type ConversionOutputProps = {
  mode: 'text' | 'signs' | null;
  transcription: string;
  signImages: string[];
  isProcessing: boolean;
};

export function ConversionOutput({ mode, transcription, signImages, isProcessing }: ConversionOutputProps) {
    if (!mode) return null;

    const showTranscription = mode === 'text' && transcription.trim();
    const showSignImages = mode === 'signs' && signImages.length > 0;
    
    if ((!showTranscription && !showSignImages) || isProcessing) return null;

    return (
      <AnimatePresence mode="wait">
        <motion.div
            key={mode}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
            className="flex-shrink-0"
        >
          {showTranscription && (
              <Card className="w-full max-w-2xl mx-auto shadow-md">
                  <CardHeader>
                      <CardTitle className="text-lg font-headline">Transcription</CardTitle>
                  </CardHeader>
                  <CardContent>
                      <p className="text-lg">{transcription}</p>
                  </CardContent>
              </Card>
          )}
          
          {showSignImages && (
               <Card className="w-full max-w-2xl mx-auto shadow-md">
                  <CardHeader>
                      <CardTitle className="text-lg font-headline">{transcription || 'Sign Conversion'}</CardTitle>
                  </CardHeader>
                  <CardContent>
                      <ScrollArea className="w-full whitespace-nowrap">
                          <div className="flex gap-4 p-2">
                          {signImages.map((src, index) => (
                              <motion.div
                                  key={index}
                                  initial={{ opacity: 0, scale: 0.8 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  transition={{ delay: index * 0.1 }}
                                  className="flex-shrink-0"
                              >
                                <Image 
                                    src={src} 
                                    alt={`Sign image ${index+1}`} 
                                    width={100} 
                                    height={100} 
                                    className="rounded-lg bg-muted border-2 border-primary/50" 
                                />
                              </motion.div>
                          ))}
                          </div>
                          <ScrollBar orientation="horizontal" />
                      </ScrollArea>
                  </CardContent>
              </Card>
          )}
        </motion.div>
      </AnimatePresence>
    );
}
