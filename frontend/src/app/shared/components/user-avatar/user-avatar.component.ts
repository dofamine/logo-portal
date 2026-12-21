import { Component, computed, input } from '@angular/core';
import type { IUser } from '../../models/user.model';

@Component({
  selector: 'app-user-avatar',
  host: { '[style.--avatar-hue]': 'avatarHue()' },
  template: '{{ initials() }}',
  styleUrl: './user-avatar.component.css',
})
export class UserAvatarComponent {
  // Avatar identity and display text.
  readonly user = input.required<Pick<IUser, 'name' | 'surname' | 'email'>>();
  protected readonly initials = computed(() => this.getUserInitials());
  protected readonly avatarHue = computed(() => this.getAvatarHue());

  private getUserInitials(): string {
    const { name, surname, email } = this.user();
    const first = Array.from(name.trim())[0] ?? '';
    const last = Array.from(surname.trim())[0] ?? '';
    const fallback = Array.from(email).slice(0, 2).join('');
    return (first + last || fallback).toUpperCase();
  }

  private getAvatarHue(): number {
    const { name, surname, email } = this.user();
    const identity = (
      email.trim() || `${name.trim()} ${surname.trim()}`.trim()
    ).toLowerCase();
    let hash = 0;

    for (let index = 0; index < identity.length; index += 1) {
      hash = Math.imul(hash, 31) + identity.charCodeAt(index);
    }

    return (hash >>> 0) % 360;
  }
}
