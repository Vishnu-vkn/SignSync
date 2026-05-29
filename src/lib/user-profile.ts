import { SignLanguage } from './constants';

export type UserProfile = {
  id: string;
  username: string;
  email: string;
  preferredSignLanguage: SignLanguage;
};
