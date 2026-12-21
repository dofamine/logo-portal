import { EUserRole } from '../../shared/models/user.model';
import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { UserService } from '../services/user.service';

// Runs after the private parent has restored the session with authGuard.
export const adminGuard: CanActivateFn = () => {
  const users = inject(UserService);
  const router = inject(Router);

  return users.currentUser()?.role === EUserRole.admin
    ? true
    : router.createUrlTree(['/']);
};
