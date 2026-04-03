export interface AuthUser {
  id: number
  email: string
  username: string
}

export interface AuthResponse {
  token: string
  user: AuthUser
}
