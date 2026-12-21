export type Session = {
  tokenHash: string;
  createdAt: Date;
  expiresAt: Date;
};

export type SignInAttempt = {
  address: string | null;
  succeeded: boolean;
  attemptedAt: Date;
};
