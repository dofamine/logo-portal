import { Pipe, type PipeTransform } from '@angular/core';
import type { ITaskPerson } from '../tasks.model';

@Pipe({ name: 'taskPersonInitials' })
export class TaskPersonInitialsPipe implements PipeTransform {
  transform({ name, surname, email }: ITaskPerson): string {
    const first = Array.from(name.trim())[0] ?? '';
    const last = Array.from(surname.trim())[0] ?? '';
    const fallback = Array.from(email).slice(0, 2).join('');
    return (first + last || fallback).toUpperCase();
  }
}
