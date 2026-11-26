import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { Room } from '@/features/admin-rooms/admin-rooms-api';

export type RoomRecordAction = (
  kind: 'edit' | 'status',
  room: Room,
  trigger: HTMLButtonElement,
) => void;

const numberFormat = new Intl.NumberFormat('en');

function RoomStatus({ status }: { status: Room['status'] }) {
  return status === 'ACTIVE' ? (
    <Badge variant="active">Active</Badge>
  ) : (
    <Badge variant="outline">Inactive</Badge>
  );
}

function Amenities({ amenities }: { amenities: string[] }) {
  if (!amenities.length) {
    return <span className="text-muted-foreground">None</span>;
  }

  return (
    <ul
      className="flex flex-wrap gap-x-2 gap-y-1 wrap-anywhere"
      aria-label="Amenities"
    >
      {amenities.map((amenity, index) => (
        <li key={`${index}-${amenity}`}>
          <Badge
            variant="secondary"
            className="h-auto max-w-full whitespace-normal"
          >
            {amenity}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

function RecordActions({
  room,
  onAction,
}: {
  room: Room;
  onAction: RoomRecordAction;
}) {
  const active = room.status === 'ACTIVE';
  const statusAction = active ? 'Deactivate' : 'Activate';

  return (
    <div className="flex flex-wrap gap-2 min-[744px]:justify-end">
      <Button
        variant="secondary"
        size="sm"
        className="px-2.5"
        aria-label={`Edit ${room.name}`}
        onClick={(event) => onAction('edit', room, event.currentTarget)}
      >
        Edit
      </Button>
      <Button
        variant={active ? 'destructive' : 'secondary'}
        size="sm"
        className="px-2.5"
        aria-label={`${statusAction} ${room.name}`}
        onClick={(event) => onAction('status', room, event.currentTarget)}
      >
        {statusAction}
      </Button>
    </div>
  );
}

export function RoomRecords({
  rooms,
  onAction,
}: {
  rooms: Room[];
  onAction: RoomRecordAction;
}) {
  return (
    <>
      <div className="hidden min-[744px]:block">
        <Table className="table-fixed">
          <TableCaption className="sr-only">Rooms</TableCaption>
          <TableHeader className="bg-secondary">
            <TableRow>
              <TableHead scope="col" className="w-1/5 ps-4">
                Room
              </TableHead>
              <TableHead scope="col" className="w-[15%]">
                Floor
              </TableHead>
              <TableHead scope="col" className="w-20">
                Capacity
              </TableHead>
              <TableHead scope="col">Amenities</TableHead>
              <TableHead scope="col" className="w-20">
                Status
              </TableHead>
              <TableHead scope="col" className="w-48 pe-4 text-right">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rooms.map((room) => (
              <TableRow key={room.id}>
                <TableCell className="ps-4 wrap-anywhere font-semibold whitespace-normal">
                  {room.name}
                </TableCell>
                <TableCell className="wrap-anywhere whitespace-normal">
                  {room.location}
                </TableCell>
                <TableCell className="wrap-anywhere whitespace-normal tabular-nums">
                  {numberFormat.format(room.capacity)}
                </TableCell>
                <TableCell className="whitespace-normal">
                  <Amenities amenities={room.amenities} />
                </TableCell>
                <TableCell>
                  <RoomStatus status={room.status} />
                </TableCell>
                <TableCell className="pe-4">
                  <RecordActions room={room} onAction={onAction} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul
        aria-label="Rooms"
        className="divide-y divide-border min-[744px]:hidden"
      >
        {rooms.map((room) => (
          <li key={room.id} className="flex flex-col gap-3 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="min-w-0 wrap-anywhere font-semibold">{room.name}</p>
              <RoomStatus status={room.status} />
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="min-w-0 wrap-anywhere">
                <dt className="text-muted-foreground">Floor</dt>
                <dd>{room.location}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Capacity</dt>
                <dd className="tabular-nums">
                  {numberFormat.format(room.capacity)}
                </dd>
              </div>
              <div className="col-span-full min-w-0">
                <dt className="mb-1 text-muted-foreground">Amenities</dt>
                <dd>
                  <Amenities amenities={room.amenities} />
                </dd>
              </div>
            </dl>
            <RecordActions room={room} onAction={onAction} />
          </li>
        ))}
      </ul>
    </>
  );
}

export function RoomRecordsLoading() {
  return (
    <div
      role="status"
      aria-label="Loading rooms"
      className="divide-y divide-border"
    >
      {[1, 2, 3].map((row) => (
        <div
          key={row}
          aria-hidden="true"
          className="grid min-h-20 gap-3 p-4 min-[744px]:grid-cols-4 min-[744px]:items-center"
        >
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="hidden h-4 w-16 min-[744px]:block" />
          <Skeleton className="hidden h-4 w-12 min-[744px]:block" />
        </div>
      ))}
    </div>
  );
}
