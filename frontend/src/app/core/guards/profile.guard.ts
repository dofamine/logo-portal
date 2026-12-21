import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { UserService } from '../services/user.service';
import { EUserRole } from '../../shared/models/user.model';

export const profileGuard: CanActivateFn = async (route) => {
  const users = inject(UserService);
  const router = inject(Router);

  try {
    const user = users.currentUser() ?? (await users.loadUser());
    if (!user) return router.createUrlTree(['/login']);

    return user.id === route.paramMap.get('userId') ||
      user.role === EUserRole.admin
      ? true
      : router.createUrlTree(['/']);
  } catch {
    return router.createUrlTree(['/login']);
  }
};
