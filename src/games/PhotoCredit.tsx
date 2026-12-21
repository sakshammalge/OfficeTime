import type { WhodunitCategory } from './whodunit-catalog'

export function PhotoCredit({ photo }: { photo: NonNullable<WhodunitCategory['candidates'][number]['photo']> }) {
  if (!('source' in photo)) return <>{photo.name}{' - supplied by the project owner; source and license not recorded'}</>
  return <>
    <a href={photo.source} target="_blank" rel="noopener noreferrer">{photo.name}</a>
    {' - '}{photo.author}{' - '}
    <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer">{photo.license}</a>
  </>
}
