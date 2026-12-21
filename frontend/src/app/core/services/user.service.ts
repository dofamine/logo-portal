import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { IProfileData, IUserProfile } from '../../shared/models/profile.model';
import { IUser, UserModel } from '../../shared/models/user.model';
import { isInvalidSession } from '../../shared/utils/is-invalid-session';

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly _currentUser = signal<IUser | null>(null);
  readonly currentUser = this._currentUser.asReadonly();

  constructor(private readonly http: HttpClient) {}

  clearUser(): void {
    this._currentUser.set(null);
  }

  getProfile(userId: string): Promise<IUserProfile> {
    return firstValueFrom(
      this.http.get<IUserProfile>(
        `/api/user/${encodeURIComponent(userId)}/profile`,
      ),
    );
  }

  async updateProfile(
    userId: string,
    data: IProfileData,
  ): Promise<IUserProfile> {
    const profile = await firstValueFrom(
      this.http.patch<IUserProfile>(
        `/api/user/${encodeURIComponent(userId)}/profile`,
        data,
      ),
    );

    if (this.currentUser()?.id === profile.id) this._currentUser.set(profile);

    return profile;
  }

  async loadUser(): Promise<IUser | null> {
    try {
      const user = await firstValueFrom(this.http.get<IUser>('/api/user/@me'));
      this._currentUser.set(new UserModel(user));
      return user;
    } catch (error) {
      if (isInvalidSession(error)) {
        this.clearUser();
        return null;
      }
      throw error;
    }
  }
}
