import { SignLanguage } from "./constants";

export type Call = {
  creatorId: string;
  creatorLang: SignLanguage;
  participants: string[];
  pendingRequests: {
    userId: string;
    userName: string;
    lang: SignLanguage;
  }[];
  status: 'waiting' | 'active' | 'ended';
  offer?: RTCSessionDescriptionInit;
  answer?: RTCSessionDescriptionInit;
};
