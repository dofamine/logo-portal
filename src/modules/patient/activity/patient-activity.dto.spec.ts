import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import {
  CreateActivityDto,
  UpdateActivityDto,
} from './patient-activity.dto.js';

describe('activity request validation', () => {
  it('requires a class name and school year when providing class info on creation', async () => {
    const dto = plainToInstance(CreateActivityDto, {
      classInfo: { section: 'A' },
    });
    const errors = await validate(dto);
    expect(
      errors
        .find((error) => error.property === 'classInfo')
        ?.children?.map((error) => error.property),
    ).toEqual(expect.arrayContaining(['class', 'schoolYear']));
  });

  it('accepts consecutive years in YYYY-YYYY format', async () => {
    for (const [schoolYear, expectedErrors] of [
      ['2026-2027', 0],
      ['2026 - 2027', 1],
      ['2026-2028', 1],
      ['026-0027', 1],
      ['2026-2027\n', 1],
    ] as const) {
      const dto = plainToInstance(UpdateActivityDto, {
        classInfo: { schoolYear },
      });
      expect(await validate(dto)).toHaveLength(expectedErrors);
    }
  });

  it('accepts a partial nested class patch and rejects a blank class name', async () => {
    const valid = plainToInstance(UpdateActivityDto, {
      classInfo: { section: 'B' },
    });
    expect(await validate(valid)).toEqual([]);
    const invalid = plainToInstance(UpdateActivityDto, {
      classInfo: { class: ' ' },
    });
    expect(await validate(invalid)).toHaveLength(1);
  });
});
