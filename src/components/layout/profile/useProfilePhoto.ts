import { useEffect, useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import { superAdminClient } from '../../../api/superAdminClient';

const photoPath = '/api/super-admin/auth/me/photo';
export const profilePhotoTypes = ['image/jpeg', 'image/png', 'image/webp'];
export const profilePhotoHelp = 'JPEG, PNG or WebP · Up to 5 MB';

export function checkProfilePhotoSize(size?: number) {
  if (size && size > 5 * 1024 * 1024) throw new Error('Choose a photo up to 5 MB.');
}

type PhotoResponse = { photo: string | null };

export function useProfilePhoto(accountId: string) {
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const controller = useRef<AbortController | undefined>(undefined);
  const uploading = useRef(false);

  useEffect(() => {
    if (!accountId) return;
    const request = new AbortController();
    controller.current = request;
    superAdminClient.get<PhotoResponse>(photoPath, { signal: request.signal }).then(({ data }) => {
      if (!request.signal.aborted) setPhoto((current) => current ?? data.photo);
    }).catch(() => {
      // Keep initials available if the profile photo could not be loaded.
    });
    return () => request.abort();
  }, [accountId]);

  async function uploadPhoto(select: () => FormData | null | Promise<FormData | null>) {
    const signal = controller.current?.signal;
    if (!signal || signal.aborted || uploading.current) return;
    uploading.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const form = await select();
      if (!form || signal.aborted) return;
      const { data } = await superAdminClient.put<PhotoResponse>(photoPath, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        signal,
      });
      if (signal.aborted) return;
      setPhoto(data.photo);
      setNotice({ text: 'Profile photo saved.', error: false });
    } catch (error) {
      if (signal.aborted) return;
      let message = 'Could not save your photo. Try again.';
      if (isAxiosError(error)) {
        const status = error.response?.status;
        const detail = error.response?.data?.error;
        if ((status === 400 || status === 413 || status === 415) && typeof detail === 'string') message = detail;
      } else if (error instanceof Error) {
        message = error.message;
      }
      setNotice({ text: message, error: true });
    } finally {
      uploading.current = false;
      if (!signal.aborted) setBusy(false);
    }
  }

  return { photo, busy, notice, uploadPhoto };
}
