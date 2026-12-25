import { getColorName } from '@/helpers/colorNaming'

export default function ColorName({ color }: { color: string }) {
  const { name } = getColorName(color)
  return <span title={name}>{name}</span>
}
