import { inject } from '@angular/core';
import { RedirectCommand, ResolveFn, Router } from '@angular/router';
import { IUserProfile } from '../../shared/models/profile.model';
import { UserService } from '../services/user.service';
import { NotificationService } from '../services/notification.service';
import { errorMessage } from '../../shared/utils/error-message';

export const profileResolver: ResolveFn<IUserProfile> = async (
  route,
): Promise<IUserProfile | RedirectCommand> => {
  const users = inject(UserService);
  const router = inject(Router);
  const notifications = inject(NotificationService);

  try {
    return await users.getProfile(route.paramMap.get('userId')!);
  } catch (error) {
    notifications.error(errorMessage(error));
    return new RedirectCommand(router.createUrlTree(['/']));
  }
};
