'use client';

import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { useSession } from '@/features/account/session-provider';

export function AccountProfile() {
  const { user } = useSession();

  return (
    <Card>
      <CardHeader>
        <h2 className="text-[1.3125rem] leading-[1.43] font-bold">Profile</h2>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-4 break-words">
          <div>
            <dt className="text-muted-foreground">Name</dt>
            <dd className="text-base font-medium">{user.name}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Email</dt>
            <dd className="text-base font-medium">{user.email}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Role</dt>
            <dd className="text-base font-medium">
              {user.role === 'ADMIN' ? 'Administrator' : 'Member'}
            </dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}
