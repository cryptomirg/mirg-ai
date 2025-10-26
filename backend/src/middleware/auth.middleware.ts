import { Request, Response, NextFunction } from 'express';
import { auth } from '../config/firebase-admin';
import { logger } from '../utils/logger';

// Extend Express Request to include user
declare global {
  namespace Express {
    interface Request {
      user?: {
        uid: string;
        email?: string;
        displayName?: string;
      };
    }
  }
}

/**
 * Middleware to verify Firebase auth token
 * Makes endpoints require authentication
 */
export const verifyFirebaseToken = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      logger.warn('No authorization header or invalid format');
      return res.status(401).json({ 
        error: 'Unauthorized', 
        message: 'No authorization token provided' 
      });
    }

    const token = authHeader.split('Bearer ')[1];

    try {
      const decodedToken = await auth.verifyIdToken(token);
      
      req.user = {
        uid: decodedToken.uid,
        email: decodedToken.email,
        displayName: decodedToken.name
      };

      logger.info(`Authenticated user: ${req.user.uid}`);
      next();
    } catch (error: any) {
      logger.error('Error verifying Firebase token:', error);
      return res.status(403).json({ 
        error: 'Forbidden', 
        message: 'Invalid or expired token' 
      });
    }
  } catch (error: any) {
    logger.error('Auth middleware error:', error);
    return res.status(500).json({ 
      error: 'Internal server error', 
      message: 'Authentication failed' 
    });
  }
};

/**
 * Optional auth middleware
 * Verifies token if present, but allows unauthenticated requests
 */
export const optionalFirebaseAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      // No token, continue without user
      return next();
    }

    const token = authHeader.split('Bearer ')[1];

    try {
      const decodedToken = await auth.verifyIdToken(token);
      
      req.user = {
        uid: decodedToken.uid,
        email: decodedToken.email,
        displayName: decodedToken.name
      };

      logger.info(`Optionally authenticated user: ${req.user.uid}`);
    } catch (error) {
      // Token invalid, but allow request to continue
      logger.warn('Invalid token in optional auth, continuing without user');
    }

    next();
  } catch (error: any) {
    logger.error('Optional auth middleware error:', error);
    next(); // Continue even on error
  }
};

