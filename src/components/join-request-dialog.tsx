"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import type { Call } from "@/lib/firebase-types";
import { useState } from "react";

type JoinRequestDialogProps = {
  request: Call['pendingRequests'][number];
  onResponse: (userId: string, accept: boolean) => void;
};

export function JoinRequestDialog({ request, onResponse }: JoinRequestDialogProps) {
    const [open, setOpen] = useState(true);

    const handleResponse = (accept: boolean) => {
        onResponse(request.userId, accept);
        setOpen(false);
    }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Join Request</AlertDialogTitle>
          <AlertDialogDescription>
            User "{request.userName}" wants to join the call.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => handleResponse(false)}>Decline</AlertDialogCancel>
          <AlertDialogAction onClick={() => handleResponse(true)}>Accept</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
