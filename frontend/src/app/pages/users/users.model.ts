import { FormControl } from '@angular/forms';
import { IUser } from '../../shared/models/user.model';

export interface IUserFiltersForm {
  search: FormControl<string>;
  role: FormControl<IUser['role'] | null>;
  status: FormControl<IUser['status'] | null>;
}

export interface IUserTableRow extends Partial<IUser> {
  displayName: string;
}
