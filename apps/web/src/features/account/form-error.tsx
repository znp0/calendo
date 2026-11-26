import { Alert, AlertDescription } from '@/components/ui/alert';
import { ApiError } from '@/lib/api/client';

export function getFormError(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.status < 500) {
    if (error.code === 'INVALID_CSRF_TOKEN') {
      return 'Your session changed. Try again.';
    }
    return error.message;
  }
  return fallback;
}

export function FormError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }

  return (
    <Alert variant="destructive">
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}
