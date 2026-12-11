
export type AuthUser = {
  id: string;
  email: string;
  name: string;
  picture?: string | null;
  createdAt?: string;
};

export type AuthSession = {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
};

export type ApiSuccess<T> = {
  success: true;
  data: T;
};
