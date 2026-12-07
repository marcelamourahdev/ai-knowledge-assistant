export interface AuthenticatedUser {
  id: string;
  email: string;
  createdAt: Date;
}

export interface AccessTokenPayload {
  sub: string;
}

export interface PublicUser {
  id: string;
  email: string;
  createdAt: Date;
}

export interface AuthResponse {
  accessToken: string;
  user: PublicUser;
}
