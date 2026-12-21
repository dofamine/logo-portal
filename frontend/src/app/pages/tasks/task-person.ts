import type { ITaskPerson } from './tasks.model';

export function getTaskPersonName(
  person: Pick<ITaskPerson, 'name' | 'surname' | 'email'>,
): string {
  const fullName = [person.name.trim(), person.surname.trim()]
    .filter(Boolean)
    .join(' ');
  return fullName || person.email;
}

export function getTaskAssigneeOption(
  person: Pick<ITaskPerson, 'id' | 'name' | 'surname' | 'email'>,
): { id: string; displayName: string } {
  const name = getTaskPersonName(person);
  return {
    id: person.id,
    displayName: name === person.email ? name : `${name} (${person.email})`,
  };
}
