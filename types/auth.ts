export interface User {
  id: string
  name: string
  email: string
  avatar?: string
  teamworkUserId?: string
  companyId?: string
  companyName?: string
  userType?: string
  role?: string
}

export interface LoginCredentials {
  email: string
  password: string
}

export interface AuthResponse {
  accessToken: string
  refreshToken: string
  user: User
}

export interface RefreshResponse {
  accessToken: string
}


