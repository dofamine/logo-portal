import { ConfigService } from '@nestjs/config';
import { DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { afterEach, expect, it, vi } from 'vitest';
import { S3StorageService } from './s3-storage.service.js';

afterEach(() => vi.restoreAllMocks());

it('deletes only the requested object key', async () => {
  const key = 'patients/p/files/f';
  const send = vi.spyOn(S3Client.prototype, 'send').mockResolvedValueOnce({});
  const storage = new S3StorageService(
    new ConfigService({ S3_PATIENT_FILES_BUCKET: 'test' }),
  );

  await storage.deleteObject(key);

  expect(send).toHaveBeenCalledTimes(1);
  const [command] = send.mock.calls[0];
  expect(command).toBeInstanceOf(DeleteObjectCommand);
  expect(command.input).toEqual({ Bucket: 'test', Key: key });
});

it('propagates S3 deletion failures so the deletion can be retried', async () => {
  const error = new Error('AccessDenied');
  vi.spyOn(S3Client.prototype, 'send').mockRejectedValueOnce(error);
  const storage = new S3StorageService(
    new ConfigService({ S3_PATIENT_FILES_BUCKET: 'test' }),
  );

  await expect(storage.deleteObject('k')).rejects.toBe(error);
});
