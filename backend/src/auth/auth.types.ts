export interface StaffIdentity {
  id: string;
  username: string;
}

declare global {
  namespace Express {
    interface Request {
      staff?: StaffIdentity;
    }
  }
}
