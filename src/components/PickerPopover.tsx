import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import ColorPicker from './ColorPicker'

type Props = {
  showColorPicker: boolean
  setShowColorPicker: (open: boolean) => void
  editValue: string
  fillChar: 'f' | '0'
  setEditValue: (value: string) => void
}

export default function PickerPopover({ showColorPicker, setShowColorPicker, editValue, fillChar, setEditValue }: Props) {
  return (
    <Popover open={showColorPicker} onOpenChange={setShowColorPicker}>
      <PopoverTrigger asChild>
        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
          aria-label="open color picker"
          className="font-mono text-base leading-none text-muted-foreground cursor-pointer hover:text-foreground transition-colors"
        >
          •
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        className="w-56 p-3"
        aria-label="color picker"
        data-color-picker=""
        onMouseDown={(e) => e.preventDefault()}
      >
        <ColorPicker
          hex={editValue.padEnd(6, fillChar)}
          fillChar={fillChar}
          onChange={setEditValue}
        />
      </PopoverContent>
    </Popover>
  )
}
