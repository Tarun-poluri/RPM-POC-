export type AuthState = {
    token: string | null;
    refresh_token: string;
    user: unknown;
}

export type LoginRes = {
    access_token: string
    user: unknown,
    refresh_token: string;
}

export type RefreshTokenRes = {
    refreshToken: {
        accessToken: string;
        message: string;
        refreshToken: string | null;
        success: boolean;
    }
}

export interface User {
  id: string
  email: string
  avatar?: string
  createdAt: Date
  active_status: boolean;
  avatar_path: string;
  created_at: string;
  first_name: string;
  last_login_at: string | null;
  last_name: string;
  phone: string;
  platform: string;
  profile:{
    timezone: string;
  }
}

export interface SignInResponse {
  signIn?: {
    success: boolean;
    message: string;
    accessToken: string;
    refreshToken: string;
    token: string;
    user: User;
  }
  message: string
  success: boolean
}

export type SignInInput = {
  email: string;
  password: string;
}

export type TokenResponse = {
  message: string;
  gettoken: {
    message: string;
    success: boolean;
    tokenBalance: number;
  };
}
/** Signed-in roles. */
export type Role = "patient" | "nurse" | "doctor" | "clinic_admin" | "platform_admin";
