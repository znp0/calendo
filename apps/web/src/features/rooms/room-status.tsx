import { Badge } from '@/components/ui/badge';
import type { Room } from '@/features/rooms/rooms-api';

export function RoomStatus({ status }: { status: Room['status'] }) {
  return status === 'ACTIVE' ? (
    <Badge variant="active">Active</Badge>
  ) : (
    <Badge variant="outline">Inactive</Badge>
  );
}
