import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { UserService } from './user.service';
import { IUser } from '../../shared/models/user.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly users = inject(UserService);

  async login(email: string, password: string): Promise<void> {
    await firstValueFrom(
      this.http.post(
        '/api/user/login',
        { email, password },
        { responseType: 'text' },
      ),
    );
    await this.users.loadUser();
  }

  register(email: string, password: string, invitationId: string) {
    return firstValueFrom(
      this.http.post<IUser>('/api/user/register', {
        email,
        password,
        invitationId,
      }),
    );
  }

  async logout(all = false): Promise<void> {
    await firstValueFrom(
      this.http.post(
        all ? '/api/user/logout-all' : '/api/user/logout',
        {},
        { responseType: 'text' },
      ),
    );
    this.users.clearUser();
  }

  forgotPassword(email: string) {
    return firstValueFrom(
      this.http.post<{ message: string }>('/api/user/forgot-password', {
        email,
      }),
    );
  }

  resetPassword(token: string, newPassword: string) {
    return firstValueFrom(
      this.http.post('/api/user/reset-password', { token, newPassword }),
    );
  }
}
