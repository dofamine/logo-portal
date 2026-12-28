import { Test } from '@nestjs/testing';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';

describe('AdminController', () => {
  it('returns the users supplied by AdminService', async () => {
    const users = [{ id: 'user-1', name: 'Alice' }];
    const getUsers = vi.fn().mockResolvedValue(users);
    const module = await Test.createTestingModule({
      controllers: [AdminController],
      providers: [{ provide: AdminService, useValue: { getUsers } }],
    }).compile();

    try {
      await expect(module.get(AdminController).getUsers()).resolves.toEqual(
        users,
      );
      expect(getUsers).toHaveBeenCalledOnce();
    } finally {
      await module.close();
    }
  });
});
