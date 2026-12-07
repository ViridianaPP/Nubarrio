import { Download, LogOut } from 'lucide-react'
import { useEffect } from 'react'
import { Avatar, Badge, Button, Card, PageHeader } from '../../../shared/components'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useInstallPrompt } from '../../../shared/hooks/useInstallPrompt'
import { useQuery } from '../../../shared/hooks/useQuery'
import { formatDate, fullName } from '../../../shared/utils/format'
import { ROLE_LABELS } from '../../../shared/utils/roles'
import { selectUser, useSessionStore } from '../../auth'
import { PushSettings } from '../../notifications/components/PushSettings'
import { PasswordForm } from '../components/PasswordForm'
import { ProfileForm } from '../components/ProfileForm'
import { getProfile } from '../services/profileService'

const NO_PARAMS = {}

export default function ProfilePage() {
  useDocumentTitle('Mi perfil')
  const user = useSessionStore(selectUser)
  const setUser = useSessionStore((state) => state.setUser)
  const endSession = useSessionStore((state) => state.endSession)
  const { canInstall, install } = useInstallPrompt()

  // Refresca los datos guardados en la sesión; sin conexión se usan los que ya hay.
  const { data: freshUser } = useQuery(getProfile, NO_PARAMS)
  useEffect(() => {
    if (freshUser) setUser(freshUser)
  }, [freshUser, setUser])

  if (!user) return null

  return (
    <>
      <PageHeader eyebrow="Tu cuenta" title="Mi perfil" />

      <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start">
        <Card className="flex flex-col items-center p-6 text-center lg:sticky lg:top-10">
          <Avatar name={user.name} lastName={user.lastName} size="lg" />
          <p className="mt-3 text-lg font-extrabold text-stone-900">{fullName(user)}</p>
          <p className="text-sm break-all text-stone-600">{user.email}</p>
          <Badge tone="brand" className="mt-3">
            {ROLE_LABELS[user.role]}
          </Badge>
          {user.createdAt && <p className="mt-4 text-xs text-stone-500">En Nubarrio desde {formatDate(user.createdAt)}</p>}
          <div className="mt-6 flex w-full flex-col gap-2">
            {canInstall && (
              <Button variant="secondary" icon={Download} block onClick={install}>
                Instalar app
              </Button>
            )}
            <Button variant="danger-ghost" icon={LogOut} block onClick={endSession}>
              Cerrar sesión
            </Button>
          </div>
        </Card>

        <div className="space-y-6">
          <ProfileForm key={`${user.id}-${user.updatedAt}`} user={user} />
          <PasswordForm />
          <PushSettings />
        </div>
      </div>
    </>
  )
}
