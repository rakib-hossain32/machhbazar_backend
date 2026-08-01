import { Role } from "../modules/auth/auth.constants";
type AuthRole = (typeof Role)[keyof typeof Role];

declare global {
    namespace Express {
        interface Request {
          requestId: string;
          user: {
            id: string;
            name: string;
            email: string;
            
                        role: AuthRole | string;
            
          };
        }
    }
}

export { };
