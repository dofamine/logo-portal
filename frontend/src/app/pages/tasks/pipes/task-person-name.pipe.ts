import { Pipe, type PipeTransform } from '@angular/core';
import { getTaskPersonName } from '../task-person';
import type { ITaskPerson } from '../tasks.model';

@Pipe({ name: 'taskPersonName' })
export class TaskPersonNamePipe implements PipeTransform {
  transform(person: ITaskPerson): string {
    return getTaskPersonName(person);
  }
}
