import { FormControl } from '@angular/forms';
import { IUser } from '../../shared/models/user.model';

export interface IUserFiltersForm {
  search: FormControl<string>;
  role: FormControl<IUser['role'][]>;
  status: FormControl<IUser['status'][]>;
}

export interface IUserTableRow extends Partial<IUser> {
  displayName: string;
}
